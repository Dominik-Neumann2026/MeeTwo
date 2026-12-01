import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  addGuildMembership,
  createAuditLogEntry,
  createGuildCommand,
  createGuildRole,
  createGuildWorkspace,
  deleteGuildCommand,
  deleteGuildRole,
  getGuildAccessForUser,
  getGuildSnapshot,
  getOrCreateGuildsForUser,
  getPublicLeaderboard,
  getUserByUid,
  listAuditLogs,
  listGuildMemberships,
  listMemberWarnings,
  listPublicDirectoryServers,
  removeGuildMembership,
  replaceGuildStructureFromBlueprint,
  saveUserTotpSecret,
  subscribeGuildEvents,
  updateGuildCommand,
  updateGuildRole,
  updateGuildSettings,
  upsertGuildPluginConfig,
  upsertUser,
} from './src/db/repository.ts';
import { createPool } from './src/db/index.ts';
import type { GuildModulesConfig } from './src/db/schema.ts';
import {
  requireAuth,
  requireTwoFactorPassed,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  ALL_PERMISSIONS,
  SERVER_GENERATOR_TEMPLATES,
} from './src/server/defaults.ts';
import {
  applyPersonalizationForGuild,
  executeCommandEngine,
  fetchLiveDiscordResources,
  getBotRuntimeStatus,
  postModLogToDiscord,
  pushBlueprintToDiscord,
  runPluginTestAction,
  shutdownDiscordBot,
  startDiscordBotIfConfigured,
  syncGuildCustomSlashCommands,
} from './src/server/discordBot.ts';
import { ensurePluginsRegistered, pluginRegistry } from './src/plugins/index.ts';
import { signToken, verifySignedToken } from './src/server/session.ts';
import {
  buildOtpAuthUri,
  generateTotpQrDataUrl,
  generateTotpSecret,
  verifyTotpCode,
} from './src/server/totp.ts';

ensurePluginsRegistered();

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const ALLOWED_LANGUAGES = new Set(['de', 'en', 'es', 'fr', 'pt', 'it', 'tr', 'ja']);
const ROLE_WEIGHT: Record<string, number> = {
  viewer: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

function hasGuildRole(role: string, minRole: 'viewer' | 'moderator' | 'admin' | 'owner'): boolean {
  return (ROLE_WEIGHT[role] ?? 0) >= (ROLE_WEIGHT[minRole] ?? 0);
}

function parseId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Lightweight sliding-window rate limiter for mutating API & 2FA endpoints
const rateBucket = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number): express.RequestHandler {
  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path.split('/').slice(0, 4).join('/')}`;
    const now = Date.now();
    const list = (rateBucket.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= maxRequests) {
      return res.status(429).json({ error: 'Zu viele Anfragen. Bitte warte kurz und versuche es erneut.' });
    }
    list.push(now);
    rateBucket.set(key, list);
    if (rateBucket.size > 10000) rateBucket.clear();
    return next();
  };
}

const mutationRateLimit = createRateLimiter(90, 60_000);
const authRateLimit = createRateLimiter(25, 60_000);

function getAppBaseUrl(): string {
  return (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
}

function getAppOrigin(): string {
  try {
    return new URL(getAppBaseUrl()).origin;
  } catch {
    return `http://localhost:${PORT}`;
  }
}

function getDiscordRedirectUri(): string {
  return `${getAppBaseUrl()}/auth/discord/callback`;
}

// Health, Plugin Catalog & Public Global Directory / Leaderboards
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'MeeTwo Global',
    runtime: getBotRuntimeStatus(),
  });
});

app.get('/api/plugins', (_req, res) => {
  res.json({ plugins: pluginRegistry.getDescriptors() });
});

app.get('/api/public/servers', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'all';
    const data = await listPublicDirectoryServers(q, lang);
    return res.json(data);
  } catch (error) {
    console.error('Public server directory error:', error);
    return res.status(500).json({ error: 'Public server directory unavailable.' });
  }
});

app.get('/api/public/leaderboard/:guildId', async (req, res) => {
  try {
    const guildId = Number(req.params.guildId);
    if (!Number.isInteger(guildId)) {
      return res.status(400).json({ error: 'Invalid server ID.' });
    }
    const data = await getPublicLeaderboard(guildId);
    if (!data) {
      return res.status(404).json({ error: 'Leaderboard not found or private.' });
    }
    return res.json(data);
  } catch (error) {
    console.error('Public leaderboard error:', error);
    return res.status(500).json({ error: 'Leaderboard could not be loaded.' });
  }
});

