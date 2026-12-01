import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  type ButtonInteraction,
  type Guild,
  type GuildTextBasedChannel,
} from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import {
  createAuditLogEntry,
  createGiveawayRecord,
  drawGiveawayWinners,
  toggleGiveawayEntry,
  updateGiveawayMessageId,
} from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotPermission } from '../core/permissions.ts';
import type { MeeTwoDiscordEvent, MeeTwoPlugin, PluginGuildContext } from '../core/types.ts';

type GiveawaysConfig = GuildModulesConfig['giveaways'];

function buildGiveawayEmbed(params: {
  prize: string;
  winnersCount: number;
  endsAt: Date;
  entriesCount: number;
  requiredRoleName?: string | null;
  status: 'active' | 'ended';
  winners?: string[];
  createdBy: string;
}): EmbedBuilder {
  const unixEnd = Math.floor(params.endsAt.getTime() / 1000);
  const embed = new EmbedBuilder()
    .setColor(params.status === 'active' ? 0x22c55e : 0x64748b)
    .setTitle(params.status === 'active' ? `🎉 Gewinnspiel: ${params.prize}` : `🏁 Beendet: ${params.prize}`)
    .addFields(
      { name: 'Gewinneranzahl', value: String(params.winnersCount), inline: true },
      { name: 'Teilnehmer', value: String(params.entriesCount), inline: true },
      {
        name: params.status === 'active' ? 'Endet' : 'Status',
        value: params.status === 'active' ? `<t:${unixEnd}:R>` : 'Ausgelost',
        inline: true,
      }
    )
    .setFooter({ text: `Erstellt von ${params.createdBy} · MeeTwo Giveaways` })
    .setTimestamp();

  if (params.requiredRoleName) {
    embed.addFields({ name: 'Erforderliche Rolle', value: params.requiredRoleName, inline: false });
  }
  if (params.status === 'ended') {
    const winnerText =
      params.winners && params.winners.length > 0
        ? params.winners.map((id) => `<@${id}>`).join(', ')
        : 'Keine gültigen Teilnehmer';
    embed.setDescription(`**Gewinner:** ${winnerText}`);
  } else {
    embed.setDescription('Klicke auf **🎉 Teilnehmen**, um am Gewinnspiel teilzunehmen oder deine Teilnahme zurückzuziehen.');
  }
  return embed;
}

export async function createAndPostGiveaway(params: {
  guild: Guild;
  guildDbId: number;
  channel: GuildTextBasedChannel;
  prize: string;
  winnersCount: number;
  durationMinutes: number;
  requiredRoleName?: string | null;
  createdBy: string;
}): Promise<{ ok: boolean; giveawayId?: number; message?: string }> {
  const permCheck = checkBotPermission(params.guild, 1n << 11n, 'SendMessages', params.channel);
  if (!permCheck.allowed) {
    return { ok: false, message: permCheck.reason };
  }

  const endsAt = new Date(Date.now() + Math.max(1, params.durationMinutes) * 60_000);
  const roleObj = params.requiredRoleName
    ? params.guild.roles.cache.find((r) => r.name.toLowerCase() === params.requiredRoleName!.toLowerCase())
    : null;

  const record = await createGiveawayRecord({
    guildId: params.guildDbId,
    channelId: params.channel.id,
    prize: params.prize.slice(0, 120),
    winnersCount: Math.max(1, Math.min(20, params.winnersCount)),
    requiredRoleId: roleObj?.id ?? null,
    endsAt,
    createdBy: params.createdBy,
  });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`gw:enter:${record.id}`)
      .setLabel('🎉 Teilnehmen (0)')
      .setStyle(ButtonStyle.Success)
  );

  const embed = buildGiveawayEmbed({
    prize: record.prize,
    winnersCount: record.winnersCount,
    endsAt,
    entriesCount: 0,
    requiredRoleName: roleObj?.name ?? params.requiredRoleName,
    status: 'active',
    createdBy: params.createdBy,
  });

  const sent = await params.channel.send({ embeds: [embed], components: [row] });
  await updateGiveawayMessageId(record.id, sent.id);

  await createAuditLogEntry({
    guildId: params.guildDbId,
    logType: 'system',
    severity: 'info',
    action: 'Giveaway gestartet',
    actorName: params.createdBy,
    channelName: `#${params.channel.name}`,
    details: `Gewinnspiel #${record.id}: ${record.prize} (${record.winnersCount} Gewinner, ${params.durationMinutes} Min.)`,
    postedToDiscord: true,
  });

  return { ok: true, giveawayId: record.id, message: `Gewinnspiel #${record.id} in <#${params.channel.id}> gestartet.` };
}

