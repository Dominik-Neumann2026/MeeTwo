import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  type Guild,
  type TextChannel,
} from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotCanManageRole } from '../core/permissions.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type ReactionRolesConfig = GuildModulesConfig['reactionRoles'];

export async function publishReactionRoleMenu(
  guild: Guild,
  menu: ReactionRolesConfig['menus'][number]
): Promise<string | null> {
  const cleanName = menu.channelName.replace(/^#/, '').toLowerCase();
  const ch = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && (c.id === menu.channelName || c.name.toLowerCase() === cleanName)
  ) as TextChannel | undefined;
  if (!ch) return null;

  const embed = new EmbedBuilder()
    .setTitle(menu.title || 'Rollen-Auswahl')
    .setDescription(
      menu.description ||
        menu.items.map((it) => `${it.emoji} **${it.label || it.roleName}** — \`@${it.roleName}\``).join('\n')
    )
    .setColor(0x5865f2)
    .setFooter({ text: `Modus: ${menu.mode.toUpperCase()} · MeeTwo Reaction Roles` });

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  const items = menu.items.slice(0, 25);
  for (let i = 0; i < items.length; i += 5) {
    const slice = items.slice(i, i + 5);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      slice.map((item, idx) =>
        new ButtonBuilder()
          .setCustomId(`rr:${menu.id}:${i + idx}`)
          .setLabel(`${item.emoji ? `${item.emoji} ` : ''}${item.label || item.roleName}`.slice(0, 80))
          .setStyle(ButtonStyle.Secondary)
      )
    );
    rows.push(row);
  }

  const sent = await ch.send({ embeds: [embed], components: rows });
  return sent.id;
}

export const reactionRolesPlugin: MeeTwoPlugin<ReactionRolesConfig> = {
  id: 'reactionRoles',
  name: 'Reaction Roles & Self-Roles',
  description:
    'Interaktive Rollen-Panels mit Buttons und Emoji-Reaktionen in den Modi Normal, Unique und Verify.',
  category: 'community',
  icon: 'Sliders',
  configVersion: 2,
  requiredBotPermissions: ['SendMessages', 'EmbedLinks', 'AddReactions', 'ManageRoles'],

  getDefaultConfig() {
    return createDefaultModulesConfig().reactionRoles;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ungültige Reaction-Roles-Konfiguration.'] };
    }
    const obj = raw as Partial<ReactionRolesConfig>;
    return { ok: true, data: { ...this.getDefaultConfig(), ...obj } };
  },

  isEnabled(modules) {
    return Boolean(modules.reactionRoles?.enabled);
  },

  async handleDiscordEvent(event, ctx) {
    const cfg = ctx.guildRecord.modulesConfig.reactionRoles;

    // 1. Button-based Self Roles (`rr:<menuId>:<itemIdx>`)
    if (event.type === 'buttonInteraction') {
      const interaction = event.interaction;
      if (!interaction.customId.startsWith('rr:') || !interaction.guild) return false;
      const [, menuId, idxStr] = interaction.customId.split(':');
      const menu = cfg.menus.find((m) => m.id === menuId);
      const item = menu?.items[Number(idxStr)];
      if (!menu || !item) {
        await interaction.reply({ content: 'Dieses Rollen-Menü ist nicht mehr aktiv.', ephemeral: true });
        return true;
      }

      const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
      const targetRole = interaction.guild.roles.cache.find(
        (r) => r.id === item.roleName || r.name.toLowerCase() === item.roleName.toLowerCase()
      );
      if (!member || !targetRole) {
        await interaction.reply({ content: `Rolle „${item.roleName}“ wurde auf dem Server nicht gefunden.`, ephemeral: true });
        return true;
      }

      const check = checkBotCanManageRole(interaction.guild.members.me, targetRole.position);
      if (!check.allowed) {
        await interaction.reply({ content: check.reason || 'Rolle kann nicht verwaltet werden.', ephemeral: true });
        return true;
      }

      const hasRole = member.roles.cache.has(targetRole.id);
      if (menu.mode === 'verify') {
        if (!hasRole) await member.roles.add(targetRole, 'MeeTwo Verify Role');
        await interaction.reply({ content: `✅ Verifizierung abgeschlossen: Rolle **${targetRole.name}** zugewiesen.`, ephemeral: true });
        return true;
      }

      if (hasRole) {
        await member.roles.remove(targetRole, 'MeeTwo Self-Role Toggle');
        await interaction.reply({ content: `Rolle **${targetRole.name}** entfernt.`, ephemeral: true });
        return true;
      }

      if (menu.mode === 'unique') {
        for (const other of menu.items) {
          if (other.roleName === item.roleName) continue;
          const otherRole = interaction.guild.roles.cache.find(
            (r) => r.id === other.roleName || r.name.toLowerCase() === other.roleName.toLowerCase()
          );
          if (otherRole && member.roles.cache.has(otherRole.id)) {
            await member.roles.remove(otherRole, 'MeeTwo Unique Role Switch').catch(() => {});
          }
        }
      }

      await member.roles.add(targetRole, 'MeeTwo Self-Role');
      await interaction.reply({ content: `✅ Rolle **${targetRole.name}** zugewiesen.`, ephemeral: true });
      return true;
    }

    // 2. Classic Emoji Reaction Roles
    if (event.type === 'messageReactionAdd' || event.type === 'messageReactionRemove') {
      const { reaction, user } = event;
      if (user.bot) return;
      const guild = reaction.message.guild;
      if (!guild) return;

      const emojiKey = reaction.emoji.name || reaction.emoji.id || '';
      const matchedMenu = cfg.menus.find(
        (m) =>
          (!m.discordMessageId || m.discordMessageId === reaction.message.id) &&
          m.items.some((it) => it.emoji === emojiKey)
      );
      if (!matchedMenu) return;

      const matchedItem = matchedMenu.items.find((it) => it.emoji === emojiKey);
      if (!matchedItem) return;

      const member = await guild.members.fetch(user.id).catch(() => null);
      const role = guild.roles.cache.find(
        (r) => r.id === matchedItem.roleName || r.name.toLowerCase() === matchedItem.roleName.toLowerCase()
      );
      if (!member || !role) return;
      if (!checkBotCanManageRole(guild.members.me, role.position).allowed) return;

      if (event.type === 'messageReactionAdd') {
        await member.roles.add(role, 'MeeTwo Reaction Role').catch(() => {});
      } else if (matchedMenu.mode !== 'verify') {
        await member.roles.remove(role, 'MeeTwo Reaction Role Removed').catch(() => {});
      }
    }
  },
};