// ============================================================
// DISCORD OAUTH2 POPUP FLOW (with manageable Discord Guilds sync!)
// ============================================================
app.get('/api/auth/discord/url', (_req, res) => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri = getDiscordRedirectUri();

  if (!clientId || !process.env.DISCORD_CLIENT_SECRET) {
    return res.status(503).json({
      error: 'Discord OAuth2 is not configured yet. Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in AI Studio Secrets.',
      redirectUri,
      configured: false,
    });
  }

  const state = signToken({ kind: 'oauth_state', uid: 'discord-oauth-init' }, 600);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'identify email guilds',
    state,
    prompt: 'consent',
  });

  return res.json({
    url: `https://discord.com/api/oauth2/authorize?${params.toString()}`,
    redirectUri,
    configured: true,
  });
});

const handleDiscordCallback = async (req: express.Request, res: express.Response) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  if (!code || !verifySignedToken(state, 'oauth_state')) {
    return res.status(400).send(
      '<html><body style="font-family:sans-serif;background:#0b1120;color:#e2e8f0;padding:24px;"><h3>Invalid or expired Discord OAuth request.</h3></body></html>'
    );
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(500).send('Discord OAuth2 is not configured on the server.');
  }

  try {
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: getDiscordRedirectUri(),
      }),
    });

    if (!tokenRes.ok) {
      throw new Error(`Discord token exchange failed (${tokenRes.status})`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error('Missing Discord access_token');
    }

    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      throw new Error(`Discord user fetch failed (${userRes.status})`);
    }

    const discordUser = (await userRes.json()) as {
      id: string;
      username: string;
      global_name?: string;
      email?: string;
      avatar?: string;
    };

    const avatarUrl = discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
      : null;

    const uid = `discord:${discordUser.id}`;
    const dbUser = await upsertUser({
      uid,
      email: discordUser.email || `${discordUser.id}@discord.user`,
      displayName: discordUser.global_name || discordUser.username,
      avatarUrl,
      authProvider: 'discord',
      discordId: discordUser.id,
      discordUsername: discordUser.username,
    });

    // Automatically import manageable Discord servers (MANAGE_GUILD or Owner)
    try {
      const guildsRes = await fetch('https://discord.com/api/users/@me/guilds', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (guildsRes.ok) {
        const discordGuilds = (await guildsRes.json()) as Array<{
          id: string;
          name: string;
          owner?: boolean;
          permissions?: string;
        }>;
        const manageable = discordGuilds
          .filter((g) => {
            if (g.owner) return true;
            try {
              const perms = BigInt(g.permissions || '0');
              return (perms & 0x20n) === 0x20n || (perms & 0x8n) === 0x8n;
            } catch {
              return false;
            }
          })
          .slice(0, 10);

        for (const dg of manageable) {
          try {
            await createGuildWorkspace({
              ownerUid: dbUser.uid,
              ownerEmail: dbUser.email,
              actorName: dbUser.displayName,
              name: dg.name,
              discordGuildId: dg.id,
            });
          } catch {
            // Guild already connected
          }
        }
      }
    } catch (syncErr) {
      console.error('Optional Discord guild sync skipped:', syncErr);
    }

    const sessionToken = signToken(
      {
        kind: 'discord_session',
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        avatarUrl: dbUser.avatarUrl ?? undefined,
        discordId: discordUser.id,
        discordUsername: discordUser.username,
      },
      60 * 60 * 12
    );

    const payloadJson = JSON.stringify({
      type: 'OAUTH_AUTH_SUCCESS',
      provider: 'discord',
      token: sessionToken,
    }).replace(/</g, '\\u003c');

    const targetOrigin = JSON.stringify(getAppOrigin());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!doctype html>
<html>
  <body style="font-family:sans-serif;background:#0B1120;color:#F8FAFC;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
    <div style="text-align:center;">
      <p>Discord sign-in complete. Closing window…</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payloadJson}, ${targetOrigin});
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  } catch (error) {
    console.error('Discord OAuth callback error:', error);
    return res.status(500).send(
      '<html><body style="font-family:sans-serif;background:#0b1120;color:#fca5a5;padding:24px;"><h3>Discord sign-in failed.</h3></body></html>'
    );
  }
};

app.get(['/auth/discord/callback', '/auth/discord/callback/'], handleDiscordCallback);

// ============================================================
// AUTH PROFILE & OPTIONAL 2FA (TOTP)
// ============================================================
app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({
    user: req.authUser,
    runtime: getBotRuntimeStatus(),
    discordRedirectUri: getDiscordRedirectUri(),
  });
});

app.post('/api/2fa/setup', authRateLimit, requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const secret = generateTotpSecret();
    const otpAuthUri = buildOtpAuthUri(authUser.email, secret, 'MeeTwo');
    const qrDataUrl = await generateTotpQrDataUrl(otpAuthUri);

    await saveUserTotpSecret(authUser.uid, secret, false);
    return res.json({ secret, otpAuthUri, qrDataUrl });
  } catch (error) {
    console.error('2FA setup failed:', error);
    return res.status(500).json({ error: '2FA setup failed.' });
  }
});

