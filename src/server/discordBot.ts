import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type GuildMember,
  type TextChannel,
} from 'discord.js';
import {
  adjustMemberMetrics,
  createAuditLogEntry,
  createScheduledTask,
  getGuildByDiscordId,
  getGuildSnapshot,
  listMemberWarnings,
  recordMemberWarning,
  recordModerationAction,
  saveMemberBirthday,
  updateGuildCommand,
  updateGuildSettings,
} from '../db/repository.ts';
import type { DiscordLiveResources, RuntimeStatus } from '../types/meetwo.ts';
import { ensurePluginsRegistered, pluginRegistry } from '../plugins/index.ts';
import {
  checkBotPermission,
  checkMemberHierarchy,
  getMinimalBotInviteUrl,
  getMinimalBotPermissionsString,
} from '../plugins/core/permissions.ts';
import { buildDiscordEmbedFromTemplate, resolvePlaceholders } from '../plugins/core/placeholders.ts';
import { startBackgroundScheduler, stopBackgroundScheduler } from '../plugins/core/scheduler.ts';
import type { MeeTwoDiscordEvent, PluginGuildContext } from '../plugins/core/types.ts';
import { createAndPostGiveaway, rerollGiveaway } from '../plugins/giveaways/index.ts';
import { createAndPostPoll } from '../plugins/polls/index.ts';
import {
  claimDailyReward,
  executeWorkReward,
  getMemberInventorySummary,
  purchaseShopItem,
  transferCurrency,
} from '../plugins/economy/index.ts';
import { createPrivateTicketChannel, publishTicketPanel } from '../plugins/tickets/index.ts';
import { cacheGuildInvites, publishCustomEmbed } from '../plugins/utilities/index.ts';
import { applyGuildPersonalization } from '../plugins/personalization/index.ts';
import { checkCommandCooldown, syncCustomGuildSlashCommands } from '../plugins/custom-commands/index.ts';
import { getGuildPlaybackState, memberHasDjPermission } from '../plugins/music/index.ts';
import { generateAiAssistantReply } from '../plugins/ai/index.ts';
import { publishReactionRoleMenu } from '../plugins/reaction-roles/index.ts';
import { getBotLocale } from './botLocalization.ts';

let discordClient: Client | null = null;
let botReady = false;
let botTag: string | null = null;
let connectedGuildCount = 0;

ensurePluginsRegistered();

export function getBotInviteUrl(): string | null {
  return getMinimalBotInviteUrl();
}

export function getBotRuntimeStatus(): RuntimeStatus {
  const shardCount = discordClient?.shard?.count ?? 1;
  const shardIds = discordClient?.shard?.ids ?? [0];
  return {
    tokenConfigured: Boolean(process.env.DISCORD_BOT_TOKEN),
    connected: botReady,
    botTag,
    connectedGuildCount,
    discordOAuthConfigured: Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET),
    botInviteUrl: getMinimalBotInviteUrl(),
    botPermissionsBitfield: getMinimalBotPermissionsString(),
    shardingActive: Boolean(discordClient?.shard && shardCount > 1),
    shardCount,
    shardIds,
    supportedLanguages: 8,
    registeredPlugins: pluginRegistry.getAll().length,
  };
}

export async function applyPersonalizationForGuild(discordGuildId: string, guildId: number) {
  const snapshot = await getGuildSnapshot(guildId);
  if (!snapshot.guild) {
    return { appliedNickname: false, appliedPresence: false, note: 'Server nicht gefunden.' };
  }
  return applyGuildPersonalization(discordClient, discordGuildId, snapshot.guild.modulesConfig.personalizer);
}

export async function syncGuildCustomSlashCommands(guildId: number) {
  const snapshot = await getGuildSnapshot(guildId);
  if (!snapshot.guild) {
    return { ok: false, syncedCount: 0, message: 'Server nicht gefunden.' };
  }
  const custom = snapshot.commands.filter((c) => c.isCustom);
  return syncCustomGuildSlashCommands({
    discordGuildId: snapshot.guild.discordGuildId,
    customCommands: custom.map((c) => ({
      name: c.name,
      description: c.description,
      enabled: c.enabled,
    })),
  });
}

export async function fetchLiveDiscordResources(guildId: number): Promise<DiscordLiveResources> {
  const snapshot = await getGuildSnapshot(guildId);
  const dbChannels = snapshot.channels.map((ch) => ({
    id: ch.discordChannelId || `db-ch-${ch.id}`,
    name: ch.name,
    type: ch.type,
    categoryName: ch.categoryName,
  }));
  const dbRoles = snapshot.roles.map((r) => ({
    id: r.discordRoleId || `db-role-${r.id}`,
    name: r.name,
    color: r.color,
    position: r.position,
    managed: false,
  }));

  if (
    !discordClient ||
    !botReady ||
    !snapshot.guild ||
    !/^\d{17,20}$/.test(snapshot.guild.discordGuildId)
  ) {
    return { connected: false, channels: dbChannels, roles: dbRoles };
  }

  try {
    const guild = await discordClient.guilds.fetch(snapshot.guild.discordGuildId);
    const [channelsColl, rolesColl] = await Promise.all([guild.channels.fetch(), guild.roles.fetch()]);

    const categoryNames = new Map<string, string>();
    for (const ch of channelsColl.values()) {
      if (ch && ch.type === ChannelType.GuildCategory) {
        categoryNames.set(ch.id, ch.name);
      }
    }

    const channels = Array.from(channelsColl.values())
      .filter((ch): ch is NonNullable<typeof ch> => Boolean(ch))
      .map((ch) => ({
        id: ch.id,
        name: ch.name,
        type:
          ch.type === ChannelType.GuildVoice
            ? 'voice'
            : ch.type === ChannelType.GuildCategory
            ? 'category'
            : ch.type === ChannelType.GuildAnnouncement
            ? 'announcement'
            : ch.type === ChannelType.GuildForum
            ? 'forum'
            : 'text',
        categoryName: 'parentId' in ch && ch.parentId ? categoryNames.get(ch.parentId) ?? null : null,
      }));

    const roles = Array.from(rolesColl.values())
      .filter((r) => r.name !== '@everyone')
      .sort((a, b) => b.position - a.position)
      .map((r) => ({
        id: r.id,
        name: r.name,
        color: r.hexColor,
        position: r.position,
        managed: r.managed,
      }));

    return { connected: true, channels, roles };
  } catch {
    return { connected: false, channels: dbChannels, roles: dbRoles };
  }
}

