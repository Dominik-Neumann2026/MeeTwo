import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type ButtonInteraction,
  type Guild,
  type GuildTextBasedChannel,
} from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { castPollVote, createAuditLogEntry, createPollRecord } from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotPermission } from '../core/permissions.ts';
import type { MeeTwoDiscordEvent, MeeTwoPlugin, PluginGuildContext } from '../core/types.ts';

type PollsConfig = NonNullable<GuildModulesConfig['polls']>;

function renderPollBar(count: number, total: number): string {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const filled = Math.round(pct / 10);
  return `${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${pct}% (${count})`;
}

function buildPollEmbed(params: {
  question: string;
  options: string[];
  counts: number[];
  totalVotes: number;
  multiSelect: boolean;
  endsAt?: Date | null;
  createdBy: string;
}): EmbedBuilder {
  const lines = params.options.map(
    (opt, idx) => `**${idx + 1}. ${opt}**\n\`${renderPollBar(params.counts[idx] ?? 0, params.totalVotes)}\``
  );

  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(`📊 Umfrage: ${params.question}`)
    .setDescription(lines.join('\n\n'))
    .addFields(
      { name: 'Modus', value: params.multiSelect ? 'Mehrfachauswahl' : 'Einzelabstimmung', inline: true },
      { name: 'Stimmen', value: String(params.totalVotes), inline: true },
      {
        name: 'Ende',
        value: params.endsAt ? `<t:${Math.floor(params.endsAt.getTime() / 1000)}:R>` : 'Offen',
        inline: true,
      }
    )
    .setFooter({ text: `Erstellt von ${params.createdBy} · MeeTwo Polls` })
    .setTimestamp();

  return embed;
}

export async function createAndPostPoll(params: {
  guild: Guild;
  guildDbId: number;
  channel: GuildTextBasedChannel;
  question: string;
  options: string[];
  multiSelect: boolean;
  durationMinutes?: number;
  allowedRoleName?: string;
  createdBy: string;
}): Promise<{ ok: boolean; pollId?: number; message: string }> {
  const permCheck = checkBotPermission(params.guild, 1n << 11n, 'SendMessages', params.channel);
  if (!permCheck.allowed) {
    return { ok: false, message: permCheck.reason ?? 'Keine Sendeberechtigung.' };
  }

  const cleanOptions = params.options.map((o) => o.trim()).filter(Boolean).slice(0, 10);
  if (cleanOptions.length < 2) {
    return { ok: false, message: 'Eine Umfrage benötigt mindestens 2 Antwortoptionen.' };
  }

  const endsAt =
    params.durationMinutes && params.durationMinutes > 0
      ? new Date(Date.now() + params.durationMinutes * 60_000)
      : null;

  const allowedRole = params.allowedRoleName
    ? params.guild.roles.cache.find((r) => r.name.toLowerCase() === params.allowedRoleName!.toLowerCase())
    : null;

  const record = await createPollRecord({
    guildId: params.guildDbId,
    channelId: params.channel.id,
    question: params.question.slice(0, 200),
    options: cleanOptions,
    multiSelect: params.multiSelect,
    allowedRoleId: allowedRole?.id ?? null,
    endsAt,
    createdBy: params.createdBy,
  });

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < cleanOptions.length; i += 5) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    for (let j = i; j < Math.min(i + 5, cleanOptions.length); j++) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`poll:vote:${record.id}:${j}`)
          .setLabel(`${j + 1}. ${cleanOptions[j].slice(0, 65)}`)
          .setStyle(ButtonStyle.Primary)
      );
    }
    rows.push(row);
  }

  const embed = buildPollEmbed({
    question: record.question,
    options: cleanOptions,
    counts: cleanOptions.map(() => 0),
    totalVotes: 0,
    multiSelect: record.multiSelect,
    endsAt,
    createdBy: params.createdBy,
  });

  await params.channel.send({ embeds: [embed], components: rows });

  await createAuditLogEntry({
    guildId: params.guildDbId,
    logType: 'system',
    severity: 'info',
    action: 'Umfrage erstellt',
    actorName: params.createdBy,
    channelName: `#${params.channel.name}`,
    details: `Umfrage #${record.id}: ${record.question} (${cleanOptions.length} Optionen)`,
    postedToDiscord: true,
  });

  return { ok: true, pollId: record.id, message: `Umfrage #${record.id} gestartet.` };
}

async function handlePollButton(interaction: ButtonInteraction): Promise<boolean> {
  if (!interaction.customId.startsWith('poll:vote:')) return false;
  const parts = interaction.customId.split(':');
  const pollId = Number.parseInt(parts[2] ?? '', 10);
  const optIdx = Number.parseInt(parts[3] ?? '', 10);
  if (!Number.isFinite(pollId) || !Number.isFinite(optIdx)) return false;

  const result = await castPollVote(pollId, interaction.user.id, optIdx);
  if (!result) {
    await interaction.reply({ content: 'Diese Umfrage ist bereits geschlossen oder nicht mehr verfügbar.', ephemeral: true });
    return true;
  }

  if (result.poll.allowedRoleId && interaction.inCachedGuild()) {
    if (!interaction.member.roles.cache.has(result.poll.allowedRoleId)) {
      await interaction.reply({
        content: `Nur Mitglieder mit der Rolle <@&${result.poll.allowedRoleId}> dürfen abstimmen.`,
        ephemeral: true,
      });
      return true;
    }
  }

  const embed = buildPollEmbed({
    question: result.poll.question,
    options: result.poll.options,
    counts: result.counts,
    totalVotes: result.totalVotes,
    multiSelect: result.poll.multiSelect,
    endsAt: result.poll.endsAt ? new Date(result.poll.endsAt) : null,
    createdBy: result.poll.createdBy,
  });

  await interaction.message.edit({ embeds: [embed] }).catch(() => null);
  await interaction.reply({
    content: `✅ Deine Stimme für **${result.poll.options[optIdx] ?? `Option ${optIdx + 1}`}** wurde gezählt.`,
    ephemeral: true,
  });
  return true;
}

export const pollsPlugin: MeeTwoPlugin<PollsConfig> = {
  id: 'polls',
  name: 'Umfragen (Polls)',
  description: 'Einzel- und Mehrfachauswahl-Umfragen mit Live-Fortschrittsbalken, Rollenfilter und automatischer Auswertung.',
  category: 'engagement',
  icon: 'BarChart3',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks'],

  getDefaultConfig() {
    return createDefaultModulesConfig().polls!;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Polls-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().polls!;
    const input = raw as Partial<PollsConfig>;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        defaultChannelName:
          typeof input.defaultChannelName === 'string' && input.defaultChannelName.trim()
            ? input.defaultChannelName.trim()
            : base.defaultChannelName,
        allowMultiSelect: typeof input.allowMultiSelect === 'boolean' ? input.allowMultiSelect : base.allowMultiSelect,
        defaultDurationMinutes: Math.max(
          1,
          Math.min(10080, Number(input.defaultDurationMinutes ?? base.defaultDurationMinutes))
        ),
        allowedRoleName: typeof input.allowedRoleName === 'string' ? input.allowedRoleName.trim() : '',
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.polls?.enabled ?? modules.utilities?.pollsEnabled);
  },

  async handleDiscordEvent(event: MeeTwoDiscordEvent, _ctx: PluginGuildContext) {
    if (event.type === 'buttonInteraction') {
      return handlePollButton(event.interaction);
    }
    return false;
  },
};