app.post('/api/2fa/enable', authRateLimit, requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const dbUser = await getUserByUid(authUser.uid);

    if (!dbUser?.totpSecret) {
      return res.status(400).json({ error: 'Start 2FA setup first.' });
    }
    if (!verifyTotpCode(dbUser.totpSecret, code)) {
      return res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
    }

    await saveUserTotpSecret(authUser.uid, dbUser.totpSecret, true);
    const totpToken = signToken({ kind: 'totp_verified', uid: authUser.uid }, 60 * 60 * 12);

    const userGuilds = await getOrCreateGuildsForUser(authUser.uid, authUser.email, authUser.displayName);
    if (userGuilds[0]) {
      await createAuditLogEntry({
        guildId: userGuilds[0].id,
        logType: 'security',
        severity: 'info',
        action: '2FA_ENABLED',
        actorName: authUser.displayName,
        details: 'Optional Two-Factor Authentication (TOTP) enabled.',
        postedToDiscord: false,
      });
    }

    return res.json({ ok: true, totpEnabled: true, totpToken });
  } catch (error) {
    console.error('2FA enable failed:', error);
    return res.status(500).json({ error: '2FA could not be enabled.' });
  }
});

app.post('/api/2fa/verify', authRateLimit, requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const dbUser = await getUserByUid(authUser.uid);

    if (!dbUser?.totpEnabled || !dbUser.totpSecret) {
      return res.json({ ok: true, totpToken: '' });
    }
    if (!verifyTotpCode(dbUser.totpSecret, code)) {
      return res.status(400).json({ error: 'Invalid 2FA code.' });
    }

    const totpToken = signToken({ kind: 'totp_verified', uid: authUser.uid }, 60 * 60 * 12);
    return res.json({ ok: true, totpToken });
  } catch (error) {
    console.error('2FA verify failed:', error);
    return res.status(500).json({ error: '2FA verification failed.' });
  }
});

app.post('/api/2fa/disable', authRateLimit, requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const dbUser = await getUserByUid(authUser.uid);

    if (!dbUser?.totpEnabled || !dbUser.totpSecret) {
      return res.json({ ok: true, totpEnabled: false });
    }
    if (!verifyTotpCode(dbUser.totpSecret, code)) {
      return res.status(400).json({ error: 'Current 6-digit 2FA code required.' });
    }

    await saveUserTotpSecret(authUser.uid, null, false);
    const userGuilds = await getOrCreateGuildsForUser(authUser.uid, authUser.email, authUser.displayName);
    if (userGuilds[0]) {
      await createAuditLogEntry({
        guildId: userGuilds[0].id,
        logType: 'security',
        severity: 'warning',
        action: '2FA_DISABLED',
        actorName: authUser.displayName,
        details: 'Two-Factor Authentication disabled.',
        postedToDiscord: false,
      });
    }

    return res.json({ ok: true, totpEnabled: false });
  } catch (error) {
    console.error('2FA disable failed:', error);
    return res.status(500).json({ error: '2FA could not be disabled.' });
  }
});

// ============================================================
// MULTI-TENANT GUILDS & ALL 22 BOT MODULES
// ============================================================
app.get('/api/guilds', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const list = await getOrCreateGuildsForUser(authUser.uid, authUser.email, authUser.displayName);
    return res.json({ guilds: list, runtime: getBotRuntimeStatus() });
  } catch (error) {
    console.error('Failed to list guilds:', error);
    return res.status(500).json({ error: 'Servers could not be loaded.' });
  }
});

app.post('/api/guilds', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 64) {
      return res.status(400).json({ error: 'Server name must be 2–64 characters.' });
    }
    const lang =
      typeof req.body?.language === 'string' && ALLOWED_LANGUAGES.has(req.body.language)
        ? (req.body.language as 'de' | 'en' | 'es' | 'fr' | 'pt' | 'it' | 'tr' | 'ja')
        : 'de';

    const created = await createGuildWorkspace({
      ownerUid: authUser.uid,
      ownerEmail: authUser.email,
      actorName: authUser.displayName,
      name,
      discordGuildId: typeof req.body?.discordGuildId === 'string' ? req.body.discordGuildId : undefined,
      prefix: typeof req.body?.prefix === 'string' ? req.body.prefix : '!',
      language: lang,
      modLogChannel: typeof req.body?.modLogChannel === 'string' ? req.body.modLogChannel : '#mod-logs',
    });
    return res.status(201).json({ guild: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Server could not be created.';
    return res.status(400).json({ error: message });
  }
});

app.get('/api/guilds/:guildId/snapshot', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = Number(req.params.guildId);
    if (!Number.isInteger(guildId)) return res.status(400).json({ error: 'Invalid server ID.' });

    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access) return res.status(404).json({ error: 'Server not found or access denied.' });

    const snapshot = await getGuildSnapshot(guildId);
    return res.json({
      ...snapshot,
      currentGuildRole: access.role,
      permissionsCatalog: ALL_PERMISSIONS,
      generatorTemplates: SERVER_GENERATOR_TEMPLATES,
      runtime: getBotRuntimeStatus(),
    });
  } catch (error) {
    console.error('Failed to load guild snapshot:', error);
    return res.status(500).json({ error: 'Server data could not be loaded.' });
  }
});

