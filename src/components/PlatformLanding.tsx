import React, { useState } from 'react';
import {
  ShieldAlert,
  Sparkles,
  Trophy,
  Sliders,
  Bell,
  Ticket,
  Coins,
  Gift,
  Music,
  Wallet,
  Bot,
  Radio,
  Wand2,
  Terminal,
  ScrollText,
  Workflow,
  Users,
  Clock,
  Star,
  BarChart3,
  MessageSquare,
  Cake,
  Globe,
  Palette,
  ArrowRight,
  ExternalLink,
  X,
  KeyRound,
  AlertCircle,
  Hash,
  Volume2,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { LANGUAGES, type LangCode, type UiStrings } from '../i18n/translations';
import { THEME_IMAGES, type AppTheme } from '../themes/themes';
import { ThemeStudioView } from './ThemeStudioView';
import { PublicDirectoryView } from './PublicDirectoryView';
import type { AuthUserProfile } from '../types/meetwo';

interface PlatformLandingProps {
  ui: UiStrings;
  uiLang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  activeTheme: AppTheme;
  onSelectTheme: (themeId: string) => void;
  botInviteUrl: string | null;
  onGoogleLogin: () => Promise<void>;
  onDiscordLogin: () => Promise<void>;
  authError: string | null;
  authLoading: boolean;
  pendingTwoFactorUser: AuthUserProfile | null;
  onVerifyTwoFactor: (code: string) => Promise<void>;
  onCancelTwoFactor: () => void;
}

type LandingTab = 'home' | 'directory' | 'themes';
type PluginFilter = 'all' | 'essentials' | 'moderation' | 'engagement' | 'social' | 'management' | 'web3';
type PreviewTab = 'welcome' | 'leveling' | 'automod' | 'commands';

const ALL_PLUGINS: Array<{
  id: string;
  name: string;
  category: Exclude<PluginFilter, 'all'>;
  categoryLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'welcome', name: 'Willkommen & Abschied', category: 'essentials', categoryLabel: 'Essentials', desc: 'Begrüßungskarten, automatische Rollen beim Beitritt, Willkommens-DMs und Abschiedsnachrichten.', icon: Sparkles },
  { id: 'custom-cmd', name: 'Benutzerdefinierte Befehle', category: 'essentials', categoryLabel: 'Essentials', desc: 'Erstelle unbegrenzt eigene Slash- & Prefix-Befehle mit Variablen, Rollen-Rechten und Cooldowns.', icon: Terminal },
  { id: 'reaction-roles', name: 'Reaktionsrollen', category: 'essentials', categoryLabel: 'Essentials', desc: 'Mitglieder wählen Rollen selbst über Emoji-Reaktionen, Menüs oder Verifizierungs-Panels.', icon: Sliders },
  { id: 'automations', name: 'Automatisierungen', category: 'essentials', categoryLabel: 'Essentials', desc: 'Eigene WENN-DANN Bot-Regeln bei Beitritt, Nachrichten, Reaktionen, Level-Ups oder Server-Boosts.', icon: Workflow },
  { id: 'moderator', name: 'Moderator & Auto-Mod', category: 'moderation', categoryLabel: 'Moderation', desc: 'Echtzeit-Schutz vor Spam, Schimpfwörtern, Einladungen, Links, Caps, Emojis & automatische Mod-Logs.', icon: ShieldAlert },
  { id: 'audit-logs', name: 'Server- & Audit-Logs', category: 'moderation', categoryLabel: 'Moderation', desc: 'Alle Moderationsaktionen, Befehle und Änderungen transparent im Dashboard & Discord-Log-Kanal.', icon: ScrollText },
  { id: 'rbac-2fa', name: 'Benutzerrechte & 2FA', category: 'moderation', categoryLabel: 'Moderation', desc: 'Granulare Rollen-Berechtigungen, Co-Admin-Teamzugänge und optionale TOTP Zwei-Faktor-Authentifizierung.', icon: ShieldCheck },
  { id: 'leveling', name: 'Level, Voice-XP & Rangliste', category: 'engagement', categoryLabel: 'Engagement', desc: 'Chat- & Sprachkanal-XP, Multiplikatoren, No-XP-Kanäle, Rollen-Belohnungen und öffentliche Ranglisten.', icon: Trophy },
  { id: 'economy', name: 'Wirtschaft & Server-Shop', category: 'engagement', categoryLabel: 'Engagement', desc: 'Eigene Server-Währung, /daily, /work, /balance und ein Rollen-Shop für deine Community.', icon: Coins },
  { id: 'giveaways', name: 'Giveaways & Verlosungen', category: 'engagement', categoryLabel: 'Engagement', desc: 'Starte zeitgesteuerte Gewinnspiele mit automatischer Gewinner-Auslosung direkt im Kanal.', icon: Gift },
  { id: 'music', name: 'Musik-Player & 24/7 Audio', category: 'engagement', categoryLabel: 'Engagement', desc: 'Sprachkanal-Wiedergabe, Warteschlange, DJ-Rollensteuerung, Lautstärke und 24/7 Modus.', icon: Music },
  { id: 'birthdays', name: 'Geburtstage', category: 'engagement', categoryLabel: 'Engagement', desc: 'Speichert Mitglieds-Geburtstage und gratuliert automatisch im gewählten Kanal.', icon: Cake },
  { id: 'starboard', name: 'Starboard', category: 'engagement', categoryLabel: 'Engagement', desc: 'Sammelt beliebte Nachrichten mit Reaktionen automatisch in einem Highlight-Kanal.', icon: Star },
  { id: 'polls', name: 'Umfragen & Abstimmungen', category: 'engagement', categoryLabel: 'Engagement', desc: 'Interaktive Community-Umfragen per /poll mit automatischen Abstimmungs-Reaktionen.', icon: MessageSquare },
  { id: 'server-gen', name: 'Discord Server-Generator', category: 'management', categoryLabel: 'Verwaltung', desc: 'Erstelle komplette Rollen-, Rechte- und Kanalstrukturen in wenigen Klicks direkt auf Discord.', icon: Wand2 },
  { id: 'ticketing', name: 'Support-Ticketing', category: 'management', categoryLabel: 'Verwaltung', desc: 'Private Support-Kanäle per /ticket, Team-Zuweisung, Statusverwaltung und Transkripte.', icon: Ticket },
  { id: 'embeds', name: 'Einbettungen (Embed Builder)', category: 'management', categoryLabel: 'Verwaltung', desc: 'Erstelle strukturierte Discord-Embeds für Regeln, Ankündigungen und Updates.', icon: Radio },
  { id: 'temp-voice', name: 'Temporäre Sprachkanäle', category: 'management', categoryLabel: 'Verwaltung', desc: 'Automatische Sprachkanäle bei Beitritt in den Hub-Kanal — werden nach Verlassen gelöscht.', icon: Volume2 },
  { id: 'stats', name: 'Statistik-Kanäle & Invites', category: 'management', categoryLabel: 'Verwaltung', desc: 'Automatische Mitglieder-Zählerkanäle und Einladungs-Tracker für dein Wachstum.', icon: BarChart3 },
  { id: 'timers', name: 'Timer, Erinnerungen & Suche', category: 'management', categoryLabel: 'Verwaltung', desc: 'Wiederkehrende Kanal-Ankündigungen, /remind Erinnerungen und /search direkt im Chat.', icon: Clock },
  { id: 'personalizer', name: 'Bot-Personalisierung', category: 'management', categoryLabel: 'Verwaltung', desc: 'Eigener Bot-Spitzname, Aktivitätsstatus, Sprache (8 Sprachen) und Server-Akzentfarbe.', icon: Bot },
  { id: 'social', name: 'Social Alerts (10 Plattformen)', category: 'social', categoryLabel: 'Social Alerts', desc: 'Benachrichtigungen für Twitch, YouTube, Kick, TikTok, X, Instagram, Reddit, Bluesky, Podcast & RSS.', icon: Bell },
  { id: 'web3', name: 'Web3, Krypto & NFT-Tools', category: 'web3', categoryLabel: 'Web3', desc: 'Krypto-Kurskanäle, NFT-Collection-Alerts und Token-Gated Discord-Rollen.', icon: Wallet },
];

