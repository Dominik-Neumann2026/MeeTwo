import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionsBitField,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type GuildTextBasedChannel,
} from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import {
  appendTicketMessage,
  createAuditLogEntry,
  createTicketRecord,
  getTicketByChannelId,
  updateTicketStatus,
} from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotPermission } from '../core/permissions.ts';
import type { MeeTwoDiscordEvent, MeeTwoPlugin, PluginGuildContext } from '../core/types.ts';

type TicketingConfig = GuildModulesConfig['ticketing'];

export async function publishTicketPanel(
  guild: Guild,
  channel: GuildTextBasedChannel,
  cfg: TicketingConfig
): Promise<{ ok: boolean; message: string }> {
  const permCheck = checkBotPermission(guild, PermissionsBitField.Flags.SendMessages, 'SendMessages', channel);
  if (!permCheck.allowed) {
    return { ok: false, message: permCheck.reason ?? 'Keine Sendeberechtigung.' };
  }

  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(cfg.panelTitle || 'Support-Ticket erstellen')
    .setDescription(
      cfg.panelDescription ||
        'Klicke auf den Button unten, um einen privaten Support-Kanal mit unserem Team zu eröffnen.'
    )
    .setFooter({ text: 'MeeTwo Ticketsystem · 100% Kostenlos' })
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket:create')
      .setLabel('🎫 Ticket erstellen')
      .setStyle(ButtonStyle.Primary)
  );

  await channel.send({ embeds: [embed], components: [row] });
  return { ok: true, message: `Ticket-Panel in <#${channel.id}> veröffentlicht.` };
}

export async function createPrivateTicketChannel(params: {
  guild: Guild;
  guildDbId: number;
  member: GuildMember;
  subject: string;
  cfg: TicketingConfig;
}): Promise<{ ok: boolean; channelId?: string; ticketNumber?: number; message: string }> {
  const permCheck = checkBotPermission(params.guild, PermissionsBitField.Flags.ManageChannels, 'ManageChannels');
  if (!permCheck.allowed) {
    return { ok: false, message: permCheck.reason ?? 'MeeTwo benötigt ManageChannels für Ticket-Kanäle.' };
  }

  const ticket = await createTicketRecord({
    guildId: params.guildDbId,
    categoryName: params.cfg.categoryName || 'Support',
    authorDiscordId: params.member.id,
    authorName: params.member.user.username,
    subject: params.subject.slice(0, 120) || 'Allgemeine Support-Anfrage',
  });

  const category = params.guild.channels.cache.find(
    (c) =>
      c.type === ChannelType.GuildCategory &&
      c.name.toLowerCase() === (params.cfg.categoryName || 'support').toLowerCase()
  );

  const supportRole = params.cfg.supportRoleName
    ? params.guild.roles.cache.find((r) => r.name.toLowerCase() === params.cfg.supportRoleName.toLowerCase())
    : null;

  const overwrites = [
    {
      id: params.guild.roles.everyone.id,
      deny: [PermissionsBitField.Flags.ViewChannel],
    },
    {
      id: params.member.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    },
  ];

  if (params.guild.members.me) {
    overwrites.push({
      id: params.guild.members.me.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ManageChannels,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    });
  }

  if (supportRole) {
    overwrites.push({
      id: supportRole.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    });
  }

  const safeSlug = params.member.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
  const createdChannel = await params.guild.channels.create({
    name: `ticket-${ticket.ticketNumber}-${safeSlug}`,
    type: ChannelType.GuildText,
    parent: category?.id,
    topic: `MeeTwo Ticket #${ticket.ticketNumber} · Erstellt von ${params.member.user.username} · Thema: ${ticket.subject}`,
    permissionOverwrites: overwrites,
  });

  await updateTicketStatus(ticket.id, { channelId: createdChannel.id });

  const embed = new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle(`🎫 Ticket #${ticket.ticketNumber}`)
    .setDescription(
      `Willkommen <@${params.member.id}>! Beschreibe dein Anliegen so genau wie möglich.\n**Thema:** ${ticket.subject}`
    )
    .addFields(
      { name: 'Kategorie', value: ticket.categoryName, inline: true },
      { name: 'Status', value: 'Offen', inline: true }
    )
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:claim:${ticket.id}`)
      .setLabel('🙋 Übernehmen')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`ticket:close:${ticket.id}`)
      .setLabel('🔒 Ticket schließen')
      .setStyle(ButtonStyle.Danger)
  );

  await createdChannel.send({
    content: supportRole ? `<@${params.member.id}> <@&${supportRole.id}>` : `<@${params.member.id}>`,
    embeds: [embed],
    components: [row],
  });

  await createAuditLogEntry({
    guildId: params.guildDbId,
    logType: 'system',
    severity: 'info',
    action: `Ticket #${ticket.ticketNumber} eröffnet`,
    actorName: params.member.user.username,
    channelName: `#${createdChannel.name}`,
    details: `Privater Support-Kanal für „${ticket.subject}“ erstellt.`,
    postedToDiscord: true,
  });

  return {
    ok: true,
    channelId: createdChannel.id,
    ticketNumber: ticket.ticketNumber,
    message: `🎫 Ticket **#${ticket.ticketNumber}** wurde in <#${createdChannel.id}> eröffnet.`,
  };
}

