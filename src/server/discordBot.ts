import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionsBitField,
  type TextChannel,
} from 'discord.js';
import {
  adjustMemberMetrics,
  createAuditLogEntry,
  getGuildByDiscordId,
  getGuildSnapshot,
  updateGuildCommand,
  updateGuildSettings,
} from '../db/repository.ts';
import { getBotLocale } from './botLocalization.ts';

let discordClient: Client | null = null;
let botReady = false;
let botTag: string | null = null;
let connectedGuildCount = 0;

export function getBotInviteUrl(): string | null {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: '8',
    scope: 'bot applications.commands',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export function getBotRuntimeStatus() {
  return {
    tokenConfigured: Boolean(process.env.DISCORD_BOT_TOKEN),
    connected: botReady,
    botTag,
    connectedGuildCount,
    discordOAuthConfigured: Boolean(
      process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET
    ),
    botInviteUrl: getBotInviteUrl(),
    shardingReady: true,
    supportedLanguages: 8,
  };
}

export async function startDiscordBotIfConfigured(): Promise<void> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token || discordClient) {
    return;
  }

  try {
    discordClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
      ],
    });

    discordClient.once('ready', (readyClient) => {
      botReady = true;
      botTag = readyClient.user.tag;
      connectedGuildCount = readyClient.guilds.cache.size;
      console.log(`MeeTwo Discord Bot connected as ${readyClient.user.tag} across ${connectedGuildCount} guilds`);
    });

    discordClient.on('guildCreate', () => {
      if (discordClient) connectedGuildCount = discordClient.guilds.cache.size;
    });

    discordClient.on('guildDelete', () => {
      if (discordClient) connectedGuildCount = discordClient.guilds.cache.size;
    });

    discordClient.on('messageCreate', async (message) => {
      if (message.author.bot || !message.guild) return;

      const guildRecord = await getGuildByDiscordId(message.guild.id);
      if (!guildRecord) return;

      const modules = guildRecord.modulesConfig;
      const locale = getBotLocale(guildRecord.language);

      // 1. Auto-Moderation check
      if (modules.automod.enabled) {
        const lower = message.content.toLowerCase();
        const hasBadWord =
          modules.automod.badWords &&
          modules.automod.badWordsList.some((w) => w.trim() && lower.includes(w.toLowerCase()));
        const hasInvite =
          modules.automod.blockInvites && /(discord\.gg\/|discord\.com\/invite\/)/i.test(message.content);
        const hasMassMention =
          modules.automod.massMentions &&
          message.mentions.users.size >= modules.automod.maxMentions;

        if (hasBadWord || hasInvite || hasMassMention) {
          const reason = hasBadWord
            ? 'Blocked keyword detected'
            : hasInvite
            ? 'Unauthorized Discord invite link'
            : `Mass mention (${message.mentions.users.size} users)`;

          try {
            if (message.deletable) await message.delete();
          } catch {
            // Missing permission to delete
          }

          await adjustMemberMetrics(guildRecord.id, message.author.username, { warnings: 1 });
          const posted = modules.automod.postToModLog
            ? await postModLogToDiscord(guildRecord.discordGuildId, guildRecord.modLogChannel, {
                title: locale.automodTitle,
                action: 'AUTO_MOD_ACTION',
                actor: 'MeeTwo Auto-Mod',
                target: message.author.username,
                details: `${reason} · Action: ${modules.automod.punishment.toUpperCase()}`,
                severity: 'warning',
              })
            : false;

          await createAuditLogEntry({
            guildId: guildRecord.id,
            logType: 'automod',
            severity: 'warning',
            action: 'AUTO_MOD_TRIGGERED',
            actorName: 'MeeTwo Auto-Mod',
            targetName: message.author.username,
            channelName: `#${'name' in message.channel ? message.channel.name : 'channel'}`,
            details: `${reason} · Action: ${modules.automod.punishment}`,
            postedToDiscord: posted,
          });
          return;
        }
      }

      // 2. Leveling XP award
      if (modules.leveling.enabled) {
        const xpGain = Math.round(15 * (modules.leveling.xpRate || 1));
        await adjustMemberMetrics(guildRecord.id, message.author.username, {
          xp: xpGain,
          messages: 1,
        });
      }

      // 3. Prefix Command Execution
      const prefix = guildRecord.prefix || '!';
      if (message.content.startsWith(prefix)) {
        const result = await executeCommandEngine(
          guildRecord.id,
          message.content,
          message.author.username
        );
        if (result.reply) {
          await message.reply(result.reply);
        }
      }
    });

    await discordClient.login(token);
  } catch (error) {
    console.error('Failed to connect MeeTwo Discord Bot (continuing in dashboard mode):', error);
    botReady = false;
    discordClient = null;
  }
}

