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
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export type SupportedLanguage = 'de' | 'en' | 'es' | 'fr' | 'pt' | 'it' | 'tr' | 'ja';

export interface DiscordEmbedTemplate {
  enabled: boolean;
  title: string;
  description: string;
  color: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  footer?: string;
  includeTimestamp?: boolean;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
}

export interface GuildModulesConfig {
  automod: {
    enabled: boolean;
    antiSpam: boolean;
    antiSpamMaxMessages?: number;
    antiSpamWindowSeconds?: number;
    badWords: boolean;
    badWordsList: string[];
    massMentions: boolean;
    maxMentions: number;
    blockInvites: boolean;
    blockExternalLinks: boolean;
    antiCaps: boolean;
    antiEmojiSpam: boolean;
    maxEmojis?: number;
    antiSpoilerSpam: boolean;
    punishment: 'warn' | 'mute' | 'kick' | 'ban';
    muteDurationMinutes?: number;
    postToModLog: boolean;
    automations: Array<{
      id: string;
      name: string;
      trigger:
        | 'member_join'
        | 'member_leave'
        | 'message_create'
        | 'message_contains'
        | 'reaction_added'
        | 'level_reached'
        | 'boost_added'
        | 'role_added'
        | 'role_removed'
        | 'schedule_reached';
      condition: string;
      action:
        | 'assign_role'
        | 'remove_role'
        | 'send_message'
        | 'send_dm'
        | 'mod_action'
        | 'post_modlog'
        | 'send_embed';
      actionValue: string;
      extraActions?: Array<{
        type:
          | 'assign_role'
          | 'remove_role'
          | 'send_message'
          | 'send_dm'
          | 'mod_action'
          | 'post_modlog'
          | 'send_embed';
        value: string;
      }>;
      enabled: boolean;
    }>;
  };
  welcome: {
    enabled: boolean;
    channelName: string;
    message: string;
    embed?: DiscordEmbedTemplate;
    sendDm: boolean;
    dmMessage: string;
    goodbyeEnabled: boolean;
    goodbyeChannelName?: string;
    goodbyeMessage: string;
    autoRoleName: string;
    showWelcomeCard: boolean;
    cardAccentColor: string;
    boostEnabled?: boolean;
    boostChannelName?: string;
    boostMessage?: string;
  };
  leveling: {
    enabled: boolean;
    xpRate: number;
    voiceXpEnabled: boolean;
    voiceXpPerMinute?: number;
    cooldownSeconds: number;
    announceChannel: string;
    levelUpMessage: string;
    noXpChannels: string[];
    noXpRoles?: string[];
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
      discordMessageId?: string;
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
    panelChannelName?: string;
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
      channelId?: string;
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
    defaultChannelName?: string;
    activeGiveaways: Array<{
      id: string;
      prize: string;
      channelName: string;
      winnersCount: number;
      entriesCount: number;
      requiredRoleName?: string;
      discordMessageId?: string;
      endsAt: string;
      status: 'active' | 'ended';
      winner?: string;
    }>;
  };
  polls?: {
    enabled: boolean;
    defaultChannelName: string;
    allowMultiSelect: boolean;
    defaultDurationMinutes: number;
    allowedRoleName: string;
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
    botStatus?: 'online' | 'idle' | 'dnd';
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
      thumbnailUrl?: string;
      imageUrl?: string;
      fields?: Array<{ name: string; value: string; inline?: boolean }>;
      sentAt: string;
    }>;
  };
  ai?: {
    enabled: boolean;
    personality: 'helpful' | 'concise' | 'moderator' | 'creative';
    systemPrompt: string;
    allowedChannels: string[];
    moderationAssistEnabled: boolean;
    summarizeEnabled: boolean;
  };
}

// ============================================================
// CORE TABLES (EXISTING – BACKWARD COMPATIBLE)
// ============================================================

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
    memberCount: integer('member_count').notNull().default(1),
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
    lastDailyAt: timestamp('last_daily_at'),
    lastWorkAt: timestamp('last_work_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_members_guild_id').on(table.guildId),
    index('idx_members_guild_discord_uid').on(table.guildId, table.discordUserId),
  ]
);

// ============================================================
// PHASE 7 NORMALIZED RELATIONAL TABLES (ADDITIVE)
// ============================================================