async function handleTicketButton(interaction: ButtonInteraction, ctx: PluginGuildContext): Promise<boolean> {
  if (!interaction.customId.startsWith('ticket:')) return false;
  if (!interaction.inCachedGuild()) return false;

  const cfg = ctx.guildRecord.modulesConfig.ticketing;

  if (interaction.customId === 'ticket:create') {
    await interaction.deferReply({ ephemeral: true });
    const res = await createPrivateTicketChannel({
      guild: interaction.guild,
      guildDbId: ctx.guildRecord.id,
      member: interaction.member,
      subject: 'Support-Anfrage über Ticket-Panel',
      cfg,
    });
    await interaction.editReply({ content: res.message });
    return true;
  }

  const [, action, idStr] = interaction.customId.split(':');
  const ticketId = Number.parseInt(idStr ?? '', 10);
  if (!Number.isFinite(ticketId)) return false;

  if (action === 'claim') {
    const updated = await updateTicketStatus(ticketId, {
      status: 'claimed',
      assigneeId: interaction.user.id,
      assigneeName: interaction.user.username,
    });
    await interaction.reply({
      content: updated
        ? `🙋 Ticket **#${updated.ticketNumber}** wurde von <@${interaction.user.id}> übernommen.`
        : 'Ticket nicht gefunden.',
    });
    return true;
  }

  if (action === 'close') {
    const updated = await updateTicketStatus(ticketId, { status: 'closed' });
    await interaction.reply({
      content: updated
        ? `🔒 Ticket **#${updated.ticketNumber}** wurde von <@${interaction.user.id}> geschlossen. ${
            cfg.saveTranscripts ? 'Transkript wurde in PostgreSQL gespeichert.' : ''
          } Kanal wird in 5 Sekunden archiviert/gelöscht.`
        : 'Ticket nicht gefunden.',
    });

    if (updated) {
      await createAuditLogEntry({
        guildId: ctx.guildRecord.id,
        logType: 'system',
        severity: 'info',
        action: `Ticket #${updated.ticketNumber} geschlossen`,
        actorName: interaction.user.username,
        channelName: interaction.channel && 'name' in interaction.channel ? `#${interaction.channel.name}` : undefined,
        details: `Ticket von ${updated.authorName} geschlossen.`,
        postedToDiscord: true,
      });

      const ch = interaction.channel;
      if (ch && ch.type === ChannelType.GuildText) {
        setTimeout(() => {
          ch.delete('MeeTwo Ticket geschlossen').catch(() => null);
        }, 5000);
      }
    }
    return true;
  }

  return false;
}

export const ticketsPlugin: MeeTwoPlugin<TicketingConfig> = {
  id: 'ticketing',
  name: 'Ticketsystem',
  description: 'Ticket-Panels, automatische private Support-Kanäle mit Rollenrechten, Claim/Close und Transkripte.',
  category: 'management',
  icon: 'LifeBuoy',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ManageChannels'],

  getDefaultConfig() {
    return createDefaultModulesConfig().ticketing;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ticketsystem-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().ticketing;
    const input = raw as Partial<TicketingConfig>;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        categoryName:
          typeof input.categoryName === 'string' && input.categoryName.trim()
            ? input.categoryName.trim().slice(0, 64)
            : base.categoryName,
        supportRoleName:
          typeof input.supportRoleName === 'string' ? input.supportRoleName.trim().slice(0, 64) : base.supportRoleName,
        panelChannelName:
          typeof input.panelChannelName === 'string' ? input.panelChannelName.trim() : '#support',
        panelTitle:
          typeof input.panelTitle === 'string' && input.panelTitle.trim()
            ? input.panelTitle.trim().slice(0, 120)
            : base.panelTitle,
        panelDescription:
          typeof input.panelDescription === 'string'
            ? input.panelDescription.slice(0, 1000)
            : base.panelDescription,
        saveTranscripts: typeof input.saveTranscripts === 'boolean' ? input.saveTranscripts : base.saveTranscripts,
        openTickets: Array.isArray(input.openTickets) ? input.openTickets.slice(0, 50) : [],
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.ticketing?.enabled);
  },

  async handleDiscordEvent(event: MeeTwoDiscordEvent, ctx: PluginGuildContext) {
    if (event.type === 'buttonInteraction') {
      return handleTicketButton(event.interaction, ctx);
    }

    // Record live ticket channel messages as persistent transcript
    if (event.type === 'messageCreate' && ctx.guildRecord.modulesConfig.ticketing.saveTranscripts) {
      const msg = event.message;
      if (msg.author.bot) return false;
      const ticket = await getTicketByChannelId(msg.channelId);
      if (ticket && ticket.status !== 'closed') {
        await appendTicketMessage({
          ticketId: ticket.id,
          authorDiscordId: msg.author.id,
          authorName: msg.author.username,
          content: msg.content.slice(0, 2000),
        });
      }
    }

    return false;
  },
};
