import { ChannelType, type TextChannel } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { adjustMemberMetrics, getMemberByDiscordOrName } from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotCanManageRole } from '../core/permissions.ts';
import { resolvePlaceholders } from '../core/placeholders.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type LevelingConfig = GuildModulesConfig['leveling'];

const xpCooldownMap = new Map<string, number>();
const voiceSessionStartMap = new Map<string, number>();

export function canAwardMessageXp(
  guildId: number,
  userId: string,
  cooldownSeconds: number,
  nowMs = Date.now()
): boolean {
  const key = `${guildId}:${userId}`;
  const last = xpCooldownMap.get(key) ?? 0;
  if (nowMs - last < Math.max(0, cooldownSeconds) * 1000) {
    return false;
  }
  xpCooldownMap.set(key, nowMs);
  return true;
}

export function clearXpCooldowns() {
  xpCooldownMap.clear();
  voiceSessionStartMap.clear();
}

export const levelingPlugin: MeeTwoPlugin<LevelingConfig> = {
  id: 'leveling',
  name: 'Leveling, Voice-XP & Rank Cards',
  description:
    'Chat- & Voice-XP mit Cooldowns, Multiplikatoren, ausgeschlossenen Kanälen/Rollen, Level-Up-Kanälen und automatischen Rollenbelohnungen.',
  category: 'leveling',
  icon: 'Trophy',
  configVersion: 2,
  requiredBotPermissions: ['SendMessages', 'EmbedLinks', 'ManageRoles'],

  getDefaultConfig() {
    return createDefaultModulesConfig().leveling;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ungültige Leveling-Konfiguration.'] };
    }
    const obj = raw as Partial<LevelingConfig>;
    const errors: string[] = [];
    if (obj.xpRate !== undefined && (obj.xpRate < 0.1 || obj.xpRate > 10)) {
      errors.push('xpRate muss zwischen 0.1 und 10 liegen.');
    }
    if (obj.cooldownSeconds !== undefined && (obj.cooldownSeconds < 0 || obj.cooldownSeconds > 3600)) {
      errors.push('cooldownSeconds muss zwischen 0 und 3600 Sekunden liegen.');
    }
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, data: { ...this.getDefaultConfig(), ...obj } };
  },

  isEnabled(modules) {
    return Boolean(modules.leveling?.enabled);
  },

  async handleDiscordEvent(event, ctx) {
    const cfg = ctx.guildRecord.modulesConfig.leveling;

    // 1. Chat XP with server-side cooldown, channel exclusion, and role exclusion
    if (event.type === 'messageCreate') {
      const message = event.message;
      if (message.author.bot || !message.guild) return;

      const channelName = 'name' in message.channel && message.channel.name ? message.channel.name : '';
      if (
        cfg.noXpChannels.some(
          (ch) => ch === message.channel.id || ch.replace(/^#/, '').toLowerCase() === channelName.toLowerCase()
        )
      ) {
        return;
      }

      const excludedRoles = cfg.noXpRoles ?? [];
      if (
        excludedRoles.length > 0 &&
        message.member?.roles.cache.some((r) =>
          excludedRoles.some((ex) => ex === r.id || ex.toLowerCase() === r.name.toLowerCase())
        )
      ) {
        return;
      }

      if (!canAwardMessageXp(ctx.guildRecord.id, message.author.id, cfg.cooldownSeconds)) {
        return;
      }

      const prev = await getMemberByDiscordOrName(
        ctx.guildRecord.id,
        message.author.username,
        message.author.id
      );
      const prevLevel = prev?.level ?? 1;
      const baseGain = 15 + Math.floor(Math.random() * 11);
      const xpGain = Math.max(1, Math.round(baseGain * (cfg.xpRate || 1)));

      const updated = await adjustMemberMetrics(ctx.guildRecord.id, message.author.username, {
        discordUserId: message.author.id,
        xp: xpGain,
        messages: 1,
      });

      if (updated.level > prevLevel) {
        const msgText = resolvePlaceholders(cfg.levelUpMessage, {
          user: `<@${message.author.id}>`,
          username: message.author.username,
          server: message.guild.name,
          membercount: message.guild.memberCount,
          level: updated.level,
          xp: updated.xp,
          channel: `#${channelName}`,
        });

        // Route to configured announceChannel if found, otherwise current channel
        const targetChName = (cfg.announceChannel || '').replace(/^#/, '').toLowerCase();
        const announceCh = targetChName
          ? (message.guild.channels.cache.find(
              (c) =>
                c.type === ChannelType.GuildText &&
                (c.id === cfg.announceChannel || c.name.toLowerCase() === targetChName)
            ) as TextChannel | undefined)
          : undefined;

        if (announceCh) {
          await announceCh.send(msgText).catch(() => {});
        } else if ('send' in message.channel) {
          await message.channel.send(msgText).catch(() => {});
        }

        // Assign matching Level Role Rewards with hierarchy check
        const matchingRewards = cfg.roleRewards.filter((r) => r.level === updated.level);
        if (message.member && matchingRewards.length > 0) {
          for (const reward of matchingRewards) {
            const role = message.guild.roles.cache.find(
              (r) => r.id === reward.roleName || r.name.toLowerCase() === reward.roleName.toLowerCase()
            );
            if (role && checkBotCanManageRole(message.guild.members.me, role.position).allowed) {
              await message.member.roles.add(role, `MeeTwo Level ${updated.level} Reward`).catch(() => {});
            }
          }
        }

        if (message.member) {
          await ctx.emitPluginEvent({
            type: 'levelReached',
            guild: message.guild,
            member: message.member,
            level: updated.level,
            xp: updated.xp,
          });
        }
      }
      return;
    }

    // 2. Voice XP via voiceStateUpdate
    if (event.type === 'voiceStateUpdate' && cfg.voiceXpEnabled) {
      const { oldState, newState } = event;
      const member = newState.member ?? oldState.member;
      if (!member || member.user.bot) return;

      const key = `${ctx.guildRecord.id}:${member.id}`;
      const joinedVoice = !oldState.channelId && Boolean(newState.channelId);
      const leftVoice = Boolean(oldState.channelId) && !newState.channelId;

      if (joinedVoice) {
        voiceSessionStartMap.set(key, Date.now());
      } else if (leftVoice) {
        const started = voiceSessionStartMap.get(key);
        voiceSessionStartMap.delete(key);
        if (started) {
          const minutes = Math.min(180, Math.floor((Date.now() - started) / 60_000));
          if (minutes >= 1) {
            const xpPerMin = cfg.voiceXpPerMinute ?? 10;
            const gained = Math.round(minutes * xpPerMin * (cfg.xpRate || 1));
            await adjustMemberMetrics(ctx.guildRecord.id, member.user.username, {
              discordUserId: member.id,
              xp: gained,
            });
          }
        }
      }
    }
  },
};
