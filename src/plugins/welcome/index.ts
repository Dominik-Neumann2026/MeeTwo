import { ChannelType, type Guild, type TextChannel } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { createAuditLogEntry } from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotCanManageRole } from '../core/permissions.ts';
import { buildDiscordEmbedFromTemplate, resolvePlaceholders } from '../core/placeholders.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type WelcomeConfig = GuildModulesConfig['welcome'];

function resolveGuildTextChannel(guild: Guild, channelRef: string): TextChannel | undefined {
  const clean = channelRef.replace(/^#/, '').toLowerCase();
  return guild.channels.cache.find(
    (c) =>
      c.type === ChannelType.GuildText &&
      (c.id === channelRef || c.name.toLowerCase() === clean)
  ) as TextChannel | undefined;
}

export const welcomePlugin: MeeTwoPlugin<WelcomeConfig> = {
  id: 'welcome',
  name: 'Welcome, Goodbye & Boosts',
  description:
    'Willkommensnachrichten, individuelle Embeds & Cards, private DMs, Auto-Roles, Abschieds- und Server-Booster-Meldungen.',
  category: 'community',
  icon: 'Sparkles',
  configVersion: 2,
  requiredBotPermissions: ['SendMessages', 'EmbedLinks', 'ManageRoles'],

  getDefaultConfig() {
    return createDefaultModulesConfig().welcome;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ungültige Welcome-Konfiguration.'] };
    }
    const obj = raw as Partial<WelcomeConfig>;
    return { ok: true, data: { ...this.getDefaultConfig(), ...obj } };
  },

  isEnabled(modules) {
    return Boolean(
      modules.welcome?.enabled || modules.welcome?.goodbyeEnabled || modules.welcome?.boostEnabled
    );
  },

  async handleDiscordEvent(event, ctx) {
    const welcome = ctx.guildRecord.modulesConfig.welcome;

    if (event.type === 'guildMemberAdd' && welcome.enabled) {
      const member = event.member;

      // Auto-Role assignment with hierarchy verification
      if (welcome.autoRoleName) {
        const role = member.guild.roles.cache.find(
          (r) => r.id === welcome.autoRoleName || r.name.toLowerCase() === welcome.autoRoleName.toLowerCase()
        );
        if (role && checkBotCanManageRole(member.guild.members.me, role.position).allowed) {
          await member.roles.add(role, 'MeeTwo Auto-Role').catch(() => {});
        }
      }

      const placeholderCtx = {
        user: `<@${member.id}>`,
        username: member.user.username,
        server: member.guild.name,
        membercount: member.guild.memberCount,
        channel: welcome.channelName,
      };

      const ch = resolveGuildTextChannel(member.guild, welcome.channelName);
      let posted = false;

      if (ch) {
        const contentText = resolvePlaceholders(welcome.message, placeholderCtx);
        if (welcome.embed?.enabled !== false) {
          const embed = buildDiscordEmbedFromTemplate(
            welcome.embed ?? {
              enabled: true,
              title: `Willkommen auf ${member.guild.name}!`,
              description: welcome.message,
              color: welcome.cardAccentColor,
              footer: `Mitglied #${member.guild.memberCount} · MeeTwo`,
              includeTimestamp: true,
            },
            placeholderCtx,
            member.user.displayAvatarURL()
          );
          await ch.send({ content: contentText || undefined, embeds: [embed] }).catch(() => {});
          posted = true;
        } else if (contentText) {
          await ch.send(contentText).catch(() => {});
          posted = true;
        }
      }

      if (welcome.sendDm && welcome.dmMessage.trim()) {
        const dmText = resolvePlaceholders(welcome.dmMessage, {
          ...placeholderCtx,
          user: member.user.username,
        });
        await member.send(dmText).catch(() => {});
      }

      await createAuditLogEntry({
        guildId: ctx.guildRecord.id,
        logType: 'member',
        severity: 'info',
        action: 'MEMBER_JOINED',
        actorName: 'MeeTwo Welcome',
        targetName: member.user.username,
        channelName: welcome.channelName,
        details: `Beigetreten · Auto-Rolle: ${welcome.autoRoleName || 'Keine'}`,
        postedToDiscord: posted,
      });
      return;
    }

    if (event.type === 'guildMemberRemove' && welcome.goodbyeEnabled) {
      const member = event.member;
      const ch = resolveGuildTextChannel(
        member.guild,
        welcome.goodbyeChannelName || welcome.channelName
      );
      if (ch) {
        const text = resolvePlaceholders(welcome.goodbyeMessage, {
          user: member.user?.username || 'Mitglied',
          username: member.user?.username || 'Mitglied',
          server: member.guild.name,
          membercount: member.guild.memberCount,
          channel: welcome.goodbyeChannelName || welcome.channelName,
        });
        await ch.send(text).catch(() => {});
      }
      return;
    }

    if (event.type === 'guildMemberUpdate' && welcome.boostEnabled) {
      const hadBoost = Boolean(event.oldMember.premiumSince);
      const hasBoost = Boolean(event.newMember.premiumSince);
      if (!hadBoost && hasBoost) {
        const ch = resolveGuildTextChannel(
          event.newMember.guild,
          welcome.boostChannelName || welcome.channelName
        );
        if (ch) {
          const text = resolvePlaceholders(
            welcome.boostMessage || '🚀 Danke {user} für deinen Server-Boost auf {server}!',
            {
              user: `<@${event.newMember.id}>`,
              username: event.newMember.user.username,
              server: event.newMember.guild.name,
              membercount: event.newMember.guild.memberCount,
            }
          );
          await ch.send(text).catch(() => {});
        }
      }
    }
  },
};
