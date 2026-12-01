import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export type SupportedLanguage = 'de' | 'en' | 'es' | 'fr' | 'pt' | 'it' | 'tr' | 'ja';

export interface GuildModulesConfig {
  automod: {
    enabled: boolean;
    antiSpam: boolean;
    badWords: boolean;
    badWordsList: string[];
    massMentions: boolean;
    maxMentions: number;
    blockInvites: boolean;
    blockExternalLinks: boolean;
    antiCaps: boolean;
    antiEmojiSpam: boolean;
    antiSpoilerSpam: boolean;
    punishment: 'warn' | 'mute' | 'kick' | 'ban';
    postToModLog: boolean;
    automations: Array<{
      id: string;
      name: string;
      trigger: 'member_join' | 'message_contains' | 'reaction_added' | 'level_reached' | 'boost_added';
      condition: string;
      action: 'assign_role' | 'send_message' | 'send_dm' | 'post_modlog';
      actionValue: string;
      enabled: boolean;
    }>;
  };
  welcome: {
    enabled: boolean;
    channelName: string;
    message: string;
    sendDm: boolean;
    dmMessage: string;
    goodbyeEnabled: boolean;
    goodbyeMessage: string;
    autoRoleName: string;
    showWelcomeCard: boolean;
    cardAccentColor: string;
  };
  leveling: {
    enabled: boolean;
    xpRate: number;
    voiceXpEnabled: boolean;
    cooldownSeconds: number;
    announceChannel: string;
    levelUpMessage: string;
    noXpChannels: string[];
    roleRewards: Array<{ level: number; roleName: string; color: string }>;
    rankCardAccent: string;
  };
  reactionRoles: {
    enabled: boolean;
    menus: Array<{
      id: string;
      title: string;
      channelName: string;
      description: string;
      mode: 'normal' | 'unique' | 'verify';
      items: Array<{ emoji: string; roleName: string; label: string }>;
    }>;
  };
  socialAlerts: {
    enabled: boolean;
    feeds: Array<{
      id: string;
      platform:
        | 'twitch'
        | 'youtube'
        | 'kick'
        | 'x'
        | 'tiktok'
        | 'instagram'
        | 'reddit'
        | 'bluesky'
        | 'podcast'
        | 'rss';
      handle: string;
      channelName: string;
      message: string;
      active: boolean;
    }>;
  };
  ticketing: {
    enabled: boolean;
    categoryName: string;
    supportRoleName: string;
    panelTitle: string;
    panelDescription: string;
    saveTranscripts: boolean;
    openTickets: Array<{
      id: string;
      ticketNumber: number;
      author: string;
      subject: string;
      status: 'open' | 'claimed' | 'closed';
      assignee: string;
      createdAt: string;
    }>;
  };
  economy: {
    enabled: boolean;
    currencyName: string;
    currencySymbol: string;
    dailyAmount: number;
    workMin: number;
    workMax: number;
    robEnabled: boolean;
    shopItems: Array<{
      id: string;
      name: string;
      price: number;
      roleGrant: string;
      description: string;
    }>;
  };
  giveaways: {
    enabled: boolean;
    activeGiveaways: Array<{
      id: string;
      prize: string;
      channelName: string;
      winnersCount: number;
      entriesCount: number;
      endsAt: string;
      status: 'active' | 'ended';
      winner?: string;
    }>;
  };
  music: {
    enabled: boolean;
    djRoleName: string;
    twentyFourSeven: boolean;
    defaultVolume: number;
    maxQueueLength: number;
    queue: Array<{
      id: string;
      title: string;
      artist: string;
      duration: string;
      requestedBy: string;
    }>;
  };
  web3: {
    enabled: boolean;
    cryptoTickers: Array<{
      id: string;
      symbol: string;
      channelName: string;
      active: boolean;
    }>;
    nftAlerts: Array<{
      id: string;
      collection: string;
      chain: 'ETH' | 'SOL' | 'MATIC';
      channelName: string;
      active: boolean;
    }>;
    tokenGates: Array<{
      id: string;
      tokenSymbol: string;
      minAmount: number;
      roleName: string;
    }>;
  };
  personalizer: {
    botNickname: string;
    activityType: 'Playing' | 'Watching' | 'Listening' | 'Competing';
    activityText: string;
    accentColor: string;
  };
  utilities: {
    starboardEnabled: boolean;
    starboardChannel: string;
    starboardThreshold: number;
    tempVoiceEnabled: boolean;
    tempVoiceHubChannel: string;
    birthdaysEnabled: boolean;
    birthdaysChannel: string;
    inviteTrackerEnabled: boolean;
    statCountersEnabled: boolean;
    pollsEnabled: boolean;
    searchAnythingEnabled: boolean;
    timers: Array<{
      id: string;
      channelName: string;
      intervalMinutes: number;
      message: string;
      active: boolean;
    }>;
    embeds: Array<{
      id: string;
      title: string;
      description: string;
      color: string;
      channelName: string;
      footer: string;
      sentAt: string;
    }>;
  };
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  avatarUrl: text('avatar_url'),
  authProvider: text('auth_provider').notNull().default('google'),
  discordId: text('discord_id'),
  discordUsername: text('discord_username'),
  systemRole: text('system_role').notNull().default('admin'),
  totpEnabled: boolean('totp_enabled').notNull().default(false),
  totpSecret: text('totp_secret'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const guilds = pgTable(
  'guilds',
  {
    id: serial('id').primaryKey(),
    discordGuildId: text('discord_guild_id').notNull().unique(),
    slug: text('slug').unique(),
    name: text('name').notNull(),
    icon: text('icon'),
    prefix: text('prefix').notNull().default('!'),
    language: text('language').notNull().default('de'),
    modLogChannel: text('mod_log_channel').notNull().default('#mod-logs'),
    welcomeChannel: text('welcome_channel').notNull().default('#willkommen'),
    ownerUid: text('owner_uid').notNull(),
    memberCount: integer('member_count').notNull().default(248),
    shardId: integer('shard_id').notNull().default(0),
    isPublicLeaderboard: boolean('is_public_leaderboard').notNull().default(true),
    botConnected: boolean('bot_connected').notNull().default(false),
    modulesConfig: jsonb('modules_config').$type<GuildModulesConfig>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_guilds_owner_uid').on(table.ownerUid)]
);

export const guildMemberships = pgTable(
  'guild_memberships',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    userUid: text('user_uid').notNull(),
    userEmail: text('user_email').notNull(),
    role: text('role').notNull().default('admin'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_memberships_guild_id').on(table.guildId),
    index('idx_memberships_user_uid').on(table.userUid),
  ]
);

export const guildCommands = pgTable(
  'guild_commands',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('custom'),
    description: text('description').notNull(),
    responseTemplate: text('response_template').notNull(),
    requiredRole: text('required_role').notNull().default('everyone'),
    cooldownSeconds: integer('cooldown_seconds').notNull().default(3),
    enabled: boolean('enabled').notNull().default(true),
    isCustom: boolean('is_custom').notNull().default(false),
    usageCount: integer('usage_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_commands_guild_id').on(table.guildId)]
);

export const guildRoles = pgTable(
  'guild_roles',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    color: text('color').notNull().default('#5865F2'),
    position: integer('position').notNull().default(0),
    discordRoleId: text('discord_role_id'),
    permissions: jsonb('permissions').$type<string[]>().notNull(),
    dashboardAccess: text('dashboard_access').notNull().default('none'),
    memberCount: integer('member_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_roles_guild_id').on(table.guildId)]
);

export const guildChannels = pgTable(
  'guild_channels',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    categoryName: text('category_name').notNull(),
    name: text('name').notNull(),
    type: text('type').notNull().default('text'),
    topic: text('topic'),
    isPrivate: boolean('is_private').notNull().default(false),
    allowedRoles: jsonb('allowed_roles').$type<string[]>().notNull(),
    discordChannelId: text('discord_channel_id'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_channels_guild_id').on(table.guildId)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    logType: text('log_type').notNull().default('moderation'),
    severity: text('severity').notNull().default('info'),
    action: text('action').notNull(),
    actorName: text('actor_name').notNull(),
    targetName: text('target_name'),
    channelName: text('channel_name'),
    details: text('details').notNull(),
    postedToDiscord: boolean('posted_to_discord').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_logs_guild_id').on(table.guildId)]
);

export const leaderboardMembers = pgTable(
  'leaderboard_members',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    username: text('username').notNull(),
    xp: integer('xp').notNull().default(0),
    level: integer('level').notNull().default(1),
    messagesCount: integer('messages_count').notNull().default(0),
    coins: integer('coins').notNull().default(100),
    warnings: integer('warnings').notNull().default(0),
    invites: integer('invites').notNull().default(0),
    roleName: text('role_name').notNull().default('Mitglied'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_members_guild_id').on(table.guildId)]
);

export const guildsRelations = relations(guilds, ({ many }) => ({
  commands: many(guildCommands),
  roles: many(guildRoles),
  channels: many(guildChannels),
  logs: many(auditLogs),
  members: many(leaderboardMembers),
  memberships: many(guildMemberships),
}));

export const guildMembershipsRelations = relations(guildMemberships, ({ one }) => ({
  guild: one(guilds, {
    fields: [guildMemberships.guildId],
    references: [guilds.id],
  }),
}));

export const guildCommandsRelations = relations(guildCommands, ({ one }) => ({
  guild: one(guilds, {
    fields: [guildCommands.guildId],
    references: [guilds.id],
  }),
}));

export const guildRolesRelations = relations(guildRoles, ({ one }) => ({
  guild: one(guilds, {
    fields: [guildRoles.guildId],
    references: [guilds.id],
  }),
}));

export const guildChannelsRelations = relations(guildChannels, ({ one }) => ({
  guild: one(guilds, {
    fields: [guildChannels.guildId],
    references: [guilds.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  guild: one(guilds, {
    fields: [auditLogs.guildId],
    references: [guilds.id],
  }),
}));

export const leaderboardMembersRelations = relations(leaderboardMembers, ({ one }) => ({
  guild: one(guilds, {
    fields: [leaderboardMembers.guildId],
    references: [guilds.id],
  }),
}));
