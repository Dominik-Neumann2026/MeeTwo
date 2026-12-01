import {
  ChannelType,
  EmbedBuilder,
  PermissionsBitField,
  type Guild,
  type GuildTextBasedChannel,
  type MessageReaction,
  type PartialMessageReaction,
  type VoiceState,
} from 'discord.js';
import type { DiscordEmbedTemplate, GuildModulesConfig } from '../../db/schema.ts';
import { adjustMemberMetrics, createAuditLogEntry } from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotPermission } from '../core/permissions.ts';
import { buildDiscordEmbedFromTemplate } from '../core/placeholders.ts';
import type { MeeTwoDiscordEvent, MeeTwoPlugin, PluginGuildContext } from '../core/types.ts';

type UtilitiesConfig = GuildModulesConfig['utilities'];

// Track posted starboard messages and temporary voice channels per guild
const starboardPostedIds = new Set<string>();
const tempVoiceChannelIds = new Set<string>();
const guildInviteCounts = new Map<string, Map<string, number>>();

function findTextChannel(guild: Guild, rawName: string): GuildTextBasedChannel | null {
  const clean = rawName.replace(/^#/, '').trim().toLowerCase();
  if (!clean) return null;
  const ch = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === clean
  );
  return ch && ch.isTextBased() ? ch : null;
}

export async function cacheGuildInvites(guild: Guild): Promise<void> {
  if (!guild.members.me?.permissions.has(PermissionsBitField.Flags.ManageGuild)) return;
  try {
    const invites = await guild.invites.fetch();
    const map = new Map<string, number>();
    for (const inv of invites.values()) {
      map.set(inv.code, inv.uses ?? 0);
    }
    guildInviteCounts.set(guild.id, map);
  } catch {
    // Missing ManageGuild permission on server; silently skip
  }
}

export async function publishCustomEmbed(params: {
  guild: Guild;
  channelName: string;
  template: DiscordEmbedTemplate;
  content?: string;
}): Promise<{ ok: boolean; message: string }> {
  const channel = findTextChannel(params.guild, params.channelName);
  if (!channel) {
    return { ok: false, message: `Kanal ${params.channelName} wurde auf dem Discord-Server nicht gefunden.` };
  }
  const permCheck = checkBotPermission(params.guild, PermissionsBitField.Flags.SendMessages, 'SendMessages', channel);
  if (!permCheck.allowed) {
    return { ok: false, message: permCheck.reason ?? 'Keine Sendeberechtigung.' };
  }

  const embed = buildDiscordEmbedFromTemplate(params.template, {
    server: params.guild.name,
    membercount: params.guild.memberCount,
    channel: `#${channel.name}`,
  });

  await channel.send({
    content: params.content?.trim() || undefined,
    embeds: [embed],
  });
  return { ok: true, message: `Embed erfolgreich in #${channel.name} veröffentlicht.` };
}

async function handleStarboardReaction(
  reaction: MessageReaction | PartialMessageReaction,
  ctx: PluginGuildContext
): Promise<void> {
  const cfg = ctx.guildRecord.modulesConfig.utilities;
  if (!cfg.starboardEnabled) return;

  const fullReaction = reaction.partial ? await reaction.fetch().catch(() => null) : reaction;
  if (!fullReaction) return;
  if (fullReaction.emoji.name !== '⭐') return;

  const count = fullReaction.count ?? 0;
  if (count < Math.max(1, cfg.starboardThreshold)) return;

  const message = fullReaction.message.partial
    ? await fullReaction.message.fetch().catch(() => null)
    : fullReaction.message;
  if (!message || !message.guild) return;

  const dedupeKey = `${message.guild.id}:${message.id}`;
  if (starboardPostedIds.has(dedupeKey)) return;

  const sbChannel = findTextChannel(message.guild, cfg.starboardChannel);
  if (!sbChannel || sbChannel.id === message.channelId) return;

  starboardPostedIds.add(dedupeKey);
  if (starboardPostedIds.size > 5000) {
    const first = starboardPostedIds.values().next().value;
    if (first) starboardPostedIds.delete(first);
  }

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setAuthor({
      name: message.author?.username ?? 'Unbekannt',
      iconURL: message.author?.displayAvatarURL(),
    })
    .setDescription(message.content || '*[Anhang / Embed]*')
    .addFields({ name: 'Quelle', value: `[Zur Nachricht springen](${message.url})`, inline: true })
    .setFooter({ text: `⭐ ${count} · MeeTwo Starboard` })
    .setTimestamp(message.createdAt);

  const firstAttachment = message.attachments.first();
  if (firstAttachment?.contentType?.startsWith('image/')) {
    embed.setImage(firstAttachment.url);
  }

  await sbChannel.send({ embeds: [embed] }).catch(() => null);
}

