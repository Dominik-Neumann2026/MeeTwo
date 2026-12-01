import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  guildChannels,
  guildCommands,
  guildMemberships,
  guildRoles,
  guilds,
  leaderboardMembers,
  users,
  type GuildModulesConfig,
  type SupportedLanguage,
} from './schema.ts';
import {
  computeShardId,
  createDefaultModulesConfig,
  DEFAULT_CHANNELS,
  DEFAULT_COMMANDS,
  DEFAULT_MEMBERS,
  DEFAULT_ROLES,
  normalizeModulesConfig,
} from '../server/defaults.ts';

type LogListener = (guildId: number, event: { type: string; payload: unknown }) => void;
const eventListeners = new Set<LogListener>();

export function subscribeGuildEvents(listener: LogListener): () => void {
  eventListeners.add(listener);
  return () => eventListeners.delete(listener);
}

export function emitGuildEvent(guildId: number, type: string, payload: unknown): void {
  for (const listener of eventListeners) {
    try {
      listener(guildId, { type, payload });
    } catch {
      // Ignore closed client stream errors
    }
  }
}

export interface UpsertUserInput {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  authProvider: 'google' | 'discord';
  discordId?: string | null;
  discordUsername?: string | null;
}

export async function upsertUser(input: UpsertUserInput) {
  try {
    // Every user on the global platform can own & manage their own servers cleanly
    const result = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl ?? null,
        authProvider: input.authProvider,
        discordId: input.discordId ?? null,
        discordUsername: input.discordUsername ?? null,
        systemRole: 'owner',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email,
          displayName: input.displayName,
          avatarUrl: input.avatarUrl ?? null,
          ...(input.discordId ? { discordId: input.discordId } : {}),
          ...(input.discordUsername ? { discordUsername: input.discordUsername } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in upsertUser:', error);
    throw new Error('User profile could not be saved.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('User could not be loaded.', { cause: error });
  }
}

export async function saveUserTotpSecret(uid: string, secret: string | null, enabled: boolean) {
  try {
    const rows = await db
      .update(users)
      .set({ totpSecret: secret, totpEnabled: enabled })
      .where(eq(users.uid, uid))
      .returning({
        id: users.id,
        uid: users.uid,
        totpEnabled: users.totpEnabled,
      });
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in saveUserTotpSecret:', error);
    throw new Error('2FA configuration could not be saved.', { cause: error });
  }
}

export async function seedGuildResources(guildId: number, _actorName: string) {
  await db.insert(guildCommands).values(
    DEFAULT_COMMANDS.map((cmd) => ({
      guildId,
      ...cmd,
    }))
  );

  await db.insert(guildRoles).values(
    DEFAULT_ROLES.map((role) => ({
      guildId,
      ...role,
    }))
  );

  await db.insert(guildChannels).values(
    DEFAULT_CHANNELS.map((ch) => ({
      guildId,
      ...ch,
    }))
  );

  if (DEFAULT_MEMBERS.length > 0) {
    await db.insert(leaderboardMembers).values(
      DEFAULT_MEMBERS.map((m) => ({
        guildId,
        ...m,
      }))
    );
  }
}

function makeSlug(name: string, suffix: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return `${clean || 'server'}-${suffix}`;
}

export async function getOrCreateGuildsForUser(ownerUid: string, ownerEmail: string, actorName: string) {
  try {
    // 1. Find all guilds owned by user OR where user is a member via email/uid
    const membershipRows = await db
      .select({ guildId: guildMemberships.guildId })
      .from(guildMemberships)
      .where(
        or(
          eq(guildMemberships.userUid, ownerUid),
          eq(guildMemberships.userEmail, ownerEmail.toLowerCase())
        )
      );

    const memberGuildIds = membershipRows.map((m) => m.guildId);

    const accessible = await db
      .select()
      .from(guilds)
      .where(
        memberGuildIds.length > 0
          ? or(eq(guilds.ownerUid, ownerUid), inArray(guilds.id, memberGuildIds))
          : eq(guilds.ownerUid, ownerUid)
      )
      .orderBy(guilds.id);

    if (accessible.length > 0) {
      return accessible.map((g) => ({
        ...g,
        modulesConfig: normalizeModulesConfig(g.modulesConfig),
      }));
    }

    const suffix = Date.now().toString(36);
    const defaultGuildId = `meetwo-${ownerUid.slice(-8)}-${suffix}`;
    const inserted = await db
      .insert(guilds)
      .values({
        discordGuildId: defaultGuildId,
        slug: makeSlug(actorName, suffix),
        name: `${actorName}'s Community`,
        icon: actorName.slice(0, 2).toUpperCase(),
        prefix: '!',
        language: 'de',
        modLogChannel: '#mod-logs',
        welcomeChannel: '#willkommen',
        ownerUid,
        memberCount: 1,
        shardId: computeShardId(defaultGuildId),
        isPublicLeaderboard: true,
        botConnected: Boolean(process.env.DISCORD_BOT_TOKEN),
        modulesConfig: createDefaultModulesConfig(),
      })
      .returning();

    const guild = inserted[0];
    await db.insert(guildMemberships).values({
      guildId: guild.id,
      userUid: ownerUid,
      userEmail: ownerEmail.toLowerCase(),
      role: 'owner',
    });
    await seedGuildResources(guild.id, actorName);
    return [{ ...guild, modulesConfig: normalizeModulesConfig(guild.modulesConfig) }];
  } catch (error) {
    console.error('Database query failed in getOrCreateGuildsForUser:', error);
    throw new Error('Servers could not be loaded.', { cause: error });
  }
}

export async function createGuildWorkspace(input: {
  ownerUid: string;
  ownerEmail: string;
  actorName: string;
  name: string;
  discordGuildId?: string;
  prefix?: string;
  language?: SupportedLanguage;
  modLogChannel?: string;
}) {
  try {
    const suffix = Date.now().toString(36);
    const cleanGuildId =
      input.discordGuildId && input.discordGuildId.trim().length > 0
        ? input.discordGuildId.trim()
        : `meetwo-${suffix}`;

    const inserted = await db
      .insert(guilds)
      .values({
        discordGuildId: cleanGuildId,
        slug: makeSlug(input.name, suffix),
        name: input.name.trim(),
        icon: input.name.trim().slice(0, 2).toUpperCase(),
        prefix: input.prefix?.trim() || '!',
        language: input.language || 'de',
        modLogChannel: input.modLogChannel?.trim() || '#mod-logs',
        welcomeChannel: '#willkommen',
        ownerUid: input.ownerUid,
        memberCount: 1,
        shardId: computeShardId(cleanGuildId),
        isPublicLeaderboard: true,
        botConnected: Boolean(process.env.DISCORD_BOT_TOKEN && /^\d{17,20}$/.test(cleanGuildId)),
        modulesConfig: createDefaultModulesConfig(),
      })
      .returning();

    const guild = inserted[0];
    await db.insert(guildMemberships).values({
      guildId: guild.id,
      userUid: input.ownerUid,
      userEmail: input.ownerEmail.toLowerCase(),
      role: 'owner',
    });
    await seedGuildResources(guild.id, input.actorName);
    return { ...guild, modulesConfig: normalizeModulesConfig(guild.modulesConfig) };
  } catch (error) {
    console.error('Database query failed in createGuildWorkspace:', error);
    throw new Error('Server could not be created (Discord Guild ID may already exist).', {
      cause: error,
    });
  }
}

export async function getGuildAccessForUser(
  guildId: number,
  userUid: string,
  userEmail: string
): Promise<{ guild: typeof guilds.$inferSelect; role: string } | null> {
  try {
    const rows = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
    const guild = rows[0];
    if (!guild) return null;

    if (guild.ownerUid === userUid) {
      return {
        guild: { ...guild, modulesConfig: normalizeModulesConfig(guild.modulesConfig) },
        role: 'owner',
      };
    }

    const membership = await db
      .select()
      .from(guildMemberships)
      .where(
        and(
          eq(guildMemberships.guildId, guildId),
          or(
            eq(guildMemberships.userUid, userUid),
            eq(guildMemberships.userEmail, userEmail.toLowerCase())
          )
        )
      )
      .limit(1);

    if (membership[0]) {
      return {
        guild: { ...guild, modulesConfig: normalizeModulesConfig(guild.modulesConfig) },
        role: membership[0].role,
      };
    }

    return null;
  } catch (error) {
    console.error('Database query failed in getGuildAccessForUser:', error);
    throw new Error('Server access check failed.', { cause: error });
  }
}

export async function getGuildByDiscordId(discordGuildId: string) {
  try {
    const rows = await db
      .select()
      .from(guilds)
      .where(eq(guilds.discordGuildId, discordGuildId))
      .limit(1);
    if (!rows[0]) return null;
    return {
      ...rows[0],
      modulesConfig: normalizeModulesConfig(rows[0].modulesConfig),
    };
  } catch (error) {
    console.error('Database query failed in getGuildByDiscordId:', error);
    return null;
  }
}

export async function listGuildMemberships(guildId: number) {
  try {
    return await db
      .select()
      .from(guildMemberships)
      .where(eq(guildMemberships.guildId, guildId))
      .orderBy(guildMemberships.createdAt);
  } catch (error) {
    console.error('Database query failed in listGuildMemberships:', error);
    throw new Error('Team list could not be loaded.', { cause: error });
  }
}

export async function addGuildMembership(
  guildId: number,
  userEmail: string,
  role: 'admin' | 'moderator' | 'viewer'
) {
  try {
    const cleanEmail = userEmail.trim().toLowerCase();
    const existing = await db
      .select()
      .from(guildMemberships)
      .where(and(eq(guildMemberships.guildId, guildId), eq(guildMemberships.userEmail, cleanEmail)))
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(guildMemberships)
        .set({ role })
        .where(eq(guildMemberships.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const matchedUser = await db
      .select({ uid: users.uid })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    const inserted = await db
      .insert(guildMemberships)
      .values({
        guildId,
        userUid: matchedUser[0]?.uid || `pending:${cleanEmail}`,
        userEmail: cleanEmail,
        role,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in addGuildMembership:', error);
    throw new Error('Team member could not be added.', { cause: error });
  }
}

export async function removeGuildMembership(guildId: number, membershipId: number) {
  try {
    const rows = await db
      .delete(guildMemberships)
      .where(and(eq(guildMemberships.id, membershipId), eq(guildMemberships.guildId, guildId)))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in removeGuildMembership:', error);
    throw new Error('Team member could not be removed.', { cause: error });
  }
}

export async function listPublicDirectoryServers(query?: string, language?: string, limit = 24) {
  try {
    const conditions = [eq(guilds.isPublicLeaderboard, true)];
    if (query && query.trim()) {
      conditions.push(ilike(guilds.name, `%${query.trim()}%`));
    }
    if (language && language !== 'all') {
      conditions.push(eq(guilds.language, language));
    }

    const rows = await db
      .select({
        id: guilds.id,
        slug: guilds.slug,
        name: guilds.name,
        icon: guilds.icon,
        language: guilds.language,
        memberCount: guilds.memberCount,
        shardId: guilds.shardId,
        createdAt: guilds.createdAt,
      })
      .from(guilds)
      .where(and(...conditions))
      .orderBy(desc(guilds.memberCount))
      .limit(limit);

    const totals = await db
      .select({
        totalGuilds: sql<number>`count(*)::int`,
        totalMembers: sql<number>`coalesce(sum(${guilds.memberCount}), 0)::int`,
      })
      .from(guilds);

    return {
      servers: rows,
      platformStats: {
        totalGuilds: totals[0]?.totalGuilds ?? 0,
        totalMembers: totals[0]?.totalMembers ?? 0,
        supportedLanguages: 8,
        shardsAllocated: 64,
      },
    };
  } catch (error) {
    console.error('Database query failed in listPublicDirectoryServers:', error);
    throw new Error('Public directory could not be loaded.', { cause: error });
  }
}

export async function getPublicLeaderboard(guildId: number) {
  try {
    const guildRows = await db
      .select({
        id: guilds.id,
        name: guilds.name,
        language: guilds.language,
        memberCount: guilds.memberCount,
        shardId: guilds.shardId,
        isPublicLeaderboard: guilds.isPublicLeaderboard,
      })
      .from(guilds)
      .where(eq(guilds.id, guildId))
      .limit(1);

    const guild = guildRows[0];
    if (!guild || !guild.isPublicLeaderboard) return null;

    const members = await db
      .select({
        id: leaderboardMembers.id,
        username: leaderboardMembers.username,
        xp: leaderboardMembers.xp,
        level: leaderboardMembers.level,
        messagesCount: leaderboardMembers.messagesCount,
        roleName: leaderboardMembers.roleName,
      })
      .from(leaderboardMembers)
      .where(eq(leaderboardMembers.guildId, guildId))
      .orderBy(desc(leaderboardMembers.xp))
      .limit(50);

    return { guild, members };
  } catch (error) {
    console.error('Database query failed in getPublicLeaderboard:', error);
    throw new Error('Public leaderboard could not be loaded.', { cause: error });
  }
}

export async function getGuildSnapshot(guildId: number) {
  try {
    const [guildRows, commands, roles, channels, logs, members, memberships] = await Promise.all([
      db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1),
      db.select().from(guildCommands).where(eq(guildCommands.guildId, guildId)).orderBy(guildCommands.id),
      db.select().from(guildRoles).where(eq(guildRoles.guildId, guildId)).orderBy(desc(guildRoles.position)),
      db.select().from(guildChannels).where(eq(guildChannels.guildId, guildId)).orderBy(guildChannels.position),
      db.select().from(auditLogs).where(eq(auditLogs.guildId, guildId)).orderBy(desc(auditLogs.createdAt)).limit(80),
      db.select().from(leaderboardMembers).where(eq(leaderboardMembers.guildId, guildId)).orderBy(desc(leaderboardMembers.xp)),
      db.select().from(guildMemberships).where(eq(guildMemberships.guildId, guildId)).orderBy(guildMemberships.createdAt),
    ]);

    const guild = guildRows[0]
      ? {
          ...guildRows[0],
          modulesConfig: normalizeModulesConfig(guildRows[0].modulesConfig),
        }
      : null;

    // Ensure legacy guilds get newly added built-in commands seamlessly
    let finalCommands = commands;
    if (guild && commands.length < DEFAULT_COMMANDS.length) {
      const existingNames = new Set(commands.map((c) => c.name.toLowerCase()));
      const missing = DEFAULT_COMMANDS.filter((c) => !existingNames.has(c.name.toLowerCase()));
      if (missing.length > 0) {
        const added = await db
          .insert(guildCommands)
          .values(missing.map((cmd) => ({ guildId, ...cmd })))
          .returning();
        finalCommands = [...commands, ...added];
      }
    }

    return {
      guild,
      commands: finalCommands,
      roles,
      channels,
      logs,
      members,
      memberships,
    };
  } catch (error) {
    console.error('Database query failed in getGuildSnapshot:', error);
    throw new Error('Server snapshot could not be loaded.', { cause: error });
  }
}

export async function updateGuildSettings(
  guildId: number,
  patch: Partial<{
    name: string;
    discordGuildId: string;
    prefix: string;
    language: string;
    modLogChannel: string;
    welcomeChannel: string;
    isPublicLeaderboard: boolean;
    modulesConfig: GuildModulesConfig;
    botConnected: boolean;
  }>
) {
  try {
    const nextPatch = {
      ...patch,
      ...(patch.discordGuildId ? { shardId: computeShardId(patch.discordGuildId) } : {}),
    };
    const rows = await db
      .update(guilds)
      .set(nextPatch)
      .where(eq(guilds.id, guildId))
      .returning();

    if (rows[0]) {
      emitGuildEvent(guildId, 'guild_updated', rows[0]);
    }
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in updateGuildSettings:', error);
    throw new Error('Server settings could not be saved.', { cause: error });
  }
}

export async function createAuditLogEntry(entry: {
  guildId: number;
  logType: string;
  severity: 'info' | 'warning' | 'critical';
  action: string;
  actorName: string;
  targetName?: string | null;
  channelName?: string | null;
  details: string;
  postedToDiscord?: boolean;
}) {
  try {
    const rows = await db
      .insert(auditLogs)
      .values({
        guildId: entry.guildId,
        logType: entry.logType,
        severity: entry.severity,
        action: entry.action,
        actorName: entry.actorName,
        targetName: entry.targetName ?? null,
        channelName: entry.channelName ?? null,
        details: entry.details,
        postedToDiscord: entry.postedToDiscord ?? false,
      })
      .returning();

    if (rows[0]) {
      emitGuildEvent(entry.guildId, 'audit_log', rows[0]);
    }
    return rows[0];
  } catch (error) {
    console.error('Database query failed in createAuditLogEntry:', error);
    throw new Error('Audit log could not be saved.', { cause: error });
  }
}

export async function listAuditLogs(guildId: number, logType?: string) {
  try {
    const whereClause =
      logType && logType !== 'all'
        ? and(eq(auditLogs.guildId, guildId), eq(auditLogs.logType, logType))
        : eq(auditLogs.guildId, guildId);

    return await db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database query failed in listAuditLogs:', error);
    throw new Error('Logs could not be loaded.', { cause: error });
  }
}

export async function createGuildCommand(
  guildId: number,
  input: {
    name: string;
    category: string;
    description: string;
    responseTemplate: string;
    requiredRole: string;
    cooldownSeconds: number;
    enabled: boolean;
    isCustom: boolean;
  }
) {
  try {
    const rows = await db
      .insert(guildCommands)
      .values({ guildId, ...input })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database query failed in createGuildCommand:', error);
    throw new Error('Command could not be created.', { cause: error });
  }
}

export async function updateGuildCommand(
  guildId: number,
  cmdId: number,
  patch: Partial<{
    name: string;
    category: string;
    description: string;
    responseTemplate: string;
    requiredRole: string;
    cooldownSeconds: number;
    enabled: boolean;
    usageCount: number;
  }>
) {
  try {
    const rows = await db
      .update(guildCommands)
      .set(patch)
      .where(and(eq(guildCommands.id, cmdId), eq(guildCommands.guildId, guildId)))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in updateGuildCommand:', error);
    throw new Error('Command could not be updated.', { cause: error });
  }
}

export async function deleteGuildCommand(guildId: number, cmdId: number) {
  try {
    const rows = await db
      .delete(guildCommands)
      .where(and(eq(guildCommands.id, cmdId), eq(guildCommands.guildId, guildId)))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in deleteGuildCommand:', error);
    throw new Error('Command could not be deleted.', { cause: error });
  }
}

export async function createGuildRole(
  guildId: number,
  input: {
    name: string;
    color: string;
    position: number;
    permissions: string[];
    dashboardAccess: string;
  }
) {
  try {
    const rows = await db
      .insert(guildRoles)
      .values({ guildId, ...input, memberCount: 0 })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database query failed in createGuildRole:', error);
    throw new Error('Role could not be created.', { cause: error });
  }
}

export async function updateGuildRole(
  guildId: number,
  roleId: number,
  patch: Partial<{
    name: string;
    color: string;
    position: number;
    permissions: string[];
    dashboardAccess: string;
  }>
) {
  try {
    const rows = await db
      .update(guildRoles)
      .set(patch)
      .where(and(eq(guildRoles.id, roleId), eq(guildRoles.guildId, guildId)))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in updateGuildRole:', error);
    throw new Error('Role could not be updated.', { cause: error });
  }
}

export async function deleteGuildRole(guildId: number, roleId: number) {
  try {
    const rows = await db
      .delete(guildRoles)
      .where(and(eq(guildRoles.id, roleId), eq(guildRoles.guildId, guildId)))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in deleteGuildRole:', error);
    throw new Error('Role could not be deleted.', { cause: error });
  }
}

export async function replaceGuildStructureFromBlueprint(
  guildId: number,
  rolesInput: Array<{
    name: string;
    color: string;
    position: number;
    permissions: string[];
    dashboardAccess: string;
    discordRoleId?: string | null;
  }>,
  channelsInput: Array<{
    categoryName: string;
    name: string;
    type: string;
    topic?: string;
    isPrivate: boolean;
    allowedRoles: string[];
    discordChannelId?: string | null;
  }>
) {
  try {
    await db.delete(guildRoles).where(eq(guildRoles.guildId, guildId));
    await db.delete(guildChannels).where(eq(guildChannels.guildId, guildId));

    const insertedRoles =
      rolesInput.length > 0
        ? await db
            .insert(guildRoles)
            .values(
              rolesInput.map((r, idx) => ({
                guildId,
                name: r.name,
                color: r.color,
                position: r.position ?? (rolesInput.length - idx) * 10,
                permissions: r.permissions,
                dashboardAccess: r.dashboardAccess || 'none',
                discordRoleId: r.discordRoleId ?? null,
                memberCount: 0,
              }))
            )
            .returning()
        : [];

    const insertedChannels =
      channelsInput.length > 0
        ? await db
            .insert(guildChannels)
            .values(
              channelsInput.map((c, idx) => ({
                guildId,
                categoryName: c.categoryName,
                name: c.name,
                type: c.type,
                topic: c.topic ?? '',
                isPrivate: c.isPrivate,
                allowedRoles: c.allowedRoles,
                discordChannelId: c.discordChannelId ?? null,
                position: idx + 1,
              }))
            )
            .returning()
        : [];

    return { roles: insertedRoles, channels: insertedChannels };
  } catch (error) {
    console.error('Database query failed in replaceGuildStructureFromBlueprint:', error);
    throw new Error('Server blueprint could not be generated.', { cause: error });
  }
}

export async function adjustMemberMetrics(
  guildId: number,
  username: string,
  delta: { xp?: number; coins?: number; warnings?: number; messages?: number }
) {
  try {
    const existing = await db
      .select()
      .from(leaderboardMembers)
      .where(and(eq(leaderboardMembers.guildId, guildId), eq(leaderboardMembers.username, username)))
      .limit(1);

    if (existing[0]) {
      const m = existing[0];
      const nextXp = Math.max(0, m.xp + (delta.xp ?? 0));
      const nextLevel = Math.max(1, Math.floor(Math.sqrt(nextXp / 100)) + 1);
      const updated = await db
        .update(leaderboardMembers)
        .set({
          xp: nextXp,
          level: nextLevel,
          coins: Math.max(0, m.coins + (delta.coins ?? 0)),
          warnings: Math.max(0, m.warnings + (delta.warnings ?? 0)),
          messagesCount: Math.max(0, m.messagesCount + (delta.messages ?? 0)),
          updatedAt: new Date(),
        })
        .where(eq(leaderboardMembers.id, m.id))
        .returning();
      return updated[0];
    }

    const baseXp = Math.max(0, delta.xp ?? 25);
    const created = await db
      .insert(leaderboardMembers)
      .values({
        guildId,
        discordUserId: `usr-${Date.now().toString(36)}`,
        username,
        xp: baseXp,
        level: Math.max(1, Math.floor(Math.sqrt(baseXp / 100)) + 1),
        messagesCount: delta.messages ?? 1,
        coins: Math.max(0, 100 + (delta.coins ?? 0)),
        warnings: Math.max(0, delta.warnings ?? 0),
        invites: 0,
        roleName: 'Member',
      })
      .returning();
    return created[0];
  } catch (error) {
    console.error('Database query failed in adjustMemberMetrics:', error);
    throw new Error('Member metrics could not be updated.', { cause: error });
  }
}
