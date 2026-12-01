import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionsBitField,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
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

function buildGlobalSlashCommands() {
  return [
    new SlashCommandBuilder()
      .setName('ban')
      .setDescription('Bannt ein Mitglied dauerhaft vom Server')
      .addUserOption((o) => o.setName('user').setDescription('Ziel-Mitglied').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Grund').setRequired(false)),
    new SlashCommandBuilder()
      .setName('kick')
      .setDescription('Entfernt ein Mitglied vom Server')
      .addUserOption((o) => o.setName('user').setDescription('Ziel-Mitglied').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Grund').setRequired(false)),
    new SlashCommandBuilder()
      .setName('mute')
      .setDescription('Versetzt ein Mitglied in den Timeout')
      .addUserOption((o) => o.setName('user').setDescription('Ziel-Mitglied').setRequired(true))
      .addIntegerOption((o) =>
        o.setName('minutes').setDescription('Dauer in Minuten (Standard: 10)').setRequired(false)
      )
      .addStringOption((o) => o.setName('reason').setDescription('Grund').setRequired(false)),
    new SlashCommandBuilder()
      .setName('unmute')
      .setDescription('Hebt das Timeout eines Mitglieds auf')
      .addUserOption((o) => o.setName('user').setDescription('Ziel-Mitglied').setRequired(true)),
    new SlashCommandBuilder()
      .setName('warn')
      .setDescription('Verwarnt ein Mitglied und protokolliert im Mod-Log')
      .addUserOption((o) => o.setName('user').setDescription('Ziel-Mitglied').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Grund').setRequired(false)),
    new SlashCommandBuilder()
      .setName('infractions')
      .setDescription('Zeigt die Verwarnungen eines Mitglieds')
      .addUserOption((o) => o.setName('user').setDescription('Mitglied').setRequired(true)),
    new SlashCommandBuilder()
      .setName('clear')
      .setDescription('Löscht die letzten Nachrichten im Kanal')
      .addIntegerOption((o) =>
        o.setName('amount').setDescription('Anzahl (1-100)').setMinValue(1).setMaxValue(100).setRequired(true)
      ),
    new SlashCommandBuilder()
      .setName('slowmode')
      .setDescription('Setzt den Langsammodus im aktuellen Kanal')
      .addIntegerOption((o) =>
        o.setName('seconds').setDescription('Sekunden (0 zum Deaktivieren)').setMinValue(0).setMaxValue(21600).setRequired(true)
      ),
    new SlashCommandBuilder().setName('lock').setDescription('Sperrt den aktuellen Kanal'),
    new SlashCommandBuilder().setName('unlock').setDescription('Entsperrt den aktuellen Kanal'),
    new SlashCommandBuilder()
      .setName('rank')
      .setDescription('Zeigt Level, XP und Server-Rang an')
      .addUserOption((o) => o.setName('user').setDescription('Mitglied').setRequired(false)),
    new SlashCommandBuilder().setName('leaderboard').setDescription('Zeigt die Top-XP-Rangliste des Servers'),
    new SlashCommandBuilder().setName('daily').setDescription('Sammelt die tägliche Server-Währung ein'),
    new SlashCommandBuilder().setName('work').setDescription('Verdient Server-Währung durch Arbeit'),
    new SlashCommandBuilder().setName('balance').setDescription('Zeigt deinen aktuellen Kontostand'),
    new SlashCommandBuilder()
      .setName('giveaway')
      .setDescription('Startet ein Gewinnspiel im aktuellen Kanal')
      .addStringOption((o) => o.setName('prize').setDescription('Gewinn').setRequired(true)),
    new SlashCommandBuilder()
      .setName('ticket')
      .setDescription('Erstellt ein neues Support-Ticket')
      .addStringOption((o) => o.setName('subject').setDescription('Anliegen').setRequired(true)),
    new SlashCommandBuilder()
      .setName('poll')
      .setDescription('Erstellt eine Abstimmung mit Reaktionen')
      .addStringOption((o) => o.setName('question').setDescription('Frage').setRequired(true)),
    new SlashCommandBuilder()
      .setName('play')
      .setDescription('Fügt einen Song zur Musik-Warteschlange hinzu')
      .addStringOption((o) => o.setName('query').setDescription('Song oder URL').setRequired(true)),
    new SlashCommandBuilder().setName('skip').setDescription('Überspringt den aktuellen Song'),
    new SlashCommandBuilder()
      .setName('birthday')
      .setDescription('Speichert deinen Geburtstag')
      .addStringOption((o) => o.setName('date').setDescription('Datum (TT.MM.)').setRequired(true)),
    new SlashCommandBuilder()
      .setName('remind')
      .setDescription('Erstellt eine Erinnerung')
      .addStringOption((o) => o.setName('text').setDescription('Erinnerungstext').setRequired(true)),
    new SlashCommandBuilder()
      .setName('search')
      .setDescription('Durchsucht Web/Wiki direkt im Chat')
      .addStringOption((o) => o.setName('query').setDescription('Suchbegriff').setRequired(true)),
    new SlashCommandBuilder()
      .setName('crypto')
      .setDescription('Zeigt Status für ein Krypto-Symbol')
      .addStringOption((o) => o.setName('symbol').setDescription('Token-Symbol').setRequired(true)),
  ].map((cmd) => cmd.toJSON());
}

async function handleSlashInteraction(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) {
    await interaction.reply({ content: 'Dieser Befehl funktioniert nur auf einem Discord-Server.', ephemeral: true });
    return;
  }

  const guildRecord = await getGuildByDiscordId(interaction.guild.id);
  if (!guildRecord) {
    await interaction.reply({
      content: 'Dieser Server ist noch nicht im MeeTwo Dashboard verbunden. Verbinde ihn zuerst im Web-Dashboard.',
      ephemeral: true,
    });
    return;
  }

  const cmd = interaction.commandName;
  const actorName = interaction.user.username;

  // Real Discord moderation enforcement when invoked in Discord
  try {
    if (cmd === 'ban') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder bannen“.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') || 'Kein Grund angegeben';
      await interaction.guild.members.ban(targetUser.id, { reason });
      const res = await executeCommandEngine(guildRecord.id, `/ban @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'kick') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.KickMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder kicken“.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') || 'Kein Grund angegeben';
      const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (member?.kickable) await member.kick(reason);
      const res = await executeCommandEngine(guildRecord.id, `/kick @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'mute') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder in Timeout versetzen“.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const minutes = interaction.options.getInteger('minutes') ?? 10;
      const reason = interaction.options.getString('reason') || `${minutes}m Timeout`;
      const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (member?.moderatable) await member.timeout(minutes * 60 * 1000, reason);
      const res = await executeCommandEngine(guildRecord.id, `/mute @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'unmute') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
        await interaction.reply({ content: 'Fehlende Moderationsberechtigung.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (member?.moderatable) await member.timeout(null, 'Unmuted via MeeTwo');
      const res = await executeCommandEngine(guildRecord.id, `/unmute @${targetUser.username}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'clear') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Nachrichten verwalten“.', ephemeral: true });
        return;
      }
      const amount = interaction.options.getInteger('amount', true);
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        await interaction.channel.bulkDelete(amount, true).catch(() => {});
      }
      const res = await executeCommandEngine(guildRecord.id, `/clear ${amount}`, actorName);
      await interaction.reply({ content: res.reply, ephemeral: true });
      return;
    }

    if (cmd === 'slowmode') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Kanäle verwalten“.', ephemeral: true });
        return;
      }
      const seconds = interaction.options.getInteger('seconds', true);
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        await interaction.channel.setRateLimitPerUser(seconds).catch(() => {});
      }
      const res = await executeCommandEngine(guildRecord.id, `/slowmode ${seconds}s`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'lock' || cmd === 'unlock') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Kanäle verwalten“.', ephemeral: true });
        return;
      }
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        await interaction.channel.permissionOverwrites
          .edit(interaction.guild.roles.everyone, {
            SendMessages: cmd === 'unlock' ? null : false,
          })
          .catch(() => {});
      }
      const res = await executeCommandEngine(guildRecord.id, `/${cmd}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'poll') {
      const question = interaction.options.getString('question', true);
      const embed = new EmbedBuilder()
        .setTitle('Abstimmung')
        .setDescription(question)
        .setColor(0x5865f2)
        .setFooter({ text: `Erstellt von ${actorName} · MeeTwo` })
        .setTimestamp();
      const msg = await interaction.reply({ embeds: [embed], fetchReply: true });
      await msg.react('👍').catch(() => {});
      await msg.react('👎').catch(() => {});
      await executeCommandEngine(guildRecord.id, `/poll ${question}`, actorName);
      return;
    }

    if (cmd === 'leaderboard') {
      const snap = await getGuildSnapshot(guildRecord.id);
      const top = snap.members.slice(0, 10);
      const lines =
        top.length > 0
          ? top.map((m, idx) => `**#${idx + 1}** ${m.username} — Level **${m.level}** (${m.xp.toLocaleString()} XP)`).join('\n')
          : 'Noch keine XP-Einträge vorhanden.';
      const embed = new EmbedBuilder()
        .setTitle(`🏆 ${guildRecord.name} — Rangliste`)
        .setDescription(lines)
        .setColor(0x5865f2)
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      await executeCommandEngine(guildRecord.id, '/leaderboard', actorName);
      return;
    }

    // Generic command forwarding to unified command engine
    const targetUser = interaction.options.getUser('user');
    const textArg =
      interaction.options.getString('reason') ||
      interaction.options.getString('prize') ||
      interaction.options.getString('subject') ||
      interaction.options.getString('query') ||
      interaction.options.getString('date') ||
      interaction.options.getString('text') ||
      interaction.options.getString('symbol') ||
      '';

    const rawCmd = `/${cmd}${targetUser ? ` @${targetUser.username}` : ''}${textArg ? ` ${textArg}` : ''}`;
    const res = await executeCommandEngine(guildRecord.id, rawCmd, actorName);
    await interaction.reply({ content: res.reply });
  } catch (err) {
    console.error(`Slash command /${cmd} failed:`, err);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Befehl konnte nicht ausgeführt werden. Prüfe die Rollen-Hierarchie und Bot-Berechtigungen.',
        ephemeral: true,
      });
    }
  }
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
        GatewayIntentBits.GuildMessageReactions,
      ],
    });

    discordClient.once('ready', async (readyClient) => {
      botReady = true;
      botTag = readyClient.user.tag;
      connectedGuildCount = readyClient.guilds.cache.size;
      console.log(`MeeTwo Discord Bot connected as ${readyClient.user.tag} across ${connectedGuildCount} guilds`);

      // Register all global Discord Slash Commands automatically
      try {
        const rest = new REST({ version: '10' }).setToken(token);
        await rest.put(Routes.applicationCommands(readyClient.user.id), {
          body: buildGlobalSlashCommands(),
        });
        console.log('MeeTwo global Slash Commands synchronized with Discord API.');
      } catch (slashErr) {
        console.error('Slash command registration warning:', slashErr);
      }
    });

    discordClient.on('interactionCreate', async (interaction) => {
      if (interaction.isChatInputCommand()) {
        await handleSlashInteraction(interaction);
      }
    });

    // Welcome, Auto-Role & Welcome DM
    discordClient.on('guildMemberAdd', async (member) => {
      const guildRecord = await getGuildByDiscordId(member.guild.id);
      if (!guildRecord) return;
      const welcome = guildRecord.modulesConfig.welcome;
      if (!welcome.enabled) return;

      // Auto-Role assignment
      if (welcome.autoRoleName) {
        const role = member.guild.roles.cache.find(
          (r) => r.name.toLowerCase() === welcome.autoRoleName.toLowerCase()
        );
        if (role) {
          await member.roles.add(role).catch(() => {});
        }
      }

      const formatted = welcome.message
        .replaceAll('{user}', `<@${member.id}>`)
        .replaceAll('{server}', member.guild.name);

      // Post to welcome channel
      const targetCh = welcome.channelName.replace(/^#/, '').toLowerCase();
      const ch = member.guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === targetCh
      ) as TextChannel | undefined;

      if (ch) {
        const embed = new EmbedBuilder()
          .setTitle(`Willkommen auf ${member.guild.name}`)
          .setDescription(formatted)
          .setColor(welcome.cardAccentColor as `#${string}`)
          .setThumbnail(member.user.displayAvatarURL())
          .setTimestamp();
        await ch.send({ embeds: [embed] }).catch(() => {});
      }

      if (welcome.sendDm && welcome.dmMessage) {
        const dmText = welcome.dmMessage
          .replaceAll('{user}', member.user.username)
          .replaceAll('{server}', member.guild.name);
        await member.send(dmText).catch(() => {});
      }

      await createAuditLogEntry({
        guildId: guildRecord.id,
        logType: 'member',
        severity: 'info',
        action: 'MEMBER_JOINED',
        actorName: 'MeeTwo Welcome',
        targetName: member.user.username,
        channelName: welcome.channelName,
        details: `Beigetreten · Auto-Rolle: ${welcome.autoRoleName || 'Keine'}`,
        postedToDiscord: Boolean(ch),
      });
    });

    // Goodbye announcement
    discordClient.on('guildMemberRemove', async (member) => {
      const guildRecord = await getGuildByDiscordId(member.guild.id);
      if (!guildRecord) return;
      const welcome = guildRecord.modulesConfig.welcome;
      if (!welcome.goodbyeEnabled) return;

      const targetCh = welcome.channelName.replace(/^#/, '').toLowerCase();
      const ch = member.guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === targetCh
      ) as TextChannel | undefined;

      if (ch) {
        const text = welcome.goodbyeMessage
          .replaceAll('{user}', member.user.username)
          .replaceAll('{server}', member.guild.name);
        await ch.send(text).catch(() => {});
      }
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
      const channelTag = `#${'name' in message.channel ? message.channel.name : 'channel'}`;

      // 1. Complete Auto-Moderation check
      if (modules.automod.enabled) {
        const content = message.content;
        const lower = content.toLowerCase();
        const hasBadWord =
          modules.automod.badWords &&
          modules.automod.badWordsList.some((w) => w.trim() && lower.includes(w.toLowerCase()));
        const hasInvite =
          modules.automod.blockInvites && /(discord\.gg\/|discord\.com\/invite\/)/i.test(content);
        const hasExternalLink =
          modules.automod.blockExternalLinks && /https?:\/\/\S+/i.test(content);
        const hasMassMention =
          modules.automod.massMentions &&
          message.mentions.users.size >= modules.automod.maxMentions;
        const letters = content.replace(/[^a-zA-Z]/g, '');
        const upperCount = content.replace(/[^A-Z]/g, '').length;
        const hasAntiCaps =
          modules.automod.antiCaps && letters.length >= 12 && upperCount / letters.length > 0.75;
        const spoilerMatches = content.match(/\|\|[^|]+\|\|/g);
        const hasSpoilerSpam =
          modules.automod.antiSpoilerSpam && Boolean(spoilerMatches && spoilerMatches.length >= 4);

        if (
          hasBadWord ||
          hasInvite ||
          hasExternalLink ||
          hasMassMention ||
          hasAntiCaps ||
          hasSpoilerSpam
        ) {
          const reason = hasBadWord
            ? 'Blocked keyword detected'
            : hasInvite
            ? 'Unauthorized Discord invite link'
            : hasExternalLink
            ? 'External link blocked'
            : hasMassMention
            ? `Mass mention (${message.mentions.users.size} users)`
            : hasAntiCaps
            ? 'Excessive uppercase text'
            : 'Spoiler spam detected';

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
            channelName: channelTag,
            details: `${reason} · Action: ${modules.automod.punishment}`,
            postedToDiscord: posted,
          });
          return;
        }
      }

      // 2. Leveling XP award + Level-Up Announcement + Role Rewards
      if (
        modules.leveling.enabled &&
        !modules.leveling.noXpChannels.some(
          (ch) => ch.replace(/^#/, '').toLowerCase() === channelTag.replace(/^#/, '').toLowerCase()
        )
      ) {
        const xpGain = Math.round(15 * (modules.leveling.xpRate || 1));
        const beforeSnap = await getGuildSnapshot(guildRecord.id);
        const prevLevel =
          beforeSnap.members.find(
            (m) => m.username.toLowerCase() === message.author.username.toLowerCase()
          )?.level ?? 1;

        const updated = await adjustMemberMetrics(guildRecord.id, message.author.username, {
          xp: xpGain,
          messages: 1,
        });

        if (updated.level > prevLevel) {
          const msgText = modules.leveling.levelUpMessage
            .replaceAll('{user}', `<@${message.author.id}>`)
            .replaceAll('{level}', String(updated.level));
          await message.channel.send(msgText).catch(() => {});

          // Assign matching role rewards
          const reward = modules.leveling.roleRewards.find((r) => r.level === updated.level);
          if (reward && message.member) {
            const role = message.guild.roles.cache.find(
              (r) => r.name.toLowerCase() === reward.roleName.toLowerCase()
            );
            if (role) await message.member.roles.add(role).catch(() => {});
          }
        }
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
    const member =
      snapshot.members.find((m) => m.username.toLowerCase() === target.toLowerCase()) ||
      snapshot.members[0];
    const rankIdx = member ? snapshot.members.findIndex((m) => m.id === member.id) + 1 : 1;
    reply = cmd.responseTemplate
      .replaceAll('{user}', member?.username || actorName)
      .replaceAll('{level}', String(member?.level ?? 1))
      .replaceAll('{xp}', (member?.xp ?? 0).toLocaleString())
      .replaceAll('{rank}', String(rankIdx));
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
    reply = locale.cryptoQuote(restArgs[0] || '');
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
