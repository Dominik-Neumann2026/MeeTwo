import { ActivityType, PermissionsBitField, type Client } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotPermission } from '../core/permissions.ts';
import { sanitizeHexColor } from '../core/placeholders.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type PersonalizerConfig = GuildModulesConfig['personalizer'];

function mapActivityType(type: PersonalizerConfig['activityType']): ActivityType {
  switch (type) {
    case 'Watching':
      return ActivityType.Watching;
    case 'Listening':
      return ActivityType.Listening;
    case 'Competing':
      return ActivityType.Competing;
    default:
      return ActivityType.Playing;
  }
}

export async function applyGuildPersonalization(
  client: Client | null,
  discordGuildId: string,
  cfg: PersonalizerConfig
): Promise<{ appliedNickname: boolean; appliedPresence: boolean; note: string }> {
  if (!client || !client.isReady()) {
    return {
      appliedNickname: false,
      appliedPresence: false,
      note: 'Bot ist offline – Personalisierung gespeichert und wird beim nächsten Start angewendet.',
    };
  }

  let appliedNickname = false;
  let appliedPresence = false;
  const notes: string[] = [];

  try {
    client.user?.setPresence({
      status: cfg.botStatus ?? 'online',
      activities: [
        {
          name: cfg.activityText || 'MeeTwo Dashboard',
          type: mapActivityType(cfg.activityType),
        },
      ],
    });
    appliedPresence = true;
  } catch (err) {
    notes.push(`Presence-Update fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`);
  }

  const guild = client.guilds.cache.get(discordGuildId);
  if (guild && guild.members.me && cfg.botNickname.trim()) {
    const perm = checkBotPermission(guild, PermissionsBitField.Flags.ManageNicknames, 'ManageNicknames');
    if (perm.allowed) {
      try {
        await guild.members.me.setNickname(cfg.botNickname.trim().slice(0, 32));
        appliedNickname = true;
      } catch (err) {
        notes.push(`Nickname-Update fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else {
      notes.push(perm.reason ?? 'Keine Nickname-Berechtigung.');
    }
  }

  return {
    appliedNickname,
    appliedPresence,
    note: notes.length > 0 ? notes.join(' ') : 'Bot-Nickname & Aktivitätsstatus wurden live in Discord aktualisiert.',
  };
}

export const personalizationPlugin: MeeTwoPlugin<PersonalizerConfig> = {
  id: 'personalizer',
  name: 'Bot Personalizer',
  description: 'Bot-Nickname pro Server, Status (Online/Idle/DND), Aktivitätstyp, Präfix & Dashboard-Akzentfarbe.',
  category: 'personalization',
  icon: 'Sparkles',
  configVersion: 1,
  requiredBotPermissions: ['ManageNicknames'],

  getDefaultConfig() {
    return createDefaultModulesConfig().personalizer;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Personalizer-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().personalizer;
    const input = raw as Partial<PersonalizerConfig>;
    const allowedStatus = ['online', 'idle', 'dnd'] as const;
    const allowedActivities = ['Playing', 'Watching', 'Listening', 'Competing'] as const;
    return {
      ok: true,
      data: {
        botNickname:
          typeof input.botNickname === 'string' && input.botNickname.trim()
            ? input.botNickname.trim().slice(0, 32)
            : base.botNickname,
        botStatus:
          input.botStatus && allowedStatus.includes(input.botStatus) ? input.botStatus : base.botStatus ?? 'online',
        activityType:
          input.activityType && allowedActivities.includes(input.activityType)
            ? input.activityType
            : base.activityType,
        activityText:
          typeof input.activityText === 'string' && input.activityText.trim()
            ? input.activityText.trim().slice(0, 120)
            : base.activityText,
        accentColor: sanitizeHexColor(input.accentColor, base.accentColor),
      },
    };
  },

  isEnabled() {
    return true;
  },
};
