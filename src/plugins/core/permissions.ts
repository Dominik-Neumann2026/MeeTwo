import { PermissionsBitField, type Guild, type GuildMember, type GuildTextBasedChannel } from 'discord.js';

/**
 * Minimal, explicit Discord Bot Permissions required for all MeeTwo plugins.
 * Deliberately excludes PermissionsBitField.Flags.Administrator (bit 8).
 */
export const MINIMAL_BOT_PERMISSIONS: ReadonlyArray<{ name: string; flag: bigint }> = [
  { name: 'ViewChannel', flag: PermissionsBitField.Flags.ViewChannel },
  { name: 'SendMessages', flag: PermissionsBitField.Flags.SendMessages },
  { name: 'SendMessagesInThreads', flag: PermissionsBitField.Flags.SendMessagesInThreads },
  { name: 'EmbedLinks', flag: PermissionsBitField.Flags.EmbedLinks },
  { name: 'AttachFiles', flag: PermissionsBitField.Flags.AttachFiles },
  { name: 'ReadMessageHistory', flag: PermissionsBitField.Flags.ReadMessageHistory },
  { name: 'AddReactions', flag: PermissionsBitField.Flags.AddReactions },
  { name: 'ManageMessages', flag: PermissionsBitField.Flags.ManageMessages },
  { name: 'ManageRoles', flag: PermissionsBitField.Flags.ManageRoles },
  { name: 'ManageChannels', flag: PermissionsBitField.Flags.ManageChannels },
  { name: 'KickMembers', flag: PermissionsBitField.Flags.KickMembers },
  { name: 'BanMembers', flag: PermissionsBitField.Flags.BanMembers },
  { name: 'ModerateMembers', flag: PermissionsBitField.Flags.ModerateMembers },
  { name: 'ManageNicknames', flag: PermissionsBitField.Flags.ManageNicknames },
  { name: 'ViewAuditLog', flag: PermissionsBitField.Flags.ViewAuditLog },
  { name: 'Connect', flag: PermissionsBitField.Flags.Connect },
  { name: 'Speak', flag: PermissionsBitField.Flags.Speak },
  { name: 'MoveMembers', flag: PermissionsBitField.Flags.MoveMembers },
];

export function getMinimalBotPermissionsBigInt(): bigint {
  return MINIMAL_BOT_PERMISSIONS.reduce((acc, item) => acc | item.flag, 0n);
}

export function getMinimalBotPermissionsString(): string {
  return getMinimalBotPermissionsBigInt().toString();
}

export function getMinimalBotInviteUrl(clientId?: string): string | null {
  const id = clientId ?? process.env.DISCORD_CLIENT_ID;
  if (!id) return null;
  const params = new URLSearchParams({
    client_id: id,
    permissions: getMinimalBotPermissionsString(),
    scope: 'bot applications.commands',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

export function checkBotPermission(
  guild: Guild,
  flag: bigint,
  permissionLabel: string,
  channel?: GuildTextBasedChannel | null
): PermissionCheckResult {
  const me = guild.members.me;
  if (!me) {
    return { allowed: false, reason: 'Bot-Mitgliedsprofil im Server nicht verfügbar.' };
  }
  const perms = channel ? channel.permissionsFor(me) : me.permissions;
  if (!perms?.has(flag)) {
    return {
      allowed: false,
      reason: `MeeTwo fehlt die Discord-Berechtigung „${permissionLabel}“.`,
    };
  }
  return { allowed: true };
}

export function checkMemberHierarchy(
  actor: GuildMember | null,
  botMember: GuildMember | null,
  target: GuildMember
): PermissionCheckResult {
  if (target.id === target.guild.ownerId) {
    return { allowed: false, reason: 'Aktion auf den Server-Eigentümer ist nicht zulässig.' };
  }
  if (botMember && target.roles.highest.comparePositionTo(botMember.roles.highest) >= 0) {
    return {
      allowed: false,
      reason: 'Die höchste Rolle des Zielmitglieds steht über oder gleich der MeeTwo-Rolle.',
    };
  }
  if (
    actor &&
    actor.id !== target.guild.ownerId &&
    target.roles.highest.comparePositionTo(actor.roles.highest) >= 0
  ) {
    return {
      allowed: false,
      reason: 'Deine Rolle muss über der höchsten Rolle des Zielmitglieds liegen.',
    };
  }
  return { allowed: true };
}

export function checkBotCanManageRole(botMember: GuildMember | null, targetRolePosition: number): PermissionCheckResult {
  if (!botMember) {
    return { allowed: false, reason: 'Bot-Mitgliedsprofil nicht geladen.' };
  }
  if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    return { allowed: false, reason: 'MeeTwo fehlt die Berechtigung „Rollen verwalten“.' };
  }
  if (botMember.roles.highest.position <= targetRolePosition) {
    return {
      allowed: false,
      reason: 'Die Zielrolle steht in der Discord-Hierarchie über oder gleich der MeeTwo-Rolle.',
    };
  }
  return { allowed: true };
}