app.patch('/api/guilds/:guildId', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = Number(req.params.guildId);
    if (!Number.isInteger(guildId)) return res.status(400).json({ error: 'Invalid server ID.' });

    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin role required for this server.' });
    }

    const patch: Record<string, unknown> = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) patch.name = req.body.name.trim();
    if (typeof req.body?.discordGuildId === 'string' && req.body.discordGuildId.trim()) {
      patch.discordGuildId = req.body.discordGuildId.trim();
    }
    if (typeof req.body?.prefix === 'string' && req.body.prefix.trim()) {
      patch.prefix = req.body.prefix.trim().slice(0, 4);
    }
    if (typeof req.body?.language === 'string' && ALLOWED_LANGUAGES.has(req.body.language)) {
      patch.language = req.body.language;
    }
    if (typeof req.body?.isPublicLeaderboard === 'boolean') {
      patch.isPublicLeaderboard = req.body.isPublicLeaderboard;
    }
    if (typeof req.body?.modLogChannel === 'string' && req.body.modLogChannel.trim()) {
      patch.modLogChannel = req.body.modLogChannel.trim();
    }
    if (typeof req.body?.welcomeChannel === 'string' && req.body.welcomeChannel.trim()) {
      patch.welcomeChannel = req.body.welcomeChannel.trim();
    }
    if (req.body?.modulesConfig && typeof req.body.modulesConfig === 'object') {
      patch.modulesConfig = req.body.modulesConfig;
    }

    const updated = await updateGuildSettings(guildId, patch);
    const changeSummary =
      typeof req.body?.auditNote === 'string' && req.body.auditNote.trim()
        ? req.body.auditNote.trim()
        : 'Server module settings saved.';

    await createAuditLogEntry({
      guildId,
      logType: 'config',
      severity: 'info',
      action: 'CONFIG_UPDATED',
      actorName: req.authUser!.displayName,
      channelName: updated?.modLogChannel || '#mod-logs',
      details: changeSummary,
      postedToDiscord: false,
    });

    return res.json({ guild: updated });
  } catch (error) {
    console.error('Failed to update guild:', error);
    return res.status(500).json({ error: 'Settings could not be saved.' });
  }
});

// ============================================================
// UNIFIED PLUGIN CONFIG, TEST ACTIONS & LIVE DISCORD RESOURCES
// ============================================================
app.get(
  '/api/guilds/:guildId/discord-resources',
  requireAuth,
  requireTwoFactorPassed,
  async (req: AuthRequest, res) => {
    try {
      const guildId = parseId(req.params.guildId);
      if (!guildId) return res.status(400).json({ error: 'Ungültige Server-ID.' });
      const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
      if (!access) return res.status(404).json({ error: 'Server nicht gefunden.' });

      const resources = await fetchLiveDiscordResources(guildId);
      return res.json(resources);
    } catch (error) {
      console.error('Failed to load Discord resources:', error);
      return res.status(500).json({ error: 'Discord-Kanäle und Rollen konnten nicht geladen werden.' });
    }
  }
);

app.get(
  '/api/guilds/:guildId/warnings',
  requireAuth,
  requireTwoFactorPassed,
  async (req: AuthRequest, res) => {
    try {
      const guildId = parseId(req.params.guildId);
      if (!guildId) return res.status(400).json({ error: 'Ungültige Server-ID.' });
      const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
      if (!access) return res.status(404).json({ error: 'Server nicht gefunden.' });

      const warnings = await listMemberWarnings(guildId);
      return res.json({ warnings });
    } catch (error) {
      console.error('Failed to list warnings:', error);
      return res.status(500).json({ error: 'Verwarnungen konnten nicht geladen werden.' });
    }
  }
);

