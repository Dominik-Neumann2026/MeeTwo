import { ChannelType, EmbedBuilder, type Guild, type GuildMember, type TextChannel } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import { createAuditLogEntry, recordAutomationExecution } from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotCanManageRole } from '../core/permissions.ts';
import { resolvePlaceholders } from '../core/placeholders.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

export type AutomationRule = GuildModulesConfig['automod']['automations'][number];

export function matchesAutomationCondition(
  trigger: AutomationRule['trigger'],
  condition: string,
  payload: { content?: string; level?: number; emoji?: string; roleName?: string }
): boolean {
  const cond = (condition || '').trim().toLowerCase();
  if (!cond) return true;

  if (trigger === 'message_contains' || trigger === 'message_create') {
    return (payload.content || '').toLowerCase().includes(cond);
  }
  if (trigger === 'level_reached') {
    const required = Number(cond.replace(/[^0-9]/g, ''));
    return Number.isFinite(required) && required > 0 ? (payload.level ?? 0) >= required : true;
  }
  if (trigger === 'reaction_added') {
    return (payload.emoji || '').toLowerCase().includes(cond);
  }
  if (trigger === 'role_added' || trigger === 'role_removed') {
    return (payload.roleName || '').toLowerCase() === cond;
  }
  return true;
}

async function executeSingleAction(
  guild: Guild,
  member: GuildMember | null,
  actionType: AutomationRule['action'],
  actionValue: string,
  ruleName: string,
  ctxPostModLog: (payload: {
    title: string;
    action: string;
    actor: string;
    target?: string;
    details: string;
    severity: 'info' | 'warning' | 'critical';
  }) => Promise<boolean>,
  placeholderData: { user: string; username: string; server: string; level?: number }
) {
  const resolved = resolvePlaceholders(actionValue, {
    user: placeholderData.user,
    username: placeholderData.username,
    server: placeholderData.server,
    membercount: guild.memberCount,
    level: placeholderData.level,
  });

  if ((actionType === 'assign_role' || actionType === 'remove_role') && member) {
    const role = guild.roles.cache.find(
      (r) => r.id === actionValue || r.name.toLowerCase() === actionValue.trim().toLowerCase()
    );
    if (role && checkBotCanManageRole(guild.members.me, role.position).allowed) {
      if (actionType === 'assign_role') {
        await member.roles.add(role, `MeeTwo Automation: ${ruleName}`).catch(() => {});
      } else {
        await member.roles.remove(role, `MeeTwo Automation: ${ruleName}`).catch(() => {});
      }
    }
    return;
  }

  if (actionType === 'send_dm' && member) {
    await member.send(resolved).catch(() => {});
    return;
  }

  if (actionType === 'send_message' || actionType === 'send_embed') {
    // Support "#channel: message" syntax or fallback to system/first text channel
    let targetChannel: TextChannel | undefined;
    let body = resolved;
    const match = resolved.match(/^#([^\s:]+):?\s+([\s\S]+)$/);
    if (match) {
      const chName = match[1].toLowerCase();
      body = match[2];
      targetChannel = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === chName
      ) as TextChannel | undefined;
    }
    if (!targetChannel) {
      targetChannel =
        (guild.systemChannel as TextChannel | null) ??
        (guild.channels.cache.find((c) => c.type === ChannelType.GuildText) as TextChannel | undefined);
    }
    if (targetChannel) {
      if (actionType === 'send_embed') {
        const embed = new EmbedBuilder()
          .setTitle(ruleName)
          .setDescription(body.slice(0, 4000))
          .setColor(0x5865f2)
          .setTimestamp();
        await targetChannel.send({ embeds: [embed] }).catch(() => {});
      } else {
        await targetChannel.send(body.slice(0, 2000)).catch(() => {});
      }
    }
    return;
  }

  if (actionType === 'post_modlog') {
    await ctxPostModLog({
      title: `Automation · ${ruleName}`,
      action: 'AUTOMATION_EXECUTED',
      actor: 'MeeTwo Automation',
      target: placeholderData.username,
      details: resolved,
      severity: 'info',
    });
  }
}