export const guildPluginConfigs = pgTable(
  'guild_plugin_configs',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    pluginId: text('plugin_id').notNull(),
    enabled: boolean('enabled').notNull().default(false),
    version: integer('version').notNull().default(1),
    config: jsonb('config').$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_guild_plugin_config').on(table.guildId, table.pluginId),
    index('idx_plugin_configs_guild').on(table.guildId),
  ]
);

export const memberWarnings = pgTable(
  'member_warnings',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    username: text('username').notNull(),
    moderatorId: text('moderator_id').notNull(),
    moderatorName: text('moderator_name').notNull(),
    reason: text('reason').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_warnings_guild_user').on(table.guildId, table.discordUserId),
  ]
);

export const moderationActions = pgTable(
  'moderation_actions',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(),
    targetDiscordId: text('target_discord_id'),
    targetName: text('target_name').notNull(),
    moderatorDiscordId: text('moderator_discord_id'),
    moderatorName: text('moderator_name').notNull(),
    reason: text('reason').notNull(),
    durationSeconds: integer('duration_seconds'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_mod_actions_guild').on(table.guildId)]
);

export const automations = pgTable(
  'automations',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    triggerType: text('trigger_type').notNull(),
    conditions: jsonb('conditions').$type<Record<string, unknown>>().notNull(),
    actions: jsonb('actions').$type<Array<{ type: string; value: string }>>().notNull(),
    enabled: boolean('enabled').notNull().default(true),
    runsCount: integer('runs_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_automations_guild').on(table.guildId)]
);

export const automationExecutions = pgTable(
  'automation_executions',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    automationName: text('automation_name').notNull(),
    triggerEvent: text('trigger_event').notNull(),
    actorId: text('actor_id'),
    status: text('status').notNull().default('success'),
    details: text('details').notNull(),
    executedAt: timestamp('executed_at').defaultNow().notNull(),
  },
  (table) => [index('idx_auto_exec_guild').on(table.guildId)]
);

export const giveaways = pgTable(
  'giveaways',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    channelId: text('channel_id').notNull(),
    messageId: text('message_id'),
    prize: text('prize').notNull(),
    winnersCount: integer('winners_count').notNull().default(1),
    requiredRoleId: text('required_role_id'),
    startsAt: timestamp('starts_at').defaultNow().notNull(),
    endsAt: timestamp('ends_at').notNull(),
    status: text('status').notNull().default('active'),
    winners: jsonb('winners').$type<string[]>().notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_giveaways_guild').on(table.guildId),
    index('idx_giveaways_status_end').on(table.status, table.endsAt),
  ]
);

