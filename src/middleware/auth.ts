import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySignedToken } from '../server/session.ts';
import { getUserByUid, upsertUser } from '../db/repository.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  authProvider: string;
  discordId: string | null;
  discordUsername: string | null;
  systemRole: string;
  totpEnabled: boolean;
  totpVerified: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const isSseRoute = req.path.endsWith('/events');
  const authHeader = req.headers.authorization;
  const queryToken = isSseRoute && typeof req.query.token === 'string' ? req.query.token : null;
  const rawToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : queryToken;

  if (!rawToken) {
    return res.status(401).json({ error: 'Authentifizierung erforderlich.' });
  }

  let dbUser = null;

  // 1. Check server-signed Discord OAuth2 session token first
  const discordSession = verifySignedToken(rawToken, 'discord_session');
  if (discordSession) {
    try {
      dbUser = await getUserByUid(discordSession.uid);
      if (!dbUser) {
        dbUser = await upsertUser({
          uid: discordSession.uid,
          email: discordSession.email || `${discordSession.discordId}@discord.local`,
          displayName: discordSession.displayName || discordSession.discordUsername || 'Discord Admin',
          avatarUrl: discordSession.avatarUrl ?? null,
          authProvider: 'discord',
          discordId: discordSession.discordId ?? null,
          discordUsername: discordSession.discordUsername ?? null,
        });
      }
    } catch (error) {
      console.error('Discord session DB sync error:', error);
      return res.status(500).json({ error: 'Benutzerprofil konnte nicht geladen werden.' });
    }
  } else {
    // 2. Verify Firebase ID Token (Google Login)
    try {
      const decoded = await adminAuth.verifyIdToken(rawToken);
      dbUser = await upsertUser({
        uid: decoded.uid,
        email: decoded.email || `${decoded.uid}@firebase.local`,
        displayName: decoded.name || decoded.email?.split('@')[0] || 'Admin',
        avatarUrl: decoded.picture ?? null,
        authProvider: 'google',
      });
    } catch (error) {
      console.error('Token verification failed:', error);
      return res.status(401).json({ error: 'Ungültige oder abgelaufene Sitzung.' });
    }
  }

  const totpHeader = req.headers['x-2fa-token'];
  const totpQuery = isSseRoute && typeof req.query.totp === 'string' ? req.query.totp : '';
  const totpToken = typeof totpHeader === 'string' && totpHeader ? totpHeader : totpQuery;
  const verifiedClaim = totpToken ? verifySignedToken(totpToken, 'totp_verified') : null;
  const totpVerified = Boolean(!dbUser.totpEnabled || (verifiedClaim && verifiedClaim.uid === dbUser.uid));

  req.authUser = {
    id: dbUser.id,
    uid: dbUser.uid,
    email: dbUser.email,
    displayName: dbUser.displayName,
    avatarUrl: dbUser.avatarUrl,
    authProvider: dbUser.authProvider,
    discordId: dbUser.discordId,
    discordUsername: dbUser.discordUsername,
    systemRole: dbUser.systemRole,
    totpEnabled: dbUser.totpEnabled,
    totpVerified,
  };

  return next();
};

export const requireTwoFactorPassed = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Nicht angemeldet.' });
  }
  if (req.authUser.totpEnabled && !req.authUser.totpVerified) {
    return res.status(403).json({
      error: 'Zwei-Faktor-Authentifizierung erforderlich.',
      code: '2FA_REQUIRED',
    });
  }
  return next();
};

const ROLE_WEIGHT: Record<string, number> = {
  viewer: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

export const requireMinRole = (minRole: 'viewer' | 'moderator' | 'admin' | 'owner') => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const current = req.authUser?.systemRole ?? 'viewer';
    if ((ROLE_WEIGHT[current] ?? 0) < (ROLE_WEIGHT[minRole] ?? 0)) {
      return res.status(403).json({ error: `Erforderliche Berechtigung: ${minRole}` });
    }
    return next();
  };
};