export async function runPluginTestAction(
  guildId: number,
  pluginId: string,
  actorName: string
): Promise<{ ok: boolean; postedToDiscord: boolean; message: string }> {
  const snapshot = await getGuildSnapshot(guildId);
  if (!snapshot.guild) {
    return { ok: false, postedToDiscord: false, message: 'Server nicht gefunden.' };
  }
  const guildRecord = snapshot.guild;
  const modules = guildRecord.modulesConfig;
  const discordGuild =
    discordClient && botReady && /^\d{17,20}$/.test(guildRecord.discordGuildId)
      ? await discordClient.guilds.fetch(guildRecord.discordGuildId).catch(() => null)
      : null;

  const findTextCh = (name?: string) => {
    if (!discordGuild || !name) return null;
    const clean = name.replace(/^#/, '').trim().toLowerCase();
    const ch = discordGuild.channels.cache.find(
      (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === clean
    );
    return ch && ch.isTextBased() ? ch : null;
  };

  if (pluginId === 'welcome') {
    const ch = findTextCh(modules.welcome.channelName);
    if (discordGuild && ch) {
      const ctx = {
        user: actorName,
        username: actorName,
        server: discordGuild.name,
        membercount: discordGuild.memberCount,
        channel: `#${ch.name}`,
      };
      const text = resolvePlaceholders(modules.welcome.message, ctx);
      const embed = modules.welcome.embed?.enabled
        ? buildDiscordEmbedFromTemplate(modules.welcome.embed, ctx)
        : new EmbedBuilder()
            .setTitle(`Test · Willkommen auf ${discordGuild.name}`)
            .setDescription(text)
            .setColor((modules.welcome.cardAccentColor || '#5865F2') as `#${string}`)
            .setTimestamp();
      await ch.send({ content: `[Test durch ${actorName}]`, embeds: [embed] });
      return {
        ok: true,
        postedToDiscord: true,
        message: `Test-Willkommensnachricht erfolgreich in #${ch.name} gesendet.`,
      };
    }
    return {
      ok: true,
      postedToDiscord: false,
      message: 'Konfiguration gültig (Bot ist offline oder Kanal nicht auf Discord gefunden).',
    };
  }

  if (pluginId === 'reactionRoles') {
    const firstMenu = modules.reactionRoles.menus[0];
    if (discordGuild && firstMenu) {
      const msgId = await publishReactionRoleMenu(discordGuild, firstMenu);
      return {
        ok: Boolean(msgId),
        postedToDiscord: Boolean(msgId),
        message: msgId
          ? `Reaction-Role-Menü „${firstMenu.title}“ in ${firstMenu.channelName} veröffentlicht.`
          : `Kanal ${firstMenu.channelName} nicht gefunden oder fehlende Sendeberechtigung.`,
      };
    }
    return {
      ok: true,
      postedToDiscord: false,
      message: 'Reaction-Role-Menü geprüft. Verbinde den Bot mit Discord, um Panels direkt zu posten.',
    };
  }

  if (pluginId === 'ticketing') {
    const ch = findTextCh(modules.ticketing.panelChannelName || '#support');
    if (discordGuild && ch) {
      const res = await publishTicketPanel(discordGuild, ch, modules.ticketing);
      return { ok: res.ok, postedToDiscord: res.ok, message: res.message };
    }
    return {
      ok: true,
      postedToDiscord: false,
      message: 'Ticket-Panel bereit. Sobald der Kanal auf Discord existiert, kann das Panel dort gepostet werden.',
    };
  }

  if (pluginId === 'personalizer') {
    const res = await applyGuildPersonalization(discordClient, guildRecord.discordGuildId, modules.personalizer);
    return {
      ok: true,
      postedToDiscord: res.appliedNickname || res.appliedPresence,
      message: res.note,
    };
  }

  if (pluginId === 'utilities') {
    const latestEmbed = modules.utilities.embeds[0];
    if (discordGuild && latestEmbed) {
      const res = await publishCustomEmbed({
        guild: discordGuild,
        channelName: latestEmbed.channelName,
        template: {
          enabled: true,
          title: latestEmbed.title,
          description: latestEmbed.description,
          color: latestEmbed.color,
          footer: latestEmbed.footer,
          thumbnailUrl: latestEmbed.thumbnailUrl,
          imageUrl: latestEmbed.imageUrl,
          fields: latestEmbed.fields,
          includeTimestamp: true,
        },
      });
      return { ok: res.ok, postedToDiscord: res.ok, message: res.message };
    }
  }

  // Generic mod-log test notification for all other plugins
  const posted = await postModLogToDiscord(guildRecord.discordGuildId, guildRecord.modLogChannel, {
    title: `Plugin-Test: ${pluginId}`,
    action: `PLUGIN_TEST_${pluginId.toUpperCase()}`,
    actor: actorName,
    details: `Funktionstest für Plugin „${pluginId}“ erfolgreich ausgeführt.`,
    severity: 'info',
  });

  await createAuditLogEntry({
    guildId,
    logType: 'system',
    severity: 'info',
    action: `PLUGIN_TEST_${pluginId.toUpperCase()}`,
    actorName,
    channelName: guildRecord.modLogChannel,
    details: `Plugin-Test (${pluginId}) ausgeführt.`,
    postedToDiscord: posted,
  });

  return {
    ok: true,
    postedToDiscord: posted,
    message: posted
      ? `Test-Event für „${pluginId}“ erfolgreich im Discord-Kanal ${guildRecord.modLogChannel} protokolliert.`
      : `Test für „${pluginId}“ im Audit-Protokoll gespeichert (Discord-Bot aktuell nicht mit diesem Server verbunden).`,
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
      .setName('unban')
      .setDescription('Hebt den Bann einer Discord User-ID auf')
      .addStringOption((o) => o.setName('userid').setDescription('Discord User-ID').setRequired(true))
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
        o.setName('minutes').setDescription('Dauer in Minuten (Standard: 10)').setMinValue(1).setMaxValue(40320)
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
      .setDescription('Zeigt die Verwarnungshistorie eines Mitglieds')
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
    new SlashCommandBuilder().setName('daily').setDescription('Sammelt die tägliche Server-Währung ein (24h Cooldown)'),
    new SlashCommandBuilder().setName('work').setDescription('Verdient Server-Währung durch Arbeit (1h Cooldown)'),
    new SlashCommandBuilder().setName('balance').setDescription('Zeigt deinen aktuellen Kontostand'),
    new SlashCommandBuilder()
      .setName('pay')
      .setDescription('Überweist Server-Währung an ein anderes Mitglied')
      .addUserOption((o) => o.setName('user').setDescription('Empfänger').setRequired(true))
      .addIntegerOption((o) => o.setName('amount').setDescription('Betrag').setMinValue(1).setRequired(true)),
    new SlashCommandBuilder().setName('shop').setDescription('Zeigt den Server-Shop mit verfügbaren Rollen & Items'),
    new SlashCommandBuilder()
      .setName('buy')
      .setDescription('Kauft einen Artikel aus dem Server-Shop')
      .addStringOption((o) => o.setName('item').setDescription('Artikelname oder ID').setRequired(true)),
    new SlashCommandBuilder().setName('inventory').setDescription('Zeigt deine gekauften Shop-Artikel'),
    new SlashCommandBuilder()
      .setName('giveaway')
      .setDescription('Startet ein interaktives Gewinnspiel mit Teilnehmen-Button')
      .addStringOption((o) => o.setName('prize').setDescription('Gewinn').setRequired(true))
      .addIntegerOption((o) => o.setName('minutes').setDescription('Dauer in Minuten (Standard: 60)').setMinValue(1).setMaxValue(43200))
      .addIntegerOption((o) => o.setName('winners').setDescription('Anzahl Gewinner (Standard: 1)').setMinValue(1).setMaxValue(20))
      .addRoleOption((o) => o.setName('role').setDescription('Optional: Erforderliche Rolle')),
    new SlashCommandBuilder()
      .setName('reroll')
      .setDescription('Lost einen neuen Gewinner für ein Gewinnspiel aus')
      .addIntegerOption((o) => o.setName('id').setDescription('Gewinnspiel-ID').setRequired(true)),
    new SlashCommandBuilder()
      .setName('ticket')
      .setDescription('Eröffnet einen privaten Support-Ticket-Kanal')
      .addStringOption((o) => o.setName('subject').setDescription('Anliegen').setRequired(true)),
    new SlashCommandBuilder()
      .setName('poll')
      .setDescription('Erstellt eine interaktive Abstimmung mit Live-Balken')
      .addStringOption((o) => o.setName('question').setDescription('Frage').setRequired(true))
      .addStringOption((o) =>
        o.setName('options').setDescription('Antworten getrennt durch | (Standard: Ja | Nein)')
      )
      .addIntegerOption((o) => o.setName('minutes').setDescription('Laufzeit in Minuten (optional)').setMinValue(1).setMaxValue(10080))
      .addBooleanOption((o) => o.setName('multi').setDescription('Mehrfachauswahl erlauben')),
    new SlashCommandBuilder()
      .setName('play')
      .setDescription('Fügt einen Song zur Musik-Warteschlange hinzu')
      .addStringOption((o) => o.setName('query').setDescription('Song oder URL').setRequired(true)),
    new SlashCommandBuilder().setName('pause').setDescription('Pausiert die Musik-Wiedergabe'),
    new SlashCommandBuilder().setName('resume').setDescription('Setzt die Musik-Wiedergabe fort'),
    new SlashCommandBuilder().setName('skip').setDescription('Überspringt den aktuellen Song'),
    new SlashCommandBuilder().setName('stop').setDescription('Stoppt die Musik und leert die Queue'),
    new SlashCommandBuilder().setName('queue').setDescription('Zeigt die aktuelle Musik-Warteschlange'),
    new SlashCommandBuilder()
      .setName('birthday')
      .setDescription('Speichert deinen Geburtstag (TT.MM.)')
      .addStringOption((o) => o.setName('date').setDescription('Datum z.B. 14.05.').setRequired(true)),
    new SlashCommandBuilder()
      .setName('remind')
      .setDescription('Erstellt eine persistente Erinnerung')
      .addIntegerOption((o) => o.setName('minutes').setDescription('In wie vielen Minuten?').setMinValue(1).setMaxValue(43200).setRequired(true))
      .addStringOption((o) => o.setName('text').setDescription('Erinnerungstext').setRequired(true)),
    new SlashCommandBuilder().setName('serverinfo').setDescription('Zeigt detaillierte Server-Statistiken'),
    new SlashCommandBuilder()
      .setName('userinfo')
      .setDescription('Zeigt Profil- & Rolleninfos eines Mitglieds')
      .addUserOption((o) => o.setName('user').setDescription('Mitglied')),
    new SlashCommandBuilder().setName('botinfo').setDescription('Zeigt MeeTwo System-, Shard- und Plugin-Status'),
    new SlashCommandBuilder()
      .setName('ai')
      .setDescription('Stellt eine Frage an den optionalen MeeTwo Assistenten')
      .addStringOption((o) => o.setName('prompt').setDescription('Deine Frage').setRequired(true)),
  ].map((cmd) => cmd.toJSON());
}

function createGuildPluginContext(
  client: Client,
  guildRecord: NonNullable<Awaited<ReturnType<typeof getGuildByDiscordId>>>
): PluginGuildContext {
  const ctx: PluginGuildContext = {
    client,
    guildRecord: {
      id: guildRecord.id,
      discordGuildId: guildRecord.discordGuildId,
      name: guildRecord.name,
      prefix: guildRecord.prefix,
      language: guildRecord.language,
      modLogChannel: guildRecord.modLogChannel,
      welcomeChannel: guildRecord.welcomeChannel,
      modulesConfig: guildRecord.modulesConfig,
    },
    emitPluginEvent: async (event: MeeTwoDiscordEvent) => {
      await pluginRegistry.dispatchEvent(event, ctx);
    },
    postModLog: async (payload) => postModLogToDiscord(guildRecord.discordGuildId, guildRecord.modLogChannel, payload),
  };
  return ctx;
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
  const actorMember = (interaction.member as GuildMember | null) ?? null;
  const botMember = interaction.guild.members.me;
  const modules = guildRecord.modulesConfig;

  try {
    // 1. Moderation Commands with real Permission & Role-Hierarchy Enforcement
    if (cmd === 'ban') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder bannen“.', ephemeral: true });
        return;
      }
      const botCheck = checkBotPermission(interaction.guild, PermissionsBitField.Flags.BanMembers, 'BanMembers');
      if (!botCheck.allowed) {
        await interaction.reply({ content: botCheck.reason, ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') || 'Kein Grund angegeben';
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (targetMember) {
        const hierarchy = checkMemberHierarchy(actorMember, botMember, targetMember);
        if (!hierarchy.allowed) {
          await interaction.reply({ content: hierarchy.reason, ephemeral: true });
          return;
        }
      }
      await interaction.guild.members.ban(targetUser.id, { reason });
      await recordModerationAction({
        guildId: guildRecord.id,
        action: 'ban',
        targetDiscordId: targetUser.id,
        targetName: targetUser.username,
        moderatorDiscordId: interaction.user.id,
        moderatorName: actorName,
        reason,
      });
      const res = await executeCommandEngine(guildRecord.id, `/ban @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'unban') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder bannen“.', ephemeral: true });
        return;
      }
      const botCheck = checkBotPermission(interaction.guild, PermissionsBitField.Flags.BanMembers, 'BanMembers');
      if (!botCheck.allowed) {
        await interaction.reply({ content: botCheck.reason, ephemeral: true });
        return;
      }
      const userId = interaction.options.getString('userid', true).trim();
      const reason = interaction.options.getString('reason') || 'Entbannt durch Moderator';
      if (!/^\d{17,20}$/.test(userId)) {
        await interaction.reply({ content: 'Bitte gib eine gültige Discord User-ID an.', ephemeral: true });
        return;
      }
      await interaction.guild.members.unban(userId, reason);
      await recordModerationAction({
        guildId: guildRecord.id,
        action: 'unban',
        targetDiscordId: userId,
        targetName: userId,
        moderatorDiscordId: interaction.user.id,
        moderatorName: actorName,
        reason,
      });
      const res = await executeCommandEngine(guildRecord.id, `/unban ${userId} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'kick') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.KickMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder kicken“.', ephemeral: true });
        return;
      }
      const botCheck = checkBotPermission(interaction.guild, PermissionsBitField.Flags.KickMembers, 'KickMembers');
      if (!botCheck.allowed) {
        await interaction.reply({ content: botCheck.reason, ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') || 'Kein Grund angegeben';
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) {
        await interaction.reply({ content: 'Mitglied befindet sich nicht auf diesem Server.', ephemeral: true });
        return;
      }
      const hierarchy = checkMemberHierarchy(actorMember, botMember, targetMember);
      if (!hierarchy.allowed) {
        await interaction.reply({ content: hierarchy.reason, ephemeral: true });
        return;
      }
      await targetMember.kick(reason);
      await recordModerationAction({
        guildId: guildRecord.id,
        action: 'kick',
        targetDiscordId: targetUser.id,
        targetName: targetUser.username,
        moderatorDiscordId: interaction.user.id,
        moderatorName: actorName,
        reason,
      });
      const res = await executeCommandEngine(guildRecord.id, `/kick @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'mute') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
        await interaction.reply({ content: 'Du benötigst die Berechtigung „Mitglieder in Timeout versetzen“.', ephemeral: true });
        return;
      }
      const botCheck = checkBotPermission(interaction.guild, PermissionsBitField.Flags.ModerateMembers, 'ModerateMembers');
      if (!botCheck.allowed) {
        await interaction.reply({ content: botCheck.reason, ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const minutes = interaction.options.getInteger('minutes') ?? 10;
      const reason = interaction.options.getString('reason') || `${minutes}m Timeout`;
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) {
        await interaction.reply({ content: 'Mitglied nicht auf dem Server gefunden.', ephemeral: true });
        return;
      }
      const hierarchy = checkMemberHierarchy(actorMember, botMember, targetMember);
      if (!hierarchy.allowed) {
        await interaction.reply({ content: hierarchy.reason, ephemeral: true });
        return;
      }
      await targetMember.timeout(minutes * 60 * 1000, reason);
      await recordModerationAction({
        guildId: guildRecord.id,
        action: 'timeout',
        targetDiscordId: targetUser.id,
        targetName: targetUser.username,
        moderatorDiscordId: interaction.user.id,
        moderatorName: actorName,
        reason,
        durationSeconds: minutes * 60,
      });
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
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (targetMember?.moderatable) {
        await targetMember.timeout(null, 'Unmuted via MeeTwo');
      }
      const res = await executeCommandEngine(guildRecord.id, `/unmute @${targetUser.username}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'warn') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
        await interaction.reply({ content: 'Fehlende Moderationsberechtigung.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') || 'Regelverstoß';
      await recordMemberWarning({
        guildId: guildRecord.id,
        discordUserId: targetUser.id,
        username: targetUser.username,
        moderatorId: interaction.user.id,
        moderatorName: actorName,
        reason,
      });
      await recordModerationAction({
        guildId: guildRecord.id,
        action: 'warn',
        targetDiscordId: targetUser.id,
        targetName: targetUser.username,
        moderatorDiscordId: interaction.user.id,
        moderatorName: actorName,
        reason,
      });
      const res = await executeCommandEngine(guildRecord.id, `/warn @${targetUser.username} ${reason}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'infractions') {
      const targetUser = interaction.options.getUser('user', true);
      const warnings = await listMemberWarnings(guildRecord.id, targetUser.id);
      const embed = new EmbedBuilder()
        .setTitle(`⚠️ Verwarnungshistorie: ${targetUser.username}`)
        .setColor(warnings.length > 0 ? 0xf59e0b : 0x22c55e)
        .setDescription(
          warnings.length > 0
            ? warnings
                .slice(0, 10)
                .map(
                  (w, idx) =>
                    `**#${idx + 1}** (${new Date(w.createdAt).toLocaleDateString('de-DE')}) — *${w.reason}* (Mod: ${w.moderatorName})`
                )
                .join('\n')
            : 'Keine Verwarnungen vorhanden.'
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }

    if (cmd === 'clear') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
        await interaction.reply({ content: 'Du benötigst „Nachrichten verwalten“.', ephemeral: true });
        return;
      }
      const amount = interaction.options.getInteger('amount', true);
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        const botCheck = checkBotPermission(
          interaction.guild,
          PermissionsBitField.Flags.ManageMessages,
          'ManageMessages',
          interaction.channel
        );
        if (!botCheck.allowed) {
          await interaction.reply({ content: botCheck.reason, ephemeral: true });
          return;
        }
        const deleted = await interaction.channel.bulkDelete(amount, true);
        const res = await executeCommandEngine(guildRecord.id, `/clear ${deleted.size}`, actorName);
        await interaction.reply({ content: res.reply, ephemeral: true });
        return;
      }
    }

    if (cmd === 'slowmode') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) {
        await interaction.reply({ content: 'Du benötigst „Kanäle verwalten“.', ephemeral: true });
        return;
      }
      const seconds = interaction.options.getInteger('seconds', true);
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        await interaction.channel.setRateLimitPerUser(seconds);
      }
      const res = await executeCommandEngine(guildRecord.id, `/slowmode ${seconds}s`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    if (cmd === 'lock' || cmd === 'unlock') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) {
        await interaction.reply({ content: 'Du benötigst „Kanäle verwalten“.', ephemeral: true });
        return;
      }
      if (interaction.channel && interaction.channel.type === ChannelType.GuildText) {
        await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
          SendMessages: cmd === 'unlock' ? null : false,
        });
      }
      const res = await executeCommandEngine(guildRecord.id, `/${cmd}`, actorName);
      await interaction.reply({ content: res.reply });
      return;
    }

    // 2. Economy Commands (real cooldowns, transfers, shop, inventory)
    if (cmd === 'daily') {
      const res = await claimDailyReward(guildRecord.id, interaction.user.id, actorName, modules.economy);
      await interaction.reply({ content: res.message, ephemeral: !res.ok });
      return;
    }

    if (cmd === 'work') {
      const res = await executeWorkReward(guildRecord.id, interaction.user.id, actorName, modules.economy);
      await interaction.reply({ content: res.message, ephemeral: !res.ok });
      return;
    }

    if (cmd === 'pay') {
      const targetUser = interaction.options.getUser('user', true);
      const amount = interaction.options.getInteger('amount', true);
      const res = await transferCurrency(
        guildRecord.id,
        { id: interaction.user.id, username: actorName },
        { id: targetUser.id, username: targetUser.username },
        amount,
        modules.economy
      );
      await interaction.reply({ content: res.message, ephemeral: !res.ok });
      return;
    }

    if (cmd === 'shop') {
      const items = modules.economy.shopItems;
      const embed = new EmbedBuilder()
        .setTitle(`🛍️ ${guildRecord.name} — Server-Shop`)
        .setColor(0xf59e0b)
        .setDescription(
          items.length > 0
            ? items
                .map(
                  (it) =>
                    `**${it.name}** — ${modules.economy.currencySymbol} **${it.price} ${modules.economy.currencyName}**\n*${it.description}*${
                      it.roleGrant ? ` · Rolle: \`@${it.roleGrant}\`` : ''
                    }`
                )
                .join('\n\n')
            : 'Der Shop enthält noch keine Artikel.'
        )
        .setFooter({ text: 'Nutze /buy <Artikelname>, um etwas zu kaufen.' });
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (cmd === 'buy') {
      if (!actorMember) {
        await interaction.reply({ content: 'Mitgliedsprofil nicht geladen.', ephemeral: true });
        return;
      }
      const itemName = interaction.options.getString('item', true);
      const res = await purchaseShopItem({
        guild: interaction.guild,
        guildDbId: guildRecord.id,
        member: actorMember,
        itemQuery: itemName,
        cfg: modules.economy,
      });
      await interaction.reply({ content: res.message, ephemeral: !res.ok });
      return;
    }

    if (cmd === 'inventory') {
      const inv = await getMemberInventorySummary(guildRecord.id, interaction.user.id);
      const text =
        inv.length > 0
          ? inv.map((i) => `• **${i.itemName}** × ${i.quantity}`).join('\n')
          : 'Dein Inventar ist noch leer. Schau im `/shop` vorbei!';
      await interaction.reply({ content: `🎒 **Dein Inventar:**\n${text}`, ephemeral: true });
      return;
    }

    // 3. Giveaways, Polls, Tickets (real interactive buttons & private channels)
    if (cmd === 'giveaway') {
      if (!interaction.channel || !interaction.channel.isTextBased() || interaction.channel.isDMBased()) {
        await interaction.reply({ content: 'Dieser Kanal unterstützt keine Giveaways.', ephemeral: true });
        return;
      }
      const prize = interaction.options.getString('prize', true);
      const minutes = interaction.options.getInteger('minutes') ?? 60;
      const winners = interaction.options.getInteger('winners') ?? 1;
      const reqRole = interaction.options.getRole('role');
      const res = await createAndPostGiveaway({
        guild: interaction.guild,
        guildDbId: guildRecord.id,
        channel: interaction.channel,
        prize,
        winnersCount: winners,
        durationMinutes: minutes,
        requiredRoleName: reqRole?.name ?? null,
        createdBy: actorName,
      });
      await interaction.reply({ content: res.message ?? 'Erledigt.', ephemeral: true });
      return;
    }

    if (cmd === 'reroll') {
      const gwId = interaction.options.getInteger('id', true);
      const res = await rerollGiveaway(interaction.guild, gwId);
      await interaction.reply({ content: res.message, ephemeral: !res.ok });
      return;
    }

    if (cmd === 'poll') {
      if (!interaction.channel || !interaction.channel.isTextBased() || interaction.channel.isDMBased()) {
        await interaction.reply({ content: 'Dieser Kanal unterstützt keine Umfragen.', ephemeral: true });
        return;
      }
      const question = interaction.options.getString('question', true);
      const rawOptions = interaction.options.getString('options') || 'Ja | Nein';
      const options = rawOptions.split('|').map((s) => s.trim()).filter(Boolean);
      const durationMinutes =
        interaction.options.getInteger('minutes') ?? modules.polls?.defaultDurationMinutes ?? 60;
      const multiSelect = interaction.options.getBoolean('multi') ?? modules.polls?.allowMultiSelect ?? false;

      const res = await createAndPostPoll({
        guild: interaction.guild,
        guildDbId: guildRecord.id,
        channel: interaction.channel,
        question,
        options,
        multiSelect,
        durationMinutes,
        allowedRoleName: modules.polls?.allowedRoleName || undefined,
        createdBy: actorName,
      });
      await interaction.reply({ content: res.message, ephemeral: true });
      return;
    }

    if (cmd === 'ticket') {
      if (!actorMember) {
        await interaction.reply({ content: 'Mitgliedsprofil nicht verfügbar.', ephemeral: true });
        return;
      }
      await interaction.deferReply({ ephemeral: true });
      const subject = interaction.options.getString('subject', true);
      const res = await createPrivateTicketChannel({
        guild: interaction.guild,
        guildDbId: guildRecord.id,
        member: actorMember,
        subject,
        cfg: modules.ticketing,
      });
      await interaction.editReply({ content: res.message });
      return;
    }

    // 4. Music Controls with DJ-role guard
    if (['pause', 'resume', 'stop', 'queue'].includes(cmd)) {
      if (!modules.music.enabled) {
        await interaction.reply({ content: 'Das Musik-Plugin ist deaktiviert.', ephemeral: true });
        return;
      }
      if (cmd !== 'queue' && !memberHasDjPermission(actorMember, modules.music)) {
        await interaction.reply({
          content: `Nur Mitglieder mit der DJ-Rolle \`@${modules.music.djRoleName}\` können die Wiedergabe steuern.`,
          ephemeral: true,
        });
        return;
      }
      const state = getGuildPlaybackState(guildRecord.id, modules.music.defaultVolume);
      if (cmd === 'pause') {
        state.paused = true;
        await interaction.reply({ content: `⏸️ Wiedergabe pausiert durch **${actorName}**.` });
        return;
      }
      if (cmd === 'resume') {
        state.paused = false;
        await interaction.reply({ content: `▶️ Wiedergabe fortgesetzt durch **${actorName}**.` });
        return;
      }
      if (cmd === 'stop') {
        state.paused = false;
        await updateGuildSettings(guildRecord.id, {
          modulesConfig: { ...modules, music: { ...modules.music, queue: [] } },
        });
        await interaction.reply({ content: `⏹️ Wiedergabe gestoppt und Warteschlange geleert.` });
        return;
      }
      const q = modules.music.queue;
      await interaction.reply({
        content:
          q.length > 0
            ? `🎵 **Aktuelle Queue (${q.length}):**\n${q
                .slice(0, 10)
                .map((t, i) => `**${i + 1}.** ${t.title} *(von ${t.requestedBy})*`)
                .join('\n')}`
            : '🎵 Die Warteschlange ist aktuell leer. Nutze `/play <Song>`.',
      });
      return;
    }

    // 5. Birthdays, Reminders, Info & AI Commands
    if (cmd === 'birthday') {
      const dateStr = interaction.options.getString('date', true).trim();
      const match = dateStr.match(/^(\d{1,2})\.(\d{1,2})\.?$/);
      if (!match) {
        await interaction.reply({ content: 'Bitte nutze das Format `TT.MM.` (z.B. `14.05.`).', ephemeral: true });
        return;
      }
      const day = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      if (day < 1 || day > 31 || month < 1 || month > 12) {
        await interaction.reply({ content: 'Ungültiges Datum.', ephemeral: true });
        return;
      }
      await saveMemberBirthday({
        guildId: guildRecord.id,
        discordUserId: interaction.user.id,
        username: actorName,
        birthDay: day,
        birthMonth: month,
      });
      await interaction.reply({
        content: `🎂 Dein Geburtstag (**${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.**) wurde gespeichert!`,
        ephemeral: true,
      });
      return;
    }

    if (cmd === 'remind') {
      const minutes = interaction.options.getInteger('minutes', true);
      const text = interaction.options.getString('text', true);
      const runAt = new Date(Date.now() + minutes * 60_000);
      await createScheduledTask({
        guildId: guildRecord.id,
        taskType: 'reminder',
        payload: {
          channelId: interaction.channelId,
          userId: interaction.user.id,
          text: text.slice(0, 500),
        },
        runAt,
      });
      await interaction.reply({
        content: `⏰ Erinnerung gespeichert! Ich erinnere dich <t:${Math.floor(runAt.getTime() / 1000)}:R> an: *${text}*`,
        ephemeral: true,
      });
      return;
    }

    if (cmd === 'serverinfo') {
      const g = interaction.guild;
      const embed = new EmbedBuilder()
        .setTitle(`📊 Server-Infos: ${g.name}`)
        .setThumbnail(g.iconURL() ?? null)
        .setColor(0x6366f1)
        .addFields(
          { name: 'Mitglieder', value: String(g.memberCount), inline: true },
          { name: 'Rollen', value: String(g.roles.cache.size), inline: true },
          { name: 'Kanäle', value: String(g.channels.cache.size), inline: true },
          { name: 'Boosts', value: String(g.premiumSubscriptionCount ?? 0), inline: true },
          { name: 'Erstellt am', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (cmd === 'userinfo') {
      const targetUser = interaction.options.getUser('user') ?? interaction.user;
      const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      const roles =
        member?.roles.cache
          .filter((r) => r.name !== '@everyone')
          .map((r) => `<@&${r.id}>`)
          .slice(0, 12)
          .join(', ') || 'Keine';
      const embed = new EmbedBuilder()
        .setTitle(`👤 Benutzerinfo: ${targetUser.username}`)
        .setThumbnail(targetUser.displayAvatarURL())
        .setColor(0x38bdf8)
        .addFields(
          { name: 'User-ID', value: targetUser.id, inline: true },
          { name: 'Konto erstellt', value: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:D>`, inline: true },
          {
            name: 'Beigetreten',
            value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : 'Unbekannt',
            inline: true,
          },
          { name: 'Rollen', value: roles }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (cmd === 'botinfo') {
      const status = getBotRuntimeStatus();
      const embed = new EmbedBuilder()
        .setTitle('🤖 MeeTwo Systemstatus')
        .setColor(0x22c55e)
        .addFields(
          { name: 'Bot', value: status.botTag ?? 'MeeTwo', inline: true },
          { name: 'Server aktiv', value: String(status.connectedGuildCount), inline: true },
          { name: 'Plugins', value: `${status.registeredPlugins} (100% kostenlos)`, inline: true },
          { name: 'Shards', value: `${status.shardCount} (${status.shardingActive ? 'Multi-Shard' : 'Single'})`, inline: true },
          { name: 'Sprachen', value: String(status.supportedLanguages), inline: true }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (cmd === 'ai') {
      const aiCfg = modules.ai;
      if (!aiCfg?.enabled) {
        await interaction.reply({
          content: 'Der optionale KI-Assistent ist auf diesem Server deaktiviert. Aktiviere ihn im MeeTwo-Dashboard unter Plugins.',
          ephemeral: true,
        });
        return;
      }
      await interaction.deferReply();
      const prompt = interaction.options.getString('prompt', true);
      const replyText = await generateAiAssistantReply({
        prompt,
        cfg: aiCfg,
        serverName: interaction.guild.name,
        username: actorName,
      });
      await interaction.editReply({ content: replyText });
      return;
    }

    if (cmd === 'leaderboard') {
      const snap = await getGuildSnapshot(guildRecord.id);
      const top = snap.members.slice(0, 10);
      const lines =
        top.length > 0
          ? top.map((m, idx) => `**#${idx + 1}** ${m.username} — Level **${m.level}** (${m.xp.toLocaleString('de-DE')} XP)`).join('\n')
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

    // 6. Custom Slash Commands & Unified Fallback Engine
    const targetUser = interaction.options.getUser('user');
    const textArg =
      interaction.options.getString('args') ||
      interaction.options.getString('reason') ||
      interaction.options.getString('prize') ||
      interaction.options.getString('subject') ||
      interaction.options.getString('query') ||
      interaction.options.getString('date') ||
      interaction.options.getString('text') ||
      interaction.options.getString('symbol') ||
      '';

    const rawCmd = `/${cmd}${targetUser ? ` @${targetUser.username}` : ''}${textArg ? ` ${textArg}` : ''}`;
    const res = await executeCommandEngine(guildRecord.id, rawCmd, actorName, interaction.user.id);
    await interaction.reply({ content: res.reply, ephemeral: !res.ok });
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

const BASE_GATEWAY_INTENTS = [
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMessages,
  GatewayIntentBits.GuildMessageReactions,
  GatewayIntentBits.GuildVoiceStates,
  GatewayIntentBits.GuildInvites,
  GatewayIntentBits.GuildModeration,
];

interface IntentProfile {
  label: string;
  intents: GatewayIntentBits[];
  missingPrivileged: string[];
}

const INTENT_PROFILES: IntentProfile[] = [
  {
    label: 'full (GuildMembers + MessageContent)',
    intents: [...BASE_GATEWAY_INTENTS, GatewayIntentBits.GuildMembers, GatewayIntentBits.MessageContent],
    missingPrivileged: [],
  },
  {
    label: 'message-content (MessageContent only)',
    intents: [...BASE_GATEWAY_INTENTS, GatewayIntentBits.MessageContent],
    missingPrivileged: ['Server Members Intent (GuildMembers)'],
  },
  {
    label: 'guild-members (GuildMembers only)',
    intents: [...BASE_GATEWAY_INTENTS, GatewayIntentBits.GuildMembers],
    missingPrivileged: ['Message Content Intent (MessageContent)'],
  },
  {
    label: 'standard (non-privileged intents only)',
    intents: [...BASE_GATEWAY_INTENTS],
    missingPrivileged: ['Server Members Intent (GuildMembers)', 'Message Content Intent (MessageContent)'],
  },
];

function isDisallowedIntentsError(error: unknown): boolean {
  if (!error) return false;
  const message = error instanceof Error ? error.message : String(error);
  return /disallowed intents|4014/i.test(message);
}

function attachDiscordClientListeners(client: Client, token: string, profile: IntentProfile): void {
  client.on('error', (err) => {
    console.warn('[MeeTwo Discord Client Warning]:', err instanceof Error ? err.message : err);
  });

  client.once('ready', async (readyClient) => {
    botReady = true;
    botTag = readyClient.user.tag;
    connectedGuildCount = readyClient.guilds.cache.size;
    console.log(
      `MeeTwo Discord Bot connected as ${readyClient.user.tag} across ${connectedGuildCount} guilds [intents: ${profile.label}]`
    );

    if (profile.missingPrivileged.length > 0) {
      console.warn(
        `[MeeTwo Intents] Bot online in fallback mode. Enable ${profile.missingPrivileged.join(' & ')} in Discord Developer Portal -> Bot -> Privileged Gateway Intents for Welcome/Auto-Mod/Prefix features.`
      );
    }

    // Warm up invite caches for Invite Tracker
    for (const guild of readyClient.guilds.cache.values()) {
      await cacheGuildInvites(guild);
    }

    // Start persistent 30s background scheduler (giveaways, polls, reminders, birthdays, timers, social feeds)
    startBackgroundScheduler(() => discordClient);

    // Register all global Discord Slash Commands automatically
    try {
      const rest = new REST({ version: '10' }).setToken(token);
      await rest.put(Routes.applicationCommands(readyClient.user.id), {
        body: buildGlobalSlashCommands(),
      });
      console.log('MeeTwo global Slash Commands synchronized with Discord API.');
    } catch (slashErr) {
      console.warn('Slash command registration warning:', slashErr);
    }
  });

  client.on('interactionCreate', async (interaction) => {
    if (interaction.isChatInputCommand()) {
      await handleSlashInteraction(interaction);
      return;
    }
    if (interaction.isButton() && interaction.guild && discordClient) {
      const guildRecord = await getGuildByDiscordId(interaction.guild.id);
      if (!guildRecord) return;
      const ctx = createGuildPluginContext(discordClient, guildRecord);
      await pluginRegistry.dispatchEvent({ type: 'buttonInteraction', interaction }, ctx);
    }
  });

  client.on('guildMemberAdd', async (member) => {
    if (!discordClient) return;
    const guildRecord = await getGuildByDiscordId(member.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'guildMemberAdd', member }, ctx);
  });

  client.on('guildMemberRemove', async (member) => {
    if (!discordClient) return;
    const guildRecord = await getGuildByDiscordId(member.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'guildMemberRemove', member }, ctx);
  });

  client.on('guildMemberUpdate', async (oldMember, newMember) => {
    if (!discordClient) return;
    const guildRecord = await getGuildByDiscordId(newMember.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'guildMemberUpdate', oldMember, newMember }, ctx);
  });

  client.on('messageReactionAdd', async (reaction, user) => {
    if (!discordClient || user.bot || !reaction.message.guild) return;
    const guildRecord = await getGuildByDiscordId(reaction.message.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'messageReactionAdd', reaction, user }, ctx);
  });

  client.on('messageReactionRemove', async (reaction, user) => {
    if (!discordClient || user.bot || !reaction.message.guild) return;
    const guildRecord = await getGuildByDiscordId(reaction.message.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'messageReactionRemove', reaction, user }, ctx);
  });

  client.on('voiceStateUpdate', async (oldState, newState) => {
    if (!discordClient) return;
    const guildRecord = await getGuildByDiscordId(newState.guild.id);
    if (!guildRecord) return;
    const ctx = createGuildPluginContext(discordClient, guildRecord);
    await pluginRegistry.dispatchEvent({ type: 'voiceStateUpdate', oldState, newState }, ctx);
  });

  client.on('guildCreate', async (guild) => {
    if (discordClient) connectedGuildCount = discordClient.guilds.cache.size;
    await cacheGuildInvites(guild);
  });

  client.on('guildDelete', () => {
    if (discordClient) connectedGuildCount = discordClient.guilds.cache.size;
  });

  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !discordClient) return;
    const guildRecord = await getGuildByDiscordId(message.guild.id);
    if (!guildRecord) return;

    const ctx = createGuildPluginContext(discordClient, guildRecord);
    const blockedByAutoMod = await pluginRegistry.dispatchEvent({ type: 'messageCreate', message }, ctx);
    if (blockedByAutoMod) return;

    // Prefix Command Execution
    const prefix = guildRecord.prefix || '!';
    if (message.content.startsWith(prefix)) {
      const result = await executeCommandEngine(
        guildRecord.id,
        message.content,
        message.author.username,
        message.author.id
      );
      if (result.reply) {
        await message.reply(result.reply).catch(() => null);
      }
    }
  });
}

