import { PermissionsBitField } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import {
  adjustMemberMetrics,
  createAuditLogEntry,
  recordMemberWarning,
  recordModerationAction,
} from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { getBotLocale } from '../../server/botLocalization.ts';
import { checkBotPermission, checkMemberHierarchy } from '../core/permissions.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type AutomodConfig = GuildModulesConfig['automod'];

// Sliding-window spam tracker: key = `${guildId}:${userId}` -> timestamps[]
const spamTracker = new Map<string, number[]>();

const EMOJI_REGEX = /(<a?:\w+:\d+>|[\p{Extended_Pictographic}])/gu;

export interface AutoModEvaluation {
  violated: boolean;
  rule?: 'antiSpam' | 'badWords' | 'blockInvites' | 'blockExternalLinks' | 'massMentions' | 'antiCaps' | 'antiEmojiSpam' | 'antiSpoilerSpam';
  reason?: string;
}

export function evaluateAutoModMessage(
  cfg: AutomodConfig,
  input: {
    guildKey: string;
    userId: string;
    content: string;
    mentionCount: number;
    nowMs?: number;
  }
): AutoModEvaluation {
  if (!cfg.enabled) return { violated: false };
  const content = input.content || '';
  const lower = content.toLowerCase();
  const now = input.nowMs ?? Date.now();

  if (cfg.antiSpam) {
    const windowMs = Math.max(2, cfg.antiSpamWindowSeconds ?? 5) * 1000;
    const maxMsgs = Math.max(3, cfg.antiSpamMaxMessages ?? 5);
    const key = `${input.guildKey}:${input.userId}`;
    const recent = (spamTracker.get(key) ?? []).filter((ts) => now - ts <= windowMs);
    recent.push(now);
    spamTracker.set(key, recent);
    if (recent.length >= maxMsgs) {
      spamTracker.set(key, []);
      return {
        violated: true,
        rule: 'antiSpam',
        reason: `Anti-Spam ausgelöst (${maxMsgs} Nachrichten in ${Math.round(windowMs / 1000)}s)`,
      };
    }
  }

  if (cfg.badWords && cfg.badWordsList.some((w) => w.trim() && lower.includes(w.trim().toLowerCase()))) {
    return { violated: true, rule: 'badWords', reason: 'Blockiertes Wort erkannt' };
  }

  if (cfg.blockInvites && /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)/i.test(content)) {
    return { violated: true, rule: 'blockInvites', reason: 'Nicht erlaubter Discord-Einladungslink' };
  }

  if (cfg.blockExternalLinks && /https?:\/\/\S+/i.test(content)) {
    return { violated: true, rule: 'blockExternalLinks', reason: 'Externer Link blockiert' };
  }

  if (cfg.massMentions && input.mentionCount >= Math.max(2, cfg.maxMentions || 5)) {
    return {
      violated: true,
      rule: 'massMentions',
      reason: `Massen-Erwähnungen (${input.mentionCount} Benutzer)`,
    };
  }

  if (cfg.antiCaps) {
    const letters = content.replace(/[^a-zA-ZÄÖÜäöüß]/g, '');
    const upper = content.replace(/[^A-ZÄÖÜ]/g, '').length;
    if (letters.length >= 12 && upper / letters.length > 0.75) {
      return { violated: true, rule: 'antiCaps', reason: 'Übermäßige Großschreibung (CAPS)' };
    }
  }

  if (cfg.antiEmojiSpam) {
    const emojis = content.match(EMOJI_REGEX);
    const maxEmojis = Math.max(3, cfg.maxEmojis ?? 8);
    if (emojis && emojis.length >= maxEmojis) {
      return {
        violated: true,
        rule: 'antiEmojiSpam',
        reason: `Emoji-Spam erkannt (${emojis.length} Emojis)`,
      };
    }
  }

  if (cfg.antiSpoilerSpam) {
    const spoilers = content.match(/\|\|[^|]+\|\|/g);
    if (spoilers && spoilers.length >= 4) {
      return { violated: true, rule: 'antiSpoilerSpam', reason: 'Spoiler-Spam erkannt' };
    }
  }

  return { violated: false };
}

export function clearSpamTracker() {
  spamTracker.clear();
}