app.patch(
  '/api/guilds/:guildId/plugins/:pluginId',
  mutationRateLimit,
  requireAuth,
  requireTwoFactorPassed,
  async (req: AuthRequest, res) => {
    try {
      const guildId = parseId(req.params.guildId);
      if (!guildId) return res.status(400).json({ error: 'Ungültige Server-ID.' });
      const pluginId = String(req.params.pluginId || '').trim();
      const plugin = pluginRegistry.getById(pluginId);
      if (!plugin) {
        return res.status(404).json({ error: `Unbekanntes Plugin: ${pluginId}` });
      }

      const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
      if (!access || !hasGuildRole(access.role, 'admin')) {
        return res.status(403).json({ error: 'Admin-Berechtigung für diesen Server erforderlich.' });
      }

      const rawConfig = req.body?.config ?? req.body;
      const validation = plugin.validateConfig(rawConfig);
      if (!validation.ok) {
        return res.status(400).json({
          error: validation.errors?.join(' ') || 'Ungültige Plugin-Konfiguration.',
          errors: validation.errors,
        });
      }

      const currentModules: GuildModulesConfig = { ...access.guild.modulesConfig };
      let nextModules: GuildModulesConfig = currentModules;

      if (pluginId === 'automation') {
        nextModules = {
          ...currentModules,
          automod: {
            ...currentModules.automod,
            automations: (validation.data as GuildModulesConfig['automod']['automations']) ?? [],
          },
        };
      } else if (pluginId !== 'custom-commands' && pluginId in currentModules) {
        nextModules = {
          ...currentModules,
          [pluginId]: validation.data,
        } as GuildModulesConfig;
      }

      const enabled = plugin.isEnabled(nextModules);
      await upsertGuildPluginConfig(
        guildId,
        pluginId,
        enabled,
        (validation.data ?? {}) as Record<string, unknown>,
        plugin.configVersion
      );

      const updatedGuild = await updateGuildSettings(guildId, { modulesConfig: nextModules });

      let extraNote = '';
      if (pluginId === 'personalizer' && updatedGuild) {
        const applied = await applyPersonalizationForGuild(updatedGuild.discordGuildId, guildId);
        extraNote = ` (${applied.note})`;
      }

      await createAuditLogEntry({
        guildId,
        logType: 'config',
        severity: 'info',
        action: `PLUGIN_${pluginId.toUpperCase()}_UPDATED`,
        actorName: req.authUser!.displayName,
        channelName: updatedGuild?.modLogChannel || '#mod-logs',
        details: `Plugin „${plugin.name}“ gespeichert (Aktiv: ${enabled ? 'Ja' : 'Nein'})${extraNote}`,
        postedToDiscord: false,
      });

      return res.json({
        ok: true,
        pluginId,
        enabled,
        guild: updatedGuild,
        note: extraNote.trim(),
      });
    } catch (error) {
      console.error('Failed to save plugin config:', error);
      return res.status(500).json({ error: 'Plugin-Konfiguration konnte nicht gespeichert werden.' });
    }
  }
);

app.post(
  '/api/guilds/:guildId/plugins/:pluginId/test',
  mutationRateLimit,
  requireAuth,
  requireTwoFactorPassed,
  async (req: AuthRequest, res) => {
    try {
      const guildId = parseId(req.params.guildId);
      if (!guildId) return res.status(400).json({ error: 'Ungültige Server-ID.' });
      const pluginId = String(req.params.pluginId || '').trim();
      const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
      if (!access || !hasGuildRole(access.role, 'moderator')) {
        return res.status(403).json({ error: 'Moderator-Berechtigung erforderlich.' });
      }

      const result = await runPluginTestAction(guildId, pluginId, req.authUser!.displayName);
      return res.json(result);
    } catch (error) {
      console.error('Plugin test action failed:', error);
      return res.status(500).json({ error: 'Plugin-Test fehlgeschlagen.' });
    }
  }
);

app.post(
  '/api/guilds/:guildId/commands/sync-discord',
  mutationRateLimit,
  requireAuth,
  requireTwoFactorPassed,
  async (req: AuthRequest, res) => {
    try {
      const guildId = parseId(req.params.guildId);
      if (!guildId) return res.status(400).json({ error: 'Ungültige Server-ID.' });
      const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
      if (!access || !hasGuildRole(access.role, 'admin')) {
        return res.status(403).json({ error: 'Admin-Berechtigung erforderlich.' });
      }

      const syncResult = await syncGuildCustomSlashCommands(guildId);
      return res.json(syncResult);
    } catch (error) {
      console.error('Failed to sync custom slash commands:', error);
      return res.status(500).json({ error: 'Slash-Command-Sync fehlgeschlagen.' });
    }
  }
);

// ============================================================
// PER-GUILD TEAM MEMBERSHIPS (MULTI-TENANT CO-ADMIN RBAC)
// ============================================================
app.get('/api/guilds/:guildId/memberships', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access) return res.status(404).json({ error: 'Server not found.' });

    const memberships = await listGuildMemberships(guildId);
    return res.json({ memberships });
  } catch (error) {
    console.error('Failed to list memberships:', error);
    return res.status(500).json({ error: 'Team memberships could not be loaded.' });
  }
});

app.post('/api/guilds/:guildId/memberships', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Only server owners or admins can invite team members.' });
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role = String(req.body?.role || 'moderator');
    if (!email.includes('@') || !['admin', 'moderator', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Valid email and role (admin, moderator, viewer) required.' });
    }

    const added = await addGuildMembership(
      guildId,
      email,
      role as 'admin' | 'moderator' | 'viewer'
    );

    await createAuditLogEntry({
      guildId,
      logType: 'security',
      severity: 'info',
      action: 'TEAM_MEMBER_ADDED',
      actorName: req.authUser!.displayName,
      targetName: email,
      details: `Team member ${email} granted "${role}" access to this server.`,
      postedToDiscord: false,
    });

    return res.status(201).json({ membership: added });
  } catch (error) {
    console.error('Failed to add membership:', error);
    return res.status(500).json({ error: 'Team member could not be invited.' });
  }
});