async function handleTempVoice(oldState: VoiceState, newState: VoiceState, ctx: PluginGuildContext): Promise<void> {
  const cfg = ctx.guildRecord.modulesConfig.utilities;
  if (!cfg.tempVoiceEnabled) return;
  const guild = newState.guild;

  // Create temp channel when joining hub channel
  if (newState.channel && newState.member && !newState.member.user.bot) {
    const hubClean = cfg.tempVoiceHubChannel.replace(/^#/, '').trim().toLowerCase();
    if (newState.channel.name.toLowerCase() === hubClean) {
      const permCheck = checkBotPermission(guild, PermissionsBitField.Flags.ManageChannels, 'ManageChannels');
      if (permCheck.allowed) {
        const created = await guild.channels
          .create({
            name: `🔊 ${newState.member.displayName}`,
            type: ChannelType.GuildVoice,
            parent: newState.channel.parentId ?? undefined,
          })
          .catch(() => null);

        if (created) {
          tempVoiceChannelIds.add(created.id);
          await newState.member.voice.setChannel(created).catch(() => null);
        }
      }
    }
  }

  // Delete temp channel when empty
  if (oldState.channel && tempVoiceChannelIds.has(oldState.channel.id)) {
    if (oldState.channel.members.size === 0) {
      tempVoiceChannelIds.delete(oldState.channel.id);
      await oldState.channel.delete('MeeTwo Temp Voice leer').catch(() => null);
    }
  }
}

async function handleInviteTrackerJoin(guild: Guild, guildDbId: number, joinedUsername: string): Promise<void> {
  if (!guild.members.me?.permissions.has(PermissionsBitField.Flags.ManageGuild)) return;
  try {
    const prev = guildInviteCounts.get(guild.id) ?? new Map<string, number>();
    const current = await guild.invites.fetch();
    let inviterName: string | null = null;
    let inviterId: string | null = null;

    const nextMap = new Map<string, number>();
    for (const inv of current.values()) {
      const uses = inv.uses ?? 0;
      nextMap.set(inv.code, uses);
      const oldUses = prev.get(inv.code) ?? 0;
      if (uses > oldUses && inv.inviter) {
        inviterName = inv.inviter.username;
        inviterId = inv.inviter.id;
      }
    }
    guildInviteCounts.set(guild.id, nextMap);

    if (inviterName && inviterId) {
      await adjustMemberMetrics(guildDbId, inviterName, {
        discordUserId: inviterId,
        invites: 1,
      });
      await createAuditLogEntry({
        guildId: guildDbId,
        logType: 'member',
        severity: 'info',
        action: 'Invite Tracker',
        actorName: inviterName,
        targetName: joinedUsername,
        details: `${joinedUsername} trat über die Einladung von ${inviterName} bei.`,
        postedToDiscord: false,
      });
    }
  } catch {
    // Skip silently when invite fetch fails
  }
}

export const utilitiesPlugin: MeeTwoPlugin<UtilitiesConfig> = {
  id: 'utilities',
  name: 'Utilities & Tools',
  description: 'Starboard, Temp-Voice-Kanäle, Invite-Tracker, Geburtstage, Timer, Erinnerungen & Embed-Builder.',
  category: 'utilities',
  icon: 'Wrench',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ManageChannels', 'MoveMembers'],

  getDefaultConfig() {
    return createDefaultModulesConfig().utilities;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Utilities-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().utilities;
    const input = raw as Partial<UtilitiesConfig>;
    return {
      ok: true,
      data: {
        starboardEnabled:
          typeof input.starboardEnabled === 'boolean' ? input.starboardEnabled : base.starboardEnabled,
        starboardChannel:
          typeof input.starboardChannel === 'string' && input.starboardChannel.trim()
            ? input.starboardChannel.trim()
            : base.starboardChannel,
        starboardThreshold: Math.max(1, Math.min(50, Number(input.starboardThreshold ?? base.starboardThreshold))),
        tempVoiceEnabled:
          typeof input.tempVoiceEnabled === 'boolean' ? input.tempVoiceEnabled : base.tempVoiceEnabled,
        tempVoiceHubChannel:
          typeof input.tempVoiceHubChannel === 'string' && input.tempVoiceHubChannel.trim()
            ? input.tempVoiceHubChannel.trim()
            : base.tempVoiceHubChannel,
        birthdaysEnabled:
          typeof input.birthdaysEnabled === 'boolean' ? input.birthdaysEnabled : base.birthdaysEnabled,
        birthdaysChannel:
          typeof input.birthdaysChannel === 'string' && input.birthdaysChannel.trim()
            ? input.birthdaysChannel.trim()
            : base.birthdaysChannel,
        inviteTrackerEnabled:
          typeof input.inviteTrackerEnabled === 'boolean' ? input.inviteTrackerEnabled : base.inviteTrackerEnabled,
        statCountersEnabled:
          typeof input.statCountersEnabled === 'boolean' ? input.statCountersEnabled : base.statCountersEnabled,
        pollsEnabled: typeof input.pollsEnabled === 'boolean' ? input.pollsEnabled : base.pollsEnabled,
        searchAnythingEnabled:
          typeof input.searchAnythingEnabled === 'boolean' ? input.searchAnythingEnabled : base.searchAnythingEnabled,
        timers: Array.isArray(input.timers) ? input.timers.slice(0, 30) : base.timers,
        embeds: Array.isArray(input.embeds) ? input.embeds.slice(0, 50) : base.embeds,
      },
    };
  },

  isEnabled(modules) {
    const u = modules.utilities;
    return Boolean(
      u &&
        (u.starboardEnabled ||
          u.tempVoiceEnabled ||
          u.birthdaysEnabled ||
          u.inviteTrackerEnabled ||
          u.statCountersEnabled ||
          u.timers.length > 0)
    );
  },

  async handleDiscordEvent(event: MeeTwoDiscordEvent, ctx: PluginGuildContext) {
    if (event.type === 'messageReactionAdd') {
      await handleStarboardReaction(event.reaction, ctx);
    } else if (event.type === 'voiceStateUpdate') {
      await handleTempVoice(event.oldState, event.newState, ctx);
    } else if (event.type === 'guildMemberAdd' && ctx.guildRecord.modulesConfig.utilities.inviteTrackerEnabled) {
      await handleInviteTrackerJoin(event.member.guild, ctx.guildRecord.id, event.member.user.username);
    }
    return false;
  },
};