export async function rerollGiveaway(
  guild: Guild,
  giveawayId: number
): Promise<{ ok: boolean; winners: string[]; message: string }> {
  const result = await drawGiveawayWinners(giveawayId);
  if (!result) {
    return { ok: false, winners: [], message: 'Gewinnspiel nicht gefunden.' };
  }
  const channel = guild.channels.cache.get(result.giveaway.channelId);
  if (channel && channel.isTextBased() && channel.type !== ChannelType.GuildVoice) {
    const winnerText =
      result.winners.length > 0 ? result.winners.map((id) => `<@${id}>`).join(', ') : 'Keine Teilnehmer';
    await channel
      .send(`🔁 **Gewinnspiel-Reroll (#${giveawayId}) – ${result.giveaway.prize}:** Neue Gewinner: ${winnerText}`)
      .catch(() => null);
  }
  return {
    ok: true,
    winners: result.winners,
    message:
      result.winners.length > 0
        ? `Neu ausgelost: ${result.winners.map((id) => `<@${id}>`).join(', ')}`
        : 'Keine Teilnehmer zum Auslosen vorhanden.',
  };
}

async function handleGiveawayButton(interaction: ButtonInteraction): Promise<boolean> {
  if (!interaction.customId.startsWith('gw:enter:')) return false;
  const gwId = Number.parseInt(interaction.customId.split(':')[2] ?? '', 10);
  if (!Number.isFinite(gwId)) return false;

  const result = await toggleGiveawayEntry(gwId, interaction.user.id, interaction.user.username);
  if (!result.giveaway) {
    await interaction.reply({ content: 'Dieses Gewinnspiel existiert nicht mehr.', ephemeral: true });
    return true;
  }
  if (result.giveaway.status !== 'active') {
    await interaction.reply({ content: 'Dieses Gewinnspiel ist bereits beendet.', ephemeral: true });
    return true;
  }

  if (result.giveaway.requiredRoleId && interaction.inCachedGuild()) {
    const hasRole = interaction.member.roles.cache.has(result.giveaway.requiredRoleId);
    if (!hasRole && result.entered) {
      await toggleGiveawayEntry(gwId, interaction.user.id, interaction.user.username);
      await interaction.reply({
        content: `Für dieses Gewinnspiel benötigst du die Rolle <@&${result.giveaway.requiredRoleId}>.`,
        ephemeral: true,
      });
      return true;
    }
  }

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`gw:enter:${gwId}`)
      .setLabel(`🎉 Teilnehmen (${result.totalEntries})`)
      .setStyle(ButtonStyle.Success)
  );

  const requiredRoleName =
    result.giveaway.requiredRoleId && interaction.guild
      ? interaction.guild.roles.cache.get(result.giveaway.requiredRoleId)?.name
      : undefined;

  const updatedEmbed = buildGiveawayEmbed({
    prize: result.giveaway.prize,
    winnersCount: result.giveaway.winnersCount,
    endsAt: new Date(result.giveaway.endsAt),
    entriesCount: result.totalEntries,
    requiredRoleName,
    status: 'active',
    createdBy: result.giveaway.createdBy,
  });

  await interaction.message.edit({ embeds: [updatedEmbed], components: [row] }).catch(() => null);
  await interaction.reply({
    content: result.entered
      ? `🎉 Du nimmst jetzt am Gewinnspiel **${result.giveaway.prize}** teil! (Teilnehmer gesamt: ${result.totalEntries})`
      : `Du hast deine Teilnahme an **${result.giveaway.prize}** zurückgezogen.`,
    ephemeral: true,
  });
  return true;
}

export const giveawaysPlugin: MeeTwoPlugin<GiveawaysConfig> = {
  id: 'giveaways',
  name: 'Giveaways',
  description: 'Interaktive Gewinnspiele mit Teilnahmefiltern, Button-Eintragung, Timer und automatischer Ziehung.',
  category: 'engagement',
  icon: 'Gift',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks'],

  getDefaultConfig() {
    return createDefaultModulesConfig().giveaways;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Giveaways-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().giveaways;
    const input = raw as Partial<GiveawaysConfig>;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        defaultChannelName:
          typeof input.defaultChannelName === 'string' && input.defaultChannelName.trim()
            ? input.defaultChannelName.trim()
            : '#giveaways',
        activeGiveaways: Array.isArray(input.activeGiveaways) ? input.activeGiveaways.slice(0, 50) : [],
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.giveaways?.enabled);
  },

  async handleDiscordEvent(event: MeeTwoDiscordEvent, _ctx: PluginGuildContext) {
    if (event.type === 'buttonInteraction') {
      return handleGiveawayButton(event.interaction);
    }
    return false;
  },
};