app.delete('/api/guilds/:guildId/memberships/:membershipId', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    const membershipId = parseId(req.params.membershipId);
    if (!guildId || !membershipId) return res.status(400).json({ error: 'Invalid ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'owner')) {
      return res.status(403).json({ error: 'Only the server owner can remove team members.' });
    }

    const removed = await removeGuildMembership(guildId, membershipId);
    if (!removed) return res.status(404).json({ error: 'Team member not found.' });

    await createAuditLogEntry({
      guildId,
      logType: 'security',
      severity: 'warning',
      action: 'TEAM_MEMBER_REMOVED',
      actorName: req.authUser!.displayName,
      targetName: removed.userEmail,
      details: `Removed dashboard access for ${removed.userEmail}.`,
      postedToDiscord: false,
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error('Failed to remove membership:', error);
    return res.status(500).json({ error: 'Team member could not be removed.' });
  }
});

// ============================================================
// COMMAND CONFIGURATOR & LIVE EXECUTION
// ============================================================
app.post('/api/guilds/:guildId/commands', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const name = String(req.body?.name || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (name.length < 2 || name.length > 32) {
      return res.status(400).json({ error: 'Command name must be 2–32 chars (a-z, 0-9, -, _).' });
    }

    const created = await createGuildCommand(guildId, {
      name,
      category: String(req.body?.category || 'custom'),
      description: String(req.body?.description || 'Custom command'),
      responseTemplate: String(req.body?.responseTemplate || 'MeeTwo response'),
      requiredRole: String(req.body?.requiredRole || 'everyone'),
      cooldownSeconds: Math.max(0, Math.min(3600, Number(req.body?.cooldownSeconds) || 3)),
      enabled: req.body?.enabled !== false,
      isCustom: true,
    });

    await createAuditLogEntry({
      guildId,
      logType: 'config',
      severity: 'info',
      action: 'COMMAND_CREATED',
      actorName: req.authUser!.displayName,
      targetName: `/${created.name}`,
      details: `Command /${created.name} created (role: ${created.requiredRole}).`,
      postedToDiscord: false,
    });

    return res.status(201).json({ command: created });
  } catch (error) {
    console.error('Failed to create command:', error);
    return res.status(500).json({ error: 'Command could not be created.' });
  }
});

app.patch('/api/guilds/:guildId/commands/:cmdId', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    const cmdId = parseId(req.params.cmdId);
    if (!guildId || !cmdId) return res.status(400).json({ error: 'Invalid ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'moderator')) {
      return res.status(403).json({ error: 'Moderator access required.' });
    }

    const patch: Record<string, unknown> = {};
    if (typeof req.body?.description === 'string') patch.description = req.body.description;
    if (typeof req.body?.responseTemplate === 'string') patch.responseTemplate = req.body.responseTemplate;
    if (typeof req.body?.requiredRole === 'string') patch.requiredRole = req.body.requiredRole;
    if (typeof req.body?.category === 'string') patch.category = req.body.category;
    if (typeof req.body?.cooldownSeconds === 'number') {
      patch.cooldownSeconds = Math.max(0, Math.min(3600, req.body.cooldownSeconds));
    }
    if (typeof req.body?.enabled === 'boolean') patch.enabled = req.body.enabled;

    const updated = await updateGuildCommand(guildId, cmdId, patch);
    if (!updated) return res.status(404).json({ error: 'Command not found.' });

    await createAuditLogEntry({
      guildId,
      logType: 'config',
      severity: 'info',
      action: 'COMMAND_UPDATED',
      actorName: req.authUser!.displayName,
      targetName: `/${updated.name}`,
      details: `Command /${updated.name} updated (enabled: ${updated.enabled}).`,
      postedToDiscord: false,
    });

    return res.json({ command: updated });
  } catch (error) {
    console.error('Failed to update command:', error);
    return res.status(500).json({ error: 'Command could not be updated.' });
  }
});

app.delete('/api/guilds/:guildId/commands/:cmdId', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    const cmdId = parseId(req.params.cmdId);
    if (!guildId || !cmdId) return res.status(400).json({ error: 'Invalid ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const deleted = await deleteGuildCommand(guildId, cmdId);
    if (!deleted) return res.status(404).json({ error: 'Command not found.' });

    await createAuditLogEntry({
      guildId,
      logType: 'config',
      severity: 'warning',
      action: 'COMMAND_DELETED',
      actorName: req.authUser!.displayName,
      targetName: `/${deleted.name}`,
      details: `Command /${deleted.name} deleted.`,
      postedToDiscord: false,
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete command:', error);
    return res.status(500).json({ error: 'Command could not be deleted.' });
  }
});

app.post('/api/guilds/:guildId/commands/execute', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'moderator')) {
      return res.status(403).json({ error: 'Moderator access required.' });
    }

    const rawInput = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    if (!rawInput) return res.status(400).json({ error: 'Command input required.' });

    const result = await executeCommandEngine(guildId, rawInput, req.authUser!.displayName);
    return res.json(result);
  } catch (error) {
    console.error('Failed to execute command:', error);
    return res.status(500).json({ error: 'Command execution failed.' });
  }
});

