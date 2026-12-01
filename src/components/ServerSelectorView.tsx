import React from 'react';
import {
  Plus,
  Users,
  Globe,
  Palette,
  LogOut,
  ExternalLink,
  ArrowRight,
  Settings2,
} from 'lucide-react';
import { LANGUAGES, type LangCode, type UiStrings } from '../i18n/translations';
import { THEME_IMAGES, type AppTheme } from '../themes/themes';
import type { AuthUserProfile, GuildRecord } from '../types/meetwo';

interface ServerSelectorViewProps {
  ui: UiStrings;
  uiLang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  activeTheme: AppTheme;
  onOpenThemeStudio: () => void;
  currentUser: AuthUserProfile;
  guilds: GuildRecord[];
  botInviteUrl: string | null;
  onSelectGuild: (guildId: number) => void;
  onOpenNewServer: () => void;
  onOpenPublicDirectory: () => void;
  onSignOut: () => void;
}

export const ServerSelectorView: React.FC<ServerSelectorViewProps> = ({
  ui,
  uiLang,
  onChangeLang,
  activeTheme,
  onOpenThemeStudio,
  currentUser,
  guilds,
  botInviteUrl,
  onSelectGuild,
  onOpenNewServer,
  onOpenPublicDirectory,
  onSignOut,
}) => {
  return (
    <div className="min-h-screen t-canvas flex flex-col">
      {/* Top Bar */}
      <header className="t-sidebar border-b">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src={THEME_IMAGES.mascot}
              alt="MeeTwo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-cover border border-[var(--t-border)]"
              style={{ borderRadius: activeTheme.radiusSm }}
            />
            <span className="font-display text-lg font-bold tracking-tight">MeeTwo</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPublicDirectory}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium t-muted hover:text-[var(--t-text)] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Ranglisten</span>
            </button>

            <button
              type="button"
              onClick={onOpenThemeStudio}
              style={{ borderRadius: activeTheme.radiusSm }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] bg-[var(--t-surface-alt)] hover:border-[var(--t-accent)] cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-[var(--t-accent)]" />
              <span className="hidden sm:inline">{activeTheme.name}</span>
            </button>

            <select
              value={uiLang}
              onChange={(e) => onChangeLang(e.target.value as LangCode)}
              aria-label={ui.uiLanguage}
              className="px-2.5 py-1.5 text-xs t-input cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onSignOut}
              style={{ borderRadius: activeTheme.radiusSm }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] t-muted hover:text-[var(--t-text)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ui.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Iconic Discord Bot Server Picker Grid */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs t-muted mb-1">
              Angemeldet als {currentUser.displayName} · {currentUser.email}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Wähle einen Server aus
            </h1>
            <p className="text-sm t-muted mt-1.5">
              Öffne das Plugin-Dashboard für einen deiner Discord-Server oder füge MeeTwo zu einem neuen Server hinzu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {botInviteUrl && (
              <a
                href={botInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ borderRadius: activeTheme.radiusSm }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-accent)] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{ui.inviteBot}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onOpenNewServer}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold t-accent-btn whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{ui.newServer}</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {guilds.map((guild) => (
            <div
              key={guild.id}
              className="t-surface overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
            >
              {/* Server Banner Header */}
              <div className="relative h-28 overflow-hidden border-b border-[var(--t-border)]">
                <img
                  src={activeTheme.heroImage}
                  alt={guild.name}
                  referrerPolicy="no-referrer"
                  style={{ filter: activeTheme.heroFilter, objectPosition: activeTheme.heroPosition }}
                  className="w-full h-full object-cover scale-105 opacity-75"
                />
                <div className="absolute inset-0" style={{ background: activeTheme.colors.scrim }} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className="w-16 h-16 rounded-full border-2 border-white/80 font-display text-xl font-bold flex items-center justify-center shadow-md"
                    style={{
                      backgroundColor: activeTheme.colors.accent,
                      color: activeTheme.colors.accentFg,
                    }}
                  >
                    {guild.icon || guild.name.slice(0, 2).toUpperCase()}
                  </div>
                </div>
              </div>

              {/* Server Info & Action */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold truncate">{guild.name}</h2>
                  <p className="text-xs t-muted mt-1 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">{guild.memberCount.toLocaleString()} {ui.membersLabel}</span>
                    <span>·</span>
                    <span className="font-mono uppercase">{guild.language}</span>
                    <span>·</span>
                    <span className="font-mono">Shard #{guild.shardId}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectGuild(guild.id)}
                  className="w-full py-2.5 px-4 text-xs font-semibold t-accent-btn flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Dashboard öffnen</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {/* Add New Server Card */}
          <button
            type="button"
            onClick={onOpenNewServer}
            style={{ borderRadius: activeTheme.radius }}
            className="min-h-[240px] border-2 border-dashed border-[var(--t-border)] hover:border-[var(--t-accent)] bg-[var(--t-surface)]/50 p-6 flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 t-accent-soft flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold">Neuen Discord-Server verbinden</p>
              <p className="text-xs t-muted mt-1 max-w-[220px]">
                Verbinde weitere Server in einer von 8 Sprachen für dein Team.
              </p>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
};