export const moderationPlugin: MeeTwoPlugin<AutomodConfig> = {
  id: 'automod',
  name: 'Moderation & Auto-Mod',
  description:
    'Echtzeit-Schutz gegen Spam, Bad Words, Invites, externe Links, CAPS, Massen-Erwähnungen, Emoji- & Spoiler-Spam inkl. automatischer Sanktionen.',
  category: 'moderation',
  icon: 'ShieldAlert',
  configVersion: 2,
  requiredBotPermissions: ['ManageMessages', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ManageChannels'],

  getDefaultConfig() {
    return createDefaultModulesConfig().automod;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ungültiges Auto-Mod-Konfigurationsobjekt.'] };
    }
    const obj = raw as Partial<AutomodConfig>;
    const errors: string[] = [];
    if (obj.maxMentions !== undefined && (obj.maxMentions < 2 || obj.maxMentions > 50)) {
      errors.push('maxMentions muss zwischen 2 und 50 liegen.');
    }
    if (obj.punishment && !['warn', 'mute', 'kick', 'ban'].includes(obj.punishment)) {
      errors.push('Ungültige Sanktion (erlaubt: warn, mute, kick, ban).');
    }
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, data: { ...this.getDefaultConfig(), ...obj } };
  },

  isEnabled(modules) {
    return Boolean(modules.automod?.enabled);
  },

  async handleDiscordEvent(event, ctx) {
    if (event.type !== 'messageCreate') return false;
    const message = event.message;
    if (message.author.bot || !message.guild) return false;

    const cfg = ctx.guildRecord.modulesConfig.automod;
    const evalRes = evaluateAutoModMessage(cfg, {
      guildKey: message.guild.id,
      userId: message.author.id,
      content: message.content,
      mentionCount: message.mentions.users.size,
    });

    if (!evalRes.violated || !evalRes.reason) return false;

    const locale = getBotLocale(ctx.guildRecord.language);
    const channelTag = `#${'name' in message.channel ? message.channel.name : 'channel'}`;

    // Delete violating message if bot has ManageMessages
    const canDelete = checkBotPermission(message.guild, PermissionsBitField.Flags.ManageMessages, 'Nachrichten verwalten');
    if (canDelete.allowed && message.deletable) {
      await message.delete().catch(() => {});
    }

    // Enforce configured punishment safely with permission & hierarchy checks
    let enforcedAction = cfg.punishment.toUpperCase();
    const member = message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
    if (member) {
      const hierarchy = checkMemberHierarchy(null, message.guild.members.me, member);
      if (hierarchy.allowed) {
        if (cfg.punishment === 'mute') {
          const perm = checkBotPermission(message.guild, PermissionsBitField.Flags.ModerateMembers, 'Timeout');
          if (perm.allowed && member.moderatable) {
            const mins = Math.max(1, cfg.muteDurationMinutes ?? 10);
            await member.timeout(mins * 60_000, `MeeTwo Auto-Mod: ${evalRes.reason}`).catch(() => {});
            enforcedAction = `TIMEOUT (${mins}m)`;
          }
        } else if (cfg.punishment === 'kick') {
          const perm = checkBotPermission(message.guild, PermissionsBitField.Flags.KickMembers, 'Mitglieder kicken');
          if (perm.allowed && member.kickable) {
            await member.kick(`MeeTwo Auto-Mod: ${evalRes.reason}`).catch(() => {});
            enforcedAction = 'KICK';
          }
        } else if (cfg.punishment === 'ban') {
          const perm = checkBotPermission(message.guild, PermissionsBitField.Flags.BanMembers, 'Mitglieder bannen');
          if (perm.allowed && member.bannable) {
            await member.ban({ reason: `MeeTwo Auto-Mod: ${evalRes.reason}` }).catch(() => {});
            enforcedAction = 'BAN';
          }
        }
      }
    }

    await adjustMemberMetrics(ctx.guildRecord.id, message.author.username, {
      discordUserId: message.author.id,
      warnings: 1,
    });
    await recordMemberWarning({
      guildId: ctx.guildRecord.id,
      discordUserId: message.author.id,
      username: message.author.username,
      moderatorId: ctx.client.user?.id ?? 'meetwo-automod',
      moderatorName: 'MeeTwo Auto-Mod',
      reason: evalRes.reason,
    });
    await recordModerationAction({
      guildId: ctx.guildRecord.id,
      action: `AUTOMOD_${cfg.punishment.toUpperCase()}`,
      targetDiscordId: message.author.id,
      targetName: message.author.username,
      moderatorDiscordId: ctx.client.user?.id ?? 'meetwo-automod',
      moderatorName: 'MeeTwo Auto-Mod',
      reason: evalRes.reason,
      durationSeconds: cfg.punishment === 'mute' ? (cfg.muteDurationMinutes ?? 10) * 60 : null,
    });

    const posted = cfg.postToModLog
      ? await ctx.postModLog({
          title: locale.automodTitle,
          action: 'AUTO_MOD_ACTION',
          actor: 'MeeTwo Auto-Mod',
          target: message.author.username,
          details: `${evalRes.reason} · Aktion: ${enforcedAction}`,
          severity: cfg.punishment === 'ban' ? 'critical' : 'warning',
        })
      : false;

    await createAuditLogEntry({
      guildId: ctx.guildRecord.id,
      logType: 'automod',
      severity: cfg.punishment === 'ban' ? 'critical' : 'warning',
      action: 'AUTO_MOD_TRIGGERED',
      actorName: 'MeeTwo Auto-Mod',
      targetName: message.author.username,
      channelName: channelTag,
      details: `${evalRes.reason} · Aktion: ${enforcedAction}`,
      postedToDiscord: posted,
    });

    return true;
  },
};