export async function startDiscordBotIfConfigured(): Promise<void> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token || discordClient) {
    return;
  }

  ensurePluginsRegistered();
  await pluginRegistry.initializeAll();

  for (const profile of INTENT_PROFILES) {
    const candidateClient = new Client({
      intents: profile.intents,
      partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.GuildMember],
    });
    attachDiscordClientListeners(candidateClient, token, profile);

    try {
      discordClient = candidateClient;
      await candidateClient.login(token);
      return;
    } catch (error) {
      candidateClient.removeAllListeners();
      await candidateClient.destroy().catch(() => null);
      discordClient = null;
      botReady = false;

      if (isDisallowedIntentsError(error)) {
        continue;
      }

      console.error('Failed to connect MeeTwo Discord Bot (continuing in dashboard mode):', error);
      return;
    }
  }

  console.warn(
    '[MeeTwo Discord Bot] Unable to connect with any intent profile (continuing in dashboard mode).'
  );
}

export async function shutdownDiscordBot(): Promise<void> {
  stopBackgroundScheduler();
  await pluginRegistry.shutdownAll();
  if (discordClient) {
    discordClient.destroy();
    discordClient = null;
    botReady = false;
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
  actorName: string,
  actorDiscordId?: string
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

  // Enforce per-user cooldown
  const cooldownCheck = checkCommandCooldown(
    guildId,
    cmd.name,
    actorDiscordId || actorName,
    cmd.cooldownSeconds
  );
  if (!cooldownCheck.allowed) {
    return {
      ok: false,
      commandName: cmd.name,
      language: guild.language,
      reply: `⏳ Bitte warte noch **${cooldownCheck.remainingSeconds} Sek.**, bevor du \`/${cmd.name}\` erneut nutzt.`,
      modLogPosted: false,
    };
  }

  await updateGuildCommand(guildId, cmd.id, { usageCount: cmd.usageCount + 1 });

  let reply = resolvePlaceholders(cmd.responseTemplate, {
    actor: actorName,
    user: actorName,
    username: actorName,
    target,
    reason,
    args: fullArgs,
    server: guild.name,
    membercount: snapshot.members.length,
    channel: guild.modLogChannel,
  });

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
    modLogPosted = postedToDiscord;

    await createAuditLogEntry({
      guildId,
      logType: 'moderation',
      severity,
      action: `MOD_${cmd.name.toUpperCase()}`,
      actorName,
      targetName: ['clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name) ? guild.modLogChannel : target,
      channelName: guild.modLogChannel,
      details: reply,
      postedToDiscord,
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
    reply = resolvePlaceholders(cmd.responseTemplate, {
      user: member?.username || actorName,
      username: member?.username || actorName,
      level: member?.level ?? 1,
      xp: member?.xp ?? 0,
      rank: rankIdx,
      server: guild.name,
    });
  } else if (cmd.name === 'daily') {
    const res = await claimDailyReward(guildId, actorDiscordId || `local:${actorName.toLowerCase()}`, actorName, guild.modulesConfig.economy);
    reply = res.message;
  } else if (cmd.name === 'work') {
    const res = await executeWorkReward(guildId, actorDiscordId || `local:${actorName.toLowerCase()}`, actorName, guild.modulesConfig.economy);
    reply = res.message;
  } else if (cmd.name === 'balance') {
    const member = snapshot.members.find((m) => m.username.toLowerCase() === actorName.toLowerCase()) || snapshot.members[0];
    reply = locale.balanceReply(member?.username || actorName, member?.coins ?? 100, guild.modulesConfig.economy.currencyName);
  } else if (cmd.name === 'play') {
    const nextQueue = [
      ...guild.modulesConfig.music.queue,
      {
        id: `trk-${Date.now().toString(36)}`,
        title: fullArgs || 'Unbenannter Track',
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
              prize: fullArgs || 'Community-Preis',
              channelName: guild.modulesConfig.giveaways.defaultChannelName || '#giveaways',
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
              subject: fullArgs || 'Support-Anfrage',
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

  if (!['ban', 'unban', 'kick', 'mute', 'unmute', 'warn', 'clear', 'slowmode', 'lock', 'unlock'].includes(cmd.name)) {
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
