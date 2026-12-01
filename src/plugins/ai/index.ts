import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type AiConfig = NonNullable<GuildModulesConfig['ai']>;

export async function generateAiAssistantReply(params: {
  prompt: string;
  cfg: AiConfig;
  serverName: string;
  username: string;
}): Promise<string> {
  const cleanPrompt = params.prompt.trim().slice(0, 600);
  if (!cleanPrompt) {
    return 'Bitte gib eine Frage oder ein Thema an.';
  }

  const personaIntro: Record<AiConfig['personality'], string> = {
    helpful: 'Hilfsbereiter Community-Assistent',
    concise: 'Kompakter Fakten-Assistent',
    moderator: 'Moderations- & Regel-Assistent',
    creative: 'Kreativer Event- & Community-Ideengeber',
  };

  // Optional live Gemini integration if server owner explicitly configures GEMINI_API_KEY
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey.trim()
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${params.cfg.systemPrompt || 'Du bist der freundliche MeeTwo Discord-Server-Assistent.'}\nRolle: ${personaIntro[params.cfg.personality]}\nServer: ${params.serverName}\nNutzer: ${params.username}\nAnfrage: ${cleanPrompt}\nAntworte kurz und präzise auf Deutsch.`,
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (response.ok) {
        const payload = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text.slice(0, 1800);
      }
    } catch {
      // Fall through to deterministic server-side helper
    }
  }

  // Deterministic, 100% free local helper when no external AI key is configured
  const lower = cleanPrompt.toLowerCase();
  if (lower.includes('regel') || lower.includes('mod') || lower.includes('warn')) {
    return `🛡️ **Moderations-Hinweis (${params.serverName}):** Nutze \`/warn\`, \`/mute\`, \`/kick\` oder \`/ban\` für direkte Aktionen. Alle Regeln & Auto-Mod-Filter lassen sich jederzeit im MeeTwo-Dashboard unter *Moderation* anpassen.`;
  }
  if (lower.includes('level') || lower.includes('xp') || lower.includes('rang')) {
    return `🏆 **Leveling-Hilfe:** Aktive Nachrichten und Voice-Zeit vergeben XP. Prüfe deinen Fortschritt mit \`/rank\` oder die Server-Top-Liste mit \`/leaderboard\`.`;
  }
  return `✨ **MeeTwo Assistent (${personaIntro[params.cfg.personality]}):** Anfrage von **${params.username}** auf **${params.serverName}** erhalten: *„${cleanPrompt}“*.\nTipp: Hinterlege optional einen \`GEMINI_API_KEY\` in der Server-\`.env\`, um generative Antworten freizuschalten (standardmäßig 100% kostenlos ohne externe API-Kosten).`;
}

export const aiPlugin: MeeTwoPlugin<AiConfig> = {
  id: 'ai',
  name: 'KI-Assistent (Optional)',
  description: 'Optionaler Server-Assistent, Moderations-Hilfe & Kanal-Zusammenfassungen ohne Pflicht-Abo.',
  category: 'optional',
  icon: 'Bot',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks'],

  getDefaultConfig() {
    return createDefaultModulesConfig().ai!;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['KI-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().ai!;
    const input = raw as Partial<AiConfig>;
    const allowedPersonalities = ['helpful', 'concise', 'moderator', 'creative'] as const;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        personality:
          input.personality && allowedPersonalities.includes(input.personality)
            ? input.personality
            : base.personality,
        systemPrompt:
          typeof input.systemPrompt === 'string' ? input.systemPrompt.slice(0, 1000) : base.systemPrompt,
        allowedChannels: Array.isArray(input.allowedChannels)
          ? input.allowedChannels.map((c) => String(c).trim()).filter(Boolean).slice(0, 30)
          : base.allowedChannels,
        moderationAssistEnabled:
          typeof input.moderationAssistEnabled === 'boolean'
            ? input.moderationAssistEnabled
            : base.moderationAssistEnabled,
        summarizeEnabled:
          typeof input.summarizeEnabled === 'boolean' ? input.summarizeEnabled : base.summarizeEnabled,
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.ai?.enabled);
  },
};