export const automationPlugin: MeeTwoPlugin<AutomationRule[]> = {
  id: 'automation',
  name: 'Automations (IF-THEN Engine)',
  description:
    'Zentrale Regel-Engine für 10 Discord-Trigger mit Bedingungen, Mehrfachaktionen und Ausführungsprotokoll.',
  category: 'management',
  icon: 'Workflow',
  configVersion: 2,
  requiredBotPermissions: ['SendMessages', 'EmbedLinks', 'ManageRoles', 'ModerateMembers'],

  getDefaultConfig() {
    return createDefaultModulesConfig().automod.automations;
  },

  validateConfig(raw) {
    if (!Array.isArray(raw)) {
      return { ok: false, errors: ['Automations-Konfiguration muss eine Liste sein.'] };
    }
    return { ok: true, data: raw as AutomationRule[] };
  },

  isEnabled(modules) {
    return Boolean(modules.automod?.automations?.some((a) => a.enabled));
  },

  async handleDiscordEvent(event, ctx) {
    const rules = ctx.guildRecord.modulesConfig.automod.automations.filter((r) => r.enabled);
    if (rules.length === 0) return;

    let trigger: AutomationRule['trigger'] | null = null;
    let guild: Guild | null = null;
    let member: GuildMember | null = null;
    let payload: { content?: string; level?: number; emoji?: string; roleName?: string } = {};

    if (event.type === 'guildMemberAdd') {
      trigger = 'member_join';
      guild = event.member.guild;
      member = event.member;
    } else if (event.type === 'guildMemberRemove') {
      trigger = 'member_leave';
      guild = event.member.guild;
    } else if (event.type === 'messageCreate' && !event.message.author.bot && event.message.guild) {
      trigger = 'message_contains';
      guild = event.message.guild;
      member = event.message.member;
      payload = { content: event.message.content };
    } else if (event.type === 'messageReactionAdd' && !event.user.bot && event.reaction.message.guild) {
      trigger = 'reaction_added';
      guild = event.reaction.message.guild;
      member = await guild.members.fetch(event.user.id).catch(() => null);
      payload = { emoji: event.reaction.emoji.name || '' };
    } else if (event.type === 'levelReached') {
      trigger = 'level_reached';
      guild = event.guild;
      member = event.member;
      payload = { level: event.level };
    } else if (event.type === 'guildMemberUpdate') {
      guild = event.newMember.guild;
      member = event.newMember;
      if (!event.oldMember.premiumSince && event.newMember.premiumSince) {
        trigger = 'boost_added';
      } else {
        const addedRole = event.newMember.roles.cache.find((r) => !event.oldMember.roles.cache.has(r.id));
        const removedRole = event.oldMember.roles.cache.find((r) => !event.newMember.roles.cache.has(r.id));
        if (addedRole) {
          trigger = 'role_added';
          payload = { roleName: addedRole.name };
        } else if (removedRole) {
          trigger = 'role_removed';
          payload = { roleName: removedRole.name };
        }
      }
    }

    if (!trigger || !guild) return;

    const matching = rules.filter((r) => {
      const triggerMatches =
        r.trigger === trigger || (trigger === 'message_contains' && r.trigger === 'message_create');
      return triggerMatches && matchesAutomationCondition(r.trigger, r.condition, payload);
    });

    for (const rule of matching) {
      const username = member?.user.username ?? 'Mitglied';
      const userMention = member ? `<@${member.id}>` : username;
      const actionsList = [
        { type: rule.action, value: rule.actionValue },
        ...(rule.extraActions ?? []),
      ];

      try {
        for (const act of actionsList) {
          await executeSingleAction(
            guild,
            member,
            act.type,
            act.value,
            rule.name,
            ctx.postModLog,
            { user: userMention, username, server: guild.name, level: payload.level }
          );
        }
        await recordAutomationExecution({
          guildId: ctx.guildRecord.id,
          automationName: rule.name,
          triggerEvent: trigger,
          actorId: member?.id ?? null,
          status: 'success',
          details: `${actionsList.length} Aktion(en) ausgeführt`,
        });
        await createAuditLogEntry({
          guildId: ctx.guildRecord.id,
          logType: 'automation',
          severity: 'info',
          action: 'AUTOMATION_TRIGGERED',
          actorName: 'MeeTwo Automation',
          targetName: username,
          details: `Regel „${rule.name}“ (${trigger}) ausgeführt.`,
          postedToDiscord: false,
        });
      } catch (err) {
        await recordAutomationExecution({
          guildId: ctx.guildRecord.id,
          automationName: rule.name,
          triggerEvent: trigger,
          actorId: member?.id ?? null,
          status: 'failed',
          details: err instanceof Error ? err.message : 'Fehler bei Ausführung',
        });
      }
    }
  },
};