export const PlatformLanding: React.FC<PlatformLandingProps> = ({
  ui,
  uiLang,
  onChangeLang,
  activeTheme,
  onSelectTheme,
  botInviteUrl,
  onGoogleLogin,
  onDiscordLogin,
  authError,
  authLoading,
  pendingTwoFactorUser,
  onVerifyTwoFactor,
  onCancelTwoFactor,
}) => {
  const [activeTab, setActiveTab] = useState<LandingTab>('home');
  const [pluginFilter, setPluginFilter] = useState<PluginFilter>('all');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('welcome');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [brandImgErr, setBrandImgErr] = useState(false);

  const visiblePlugins =
    pluginFilter === 'all'
      ? ALL_PLUGINS
      : ALL_PLUGINS.filter((p) => p.category === pluginFilter);

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totpCode.trim().length < 6) return;
    await onVerifyTwoFactor(totpCode.trim());
  };

  if (pendingTwoFactorUser) {
    return (
      <div className="min-h-screen t-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md t-surface p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 t-accent-soft flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight">{ui.twoFactorTitle}</h1>
              <p className="text-xs t-muted">
                {pendingTwoFactorUser.displayName} · {pendingTwoFactorUser.email}
              </p>
            </div>
          </div>

          <p className="text-sm t-muted mb-5 leading-relaxed">{ui.twoFactorHint}</p>

          <form onSubmit={handleTotpSubmit} className="space-y-4">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full px-4 py-3 text-center text-xl tracking-[0.4em] font-mono tabular-nums t-input"
            />

            {authError && (
              <div className="flex items-start gap-2.5 p-3 rounded-[var(--t-radius-sm)] bg-red-500/10 border border-red-500/25 text-xs text-red-500">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || totpCode.length !== 6}
              className="w-full py-2.5 px-4 t-accent-btn disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>{authLoading ? '…' : ui.verifySignIn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onCancelTwoFactor}
              className="w-full py-2 px-4 text-xs font-medium t-muted hover:text-[var(--t-text)] transition-colors cursor-pointer"
            >
              {ui.switchAccount}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen t-canvas flex flex-col">
      {/* 3-Zone Discord Bot Platform Top Bar */}
      <header className="sticky top-0 z-40 t-sidebar border-b backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {!brandImgErr ? (
              <img
                src={THEME_IMAGES.mascot}
                alt="MeeTwo Logo"
                referrerPolicy="no-referrer"
                onError={() => setBrandImgErr(true)}
                className="w-8 h-8 object-cover border border-[var(--t-border)] shrink-0"
                style={{ borderRadius: activeTheme.radiusSm }}
              />
            ) : (
              <div
                className="w-8 h-8 font-display text-xs font-bold flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: activeTheme.colors.accent,
                  color: activeTheme.colors.accentFg,
                  borderRadius: activeTheme.radiusSm,
                }}
              >
                M2
              </div>
            )}
            <span className="font-display text-lg font-bold tracking-tight">MeeTwo</span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setTimeout(() => {
                  document.getElementById('plugins-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'home' ? 'text-[var(--t-text)]' : 't-muted hover:text-[var(--t-text)]'
              }`}
            >
              Plugins
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setPluginFilter('management');
                setTimeout(() => {
                  document.getElementById('plugins-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
              }}
              className="whitespace-nowrap shrink-0 t-muted hover:text-[var(--t-text)] transition-colors cursor-pointer"
            >
              Server-Generator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'directory' ? 'text-[var(--t-accent)]' : 't-muted hover:text-[var(--t-text)]'
              }`}
            >
              Ranglisten
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('themes')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'themes' ? 'text-[var(--t-accent)]' : 't-muted hover:text-[var(--t-text)]'
              }`}
            >
              15 Themes
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold t-accent-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mit Discord anmelden
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'themes' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <ThemeStudioView activeTheme={activeTheme} onSelectTheme={onSelectTheme} />
          </div>
        ) : activeTab === 'directory' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <PublicDirectoryView ui={ui} uiLang={uiLang} />
          </div>
        ) : (
          <>
            {/* Discord Bot Platform Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
              <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                {/* Left Hero Copy & Discord Actions */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs t-muted">
                    <span>MeeTwo Discord Bot</span>
                    <span aria-hidden="true">·</span>
                    <span>22 Module 100% kostenlos</span>
                    <span aria-hidden="true">·</span>
                    <span>8 Sprachen</span>
                  </div>

                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.08]">
                    Baue den besten Discord-Server
                  </h1>

                  <p className="text-base sm:text-lg t-muted leading-relaxed max-w-xl">
                    Konfiguriere Moderation, Auto-Mod, Willkommenskarten, Leveling, Reaktionsrollen, Musik, Tickets, Social Alerts, Web3 und einen kompletten Server-Generator — für unbegrenzt viele Discord-Server, komplett kostenlos.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {botInviteUrl ? (
                      <a
                        href={botInviteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-6 py-3 text-sm font-semibold t-accent-btn inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <span>Zu Discord hinzufügen</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="px-6 py-3 text-sm font-semibold t-accent-btn inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                      >
                        <span>Zu Discord hinzufügen</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      style={{ borderRadius: activeTheme.radiusSm }}
                      className="px-6 py-3 text-sm font-semibold border border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Dashboard öffnen
                    </button>
                  </div>

                  {/* Language & Theme Bar below Hero CTAs */}
                  <div className="pt-4 border-t border-[var(--t-border)] flex flex-wrap items-center gap-4 text-xs t-muted">
                    <div className="flex items-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-[var(--t-accent)]" />
                      <select
                        value={uiLang}
                        onChange={(e) => onChangeLang(e.target.value as LangCode)}
                        aria-label={ui.uiLanguage}
                        className="px-2 py-1 text-xs t-input cursor-pointer"
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.native}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('themes')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--t-text)] cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5 text-[var(--t-accent)]" />
                      <span>Theme: {activeTheme.name} (15 verfügbar)</span>
                    </button>
                  </div>
                </div>

                {/* Right Authentic Discord Client Bot Simulation */}
                <div className="lg:col-span-6">
                  <div className="t-surface overflow-hidden">
                    {/* Interactive Discord Channel Switcher */}
                    <div className="px-4 py-3 border-b border-[var(--t-border)] bg-[var(--t-surface-alt)] flex items-center justify-between gap-3 overflow-x-auto">
                      <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
                        <Hash className="w-3.5 h-3.5 text-[var(--t-accent)]" />
                        <span className="font-semibold">
                          {previewTab === 'welcome'
                            ? 'willkommen'
                            : previewTab === 'leveling'
                            ? 'level-up'
                            : previewTab === 'automod'
                            ? 'mod-logs'
                            : 'allgemein'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {(
                          [
                            { id: 'welcome', label: 'Willkommen' },
                            { id: 'leveling', label: 'Level & XP' },
                            { id: 'automod', label: 'Auto-Mod' },
                            { id: 'commands', label: 'Befehle' },
                          ] as const
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setPreviewTab(t.id)}
                            style={{ borderRadius: activeTheme.radiusSm }}
                            className={`px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              previewTab === t.id
                                ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                                : 't-muted hover:text-[var(--t-text)]'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Discord Bot Message Preview Area */}
                    <div className="p-5 sm:p-6 space-y-5 min-h-[340px] flex flex-col justify-between">
                      <div className="flex items-start gap-3.5">
                        <img
                          src={THEME_IMAGES.mascot}
                          alt="MeeTwo Bot"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-cover border border-[var(--t-border)] shrink-0"
                          style={{ borderRadius: '9999px' }}
                        />
                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-display font-bold text-sm">MeeTwo</span>
                            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 bg-[var(--t-accent)] text-[var(--t-accent-fg)] rounded">
                              APP
                            </span>
                            <span className="t-muted">Discord Bot</span>
                          </div>

                          {previewTab === 'welcome' && (
                            <div className="space-y-3">
                              <p className="text-sm">
                                Willkommen auf dem Server! Deine automatische Startrolle wurde zugewiesen.
                              </p>
                              <div className="relative h-40 overflow-hidden border border-[var(--t-border)] rounded-[var(--t-radius-sm)]">
                                <img
                                  src={THEME_IMAGES.welcome}
                                  alt="Willkommenskarte"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 flex flex-col justify-end">
                                  <p className="text-xs text-white/75">WILLKOMMENSKARTE · AUTO-ROLE</p>
                                  <p className="font-display text-lg font-bold text-white">
                                    Willkommen in der Community
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {previewTab === 'leveling' && (
                            <div className="space-y-3">
                              <p className="text-sm">
                                Level-Aufstieg erreicht — neue Rollen-Belohnung automatisch freigeschaltet.
                              </p>
                              <div className="relative h-40 overflow-hidden border border-[var(--t-border)] rounded-[var(--t-radius-sm)]">
                                <img
                                  src={THEME_IMAGES.rank}
                                  alt="XP Rank Karte"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 flex flex-col justify-end gap-2">
                                  <div className="flex items-center justify-between text-white">
                                    <span className="font-display text-base font-bold">/rank · Level-System</span>
                                    <span className="font-mono text-xs tabular-nums">Chat &amp; Voice XP</span>
                                  </div>
                                  <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                                    <div
                                      className="h-full w-3/4 rounded-full"
                                      style={{ backgroundColor: activeTheme.colors.accent }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {previewTab === 'automod' && (
                            <div className="p-4 border border-[var(--t-border)] bg-[var(--t-surface-alt)] rounded-[var(--t-radius-sm)] space-y-2.5">
                              <p className="font-display text-sm font-bold text-amber-500">
                                Auto-Moderation · Protokoll
                              </p>
                              <p className="text-xs t-muted leading-relaxed">
                                Unerlaubter Einladungslink oder Spam wurde automatisch entfernt und direkt in den konfigurierten Mod-Log-Kanal gepostet.
                              </p>
                              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--t-border)] text-xs">
                                <div>
                                  <span className="t-muted block">Filter</span>
                                  <span className="font-medium">Anti-Spam · Invites · Bad Words</span>
                                </div>
                                <div>
                                  <span className="t-muted block">Aktion</span>
                                  <span className="font-mono">WARN / MUTE / KICK / BAN</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {previewTab === 'commands' && (
                            <div className="p-4 border border-[var(--t-border)] bg-[var(--t-surface-alt)] rounded-[var(--t-radius-sm)] space-y-2">
                              <p className="font-display text-sm font-bold">
                                25+ Native Discord Slash-Befehle
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-xs">
                                {['/ban', '/kick', '/mute', '/warn', '/clear', '/lock', '/rank', '/daily', '/giveaway', '/ticket', '/poll', '/play'].map((c) => (
                                  <div
                                    key={c}
                                    className="px-2.5 py-1.5 border border-[var(--t-border)] bg-[var(--t-surface)] rounded-[var(--t-radius-sm)]"
                                  >
                                    {c}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--t-border)] flex items-center justify-between text-xs t-muted">
                        <span>Alle Funktionen per Discord Slash-Command &amp; Web-Dashboard steuerbar</span>
                        <button
                          type="button"
                          onClick={() => setShowAuthModal(true)}
                          className="font-semibold text-[var(--t-accent)] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Jetzt einrichten
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 22-Plugin Complete Showcase Section */}
            <section
              id="plugins-section"
              className="border-t border-[var(--t-border)] py-16 lg:py-20"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">
                      Alle Discord-Bot-Plugins — 100% kostenlos
                    </h2>
                    <p className="text-sm t-muted mt-1.5 max-w-2xl">
                      Jedes Plugin lässt sich pro Server individuell aktivieren, anpassen und per Slash-Befehl steuern — inklusive Server-Generator, Moderation-Logs, RBAC und 2FA.
                    </p>
                  </div>

                  {/* Interactive Category Filter */}
                  <div className="flex items-center gap-1 p-1 bg-[var(--t-surface)] border border-[var(--t-border)] rounded-[var(--t-radius-sm)] overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: 'Alle' },
                        { id: 'essentials', label: 'Essentials' },
                        { id: 'moderation', label: 'Moderation' },
                        { id: 'engagement', label: 'Engagement' },
                        { id: 'management', label: 'Verwaltung' },
                        { id: 'social', label: 'Social' },
                        { id: 'web3', label: 'Web3' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPluginFilter(cat.id)}
                        style={{ borderRadius: activeTheme.radiusSm }}
                        className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          pluginFilter === cat.id
                            ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                            : 't-muted hover:text-[var(--t-text)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visiblePlugins.map((plugin) => {
                    const Icon = plugin.icon;
                    return (
                      <div
                        key={plugin.id}
                        className="t-surface p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 t-accent-soft flex items-center justify-center shrink-0">
                                <Icon className="w-4 h-4" />
                              </div>
                              <h3 className="font-display text-sm font-bold truncate">
                                {plugin.name}
                              </h3>
                            </div>
                            <span className="text-[11px] t-muted shrink-0">
                              {plugin.categoryLabel}
                            </span>
                          </div>
                          <p className="text-xs t-muted leading-relaxed">{plugin.desc}</p>
                        </div>

                        <div className="pt-3 border-t border-[var(--t-border)] flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
                            <Check className="w-3.5 h-3.5" />
                            <span>Kostenlos</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAuthModal(true)}
                            className="font-semibold text-[var(--t-accent)] hover:underline cursor-pointer"
                          >
                            Einrichten
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Server Generator & Multi-Server CTA Strip */}
            <section className="border-t border-[var(--t-border)] py-14">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="relative overflow-hidden border border-[var(--t-border)] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6" style={{ borderRadius: activeTheme.radius }}>
                  <img
                    src={activeTheme.heroImage}
                    alt={activeTheme.name}
                    referrerPolicy="no-referrer"
                    style={{ filter: activeTheme.heroFilter, objectPosition: activeTheme.heroPosition }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0" style={{ background: activeTheme.colors.scrim }} />

                  <div className="relative z-10 max-w-2xl space-y-2">
                    <p className="text-xs text-white/75">
                      Für Millionen Server &amp; Communities · 8 Sprachen · 15 Themenwelten
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Bereit für dein MeeTwo Control Center?
                    </h2>
                    <p className="text-sm text-white/80">
                      Melde dich mit Discord oder Google an, wähle deinen Server und aktiviere alle 22 Plugins kostenlos.
                    </p>
                  </div>

                  <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('themes')}
                      style={{ borderRadius: activeTheme.radiusSm }}
                      className="px-4 py-2.5 text-xs font-semibold text-white bg-black/45 hover:bg-black/65 border border-white/25 backdrop-blur-sm whitespace-nowrap cursor-pointer"
                    >
                      15 Themes ansehen
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      className="px-5 py-2.5 text-xs font-semibold t-accent-btn whitespace-nowrap cursor-pointer"
                    >
                      Mit Discord starten
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--t-border)] py-6 t-sidebar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs t-muted">
          <span>MeeTwo Discord Bot Platform · 22 Module · 8 Sprachen · 15 Themes</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveTab('home')} className="hover:text-[var(--t-text)] cursor-pointer">
              Plugins
            </button>
            <button type="button" onClick={() => setActiveTab('directory')} className="hover:text-[var(--t-text)] cursor-pointer">
              Ranglisten
            </button>
            <button type="button" onClick={() => setActiveTab('themes')} className="hover:text-[var(--t-text)] cursor-pointer">
              15 Themes
            </button>
          </div>
        </div>
      </footer>

      {/* Discord & Google Sign-In Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md t-surface p-7 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold">{ui.loginTitle}</h2>
                <p className="text-xs t-muted mt-1">{ui.loginSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="p-1 t-muted hover:text-[var(--t-text)] cursor-pointer"
                aria-label="Schließen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={onDiscordLogin}
                disabled={authLoading}
                className="w-full py-3 px-4 t-accent-btn disabled:opacity-60 text-sm font-semibold flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028z" />
                </svg>
                <span>{ui.signInDiscord}</span>
              </button>

              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={authLoading}
                className="w-full py-3 px-4 t-surface-alt border hover:opacity-90 disabled:opacity-60 text-sm font-semibold transition-opacity flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.3c-.23 1.48-1.69 4.35-5.3 4.35-3.19 0-5.79-2.64-5.79-5.9s2.6-5.9 5.79-5.9c1.82 0 3.03.78 3.73 1.45l2.54-2.46C16.82 4.04 14.71 3.1 12.17 3.1 7.12 3.1 3.02 7.2 3.02 12.25s4.1 9.15 9.15 9.15c5.28 0 8.78-3.71 8.78-8.94 0-.6-.06-1.06-.15-1.36z"
                  />
                </svg>
                <span>{authLoading ? ui.signingIn : ui.signInGoogle}</span>
              </button>
            </div>

            {authError && (
              <div className="flex items-start gap-2.5 p-3 rounded-[var(--t-radius-sm)] bg-red-500/10 border border-red-500/25 text-xs text-red-500 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="pt-4 border-t border-[var(--t-border)] flex items-center gap-2 text-xs t-muted">
              <Users className="w-4 h-4 shrink-0 text-[var(--t-accent)]" />
              <span>Nach dem Login wählst du direkt deinen Discord-Server für das Dashboard aus.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