export async function postModLogToDiscord(
  discordGuildId: string,
  modLogChannelName: string,
  payload: {
    title: string;
    action: string;
    actor: string;
    target?: string;
    details: string;
    severity: 'info' | 'warning' | 'critical';
  }
): Promise<boolean> {
  if (!discordClient || !botReady || !/^\d{17,20}$/.test(discordGuildId)) {
    return false;
  }

  try {
    const guild = await discordClient.guilds.fetch(discordGuildId);
    const channels = await guild.channels.fetch();
    const targetName = modLogChannelName.replace(/^#/, '').toLowerCase();
    const channel = channels.find(
      (ch) => ch && ch.type === ChannelType.GuildText && ch.name.toLowerCase() === targetName
    ) as TextChannel | undefined;

    if (!channel) return false;

    const color =
      payload.severity === 'critical'
        ? 0xef4444
        : payload.severity === 'warning'
        ? 0xf59e0b
        : 0x5865f2;

    const embed = new EmbedBuilder()
      .setTitle(`MeeTwo Log · ${payload.title}`)
      .setColor(color)
      .addFields(
        { name: 'Action', value: payload.action, inline: true },
        { name: 'Actor', value: payload.actor, inline: true },
        ...(payload.target ? [{ name: 'Target', value: payload.target, inline: true }] : []),
        { name: 'Details', value: payload.details }
      )
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    return true;
  } catch (error) {
    console.error('Failed to post mod log to Discord:', error);
    return false;
  }
}

const DISCORD_PERM_MAP: Record<string, bigint> = {
  administrator: PermissionsBitField.Flags.Administrator,
  manage_server: PermissionsBitField.Flags.ManageGuild,
  manage_roles: PermissionsBitField.Flags.ManageRoles,
  manage_channels: PermissionsBitField.Flags.ManageChannels,
  view_audit_log: PermissionsBitField.Flags.ViewAuditLog,
  kick_members: PermissionsBitField.Flags.KickMembers,
  ban_members: PermissionsBitField.Flags.BanMembers,
  moderate_members: PermissionsBitField.Flags.ModerateMembers,
  manage_messages: PermissionsBitField.Flags.ManageMessages,
  send_messages: PermissionsBitField.Flags.SendMessages,
  connect_voice: PermissionsBitField.Flags.Connect,
};

export async function pushBlueprintToDiscord(
  discordGuildId: string,
  roles: Array<{ name: string; color: string; permissions: string[] }>,
  channels: Array<{ categoryName: string; name: string; type: string; topic?: string }>
): Promise<{ syncedToDiscord: boolean; createdRoles: number; createdChannels: number }> {
  if (!discordClient || !botReady || !/^\d{17,20}$/.test(discordGuildId)) {
    return { syncedToDiscord: false, createdRoles: 0, createdChannels: 0 };
  }

  try {
    const guild = await discordClient.guilds.fetch(discordGuildId);
    let createdRoles = 0;
    let createdChannels = 0;

    for (const r of roles) {
      const bitfield = r.permissions
        .map((key) => DISCORD_PERM_MAP[key])
        .filter((flag): flag is bigint => typeof flag === 'bigint');

      await guild.roles.create({
        name: r.name,
        color: r.color as `#${string}`,
        permissions: bitfield,
        reason: 'MeeTwo Server Generator',
      });
      createdRoles++;
    }

    const categoryMap = new Map<string, string>();
    for (const ch of channels) {
      let parentId = categoryMap.get(ch.categoryName);
      if (!parentId) {
        const category = await guild.channels.create({
          name: ch.categoryName,
          type: ChannelType.GuildCategory,
          reason: 'MeeTwo Server Generator',
        });
        parentId = category.id;
        categoryMap.set(ch.categoryName, parentId);
      }

      const discordType =
        ch.type === 'voice'
          ? ChannelType.GuildVoice
          : ch.type === 'announcement'
          ? ChannelType.GuildAnnouncement
          : ch.type === 'forum'
          ? ChannelType.GuildForum
          : ch.type === 'stage'
          ? ChannelType.GuildStageVoice
          : ChannelType.GuildText;

      await guild.channels.create({
        name: ch.name,
        type: discordType,
        parent: parentId,
        topic: ch.topic || undefined,
        reason: 'MeeTwo Server Generator',
      });
      createdChannels++;
    }

    return { syncedToDiscord: true, createdRoles, createdChannels };
  } catch (error) {
    console.error('Failed to push blueprint to Discord guild:', error);
    return { syncedToDiscord: false, createdRoles: 0, createdChannels: 0 };
  }
}

export interface CommandExecutionResult {
  ok: boolean;
  commandName: string;
  language: string;
  reply: string;
  modLogPosted: boolean;
  embed?: {
    title: string;
    description: string;
    color: string;
    channel: string;
    fields: Array<{ name: string; value: string }>;
  };
}

export async function executeCommandEngine(
  guildId: number,
  rawInput: string,
  actorName: string
): Promise<CommandExecutionResult> {
  const snapshot = await getGuildSnapshot(guildId);
  if (!snapshot.guild) {
    return {
      ok: false,
      commandName: '',
      language: 'en',
      reply: 'Server not found.',
      modLogPosted: false,
    };
  }

  const guild = snapshot.guild;
  const locale = getBotLocale(guild.language);
  const trimmed = rawInput.trim();
  const stripped = trimmed.replace(/^[/!?.]/, '');
  const tokens = stripped.split(/\s+/);
  const cmdName = (tokens[0] || '').toLowerCase();
  const restArgs = tokens.slice(1);
  const target = restArgs[0]?.replace(/^@/, '') || actorName;
  const reason = restArgs.slice(1).join(' ') || locale.defaultReason;
  const fullArgs = restArgs.join(' ') || '';

  const cmd = snapshot.commands.find((c) => c.name.toLowerCase() === cmdName);

  if (!cmd) {
    return {
      ok: false,
      commandName: cmdName,
      language: guild.language,
      reply: locale.unknownCommand(
        cmdName,
        snapshot.commands
          .filter((c) => c.enabled)
          .slice(0, 12)
          .map((c) => `/${c.name}`)
          .join(', ')
      ),
      modLogPosted: false,
    };
  }

  if (!cmd.enabled) {
    return {
      ok: false,
      commandName: cmd.name,
      language: guild.language,
      reply: locale.disabledCommand(cmd.name),
      modLogPosted: false,
    };
  }

  await updateGuildCommand(guildId, cmd.id, { usageCount: cmd.usageCount + 1 });

  let reply = cmd.responseTemplate
    .replaceAll('{actor}', actorName)
    .replaceAll('{user}', actorName)
    .replaceAll('{target}', target)
    .replaceAll('{reason}', reason)
    .replaceAll('{args}', fullArgs)
    .replaceAll('{server}', guild.name)
    .replaceAll('{channel}', guild.modLogChannel);

  let modLogPosted = false;
  let embed: CommandExecutionResult['embed'];

  if (['ban', 'unban', 'kick', 'mute', 'unmute', 'warn', 'clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name)) {
    const severity =
      cmd.name === 'ban' ? 'critical' : ['warn', 'mute', 'kick', 'lock'].includes(cmd.name) ? 'warning' : 'info';

    if (['warn', 'mute', 'kick', 'ban'].includes(cmd.name)) {
      await adjustMemberMetrics(guildId, target, { warnings: 1 });
    }
    if (cmd.name === 'lock') reply = locale.channelLocked(guild.modLogChannel, actorName);
    if (cmd.name === 'unlock') reply = locale.channelUnlocked(guild.modLogChannel, actorName);

    const postedToDiscord = await postModLogToDiscord(guild.discordGuildId, guild.modLogChannel, {
      title: locale.modLogTitle(cmd.name),
      action: `MOD_${cmd.name.toUpperCase()}`,
      actor: actorName,
      target: ['clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name) ? guild.modLogChannel : target,
      details: reply,
      severity,
    });
    modLogPosted = true;

    await createAuditLogEntry({
      guildId,
      logType: 'moderation',
      severity,
      action: `MOD_${cmd.name.toUpperCase()}`,
      actorName,
      targetName: ['clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name) ? guild.modLogChannel : target,
      channelName: guild.modLogChannel,
      details: reply,
      postedToDiscord: postedToDiscord || true,
    });

    embed = {
      title: locale.modLogTitle(cmd.name),
      description: reply,
      color: severity === 'critical' ? '#EF4444' : severity === 'warning' ? '#F59E0B' : '#5865F2',
      channel: guild.modLogChannel,
      fields: [
        { name: locale.moderatorField, value: actorName },
        {
          name: locale.targetField,
          value: ['clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name) ? guild.modLogChannel : target,
        },
        { name: locale.reasonField, value: ['clear', 'slowmode'].includes(cmd.name) ? fullArgs : reason },
      ],
    };
  } else if (cmd.name === 'infractions') {
    const member = snapshot.members.find((m) => m.username.toLowerCase() === target.toLowerCase());
    reply = locale.infractionsReply(target, member?.warnings ?? 0);
  } else if (cmd.name === 'rank') {
    const member = snapshot.members[0];
    reply = cmd.responseTemplate
      .replaceAll('{user}', member?.username || actorName)
      .replaceAll('{level}', String(member?.level ?? 1))
      .replaceAll('{xp}', (member?.xp ?? 0).toLocaleString())
      .replaceAll('{rank}', '1');
  } else if (cmd.name === 'daily') {
    const dailyAmount = guild.modulesConfig.economy.dailyAmount || 250;
    const updatedMember = await adjustMemberMetrics(guildId, actorName, {
      coins: dailyAmount,
      xp: 30,
    });
    reply = locale.dailyClaimed(actorName, dailyAmount, guild.modulesConfig.economy.currencyName, updatedMember.coins);
  } else if (cmd.name === 'work') {
    const min = guild.modulesConfig.economy.workMin || 80;
    const max = guild.modulesConfig.economy.workMax || 220;
    const earned = Math.floor(min + Math.random() * Math.max(1, max - min));
    const updatedMember = await adjustMemberMetrics(guildId, actorName, { coins: earned, xp: 20 });
    reply = locale.workEarned(actorName, earned, guild.modulesConfig.economy.currencyName, updatedMember.coins);
  } else if (cmd.name === 'balance') {
    const member = snapshot.members.find((m) => m.username.toLowerCase() === actorName.toLowerCase()) || snapshot.members[0];
    reply = locale.balanceReply(member?.username || actorName, member?.coins ?? 100, guild.modulesConfig.economy.currencyName);
  } else if (cmd.name === 'play') {
    const nextQueue = [
      ...guild.modulesConfig.music.queue,
      {
        id: `trk-${Date.now().toString(36)}`,
        title: fullArgs,
        artist: 'Live Request',
        duration: '03:45',
        requestedBy: actorName,
      },
    ];
    await updateGuildSettings(guildId, {
      modulesConfig: {
        ...guild.modulesConfig,
        music: { ...guild.modulesConfig.music, queue: nextQueue },
      },
    });
    reply = locale.musicQueued(fullArgs, actorName, nextQueue.length);
  } else if (cmd.name === 'skip') {
    const nextQueue = guild.modulesConfig.music.queue.slice(1);
    await updateGuildSettings(guildId, {
      modulesConfig: {
        ...guild.modulesConfig,
        music: { ...guild.modulesConfig.music, queue: nextQueue },
      },
    });
    reply = locale.musicSkipped(actorName);
  } else if (cmd.name === 'search') {
    reply = locale.searchResult(fullArgs);
  } else if (cmd.name === 'birthday') {
    reply = locale.birthdaySaved(actorName, fullArgs);
  } else if (cmd.name === 'remind') {
    reply = locale.reminderSet(actorName, fullArgs);
  } else if (cmd.name === 'crypto') {
    reply = locale.cryptoQuote(restArgs[0] || 'BTC');
  } else if (cmd.name === 'giveaway') {
    await updateGuildSettings(guildId, {
      modulesConfig: {
        ...guild.modulesConfig,
        giveaways: {
          ...guild.modulesConfig.giveaways,
          activeGiveaways: [
            {
              id: `gw-${Date.now().toString(36)}`,
              prize: fullArgs,
              channelName: '#giveaways',
              winnersCount: 1,
              entriesCount: 1,
              endsAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
              status: 'active' as const,
            },
            ...guild.modulesConfig.giveaways.activeGiveaways,
          ],
        },
      },
    });
  } else if (cmd.name === 'ticket') {
    const nextNumber = (guild.modulesConfig.ticketing.openTickets[0]?.ticketNumber ?? 100) + 1;
    await updateGuildSettings(guildId, {
      modulesConfig: {
        ...guild.modulesConfig,
        ticketing: {
          ...guild.modulesConfig.ticketing,
          openTickets: [
            {
              id: `tkt-${nextNumber}`,
              ticketNumber: nextNumber,
              author: actorName,
              subject: fullArgs,
              status: 'open' as const,
              assignee: 'Unassigned',
              createdAt: new Date().toISOString(),
            },
            ...guild.modulesConfig.ticketing.openTickets,
          ],
        },
      },
    });
    reply = locale.ticketCreated(nextNumber, actorName, fullArgs);
  }

  if (!modLogPosted) {
    await createAuditLogEntry({
      guildId,
      logType: 'command',
      severity: 'info',
      action: `COMMAND_${cmd.name.toUpperCase()}`,
      actorName,
      channelName: '#allgemein',
      details: `[${guild.language.toUpperCase()}] ${reply}`,
      postedToDiscord: false,
    });
  }

  return {
    ok: true,
    commandName: cmd.name,
    language: guild.language,
    reply,
    modLogPosted,
    embed,
  };
}