export const giveawayEntries = pgTable(
  'giveaway_entries',
  {
    id: serial('id').primaryKey(),
    giveawayId: integer('giveaway_id')
      .references(() => giveaways.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    username: text('username').notNull(),
    enteredAt: timestamp('entered_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_giveaway_entry_user').on(table.giveawayId, table.discordUserId),
  ]
);

export const polls = pgTable(
  'polls',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    channelId: text('channel_id').notNull(),
    messageId: text('message_id'),
    question: text('question').notNull(),
    options: jsonb('options').$type<string[]>().notNull(),
    multiSelect: boolean('multi_select').notNull().default(false),
    allowedRoleId: text('allowed_role_id'),
    endsAt: timestamp('ends_at'),
    status: text('status').notNull().default('active'),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_polls_guild').on(table.guildId)]
);

export const pollVotes = pgTable(
  'poll_votes',
  {
    id: serial('id').primaryKey(),
    pollId: integer('poll_id')
      .references(() => polls.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    optionIndex: integer('option_index').notNull(),
    votedAt: timestamp('voted_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_poll_vote_user_opt').on(table.pollId, table.discordUserId, table.optionIndex),
  ]
);

export const tickets = pgTable(
  'tickets',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    ticketNumber: integer('ticket_number').notNull(),
    channelId: text('channel_id'),
    categoryName: text('category_name').notNull().default('SUPPORT TICKETS'),
    authorDiscordId: text('author_discord_id').notNull(),
    authorName: text('author_name').notNull(),
    subject: text('subject').notNull(),
    status: text('status').notNull().default('open'),
    assigneeId: text('assignee_id'),
    assigneeName: text('assignee_name'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    closedAt: timestamp('closed_at'),
  },
  (table) => [index('idx_tickets_guild').on(table.guildId)]
);

export const ticketMessages = pgTable(
  'ticket_messages',
  {
    id: serial('id').primaryKey(),
    ticketId: integer('ticket_id')
      .references(() => tickets.id, { onDelete: 'cascade' })
      .notNull(),
    authorDiscordId: text('author_discord_id').notNull(),
    authorName: text('author_name').notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_ticket_messages_ticket').on(table.ticketId)]
);

export const economyTransactions = pgTable(
  'economy_transactions',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    type: text('type').notNull(),
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    description: text('description').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_econ_tx_guild_user').on(table.guildId, table.discordUserId)]
);

export const memberInventory = pgTable(
  'member_inventory',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    itemId: text('item_id').notNull(),
    itemName: text('item_name').notNull(),
    quantity: integer('quantity').notNull().default(1),
    acquiredAt: timestamp('acquired_at').defaultNow().notNull(),
  },
  (table) => [index('idx_inventory_guild_user').on(table.guildId, table.discordUserId)]
);

export const socialFeeds = pgTable(
  'social_feeds',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    platform: text('platform').notNull(),
    handle: text('handle').notNull(),
    channelName: text('channel_name').notNull(),
    messageTemplate: text('message_template').notNull(),
    active: boolean('active').notNull().default(true),
    lastError: text('last_error'),
    lastCheckedAt: timestamp('last_checked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_social_feeds_guild').on(table.guildId)]
);

export const notificationHistory = pgTable(
  'notification_history',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    platform: text('platform').notNull(),
    handle: text('handle').notNull(),
    externalItemId: text('external_item_id').notNull(),
    postedAt: timestamp('posted_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_notif_dedupe').on(table.guildId, table.platform, table.handle, table.externalItemId),
  ]
);

export const guildBirthdays = pgTable(
  'guild_birthdays',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    discordUserId: text('discord_user_id').notNull(),
    username: text('username').notNull(),
    birthDay: integer('birth_day').notNull(),
    birthMonth: integer('birth_month').notNull(),
    lastCelebratedYear: integer('last_celebrated_year'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_guild_birthday_user').on(table.guildId, table.discordUserId),
  ]
);

export const scheduledTasks = pgTable(
  'scheduled_tasks',
  {
    id: serial('id').primaryKey(),
    guildId: integer('guild_id')
      .references(() => guilds.id, { onDelete: 'cascade' })
      .notNull(),
    taskType: text('task_type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    runAt: timestamp('run_at').notNull(),
    status: text('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_scheduled_tasks_due').on(table.status, table.runAt),
    index('idx_scheduled_tasks_guild').on(table.guildId),
  ]
);

// ============================================================
// RELATIONS
// ============================================================

export const guildsRelations = relations(guilds, ({ many }) => ({
  commands: many(guildCommands),
  roles: many(guildRoles),
  channels: many(guildChannels),
  logs: many(auditLogs),
  members: many(leaderboardMembers),
  memberships: many(guildMemberships),
  pluginConfigs: many(guildPluginConfigs),
  warnings: many(memberWarnings),
  moderationActions: many(moderationActions),
  giveaways: many(giveaways),
  polls: many(polls),
  tickets: many(tickets),
  scheduledTasks: many(scheduledTasks),
}));

export const guildMembershipsRelations = relations(guildMemberships, ({ one }) => ({
  guild: one(guilds, { fields: [guildMemberships.guildId], references: [guilds.id] }),
}));

export const guildCommandsRelations = relations(guildCommands, ({ one }) => ({
  guild: one(guilds, { fields: [guildCommands.guildId], references: [guilds.id] }),
}));

export const guildRolesRelations = relations(guildRoles, ({ one }) => ({
  guild: one(guilds, { fields: [guildRoles.guildId], references: [guilds.id] }),
}));

export const guildChannelsRelations = relations(guildChannels, ({ one }) => ({
  guild: one(guilds, { fields: [guildChannels.guildId], references: [guilds.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  guild: one(guilds, { fields: [auditLogs.guildId], references: [guilds.id] }),
}));

export const leaderboardMembersRelations = relations(leaderboardMembers, ({ one }) => ({
  guild: one(guilds, { fields: [leaderboardMembers.guildId], references: [guilds.id] }),
}));
