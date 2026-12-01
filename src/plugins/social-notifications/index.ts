import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type SocialAlertsConfig = GuildModulesConfig['socialAlerts'];

export interface SocialFeedItem {
  id: string;
  title: string;
  url: string;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lower)) {
    return true;
  }
  return false;
}

export function validateExternalFeedUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isBlockedPrivateHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractXmlTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i'));
  return match ? match[1].trim() : '';
}

export async function checkSocialFeedItem(
  platform: string,
  handle: string
): Promise<SocialFeedItem | null> {
  const cleanHandle = handle.trim();
  if (!cleanHandle) return null;

  try {
    if (platform === 'reddit') {
      const sub = cleanHandle.replace(/^r\//i, '').replace(/[^a-zA-Z0-9_]/g, '');
      if (!sub) return null;
      const res = await fetch(`https://www.reddit.com/r/${sub}/new.json?limit=1`, {
        headers: { 'User-Agent': 'MeeTwoBot/2.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        data?: { children?: Array<{ data?: { id?: string; title?: string; permalink?: string } }> };
      };
      const post = json.data?.children?.[0]?.data;
      if (!post?.id || !post.title) return null;
      return {
        id: post.id,
        title: post.title,
        url: `https://www.reddit.com${post.permalink || ''}`,
      };
    }

    if (platform === 'youtube' && /^UC[\w-]{20,}$/.test(cleanHandle)) {
      const res = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cleanHandle)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) return null;
      const xml = await res.text();
      const entry = xml.match(/<entry>([\s\S]*?)<\/entry>/i)?.[1];
      if (!entry) return null;
      const videoId = extractXmlTag(entry, 'yt:videoId');
      const title = extractXmlTag(entry, 'title');
      if (!videoId || !title) return null;
      return {
        id: videoId,
        title,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      };
    }

    if (platform === 'rss' || platform === 'podcast') {
      const validUrl = validateExternalFeedUrl(cleanHandle);
      if (!validUrl) return null;
      const res = await fetch(validUrl.toString(), {
        headers: { 'User-Agent': 'MeeTwoBot/2.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const xml = await res.text();
      const itemBlock =
        xml.match(/<item>([\s\S]*?)<\/item>/i)?.[1] ??
        xml.match(/<entry>([\s\S]*?)<\/entry>/i)?.[1];
      if (!itemBlock) return null;
      const title = extractXmlTag(itemBlock, 'title');
      const link =
        extractXmlTag(itemBlock, 'link') ||
        itemBlock.match(/<link[^>]+href="([^"]+)"/i)?.[1] ||
        validUrl.toString();
      const guid = extractXmlTag(itemBlock, 'guid') || extractXmlTag(itemBlock, 'id') || link;
      if (!title) return null;
      return { id: guid.slice(0, 120), title, url: link };
    }

    return null;
  } catch {
    return null;
  }
}

export const socialNotificationsPlugin: MeeTwoPlugin<SocialAlertsConfig> = {
  id: 'socialAlerts',
  name: 'Social Notifications',
  description:
    'Adapter-basierte Benachrichtigungen für Twitch, YouTube, Kick, Reddit, RSS & Podcasts mit Duplikaterkennung.',
  category: 'social',
  icon: 'Bell',
  configVersion: 2,
  requiredBotPermissions: ['SendMessages', 'EmbedLinks'],

  getDefaultConfig() {
    return createDefaultModulesConfig().socialAlerts;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Ungültige Social-Alerts-Konfiguration.'] };
    }
    const obj = raw as Partial<SocialAlertsConfig>;
    const feeds = obj.feeds ?? [];
    for (const f of feeds) {
      if ((f.platform === 'rss' || f.platform === 'podcast') && f.handle && !validateExternalFeedUrl(f.handle)) {
        return { ok: false, errors: [`Ungültige oder blockierte Feed-URL: ${f.handle}`] };
      }
    }
    return { ok: true, data: { ...this.getDefaultConfig(), ...obj } };
  },

  isEnabled(modules) {
    return Boolean(modules.socialAlerts?.enabled);
  },
};
