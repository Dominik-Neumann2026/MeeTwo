import type { GuildMember } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type MusicConfig = GuildModulesConfig['music'];

export interface MusicPlaybackState {
  paused: boolean;
  volume: number;
}

const guildPlaybackState = new Map<number, MusicPlaybackState>();

export function getGuildPlaybackState(guildId: number, defaultVolume: number): MusicPlaybackState {
  const existing = guildPlaybackState.get(guildId);
  if (existing) return existing;
  const fresh: MusicPlaybackState = { paused: false, volume: defaultVolume };
  guildPlaybackState.set(guildId, fresh);
  return fresh;
}

export function memberHasDjPermission(member: GuildMember | null, cfg: MusicConfig): boolean {
  if (!cfg.djRoleName.trim()) return true;
  if (!member) return false;
  if (member.id === member.guild.ownerId) return true;
  if (member.permissions.has('ManageGuild')) return true;
  return member.roles.cache.some((r) => r.name.toLowerCase() === cfg.djRoleName.toLowerCase());
}

export const musicPlugin: MeeTwoPlugin<MusicConfig> = {
  id: 'music',
  name: 'Musik & Queue',
  description: 'Play, Pause, Resume, Skip, Stop, Warteschlange, Lautstärke, DJ-Rolle & 24/7-Modus.',
  category: 'optional',
  icon: 'Music',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'Connect', 'Speak'],

  getDefaultConfig() {
    return createDefaultModulesConfig().music;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Musik-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().music;
    const input = raw as Partial<MusicConfig>;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        djRoleName: typeof input.djRoleName === 'string' ? input.djRoleName.trim().slice(0, 64) : base.djRoleName,
        twentyFourSeven: typeof input.twentyFourSeven === 'boolean' ? input.twentyFourSeven : base.twentyFourSeven,
        defaultVolume: Math.max(0, Math.min(200, Number(input.defaultVolume ?? base.defaultVolume))),
        maxQueueLength: Math.max(1, Math.min(500, Number(input.maxQueueLength ?? base.maxQueueLength))),
        queue: Array.isArray(input.queue) ? input.queue.slice(0, 100) : base.queue,
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.music?.enabled);
  },
};
