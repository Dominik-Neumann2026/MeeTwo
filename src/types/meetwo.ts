import type { GuildModulesConfig, SupportedLanguage } from '../db/schema.ts';

export type { GuildModulesConfig, SupportedLanguage };

export interface AuthUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  authProvider: string;
  discordId: string | null;
  discordUsername: string | null;
  systemRole: 'owner' | 'admin' | 'moderator' | 'viewer' | string;
  totpEnabled: boolean;
  totpVerified: boolean;
}

export interface RuntimeStatus {
  tokenConfigured: boolean;
  connected: boolean;
  botTag: string | null;
  connectedGuildCount: number;
  discordOAuthConfigured: boolean;
  botInviteUrl: string | null;
  botPermissionsBitfield: string;
  shardingActive: boolean;
  shardCount: number;
  shardIds: number[];
  supportedLanguages: number;
  registeredPlugins: number;
}

export interface PluginDescriptor {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  configVersion: number;
  requiredBotPermissions: string[];
}

export interface DiscordLiveResources {
  connected: boolean;
  roles: Array<{ id: string; name: string; color: string; position: number; managed?: boolean }>;
  channels: Array<{ id: string; name: string; type: string; categoryName: string | null }>;
}

export interface GuildRecord {
  id: number;
  discordGuildId: string;
  slug: string | null;
  name: string;
  icon: string | null;
  prefix: string;
  language: SupportedLanguage | string;
  modLogChannel: string;
  welcomeChannel: string;
  ownerUid: string;
  memberCount: number;
  shardId: number;
  isPublicLeaderboard: boolean;
  botConnected: boolean;
  modulesConfig: GuildModulesConfig;
  createdAt: string;
}

export interface GuildMembershipRecord {
  id: number;
  guildId: number;
  userUid: string;
  userEmail: string;
  role: 'owner' | 'admin' | 'moderator' | 'viewer' | string;
  createdAt: string;
}

export interface GuildCommandRecord {
  id: number;
  guildId: number;
  name: string;
  category: string;
  description: string;
  responseTemplate: string;
  requiredRole: string;
  cooldownSeconds: number;
  enabled: boolean;
  isCustom: boolean;
  usageCount: number;
  createdAt: string;
}

export interface GuildRoleRecord {
  id: number;
  guildId: number;
  name: string;
  color: string;
  position: number;
  discordRoleId: string | null;
  permissions: string[];
  dashboardAccess: string;
  memberCount: number;
  createdAt: string;
}

export interface GuildChannelRecord {
  id: number;
  guildId: number;
  categoryName: string;
  name: string;
  type: 'text' | 'voice' | 'announcement' | 'forum' | 'stage' | string;
  topic: string | null;
  isPrivate: boolean;
  allowedRoles: string[];
  discordChannelId: string | null;
  position: number;
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  guildId: number;
  logType: string;
  severity: 'info' | 'warning' | 'critical' | string;
  action: string;
  actorName: string;
  targetName: string | null;
  channelName: string | null;
  details: string;
  postedToDiscord: boolean;
  createdAt: string;
}

export interface LeaderboardMemberRecord {
  id: number;
  guildId: number;
  discordUserId: string;
  username: string;
  xp: number;
  level: number;
  messagesCount: number;
  coins: number;
  warnings: number;
  invites: number;
  roleName: string;
  updatedAt: string;
}

export interface MemberWarningRecord {
  id: number;
  guildId: number;
  discordUserId: string;
  username: string;
  moderatorId: string;
  moderatorName: string;
  reason: string;
  active: boolean;
  createdAt: string;
}

export interface PermissionMeta {
  key: string;
  label: string;
  group: string;
}

export interface GeneratorTemplate {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  roles: Array<{
    name: string;
    color: string;
    position: number;
    permissions: string[];
    dashboardAccess: string;
  }>;
  channels: Array<{
    categoryName: string;
    name: string;
    type: 'text' | 'voice' | 'announcement' | 'forum' | 'stage';
    topic: string;
    isPrivate: boolean;
    allowedRoles: string[];
  }>;
}

export interface GuildSnapshotResponse {
  guild: GuildRecord;
  currentGuildRole: string;
  commands: GuildCommandRecord[];
  roles: GuildRoleRecord[];
  channels: GuildChannelRecord[];
  logs: AuditLogRecord[];
  members: LeaderboardMemberRecord[];
  memberships: GuildMembershipRecord[];
  permissionsCatalog: PermissionMeta[];
  generatorTemplates: GeneratorTemplate[];
  runtime: RuntimeStatus;
}

export interface PublicDirectoryServer {
  id: number;
  slug: string | null;
  name: string;
  icon: string | null;
  language: string;
  memberCount: number;
  shardId: number;
  createdAt: string;
}

export interface PublicDirectoryResponse {
  servers: PublicDirectoryServer[];
  platformStats: {
    totalGuilds: number;
    totalMembers: number;
    supportedLanguages: number;
    shardsAllocated: number;
  };
}

export interface PublicLeaderboardResponse {
  guild: {
    id: number;
    name: string;
    language: string;
    memberCount: number;
    shardId: number;
  };
  members: Array<{
    id: number;
    username: string;
    xp: number;
    level: number;
    messagesCount: number;
    roleName: string;
  }>;
}