// ============================================================
// ROLES & RBAC PERMISSIONS
// ============================================================
app.post('/api/guilds/:guildId/roles', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Role name required.' });

    const created = await createGuildRole(guildId, {
      name,
      color: typeof req.body?.color === 'string' ? req.body.color : '#5865F2',
      position: Number(req.body?.position) || 20,
      permissions: Array.isArray(req.body?.permissions) ? req.body.permissions : ['send_messages'],
      dashboardAccess: String(req.body?.dashboardAccess || 'none'),
    });

    await createAuditLogEntry({
      guildId,
      logType: 'security',
      severity: 'info',
      action: 'ROLE_CREATED',
      actorName: req.authUser!.displayName,
      targetName: created.name,
      details: `Role "${created.name}" created with ${created.permissions.length} permissions.`,
      postedToDiscord: false,
    });

    return res.status(201).json({ role: created });
  } catch (error) {
    console.error('Failed to create role:', error);
    return res.status(500).json({ error: 'Role could not be created.' });
  }
});

app.patch('/api/guilds/:guildId/roles/:roleId', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    const roleId = parseId(req.params.roleId);
    if (!guildId || !roleId) return res.status(400).json({ error: 'Invalid ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const patch: Record<string, unknown> = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) patch.name = req.body.name.trim();
    if (typeof req.body?.color === 'string') patch.color = req.body.color;
    if (typeof req.body?.position === 'number') patch.position = req.body.position;
    if (Array.isArray(req.body?.permissions)) patch.permissions = req.body.permissions;
    if (typeof req.body?.dashboardAccess === 'string') patch.dashboardAccess = req.body.dashboardAccess;

    const updated = await updateGuildRole(guildId, roleId, patch);
    if (!updated) return res.status(404).json({ error: 'Role not found.' });

    await createAuditLogEntry({
      guildId,
      logType: 'security',
      severity: 'info',
      action: 'ROLE_PERMISSIONS_UPDATED',
      actorName: req.authUser!.displayName,
      targetName: updated.name,
      details: `Permissions updated for role "${updated.name}" (Dashboard: ${updated.dashboardAccess}).`,
      postedToDiscord: false,
    });

    return res.json({ role: updated });
  } catch (error) {
    console.error('Failed to update role:', error);
    return res.status(500).json({ error: 'Role could not be updated.' });
  }
});

app.delete('/api/guilds/:guildId/roles/:roleId', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    const roleId = parseId(req.params.roleId);
    if (!guildId || !roleId) return res.status(400).json({ error: 'Invalid ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const deleted = await deleteGuildRole(guildId, roleId);
    if (!deleted) return res.status(404).json({ error: 'Role not found.' });

    await createAuditLogEntry({
      guildId,
      logType: 'security',
      severity: 'warning',
      action: 'ROLE_DELETED',
      actorName: req.authUser!.displayName,
      targetName: deleted.name,
      details: `Role "${deleted.name}" deleted.`,
      postedToDiscord: false,
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete role:', error);
    return res.status(500).json({ error: 'Role could not be deleted.' });
  }
});

// ============================================================
// DISCORD SERVER GENERATOR
// ============================================================
app.post('/api/guilds/:guildId/generator/apply', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'admin')) {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const allowedGuild = access.guild;
    const rolesInput = Array.isArray(req.body?.roles) ? req.body.roles : [];
    const channelsInput = Array.isArray(req.body?.channels) ? req.body.channels : [];
    const serverName =
      typeof req.body?.serverName === 'string' && req.body.serverName.trim()
        ? req.body.serverName.trim()
        : allowedGuild.name;
    const targetDiscordGuildId =
      typeof req.body?.discordGuildId === 'string' && req.body.discordGuildId.trim()
        ? req.body.discordGuildId.trim()
        : allowedGuild.discordGuildId;
    const syncToDiscord = Boolean(req.body?.syncToDiscord);

    if (rolesInput.length === 0 || channelsInput.length === 0) {
      return res.status(400).json({ error: 'At least one role and one channel are required.' });
    }

    const result = await replaceGuildStructureFromBlueprint(guildId, rolesInput, channelsInput);
    await updateGuildSettings(guildId, {
      name: serverName,
      discordGuildId: targetDiscordGuildId,
    });

    let discordPushResult = { syncedToDiscord: false, createdRoles: 0, createdChannels: 0 };
    if (syncToDiscord) {
      discordPushResult = await pushBlueprintToDiscord(
        targetDiscordGuildId,
        rolesInput,
        channelsInput
      );
    }

    const posted = await postModLogToDiscord(targetDiscordGuildId, allowedGuild.modLogChannel, {
      title: 'Discord Server Generator Executed',
      action: 'SERVER_BLUEPRINT_APPLIED',
      actor: req.authUser!.displayName,
      target: serverName,
      details: `${result.roles.length} roles and ${result.channels.length} channels generated.`,
      severity: 'info',
    });

    await createAuditLogEntry({
      guildId,
      logType: 'generator',
      severity: 'info',
      action: 'SERVER_BLUEPRINT_APPLIED',
      actorName: req.authUser!.displayName,
      targetName: serverName,
      channelName: allowedGuild.modLogChannel,
      details: `${result.roles.length} roles and ${result.channels.length} channels generated${discordPushResult.syncedToDiscord ? ' and pushed to Discord API' : ''}.`,
      postedToDiscord: posted || discordPushResult.syncedToDiscord,
    });

    return res.json({
      ok: true,
      roles: result.roles,
      channels: result.channels,
      discordSync: discordPushResult,
    });
  } catch (error) {
    console.error('Server generator failed:', error);
    return res.status(500).json({ error: 'Server blueprint could not be applied.' });
  }
});

