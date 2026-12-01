import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

// Per-user per-command cooldown map: `${guildId}:${commandName}:${userId}` -> expiry timestamp
const commandCooldownMap = new Map<string, number>();

export function checkCommandCooldown(
  guildId: number,
  commandName: string,
  userId: string,
  cooldownSeconds: number
): { allowed: boolean; remainingSeconds: number } {
  if (cooldownSeconds <= 0) return { allowed: true, remainingSeconds: 0 };
  const key = `${guildId}:${commandName.toLowerCase()}:${userId}`;
  const now = Date.now();
  const expiresAt = commandCooldownMap.get(key) ?? 0;
  if (now < expiresAt) {
    return { allowed: false, remainingSeconds: Math.ceil((expiresAt - now) / 1000) };
  }
  commandCooldownMap.set(key, now + cooldownSeconds * 1000);
  if (commandCooldownMap.size > 15000) {
    commandCooldownMap.clear();
  }
  return { allowed: true, remainingSeconds: 0 };
}

export function sanitizeSlashCommandName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
}

export async function syncCustomGuildSlashCommands(params: {
  discordGuildId: string;
  customCommands: Array<{ name: string; description: string; enabled: boolean }>;
}): Promise<{ ok: boolean; syncedCount: number; message: string }> {
  const token = process.env.DISCORD_BOT_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!token || !clientId) {
    return { ok: false, syncedCount: 0, message: 'DISCORD_BOT_TOKEN oder DISCORD_CLIENT_ID fehlt.' };
  }

  if (!/^\d{17,20}$/.test(params.discordGuildId)) {
    return {
      ok: false,
      syncedCount: 0,
      message: 'Ungültige Discord Guild ID – bitte zuerst den Server verbinden.',
    };
  }

  const builders = params.customCommands
    .filter((c) => c.enabled)
    .map((c) => {
      const cleanName = sanitizeSlashCommandName(c.name);
      if (!cleanName) return null;
      return new SlashCommandBuilder()
        .setName(cleanName)
        .setDescription((c.description || 'Benutzerdefinierter MeeTwo Befehl').slice(0, 100))
        .addStringOption((opt) => opt.setName('args').setDescription('Optionale Argumente'))
        .toJSON();
    })
    .filter(Boolean);

  try {
    const rest = new REST({ version: '10' }).setToken(token);
    await rest.put(Routes.applicationGuildCommands(clientId, params.discordGuildId), {
      body: builders,
    });
    return {
      ok: true,
      syncedCount: builders.length,
      message: `${builders.length} benutzerdefinierte Slash-Commands direkt für diesen Discord-Server synchronisiert.`,
    };
  } catch (error) {
    return {
      ok: false,
      syncedCount: 0,
      message: `Discord Command-Sync fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export const customCommandsPlugin: MeeTwoPlugin<{ enabled: boolean }> = {
  id: 'custom-commands',
  name: 'Custom Commands',
  description: 'Eigene Text- und Slash-Befehle mit Platzhaltern, Rollenrechten, Cooldowns & Nutzungsstatistiken.',
  category: 'engagement',
  icon: 'Terminal',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks'],

  getDefaultConfig() {
    return { enabled: true };
  },

  validateConfig(raw) {
    const enabled = typeof (raw as { enabled?: unknown })?.enabled === 'boolean' ? (raw as { enabled: boolean }).enabled : true;
    return { ok: true, data: { enabled } };
  },

  isEnabled(_modules: GuildModulesConfig) {
    return true;
  },
};
