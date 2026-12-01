import { EmbedBuilder } from 'discord.js';
import type { DiscordEmbedTemplate } from '../../db/schema.ts';

export interface PlaceholderContext {
  user?: string;
  username?: string;
  server?: string;
  membercount?: number | string;
  level?: number | string;
  xp?: number | string;
  rank?: number | string;
  channel?: string;
  target?: string;
  actor?: string;
  reason?: string;
  args?: string;
  date?: string;
  time?: string;
}

export const SUPPORTED_PLACEHOLDERS = [
  '{user}',
  '{username}',
  '{server}',
  '{membercount}',
  '{level}',
  '{xp}',
  '{rank}',
  '{date}',
  '{time}',
  '{channel}',
] as const;

export function resolvePlaceholders(template: string, ctx: PlaceholderContext): string {
  if (!template) return '';
  const now = new Date();
  const dateStr = ctx.date ?? now.toLocaleDateString('de-DE');
  const timeStr = ctx.time ?? now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

  const replacements: Record<string, string> = {
    '{user}': ctx.user ?? ctx.username ?? 'Mitglied',
    '{username}': ctx.username ?? ctx.user ?? 'Mitglied',
    '{server}': ctx.server ?? 'Discord Server',
    '{membercount}': String(ctx.membercount ?? 1),
    '{level}': String(ctx.level ?? 1),
    '{xp}': typeof ctx.xp === 'number' ? ctx.xp.toLocaleString('de-DE') : String(ctx.xp ?? 0),
    '{rank}': String(ctx.rank ?? 1),
    '{channel}': ctx.channel ?? '#allgemein',
    '{target}': ctx.target ?? ctx.username ?? 'Mitglied',
    '{actor}': ctx.actor ?? ctx.username ?? 'Moderator',
    '{reason}': ctx.reason ?? 'Kein Grund angegeben',
    '{args}': ctx.args ?? '',
    '{date}': dateStr,
    '{time}': timeStr,
  };

  let output = template;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.replaceAll(token, value);
  }
  return output;
}

export function sanitizeHexColor(color: string | undefined, fallback = '#5865F2'): `#${string}` {
  if (color && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
    return color.trim() as `#${string}`;
  }
  return fallback as `#${string}`;
}

export function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildDiscordEmbedFromTemplate(
  embedTpl: DiscordEmbedTemplate,
  ctx: PlaceholderContext,
  fallbackThumbnailUrl?: string
): EmbedBuilder {
  const builder = new EmbedBuilder().setColor(sanitizeHexColor(embedTpl.color));

  const title = resolvePlaceholders(embedTpl.title || '', ctx).slice(0, 256);
  const desc = resolvePlaceholders(embedTpl.description || '', ctx).slice(0, 4096);
  if (title) builder.setTitle(title);
  if (desc) builder.setDescription(desc);

  if (isSafeHttpUrl(embedTpl.thumbnailUrl)) {
    builder.setThumbnail(embedTpl.thumbnailUrl!);
  } else if (isSafeHttpUrl(fallbackThumbnailUrl)) {
    builder.setThumbnail(fallbackThumbnailUrl!);
  }

  if (isSafeHttpUrl(embedTpl.imageUrl)) {
    builder.setImage(embedTpl.imageUrl!);
  }

  if (embedTpl.footer) {
    builder.setFooter({ text: resolvePlaceholders(embedTpl.footer, ctx).slice(0, 2048) });
  }

  if (embedTpl.includeTimestamp !== false) {
    builder.setTimestamp();
  }

  if (Array.isArray(embedTpl.fields) && embedTpl.fields.length > 0) {
    const validFields = embedTpl.fields
      .filter((f) => f.name.trim() && f.value.trim())
      .slice(0, 25)
      .map((f) => ({
        name: resolvePlaceholders(f.name, ctx).slice(0, 256),
        value: resolvePlaceholders(f.value, ctx).slice(0, 1024),
        inline: Boolean(f.inline),
      }));
    if (validFields.length > 0) {
      builder.addFields(validFields);
    }
  }

  return builder;
}