// ============================================================
// AUDIT & MODERATION LOGS + LIVE SSE UPDATES
// ============================================================
app.get('/api/guilds/:guildId/logs', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access) return res.status(404).json({ error: 'Server not found.' });

    const logType = typeof req.query.type === 'string' ? req.query.type : 'all';
    const logs = await listAuditLogs(guildId, logType);
    return res.json({ logs });
  } catch (error) {
    console.error('Failed to fetch logs:', error);
    return res.status(500).json({ error: 'Logs could not be loaded.' });
  }
});

app.post('/api/guilds/:guildId/logs/test-automod', mutationRateLimit, requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  try {
    const guildId = parseId(req.params.guildId);
    if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
    const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
    if (!access || !hasGuildRole(access.role, 'moderator')) {
      return res.status(403).json({ error: 'Moderator access required.' });
    }

    const allowedGuild = access.guild;
    const testTarget = req.authUser!.displayName;
    const posted = await postModLogToDiscord(allowedGuild.discordGuildId, allowedGuild.modLogChannel, {
      title: 'Auto-Mod Rule Test',
      action: 'AUTO_MOD_SPAM_BLOCKED',
      actor: 'MeeTwo Auto-Mod',
      target: testTarget,
      details: `Auto-Mod test triggered · Action: ${allowedGuild.modulesConfig.automod.punishment.toUpperCase()}`,
      severity: 'warning',
    });

    const entry = await createAuditLogEntry({
      guildId,
      logType: 'automod',
      severity: 'warning',
      action: 'AUTO_MOD_SPAM_BLOCKED',
      actorName: 'MeeTwo Auto-Mod',
      targetName: testTarget,
      channelName: allowedGuild.modLogChannel,
      details: `Auto-Mod filter test · Action: ${allowedGuild.modulesConfig.automod.punishment.toUpperCase()} · ${
        posted ? `Posted to ${allowedGuild.modLogChannel}` : 'Logged locally (Discord bot offline)'
      }.`,
      postedToDiscord: posted,
    });

    return res.status(201).json({ log: entry, postedToDiscord: posted });
  } catch (error) {
    console.error('Failed to create test automod log:', error);
    return res.status(500).json({ error: 'Auto-Mod test log could not be created.' });
  }
});

app.get('/api/guilds/:guildId/events', requireAuth, requireTwoFactorPassed, async (req: AuthRequest, res) => {
  const guildId = parseId(req.params.guildId);
  if (!guildId) return res.status(400).json({ error: 'Invalid server ID.' });
  const access = await getGuildAccessForUser(guildId, req.authUser!.uid, req.authUser!.email);
  if (!access) return res.status(404).json({ error: 'Server not found.' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify({ type: 'connected', guildId })}\n\n`);

  const unsubscribe = subscribeGuildEvents((targetGuildId, event) => {
    if (targetGuildId === guildId) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  });

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
    res.end();
  });
});

// ============================================================
// SERVER BOOTSTRAP & GRACEFUL SHUTDOWN
// ============================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`MeeTwo Global Control Center listening on http://0.0.0.0:${PORT}`);
    void startDiscordBotIfConfigured();
  });

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[MeeTwo] ${signal} empfangen – fahre Bot, Scheduler, HTTP-Server & PostgreSQL sauber herunter...`);
    await shutdownDiscordBot();
    httpServer.close(async () => {
      try {
        await createPool().end();
      } catch {
        // Pool already closed
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
