import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  ShieldAlert,
  Workflow,
  Sparkles,
  Trophy,
  Sliders,
  Gift,
  BarChart3,
  Coins,
  LifeBuoy,
  Bell,
  Wrench,
  Bot,
  Music,
  Globe,
  Cpu,
  Settings,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Terminal,
  Wand2,
  RefreshCw,
} from 'lucide-react';
import type {
  DiscordLiveResources,
  GuildModulesConfig,
  GuildRecord,
  GuildSnapshotResponse,
  MemberWarningRecord,
} from '../../types/meetwo';
import { LANGUAGES } from '../../i18n/translations';
import { DiscordMessageEditor } from './DiscordMessageEditor';
import { DiscordChannelSelect, DiscordRoleSelect } from './ChannelRoleSelect';
import { PluginPageShell } from './PluginPageShell';

export type PluginTabId =
  | 'overview'
  | 'settings'
  | 'automod'
  | 'automation'
  | 'welcome'
  | 'leveling'
  | 'reactionRoles'
  | 'giveaways'
  | 'polls'
  | 'economy'
  | 'ticketing'
  | 'socialAlerts'
  | 'utilities'
  | 'personalizer'
  | 'music'
  | 'web3'
  | 'ai';

interface PluginMeta {
  id: PluginTabId;
  name: string;
  shortDesc: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  isPlugin: boolean;
  isEnabled?: (m: GuildModulesConfig) => boolean;
}

const PLUGIN_CATALOG: PluginMeta[] = [
  { id: 'overview', name: 'Übersicht', shortDesc: 'Server-Status & Plugin-Zentrale', category: 'Start', icon: LayoutGrid, isPlugin: false },
  { id: 'settings', name: 'Servereinstellungen', shortDesc: 'Präfix, Sprache, Kanäle & Rangliste', category: 'Start', icon: Settings, isPlugin: false },
  {
    id: 'automod',
    name: 'Moderation & Auto-Mod',
    shortDesc: 'Spam, Bad-Words, Links, Sanktionen',
    category: 'Moderation & Schutz',
    icon: ShieldAlert,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.automod?.enabled),
  },
  {
    id: 'automation',
    name: 'Automationen',
    shortDesc: 'IF-THEN Regeln, Trigger & Aktionen',
    category: 'Moderation & Schutz',
    icon: Workflow,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.automod?.automations?.some((a) => a.enabled)),
  },
  {
    id: 'welcome',
    name: 'Welcome, Goodbye & Boosts',
    shortDesc: 'Begrüßungs-Embeds, DMs & Auto-Rolle',
    category: 'Community',
    icon: Sparkles,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.welcome?.enabled),
  },
  {
    id: 'reactionRoles',
    name: 'Reaction & Self-Roles',
    shortDesc: 'Interaktive Button- & Emoji-Panels',
    category: 'Community',
    icon: Sliders,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.reactionRoles?.enabled),
  },
  {
    id: 'leveling',
    name: 'Leveling & Voice XP',
    shortDesc: 'XP-Raten, Cooldowns & Rollen-Belohnungen',
    category: 'Engagement',
    icon: Trophy,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.leveling?.enabled),
  },
  {
    id: 'giveaways',
    name: 'Giveaways',
    shortDesc: 'Gewinnspiele mit Teilnehmen-Button',
    category: 'Engagement',
    icon: Gift,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.giveaways?.enabled),
  },
  {
    id: 'polls',
    name: 'Umfragen (Polls)',
    shortDesc: 'Einzel-/Mehrfachwahl & Live-Balken',
    category: 'Engagement',
    icon: BarChart3,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.polls?.enabled),
  },
  {
    id: 'economy',
    name: 'Economy & Shop',
    shortDesc: 'Währung, Daily, Work & Rollen-Shop',
    category: 'Engagement',
    icon: Coins,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.economy?.enabled),
  },
  {
    id: 'ticketing',
    name: 'Ticketsystem',
    shortDesc: 'Private Support-Kanäle & Transkripte',
    category: 'Verwaltung',
    icon: LifeBuoy,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.ticketing?.enabled),
  },
  {
    id: 'socialAlerts',
    name: 'Social Notifications',
    shortDesc: 'Twitch, YouTube, Kick, Reddit & RSS',
    category: 'Benachrichtigungen',
    icon: Bell,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.socialAlerts?.enabled),
  },
  {
    id: 'utilities',
    name: 'Utilities & Embed-Builder',
    shortDesc: 'Starboard, Temp-Voice, Timer & Embeds',
    category: 'Tools & Personalisierung',
    icon: Wrench,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.utilities?.starboardEnabled || m.utilities?.tempVoiceEnabled || m.utilities?.birthdaysEnabled || m.utilities?.inviteTrackerEnabled),
  },
  {
    id: 'personalizer',
    name: 'Bot Personalizer',
    shortDesc: 'Nickname, Status & Aktivität',
    category: 'Tools & Personalisierung',
    icon: Bot,
    isPlugin: true,
    isEnabled: () => true,
  },
  {
    id: 'music',
    name: 'Musik & Queue',
    shortDesc: 'DJ-Rolle, Lautstärke & 24/7-Modus',
    category: 'Optionale Plugins',
    icon: Music,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.music?.enabled),
  },
  {
    id: 'web3',
    name: 'Web3, Krypto & NFT',
    shortDesc: 'Ticker, Alerts & Token-Gates',
    category: 'Optionale Plugins',
    icon: Globe,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.web3?.enabled),
  },
  {
    id: 'ai',
    name: 'KI-Assistent (Optional)',
    shortDesc: 'Persönlichkeit, Mod-Hilfe & Summary',
    category: 'Optionale Plugins',
    icon: Cpu,
    isPlugin: true,
    isEnabled: (m) => Boolean(m.ai?.enabled),
  },
];

interface PluginWorkspaceProps {
  snapshot: GuildSnapshotResponse;
  activePluginTab: PluginTabId;
  onSelectPluginTab: (tab: PluginTabId) => void;
  discordResources: DiscordLiveResources | null;
  warnings: MemberWarningRecord[];
  onRefreshResources: () => Promise<void>;
  onSavePlugin: (pluginId: string, config: unknown) => Promise<{ ok: boolean; note?: string }>;
  onTestPlugin: (pluginId: string) => Promise<{ ok: boolean; postedToDiscord: boolean; message: string }>;
  onSaveGuildSettings: (
    patch: Partial<
      Pick<
        GuildRecord,
        'name' | 'discordGuildId' | 'prefix' | 'language' | 'modLogChannel' | 'welcomeChannel' | 'isPublicLeaderboard'
      >
    >
  ) => Promise<void>;
  onOpenCommands: () => void;
  onOpenGenerator: () => void;
  saving: boolean;
}

export const PluginWorkspace: React.FC<PluginWorkspaceProps> = ({
  snapshot,
  activePluginTab,
  onSelectPluginTab,
  discordResources,
  warnings,
  onRefreshResources,
  onSavePlugin,
  onTestPlugin,
  onSaveGuildSettings,
  onOpenCommands,
  onOpenGenerator,
  saving,
}) => {
  const guild = snapshot.guild;

  // Local draft of modulesConfig + core guild settings for dirty detection
  const [draft, setDraft] = useState<GuildModulesConfig>(() => structuredClone(guild.modulesConfig));
  const [coreDraft, setCoreDraft] = useState({
    name: guild.name,
    discordGuildId: guild.discordGuildId,
    prefix: guild.prefix,
    language: guild.language,
    modLogChannel: guild.modLogChannel,
    welcomeChannel: guild.welcomeChannel,
    isPublicLeaderboard: guild.isPublicLeaderboard,
  });

  const [testing, setTesting] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [panelSuccess, setPanelSuccess] = useState<string | null>(null);
  const [newBadWord, setNewBadWord] = useState('');
  const [newNoXpChannel, setNewNoXpChannel] = useState('');
  const [newNoXpRole, setNewNoXpRole] = useState('');

  useEffect(() => {
    setDraft(structuredClone(guild.modulesConfig));
    setCoreDraft({
      name: guild.name,
      discordGuildId: guild.discordGuildId,
      prefix: guild.prefix,
      language: guild.language,
      modLogChannel: guild.modLogChannel,
      welcomeChannel: guild.welcomeChannel,
      isPublicLeaderboard: guild.isPublicLeaderboard,
    });
    setPanelError(null);
  }, [guild.id, guild.modulesConfig, guild.name, guild.discordGuildId, guild.prefix, guild.language, guild.modLogChannel, guild.welcomeChannel, guild.isPublicLeaderboard]);

  useEffect(() => {
    setPanelError(null);
    setPanelSuccess(null);
  }, [activePluginTab]);

  const currentMeta = useMemo(
    () => PLUGIN_CATALOG.find((p) => p.id === activePluginTab) ?? PLUGIN_CATALOG[0],
    [activePluginTab]
  );

  const isDirty = useMemo(() => {
    if (activePluginTab === 'settings') {
      return (
        coreDraft.name !== guild.name ||
        coreDraft.discordGuildId !== guild.discordGuildId ||
        coreDraft.prefix !== guild.prefix ||
        coreDraft.language !== guild.language ||
        coreDraft.modLogChannel !== guild.modLogChannel ||
        coreDraft.welcomeChannel !== guild.welcomeChannel ||
        coreDraft.isPublicLeaderboard !== guild.isPublicLeaderboard
      );
    }
    if (activePluginTab === 'overview') return false;
    if (activePluginTab === 'automation') {
      return JSON.stringify(draft.automod.automations) !== JSON.stringify(guild.modulesConfig.automod.automations);
    }
    const key = activePluginTab as keyof GuildModulesConfig;
    return JSON.stringify(draft[key]) !== JSON.stringify(guild.modulesConfig[key]);
  }, [activePluginTab, coreDraft, draft, guild]);

  const handleDiscard = () => {
    setDraft(structuredClone(guild.modulesConfig));
    setCoreDraft({
      name: guild.name,
      discordGuildId: guild.discordGuildId,
      prefix: guild.prefix,
      language: guild.language,
      modLogChannel: guild.modLogChannel,
      welcomeChannel: guild.welcomeChannel,
      isPublicLeaderboard: guild.isPublicLeaderboard,
    });
    setPanelError(null);
    setPanelSuccess(null);
  };

  const handleSaveCurrent = async () => {
    setPanelError(null);
    setPanelSuccess(null);
    try {
      if (activePluginTab === 'settings') {
        await onSaveGuildSettings(coreDraft);
        setPanelSuccess('Servereinstellungen wurden gespeichert.');
        return;
      }
      if (activePluginTab === 'automation') {
        const res = await onSavePlugin('automation', draft.automod.automations);
        setPanelSuccess(res.note || 'Automationen wurden gespeichert und sind sofort aktiv.');
        return;
      }
      const key = activePluginTab as keyof GuildModulesConfig;
      const res = await onSavePlugin(activePluginTab, draft[key]);
      setPanelSuccess(res.note || `Einstellungen für „${currentMeta.name}“ gespeichert.`);
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    }
  };

  const handleTestCurrent = async () => {
    if (!currentMeta.isPlugin) return;
    setTesting(true);
    setPanelError(null);
    setPanelSuccess(null);
    try {
      const res = await onTestPlugin(activePluginTab);
      if (res.ok) {
        setPanelSuccess(res.message);
      } else {
        setPanelError(res.message);
      }
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'Test fehlgeschlagen.');
    } finally {
      setTesting(false);
    }
  };

  const categories = useMemo(() => {
    const map = new Map<string, PluginMeta[]>();
    for (const p of PLUGIN_CATALOG) {
      const list = map.get(p.category) ?? [];
      list.push(p);
      map.set(p.category, list);
    }
    return Array.from(map.entries());
  }, []);

  const activePluginCount = PLUGIN_CATALOG.filter(
    (p) => p.isPlugin && p.isEnabled && p.isEnabled(guild.modulesConfig)
  ).length;

  const pollsDraft = draft.polls ?? {
    enabled: true,
    defaultChannelName: '#abstimmungen',
    allowMultiSelect: false,
    defaultDurationMinutes: 60,
    allowedRoleName: '',
  };

  const aiDraft = draft.ai ?? {
    enabled: false,
    personality: 'helpful' as const,
    systemPrompt: 'Du bist der freundliche MeeTwo Discord-Server-Assistent.',
    allowedChannels: ['#allgemein'],
    moderationAssistEnabled: true,
    summarizeEnabled: true,
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Categorized Plugin Navigation (inside configuration area) */}
      <aside className="xl:col-span-3 t-surface p-3 space-y-4 xl:sticky xl:top-4 max-h-[calc(100vh-6rem)] overflow-y-auto">
        <div className="flex items-center justify-between px-2 pt-1">
          <div>
            <p className="text-xs font-bold">Plugin-Verwaltung</p>
            <p className="text-[11px] t-muted">{activePluginCount} / 15 Plugins aktiv · 100% Free</p>
          </div>
          <button
            type="button"
            onClick={() => void onRefreshResources()}
            title="Discord-Kanäle & Rollen aktualisieren"
            className="p-1.5 rounded border border-[var(--t-border)] hover:border-[var(--t-accent)] t-muted hover:text-[var(--t-text)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {categories.map(([catName, items]) => (
          <div key={catName} className="space-y-1">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider t-muted">{catName}</p>
            {items.map((item) => {
              const Icon = item.icon;
              const isSelected = activePluginTab === item.id;
              const enabled = item.isEnabled ? item.isEnabled(draft) : true;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPluginTab(item.id)}
                  className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                      : 'hover:bg-[var(--t-surface-alt)] text-[var(--t-text)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.name}</p>
                      <p
                        className={`text-[10px] truncate ${
                          isSelected ? 'opacity-85' : 't-muted'
                        }`}
                      >
                        {item.shortDesc}
                      </p>
                    </div>
                  </div>
                  {item.isPlugin && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        enabled ? 'bg-emerald-400' : 'bg-slate-500/60'
                      }`}
                      title={enabled ? 'Aktiv' : 'Deaktiviert'}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      {/* Right Main Plugin Configuration Area */}
      <section className="xl:col-span-9 min-w-0">
        {activePluginTab === 'overview' && (
          <div className="space-y-6">
            {/* Top KPI Row */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="t-surface p-4">
                <p className="text-xs t-muted">Aktive Plugins</p>
                <p className="text-2xl font-display font-bold mt-1">{activePluginCount} / 15</p>
                <p className="text-[11px] text-emerald-400 mt-1">Alle Funktionen 100% kostenlos</p>
              </div>
              <div className="t-surface p-4">
                <p className="text-xs t-muted">Discord Bot Status</p>
                <p className="text-2xl font-display font-bold mt-1">
                  {snapshot.runtime.connected ? 'Verbunden' : 'Dashboard-Modus'}
                </p>
                <p className="text-[11px] t-muted mt-1">
                  {snapshot.runtime.botTag || 'Token in .env hinterlegen'}
                </p>
              </div>
              <div className="t-surface p-4">
                <p className="text-xs t-muted">Befehle & Mitglieder</p>
                <p className="text-2xl font-display font-bold mt-1">
                  {snapshot.commands.length} / {snapshot.members.length}
                </p>
                <p className="text-[11px] t-muted mt-1">
                  Shard #{guild.shardId} · {guild.language.toUpperCase()}
                </p>
              </div>
              <div className="t-surface p-4">
                <p className="text-xs t-muted">Live-Ressourcen</p>
                <p className="text-2xl font-display font-bold mt-1">
                  {discordResources?.channels.length ?? snapshot.channels.length} Kanäle
                </p>
                <p className="text-[11px] t-muted mt-1">
                  {discordResources?.roles.length ?? snapshot.roles.length} Rollen ·{' '}
                  {discordResources?.connected ? 'Discord Live' : 'DB Sync'}
                </p>
              </div>
            </div>

            {/* Quick Action Banner */}
            <div className="t-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold">MeeTwo Plugin-Zentrale · {guild.name}</h2>
                <p className="text-xs t-muted mt-1">
                  Wähle ein Plugin aus, um Einstellungen mit Live-Vorschau zu bearbeiten, zu testen und direkt auf deinem Discord-Server auszuführen.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCommands}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--t-border)] hover:border-[var(--t-accent)] rounded-md cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" /> Befehle
                </button>
                <button
                  type="button"
                  onClick={onOpenGenerator}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--t-border)] hover:border-[var(--t-accent)] rounded-md cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Server-Generator
                </button>
                {snapshot.runtime.botInviteUrl && (
                  <a
                    href={snapshot.runtime.botInviteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold t-accent-btn rounded-md"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Bot einladen
                  </a>
                )}
              </div>
            </div>

            {/* MEE6-Style Plugin Cards Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {PLUGIN_CATALOG.filter((p) => p.isPlugin).map((plugin) => {
                const Icon = plugin.icon;
                const enabled = plugin.isEnabled ? plugin.isEnabled(guild.modulesConfig) : true;
                return (
                  <div
                    key={plugin.id}
                    className="t-surface p-4 flex flex-col justify-between gap-4 hover:border-[var(--t-accent)] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-10 h-10 rounded-lg bg-[var(--t-accent-soft)] text-[var(--t-accent)] flex items-center justify-center border border-[var(--t-border)]">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            enabled
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
                          }`}
                        >
                          {enabled ? 'Aktiv' : 'Aus'}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-bold">{plugin.name}</h3>
                        <p className="text-xs t-muted mt-0.5">{plugin.shortDesc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPluginTab(plugin.id)}
                      className="w-full py-2 text-xs font-semibold border border-[var(--t-border)] hover:border-[var(--t-accent)] hover:bg-[var(--t-accent-soft)] rounded-md transition-colors cursor-pointer"
                    >
                      Konfigurieren
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SERVER SETTINGS */}
        {activePluginTab === 'settings' && (
          <PluginPageShell
            icon={Settings}
            title="Servereinstellungen"
            description="Grundlegende Konfiguration für diesen Discord-Server (Präfix, Bot-Sprache, Standard-Kanäle & öffentliche Rangliste)."
            enabled={true}
            isDirty={isDirty}
            saving={saving}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
          >
            <div className="t-surface p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Servername</label>
                <input
                  type="text"
                  value={coreDraft.name}
                  onChange={(e) => setCoreDraft({ ...coreDraft, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Discord Guild ID</label>
                <input
                  type="text"
                  value={coreDraft.discordGuildId}
                  onChange={(e) => setCoreDraft({ ...coreDraft, discordGuildId: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Text-Befehlspräfix</label>
                <input
                  type="text"
                  maxLength={4}
                  value={coreDraft.prefix}
                  onChange={(e) => setCoreDraft({ ...coreDraft, prefix: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Bot-Sprache (8 Sprachen)</label>
                <select
                  value={coreDraft.language}
                  onChange={(e) => setCoreDraft({ ...coreDraft, language: e.target.value })}
                  className="w-full px-3 py-2 text-xs t-input"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native} ({l.code.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>
              <DiscordChannelSelect
                label="Moderations-Log Kanal"
                value={coreDraft.modLogChannel}
                onChange={(val) => setCoreDraft({ ...coreDraft, modLogChannel: val })}
                resources={discordResources}
              />
              <DiscordChannelSelect
                label="Standard Willkommens-Kanal"
                value={coreDraft.welcomeChannel}
                onChange={(val) => setCoreDraft({ ...coreDraft, welcomeChannel: val })}
                resources={discordResources}
              />
              <div className="sm:col-span-2 flex items-center justify-between pt-2 border-t border-[var(--t-border)]">
                <div>
                  <p className="text-xs font-semibold">Öffentliche Server-Rangliste anzeigen</p>
                  <p className="text-[11px] t-muted">Macht die XP-Rangliste dieses Servers im globalen Verzeichnis sichtbar.</p>
                </div>
                <input
                  type="checkbox"
                  checked={coreDraft.isPublicLeaderboard}
                  onChange={(e) => setCoreDraft({ ...coreDraft, isPublicLeaderboard: e.target.checked })}
                  className="w-4 h-4 accent-[var(--t-accent)]"
                />
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 1: MODERATION & AUTO-MOD */}
        {activePluginTab === 'automod' && (
          <PluginPageShell
            icon={ShieldAlert}
            title="Moderation & Auto-Mod"
            description="Echtzeit-Schutz vor Spam, Beleidigungen, Einladungslinks, Caps, Mass-Mentions & Emoji-Spam inklusive echter Discord-Sanktionen."
            enabled={draft.automod.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, automod: { ...draft.automod, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Auto-Mod Test"
          >
            <div className="t-surface p-5 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: 'antiSpam', label: 'Anti-Spam Schutz' },
                  { key: 'badWords', label: 'Bad-Word-Filter' },
                  { key: 'blockInvites', label: 'Discord-Invites blocken' },
                  { key: 'blockExternalLinks', label: 'Externe Links blocken' },
                  { key: 'antiCaps', label: 'Anti-Caps Filter' },
                  { key: 'massMentions', label: 'Mass-Mention Schutz' },
                  { key: 'antiEmojiSpam', label: 'Emoji-Spam Filter' },
                  { key: 'antiSpoilerSpam', label: 'Spoiler-Spam Filter' },
                ].map((rule) => (
                  <label
                    key={rule.key}
                    className="flex items-center justify-between p-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] cursor-pointer"
                  >
                    <span className="text-xs font-medium">{rule.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.automod[rule.key as keyof typeof draft.automod])}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, [rule.key]: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[var(--t-accent)]"
                    />
                  </label>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[var(--t-border)]">
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Automatische Sanktion</label>
                  <select
                    value={draft.automod.punishment}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        automod: {
                          ...draft.automod,
                          punishment: e.target.value as 'warn' | 'mute' | 'kick' | 'ban',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  >
                    <option value="warn">Verwarnen (Warn)</option>
                    <option value="mute">Timeout (Mute)</option>
                    <option value="kick">Vom Server kicken</option>
                    <option value="ban">Dauerhaft bannen</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Timeout-Dauer (Min.)</label>
                  <input
                    type="number"
                    min={1}
                    max={40320}
                    value={draft.automod.muteDurationMinutes ?? 10}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        automod: { ...draft.automod, muteDurationMinutes: Number(e.target.value) || 10 },
                      })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Spam-Limit (Nachr. / Sek.)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={2}
                      max={30}
                      value={draft.automod.antiSpamMaxMessages ?? 5}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, antiSpamMaxMessages: Number(e.target.value) || 5 },
                        })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={draft.automod.antiSpamWindowSeconds ?? 5}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, antiSpamWindowSeconds: Number(e.target.value) || 5 },
                        })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Max. Mentions / Emojis</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.automod.maxMentions}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, maxMentions: Number(e.target.value) || 5 },
                        })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                    <input
                      type="number"
                      min={2}
                      max={50}
                      value={draft.automod.maxEmojis ?? 8}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, maxEmojis: Number(e.target.value) || 8 },
                        })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                  </div>
                </div>
              </div>

              {/* Bad Words Editor */}
              <div className="space-y-2 pt-3 border-t border-[var(--t-border)]">
                <label className="block text-xs font-semibold">Blockierte Wörter ({draft.automod.badWordsList.length})</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBadWord}
                    onChange={(e) => setNewBadWord(e.target.value)}
                    placeholder="Wort oder Phrase hinzufügen..."
                    className="flex-1 px-3 py-1.5 text-xs t-input"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const w = newBadWord.trim();
                      if (!w || draft.automod.badWordsList.includes(w)) return;
                      setDraft({
                        ...draft,
                        automod: {
                          ...draft.automod,
                          badWordsList: [...draft.automod.badWordsList, w],
                        },
                      });
                      setNewBadWord('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Hinzufügen
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {draft.automod.badWordsList.map((word) => (
                    <span
                      key={word}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded bg-[var(--t-surface-alt)] border border-[var(--t-border)]"
                    >
                      <span>{word}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            automod: {
                              ...draft.automod,
                              badWordsList: draft.automod.badWordsList.filter((w) => w !== word),
                            },
                          })
                        }
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Warnings History Table */}
            <div className="t-surface p-5 space-y-3">
              <h3 className="text-xs font-bold">Aktuelle Verwarnungshistorie ({warnings.length})</h3>
              {warnings.length === 0 ? (
                <p className="text-xs t-muted">Noch keine Verwarnungen für diesen Server protokolliert.</p>
              ) : (
                <div className="divide-y divide-[var(--t-border)]">
                  {warnings.slice(0, 8).map((w) => (
                    <div key={w.id} className="py-2 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold">{w.username}</span>{' '}
                        <span className="t-muted">— {w.reason}</span>
                      </div>
                      <span className="text-[11px] t-muted shrink-0">
                        Mod: {w.moderatorName} · {new Date(w.createdAt).toLocaleDateString('de-DE')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 2: AUTOMATIONEN */}
        {activePluginTab === 'automation' && (
          <PluginPageShell
            icon={Workflow}
            title="Zentraler Automations-Editor"
            description="Erstelle IF-THEN Regeln für Beitritt, Nachrichten, Reaktionen, Level-Ups, Boosts und Rollenänderungen."
            enabled={draft.automod.automations.some((a) => a.enabled)}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Regeln ({draft.automod.automations.length})</p>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      automod: {
                        ...draft.automod,
                        automations: [
                          ...draft.automod.automations,
                          {
                            id: `auto-${Date.now().toString(36)}`,
                            name: 'Neue Automation',
                            trigger: 'message_contains',
                            condition: 'hilfe',
                            action: 'send_message',
                            actionValue: 'Hey {user}, schau in #support vorbei!',
                            enabled: true,
                          },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Automation hinzufügen
                </button>
              </div>

              {draft.automod.automations.map((auto, idx) => (
                <div key={auto.id} className="p-4 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="text"
                      value={auto.name}
                      onChange={(e) => {
                        const next = [...draft.automod.automations];
                        next[idx] = { ...auto, name: e.target.value };
                        setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs font-semibold t-input"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={auto.enabled}
                        onChange={(e) => {
                          const next = [...draft.automod.automations];
                          next[idx] = { ...auto, enabled: e.target.checked };
                          setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                        }}
                      />
                      <span>Aktiv</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          automod: {
                            ...draft.automod,
                            automations: draft.automod.automations.filter((a) => a.id !== auto.id),
                          },
                        })
                      }
                      className="text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] t-muted mb-1">WENN (Trigger)</label>
                      <select
                        value={auto.trigger}
                        onChange={(e) => {
                          const next = [...draft.automod.automations];
                          next[idx] = { ...auto, trigger: e.target.value as typeof auto.trigger };
                          setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs t-input"
                      >
                        <option value="member_join">Mitglied tritt bei</option>
                        <option value="member_leave">Mitglied verlässt Server</option>
                        <option value="message_create">Nachricht erstellt</option>
                        <option value="message_contains">Nachricht enthält Text</option>
                        <option value="reaction_added">Reaktion hinzugefügt</option>
                        <option value="level_reached">Level erreicht</option>
                        <option value="boost_added">Server-Boost</option>
                        <option value="role_added">Rolle erhalten</option>
                        <option value="role_removed">Rolle verloren</option>
                        <option value="schedule_reached">Zeitplan erreicht</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] t-muted mb-1">Bedingung (Text/Level/Rolle)</label>
                      <input
                        type="text"
                        value={auto.condition}
                        onChange={(e) => {
                          const next = [...draft.automod.automations];
                          next[idx] = { ...auto, condition: e.target.value };
                          setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                        }}
                        placeholder="z.B. 5 oder #allgemein"
                        className="w-full px-2.5 py-1.5 text-xs t-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] t-muted mb-1">DANN (Aktion)</label>
                      <select
                        value={auto.action}
                        onChange={(e) => {
                          const next = [...draft.automod.automations];
                          next[idx] = { ...auto, action: e.target.value as typeof auto.action };
                          setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs t-input"
                      >
                        <option value="send_message">Nachricht senden</option>
                        <option value="send_embed">Embed versenden</option>
                        <option value="send_dm">Private Nachricht (DM)</option>
                        <option value="assign_role">Rolle vergeben</option>
                        <option value="remove_role">Rolle entfernen</option>
                        <option value="mod_action">Moderationsaktion</option>
                        <option value="post_modlog">Protokolleintrag erstellen</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] t-muted mb-1">Aktionswert (Nachricht/Rolle)</label>
                      <input
                        type="text"
                        value={auto.actionValue}
                        onChange={(e) => {
                          const next = [...draft.automod.automations];
                          next[idx] = { ...auto, actionValue: e.target.value };
                          setDraft({ ...draft, automod: { ...draft.automod, automations: next } });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs t-input"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 3: WELCOME, GOODBYE & BOOSTS */}
        {activePluginTab === 'welcome' && (
          <PluginPageShell
            icon={Sparkles}
            title="Welcome, Goodbye & Server-Boosts"
            description="Begrüßungs-Embeds mit Live-Vorschau, automatische Rollenvergabe, private Willkommens-DMs, Goodbye & Boost-Benachrichtigungen."
            enabled={draft.welcome.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, welcome: { ...draft.welcome, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Test-Willkommen senden"
          >
            <div className="t-surface p-5 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <DiscordChannelSelect
                  label="Willkommens-Kanal"
                  value={draft.welcome.channelName}
                  onChange={(channelName) => setDraft({ ...draft, welcome: { ...draft.welcome, channelName } })}
                  resources={discordResources}
                />
                <DiscordRoleSelect
                  label="Automatische Beitritts-Rolle (Auto-Role)"
                  value={draft.welcome.autoRoleName}
                  onChange={(autoRoleName) => setDraft({ ...draft, welcome: { ...draft.welcome, autoRoleName } })}
                  resources={discordResources}
                />
              </div>

              <DiscordMessageEditor
                label="Willkommensnachricht & Embed"
                message={draft.welcome.message}
                onChangeMessage={(message) => setDraft({ ...draft, welcome: { ...draft.welcome, message } })}
                embed={draft.welcome.embed}
                onChangeEmbed={(embed) => setDraft({ ...draft, welcome: { ...draft.welcome, embed } })}
                serverName={guild.name}
                botName={draft.personalizer.botNickname || 'MeeTwo'}
              />

              {/* Private DM & Goodbye & Boosts */}
              <div className="grid md:grid-cols-3 gap-4 pt-4 border-t border-[var(--t-border)]">
                <div className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span>Private DM senden</span>
                    <input
                      type="checkbox"
                      checked={draft.welcome.sendDm}
                      onChange={(e) => setDraft({ ...draft, welcome: { ...draft.welcome, sendDm: e.target.checked } })}
                      className="w-4 h-4 accent-[var(--t-accent)]"
                    />
                  </label>
                  <textarea
                    rows={3}
                    value={draft.welcome.dmMessage}
                    onChange={(e) => setDraft({ ...draft, welcome: { ...draft.welcome, dmMessage: e.target.value } })}
                    className="w-full px-2.5 py-1.5 text-xs t-input"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span>Goodbye-Nachricht</span>
                    <input
                      type="checkbox"
                      checked={draft.welcome.goodbyeEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, welcome: { ...draft.welcome, goodbyeEnabled: e.target.checked } })
                      }
                      className="w-4 h-4 accent-[var(--t-accent)]"
                    />
                  </label>
                  <DiscordChannelSelect
                    label="Goodbye-Kanal"
                    value={draft.welcome.goodbyeChannelName || draft.welcome.channelName}
                    onChange={(goodbyeChannelName) =>
                      setDraft({ ...draft, welcome: { ...draft.welcome, goodbyeChannelName } })
                    }
                    resources={discordResources}
                  />
                  <textarea
                    rows={2}
                    value={draft.welcome.goodbyeMessage}
                    onChange={(e) =>
                      setDraft({ ...draft, welcome: { ...draft.welcome, goodbyeMessage: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 text-xs t-input"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span>Server-Boost Alert</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.welcome.boostEnabled)}
                      onChange={(e) =>
                        setDraft({ ...draft, welcome: { ...draft.welcome, boostEnabled: e.target.checked } })
                      }
                      className="w-4 h-4 accent-[var(--t-accent)]"
                    />
                  </label>
                  <DiscordChannelSelect
                    label="Boost-Kanal"
                    value={draft.welcome.boostChannelName || draft.welcome.channelName}
                    onChange={(boostChannelName) =>
                      setDraft({ ...draft, welcome: { ...draft.welcome, boostChannelName } })
                    }
                    resources={discordResources}
                  />
                  <textarea
                    rows={2}
                    value={draft.welcome.boostMessage || 'Vielen Dank für deinen Server-Boost, {user}!'}
                    onChange={(e) =>
                      setDraft({ ...draft, welcome: { ...draft.welcome, boostMessage: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 text-xs t-input"
                  />
                </div>
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 4: LEVELING & VOICE XP */}
        {activePluginTab === 'leveling' && (
          <PluginPageShell
            icon={Trophy}
            title="Leveling, Rangliste & Voice-XP"
            description="Individuelle XP-Multiplikatoren, Anti-Spam-Cooldowns, Voice-XP, ausgeschlossene Kanäle/Rollen & automatische Level-Rollen."
            enabled={draft.leveling.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, leveling: { ...draft.leveling, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">XP-Multiplikator ({draft.leveling.xpRate}x)</label>
                  <input
                    type="number"
                    step={0.25}
                    min={0.25}
                    max={5}
                    value={draft.leveling.xpRate}
                    onChange={(e) =>
                      setDraft({ ...draft, leveling: { ...draft.leveling, xpRate: Number(e.target.value) || 1 } })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">XP-Cooldown (Sekunden)</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={draft.leveling.cooldownSeconds}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leveling: { ...draft.leveling, cooldownSeconds: Number(e.target.value) || 60 },
                      })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Voice-XP / Minute</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.leveling.voiceXpEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, leveling: { ...draft.leveling, voiceXpEnabled: e.target.checked } })
                      }
                      className="w-4 h-4 accent-[var(--t-accent)]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draft.leveling.voiceXpPerMinute ?? 10}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          leveling: { ...draft.leveling, voiceXpPerMinute: Number(e.target.value) || 10 },
                        })
                      }
                      className="flex-1 px-2.5 py-2 text-xs t-input"
                    />
                  </div>
                </div>
                <DiscordChannelSelect
                  label="Level-Up Kanal"
                  value={draft.leveling.announceChannel === 'current' ? '' : draft.leveling.announceChannel}
                  onChange={(val) =>
                    setDraft({ ...draft, leveling: { ...draft.leveling, announceChannel: val || 'current' } })
                  }
                  resources={discordResources}
                  allowEmpty
                  emptyLabel="— Aktueller Chat-Kanal —"
                />
              </div>

              <DiscordMessageEditor
                label="Level-Up Nachricht"
                message={draft.leveling.levelUpMessage}
                onChangeMessage={(levelUpMessage) =>
                  setDraft({ ...draft, leveling: { ...draft.leveling, levelUpMessage } })
                }
                serverName={guild.name}
                showEmbedEditor={false}
              />

              {/* Level Role Rewards */}
              <div className="space-y-2.5 pt-3 border-t border-[var(--t-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Level-Rollenbelohnungen</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        leveling: {
                          ...draft.leveling,
                          roleRewards: [
                            ...draft.leveling.roleRewards,
                            { level: 10, roleName: 'Stammgast', color: '#22c55e' },
                          ],
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Belohnung
                  </button>
                </div>
                {draft.leveling.roleRewards.map((rw, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="number"
                      min={1}
                      value={rw.level}
                      onChange={(e) => {
                        const next = [...draft.leveling.roleRewards];
                        next[idx] = { ...rw, level: Number(e.target.value) || 1 };
                        setDraft({ ...draft, leveling: { ...draft.leveling, roleRewards: next } });
                      }}
                      className="col-span-3 px-2.5 py-1.5 text-xs t-input"
                      placeholder="Level"
                    />
                    <input
                      type="text"
                      value={rw.roleName}
                      onChange={(e) => {
                        const next = [...draft.leveling.roleRewards];
                        next[idx] = { ...rw, roleName: e.target.value };
                        setDraft({ ...draft, leveling: { ...draft.leveling, roleRewards: next } });
                      }}
                      className="col-span-7 px-2.5 py-1.5 text-xs t-input"
                      placeholder="Discord-Rollenname"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          leveling: {
                            ...draft.leveling,
                            roleRewards: draft.leveling.roleRewards.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="col-span-2 text-red-400 hover:text-red-300 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Excluded Channels & Roles */}
              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--t-border)]">
                <div className="space-y-2">
                  <label className="text-xs font-semibold">Ausgeschlossene Kanäle (Kein XP)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newNoXpChannel}
                      onChange={(e) => setNewNoXpChannel(e.target.value)}
                      placeholder="#bot-spam"
                      className="flex-1 px-2.5 py-1.5 text-xs t-input"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = newNoXpChannel.trim();
                        if (!v) return;
                        setDraft({
                          ...draft,
                          leveling: { ...draft.leveling, noXpChannels: [...draft.leveling.noXpChannels, v] },
                        });
                        setNewNoXpChannel('');
                      }}
                      className="px-2.5 py-1.5 text-xs t-accent-btn rounded cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {draft.leveling.noXpChannels.map((ch) => (
                      <span key={ch} className="px-2 py-0.5 text-xs rounded bg-[var(--t-surface-alt)] border border-[var(--t-border)]">
                        {ch}{' '}
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              leveling: {
                                ...draft.leveling,
                                noXpChannels: draft.leveling.noXpChannels.filter((c) => c !== ch),
                              },
                            })
                          }
                          className="text-red-400 ml-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold">Ausgeschlossene Rollen (Kein XP)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newNoXpRole}
                      onChange={(e) => setNewNoXpRole(e.target.value)}
                      placeholder="Muted"
                      className="flex-1 px-2.5 py-1.5 text-xs t-input"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = newNoXpRole.trim();
                        if (!v) return;
                        const prev = draft.leveling.noXpRoles ?? [];
                        setDraft({
                          ...draft,
                          leveling: { ...draft.leveling, noXpRoles: [...prev, v] },
                        });
                        setNewNoXpRole('');
                      }}
                      className="px-2.5 py-1.5 text-xs t-accent-btn rounded cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(draft.leveling.noXpRoles ?? []).map((r) => (
                      <span key={r} className="px-2 py-0.5 text-xs rounded bg-[var(--t-surface-alt)] border border-[var(--t-border)]">
                        @{r}{' '}
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              leveling: {
                                ...draft.leveling,
                                noXpRoles: (draft.leveling.noXpRoles ?? []).filter((x) => x !== r),
                              },
                            })
                          }
                          className="text-red-400 ml-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 5: REACTION & SELF-ROLES */}
        {activePluginTab === 'reactionRoles' && (
          <PluginPageShell
            icon={Sliders}
            title="Reaction Roles & Self-Roles"
            description="Erstelle interaktive Rollen-Panels mit Discord-Buttons und Emoji-Reaktionen in den Modi Normal, Unique und Verify."
            enabled={draft.reactionRoles.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Menü in Discord posten"
          >
            <div className="t-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Rollen-Menüs ({draft.reactionRoles.menus.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      reactionRoles: {
                        ...draft.reactionRoles,
                        menus: [
                          ...draft.reactionRoles.menus,
                          {
                            id: `rr-${Date.now().toString(36)}`,
                            title: 'Wähle deine Rollen',
                            channelName: '#rollen',
                            description: 'Klicke auf einen Button, um dir selbst Rollen zuzuweisen.',
                            mode: 'normal',
                            items: [{ emoji: '🎮', roleName: 'Gamer', label: 'Gaming' }],
                          },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Neues Menü
                </button>
              </div>

              {draft.reactionRoles.menus.map((menu, mIdx) => (
                <div key={menu.id} className="p-4 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-3">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={menu.title}
                      onChange={(e) => {
                        const menus = [...draft.reactionRoles.menus];
                        menus[mIdx] = { ...menu, title: e.target.value };
                        setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold t-input"
                      placeholder="Menütitel"
                    />
                    <DiscordChannelSelect
                      label=""
                      value={menu.channelName}
                      onChange={(channelName) => {
                        const menus = [...draft.reactionRoles.menus];
                        menus[mIdx] = { ...menu, channelName };
                        setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                      }}
                      resources={discordResources}
                    />
                    <div className="flex gap-2">
                      <select
                        value={menu.mode}
                        onChange={(e) => {
                          const menus = [...draft.reactionRoles.menus];
                          menus[mIdx] = { ...menu, mode: e.target.value as 'normal' | 'unique' | 'verify' };
                          setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs t-input"
                      >
                        <option value="normal">Normal (Toggle)</option>
                        <option value="unique">Unique (Nur 1 Rolle)</option>
                        <option value="verify">Verify (Nur vergeben)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            reactionRoles: {
                              ...draft.reactionRoles,
                              menus: draft.reactionRoles.menus.filter((m) => m.id !== menu.id),
                            },
                          })
                        }
                        className="text-red-400 cursor-pointer px-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {menu.items.map((it, iIdx) => (
                      <div key={iIdx} className="grid grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={it.emoji}
                          onChange={(e) => {
                            const menus = [...draft.reactionRoles.menus];
                            const items = [...menu.items];
                            items[iIdx] = { ...it, emoji: e.target.value };
                            menus[mIdx] = { ...menu, items };
                            setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                          }}
                          className="col-span-2 px-2 py-1 text-xs t-input text-center"
                        />
                        <input
                          type="text"
                          value={it.label}
                          onChange={(e) => {
                            const menus = [...draft.reactionRoles.menus];
                            const items = [...menu.items];
                            items[iIdx] = { ...it, label: e.target.value };
                            menus[mIdx] = { ...menu, items };
                            setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                          }}
                          placeholder="Button-Label"
                          className="col-span-4 px-2 py-1 text-xs t-input"
                        />
                        <input
                          type="text"
                          value={it.roleName}
                          onChange={(e) => {
                            const menus = [...draft.reactionRoles.menus];
                            const items = [...menu.items];
                            items[iIdx] = { ...it, roleName: e.target.value };
                            menus[mIdx] = { ...menu, items };
                            setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                          }}
                          placeholder="Rollenname"
                          className="col-span-5 px-2 py-1 text-xs t-input"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const menus = [...draft.reactionRoles.menus];
                            menus[mIdx] = { ...menu, items: menu.items.filter((_, j) => j !== iIdx) };
                            setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                          }}
                          className="col-span-1 text-red-400 cursor-pointer flex justify-center items-center"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const menus = [...draft.reactionRoles.menus];
                        menus[mIdx] = {
                          ...menu,
                          items: [...menu.items, { emoji: '✨', roleName: 'Mitglied', label: 'Rolle' }],
                        };
                        setDraft({ ...draft, reactionRoles: { ...draft.reactionRoles, menus } });
                      }}
                      className="text-[11px] font-medium text-[var(--t-accent)] hover:underline cursor-pointer"
                    >
                      + Rolle hinzufügen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 6: GIVEAWAYS */}
        {activePluginTab === 'giveaways' && (
          <PluginPageShell
            icon={Gift}
            title="Giveaways"
            description="Starte interaktive Gewinnspiele per /giveaway mit Teilnehmen-Button, Rollenfilter, Timer & automatischer Ziehung."
            enabled={draft.giveaways.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, giveaways: { ...draft.giveaways, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-4">
              <DiscordChannelSelect
                label="Standard Giveaway-Kanal"
                value={draft.giveaways.defaultChannelName || '#giveaways'}
                onChange={(defaultChannelName) =>
                  setDraft({ ...draft, giveaways: { ...draft.giveaways, defaultChannelName } })
                }
                resources={discordResources}
              />
              <div className="p-3 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)] text-xs t-muted">
                Tipp: Nutze in Discord <code className="font-mono text-[var(--t-text)]">/giveaway prize:&quot;Nitro&quot; minutes:60 winners:1</code> für ein Live-Embed mit interaktivem Button und automatischer Auslosung durch den Scheduler.
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold">Aktive & vergangene Giveaways ({draft.giveaways.activeGiveaways.length})</p>
                {draft.giveaways.activeGiveaways.map((gw) => (
                  <div key={gw.id} className="p-3 rounded border border-[var(--t-border)] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{gw.prize}</p>
                      <p className="text-[11px] t-muted">
                        {gw.channelName} · {gw.winnersCount} Gewinner · {gw.entriesCount} Teilnehmer
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold uppercase">{gw.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 7: POLLS */}
        {activePluginTab === 'polls' && (
          <PluginPageShell
            icon={BarChart3}
            title="Umfragen (Polls)"
            description="Erstelle Einzel- oder Mehrfachwahl-Umfragen mit Live-Balken, Rollenbeschränkung und automatischem Abschluss."
            enabled={pollsDraft.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, polls: { ...pollsDraft, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 grid sm:grid-cols-2 gap-4">
              <DiscordChannelSelect
                label="Standard Umfrage-Kanal"
                value={pollsDraft.defaultChannelName}
                onChange={(defaultChannelName) =>
                  setDraft({ ...draft, polls: { ...pollsDraft, defaultChannelName } })
                }
                resources={discordResources}
              />
              <DiscordRoleSelect
                label="Abstimmung beschränken auf Rolle (optional)"
                value={pollsDraft.allowedRoleName}
                onChange={(allowedRoleName) => setDraft({ ...draft, polls: { ...pollsDraft, allowedRoleName } })}
                resources={discordResources}
                emptyLabel="— Alle Mitglieder —"
              />
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Standard-Laufzeit (Minuten)</label>
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={pollsDraft.defaultDurationMinutes}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      polls: { ...pollsDraft, defaultDurationMinutes: Number(e.target.value) || 60 },
                    })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <label className="flex items-center justify-between p-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] cursor-pointer">
                <span className="text-xs font-medium">Mehrfachauswahl standardmäßig erlauben</span>
                <input
                  type="checkbox"
                  checked={pollsDraft.allowMultiSelect}
                  onChange={(e) =>
                    setDraft({ ...draft, polls: { ...pollsDraft, allowMultiSelect: e.target.checked } })
                  }
                  className="w-4 h-4 accent-[var(--t-accent)]"
                />
              </label>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 8: ECONOMY & SHOP */}
        {activePluginTab === 'economy' && (
          <PluginPageShell
            icon={Coins}
            title="Economy & Server-Shop"
            description="Virtuelle Währung, 24h Daily-Bonus, Work, Überweisungen (/pay), Inventar (/inventory) & Rollen-Shop (/shop, /buy)."
            enabled={draft.economy.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, economy: { ...draft.economy, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Währungsname</label>
                  <input
                    type="text"
                    value={draft.economy.currencyName}
                    onChange={(e) =>
                      setDraft({ ...draft, economy: { ...draft.economy, currencyName: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Symbol</label>
                  <input
                    type="text"
                    value={draft.economy.currencySymbol}
                    onChange={(e) =>
                      setDraft({ ...draft, economy: { ...draft.economy, currencySymbol: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Daily-Belohnung</label>
                  <input
                    type="number"
                    min={1}
                    value={draft.economy.dailyAmount}
                    onChange={(e) =>
                      setDraft({ ...draft, economy: { ...draft.economy, dailyAmount: Number(e.target.value) || 100 } })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Work Min / Max</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={draft.economy.workMin}
                      onChange={(e) =>
                        setDraft({ ...draft, economy: { ...draft.economy, workMin: Number(e.target.value) || 50 } })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                    <input
                      type="number"
                      min={1}
                      value={draft.economy.workMax}
                      onChange={(e) =>
                        setDraft({ ...draft, economy: { ...draft.economy, workMax: Number(e.target.value) || 150 } })
                      }
                      className="w-1/2 px-2 py-2 text-xs t-input"
                    />
                  </div>
                </div>
              </div>

              {/* Shop Items */}
              <div className="space-y-2.5 pt-3 border-t border-[var(--t-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Shop-Artikel ({draft.economy.shopItems.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        economy: {
                          ...draft.economy,
                          shopItems: [
                            ...draft.economy.shopItems,
                            {
                              id: `item-${Date.now().toString(36)}`,
                              name: 'VIP Rolle',
                              price: 1000,
                              roleGrant: 'VIP',
                              description: 'Schaltet den VIP-Rang frei',
                            },
                          ],
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Artikel
                  </button>
                </div>
                {draft.economy.shopItems.map((item, idx) => (
                  <div key={item.id} className="grid sm:grid-cols-12 gap-2 items-center p-2.5 rounded border border-[var(--t-border)] bg-[var(--t-surface-alt)]">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => {
                        const next = [...draft.economy.shopItems];
                        next[idx] = { ...item, name: e.target.value };
                        setDraft({ ...draft, economy: { ...draft.economy, shopItems: next } });
                      }}
                      className="sm:col-span-3 px-2 py-1 text-xs t-input"
                      placeholder="Name"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.price}
                      onChange={(e) => {
                        const next = [...draft.economy.shopItems];
                        next[idx] = { ...item, price: Number(e.target.value) || 100 };
                        setDraft({ ...draft, economy: { ...draft.economy, shopItems: next } });
                      }}
                      className="sm:col-span-2 px-2 py-1 text-xs t-input"
                      placeholder="Preis"
                    />
                    <input
                      type="text"
                      value={item.roleGrant}
                      onChange={(e) => {
                        const next = [...draft.economy.shopItems];
                        next[idx] = { ...item, roleGrant: e.target.value };
                        setDraft({ ...draft, economy: { ...draft.economy, shopItems: next } });
                      }}
                      className="sm:col-span-3 px-2 py-1 text-xs t-input"
                      placeholder="Rollen-Belohnung"
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => {
                        const next = [...draft.economy.shopItems];
                        next[idx] = { ...item, description: e.target.value };
                        setDraft({ ...draft, economy: { ...draft.economy, shopItems: next } });
                      }}
                      className="sm:col-span-3 px-2 py-1 text-xs t-input"
                      placeholder="Beschreibung"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          economy: {
                            ...draft.economy,
                            shopItems: draft.economy.shopItems.filter((s) => s.id !== item.id),
                          },
                        })
                      }
                      className="sm:col-span-1 text-red-400 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 9: TICKETSYSTEM */}
        {activePluginTab === 'ticketing' && (
          <PluginPageShell
            icon={LifeBuoy}
            title="Ticketsystem"
            description="Veröffentliche ein Support-Panel, erstelle private Ticket-Kanäle mit Rollenrechten, Claim/Close-Buttons und PostgreSQL-Transkripten."
            enabled={draft.ticketing.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, ticketing: { ...draft.ticketing, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Ticket-Panel posten"
          >
            <div className="t-surface p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Discord-Kategorie für Tickets</label>
                <input
                  type="text"
                  value={draft.ticketing.categoryName}
                  onChange={(e) =>
                    setDraft({ ...draft, ticketing: { ...draft.ticketing, categoryName: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <DiscordRoleSelect
                label="Support-Team Rolle"
                value={draft.ticketing.supportRoleName}
                onChange={(supportRoleName) =>
                  setDraft({ ...draft, ticketing: { ...draft.ticketing, supportRoleName } })
                }
                resources={discordResources}
              />
              <DiscordChannelSelect
                label="Ticket-Panel Kanal"
                value={draft.ticketing.panelChannelName || '#support'}
                onChange={(panelChannelName) =>
                  setDraft({ ...draft, ticketing: { ...draft.ticketing, panelChannelName } })
                }
                resources={discordResources}
              />
              <label className="flex items-center justify-between p-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] cursor-pointer">
                <span className="text-xs font-medium">Ticket-Transkripte automatisch speichern</span>
                <input
                  type="checkbox"
                  checked={draft.ticketing.saveTranscripts}
                  onChange={(e) =>
                    setDraft({ ...draft, ticketing: { ...draft.ticketing, saveTranscripts: e.target.checked } })
                  }
                  className="w-4 h-4 accent-[var(--t-accent)]"
                />
              </label>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium t-muted mb-1">Panel-Titel</label>
                <input
                  type="text"
                  value={draft.ticketing.panelTitle}
                  onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, panelTitle: e.target.value } })}
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium t-muted mb-1">Panel-Beschreibung</label>
                <textarea
                  rows={2}
                  value={draft.ticketing.panelDescription}
                  onChange={(e) =>
                    setDraft({ ...draft, ticketing: { ...draft.ticketing, panelDescription: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 10: SOCIAL NOTIFICATIONS */}
        {activePluginTab === 'socialAlerts' && (
          <PluginPageShell
            icon={Bell}
            title="Social Notifications"
            description="Automatische Live- und Upload-Benachrichtigungen für Twitch, YouTube, Kick, Reddit, RSS & Podcasts mit Duplikatschutz."
            enabled={draft.socialAlerts.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, socialAlerts: { ...draft.socialAlerts, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Konfigurierte Feeds ({draft.socialAlerts.feeds.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      socialAlerts: {
                        ...draft.socialAlerts,
                        feeds: [
                          ...draft.socialAlerts.feeds,
                          {
                            id: `feed-${Date.now().toString(36)}`,
                            platform: 'youtube',
                            handle: '',
                            channelName: '#ankündigungen',
                            message: 'Neuer Beitrag von {handle}: {title} — {url}',
                            active: true,
                          },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Feed hinzufügen
                </button>
              </div>
              {draft.socialAlerts.feeds.map((feed, idx) => (
                <div key={feed.id} className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <div className="grid sm:grid-cols-12 gap-2 items-center">
                    <select
                      value={feed.platform}
                      onChange={(e) => {
                        const feeds = [...draft.socialAlerts.feeds];
                        feeds[idx] = { ...feed, platform: e.target.value as typeof feed.platform };
                        setDraft({ ...draft, socialAlerts: { ...draft.socialAlerts, feeds } });
                      }}
                      className="sm:col-span-3 px-2 py-1.5 text-xs t-input"
                    >
                      <option value="twitch">Twitch</option>
                      <option value="youtube">YouTube (Channel-ID)</option>
                      <option value="kick">Kick</option>
                      <option value="reddit">Reddit (Subreddit)</option>
                      <option value="rss">RSS-Feed (https://...)</option>
                      <option value="podcast">Podcast RSS</option>
                    </select>
                    <input
                      type="text"
                      value={feed.handle}
                      onChange={(e) => {
                        const feeds = [...draft.socialAlerts.feeds];
                        feeds[idx] = { ...feed, handle: e.target.value };
                        setDraft({ ...draft, socialAlerts: { ...draft.socialAlerts, feeds } });
                      }}
                      placeholder="Handle / Subreddit / https://feed-url"
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs t-input"
                    />
                    <input
                      type="text"
                      value={feed.channelName}
                      onChange={(e) => {
                        const feeds = [...draft.socialAlerts.feeds];
                        feeds[idx] = { ...feed, channelName: e.target.value };
                        setDraft({ ...draft, socialAlerts: { ...draft.socialAlerts, feeds } });
                      }}
                      placeholder="#kanal"
                      className="sm:col-span-3 px-2.5 py-1.5 text-xs t-input"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          socialAlerts: {
                            ...draft.socialAlerts,
                            feeds: draft.socialAlerts.feeds.filter((f) => f.id !== feed.id),
                          },
                        })
                      }
                      className="sm:col-span-1 text-red-400 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={feed.message}
                    onChange={(e) => {
                      const feeds = [...draft.socialAlerts.feeds];
                      feeds[idx] = { ...feed, message: e.target.value };
                      setDraft({ ...draft, socialAlerts: { ...draft.socialAlerts, feeds } });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs t-input"
                    placeholder="Benachrichtigungstext"
                  />
                </div>
              ))}
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 11: UTILITIES & EMBED BUILDER */}
        {activePluginTab === 'utilities' && (
          <PluginPageShell
            icon={Wrench}
            title="Utilities & Embed-Builder"
            description="Starboard, temporäre Sprachkanäle, Geburtstags-Gratulierung, Invite-Tracker, wiederkehrende Timer & Embed-Builder."
            enabled={Boolean(
              draft.utilities.starboardEnabled ||
                draft.utilities.tempVoiceEnabled ||
                draft.utilities.birthdaysEnabled ||
                draft.utilities.inviteTrackerEnabled
            )}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Embed senden"
          >
            <div className="t-surface p-5 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span>⭐ Starboard aktivieren</span>
                    <input
                      type="checkbox"
                      checked={draft.utilities.starboardEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, utilities: { ...draft.utilities, starboardEnabled: e.target.checked } })
                      }
                    />
                  </label>
                  <DiscordChannelSelect
                    label="Starboard-Kanal"
                    value={draft.utilities.starboardChannel}
                    onChange={(starboardChannel) =>
                      setDraft({ ...draft, utilities: { ...draft.utilities, starboardChannel } })
                    }
                    resources={discordResources}
                  />
                  <div>
                    <label className="block text-[11px] t-muted mb-1">Benötigte ⭐ Reaktionen</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.utilities.starboardThreshold}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          utilities: { ...draft.utilities, starboardThreshold: Number(e.target.value) || 3 },
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs t-input"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
                    <span>🔊 Temporäre Sprachkanäle</span>
                    <input
                      type="checkbox"
                      checked={draft.utilities.tempVoiceEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, utilities: { ...draft.utilities, tempVoiceEnabled: e.target.checked } })
                      }
                    />
                  </label>
                  <DiscordChannelSelect
                    label="Beitritts-Hub (Voice-Kanal)"
                    value={draft.utilities.tempVoiceHubChannel}
                    onChange={(tempVoiceHubChannel) =>
                      setDraft({ ...draft, utilities: { ...draft.utilities, tempVoiceHubChannel } })
                    }
                    resources={discordResources}
                    channelType="voice"
                  />
                  <label className="flex items-center justify-between text-xs pt-2 cursor-pointer">
                    <span>Invite-Tracker aktivieren</span>
                    <input
                      type="checkbox"
                      checked={draft.utilities.inviteTrackerEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          utilities: { ...draft.utilities, inviteTrackerEnabled: e.target.checked },
                        })
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>🎂 Geburtstags-Gratulierung</span>
                    <input
                      type="checkbox"
                      checked={draft.utilities.birthdaysEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, utilities: { ...draft.utilities, birthdaysEnabled: e.target.checked } })
                      }
                    />
                  </label>
                </div>
              </div>

              {/* Embed Builder Preview */}
              <div className="pt-4 border-t border-[var(--t-border)] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold">Live Embed-Builder</h3>
                  {draft.utilities.embeds.length === 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          utilities: {
                            ...draft.utilities,
                            embeds: [
                              {
                                id: `emb-${Date.now().toString(36)}`,
                                title: 'Server-Ankündigung',
                                description: 'Willkommen auf {server}! Aktuelle Mitglieder: {membercount}.',
                                color: '#5865F2',
                                channelName: '#ankündigungen',
                                footer: 'MeeTwo Embed-Builder',
                                sentAt: new Date().toISOString(),
                              },
                            ],
                          },
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer"
                    >
                      Embed-Entwurf erstellen
                    </button>
                  )}
                </div>
                {draft.utilities.embeds[0] && (
                  <div className="space-y-3">
                    <DiscordChannelSelect
                      label="Ziel-Kanal für Embed"
                      value={draft.utilities.embeds[0].channelName}
                      onChange={(channelName) => {
                        const embeds = [...draft.utilities.embeds];
                        embeds[0] = { ...embeds[0], channelName };
                        setDraft({ ...draft, utilities: { ...draft.utilities, embeds } });
                      }}
                      resources={discordResources}
                    />
                    <DiscordMessageEditor
                      label="Begleittext (optional)"
                      message=""
                      onChangeMessage={() => {}}
                      embed={{
                        enabled: true,
                        title: draft.utilities.embeds[0].title,
                        description: draft.utilities.embeds[0].description,
                        color: draft.utilities.embeds[0].color,
                        footer: draft.utilities.embeds[0].footer,
                        thumbnailUrl: draft.utilities.embeds[0].thumbnailUrl,
                        imageUrl: draft.utilities.embeds[0].imageUrl,
                        fields: draft.utilities.embeds[0].fields,
                        includeTimestamp: true,
                      }}
                      onChangeEmbed={(nextEmb) => {
                        const embeds = [...draft.utilities.embeds];
                        embeds[0] = {
                          ...embeds[0],
                          title: nextEmb.title,
                          description: nextEmb.description,
                          color: nextEmb.color,
                          footer: nextEmb.footer ?? '',
                          thumbnailUrl: nextEmb.thumbnailUrl,
                          imageUrl: nextEmb.imageUrl,
                          fields: nextEmb.fields,
                        };
                        setDraft({ ...draft, utilities: { ...draft.utilities, embeds } });
                      }}
                      serverName={guild.name}
                    />
                  </div>
                )}
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 12: BOT PERSONALIZER */}
        {activePluginTab === 'personalizer' && (
          <PluginPageShell
            icon={Bot}
            title="Bot Personalizer"
            description="Passe Bot-Nickname, Online-Status, Aktivitätstext und Akzentfarbe pro Discord-Server an."
            enabled={true}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
            testLabel="Live in Discord anwenden"
          >
            <div className="t-surface p-5 grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Bot-Nickname auf diesem Server</label>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.personalizer.botNickname}
                  onChange={(e) =>
                    setDraft({ ...draft, personalizer: { ...draft.personalizer, botNickname: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Online-Status</label>
                <select
                  value={draft.personalizer.botStatus ?? 'online'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: {
                        ...draft.personalizer,
                        botStatus: e.target.value as 'online' | 'idle' | 'dnd',
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                >
                  <option value="online">🟢 Online</option>
                  <option value="idle">🟡 Abwesend (Idle)</option>
                  <option value="dnd">🔴 Bitte nicht stören (DND)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Aktivitätstyp</label>
                <select
                  value={draft.personalizer.activityType}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: {
                        ...draft.personalizer,
                        activityType: e.target.value as 'Playing' | 'Watching' | 'Listening' | 'Competing',
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                >
                  <option value="Playing">Spielt (Playing)</option>
                  <option value="Watching">Schaut (Watching)</option>
                  <option value="Listening">Hört (Listening)</option>
                  <option value="Competing">Tritt an in (Competing)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Aktivitätstext</label>
                <input
                  type="text"
                  value={draft.personalizer.activityText}
                  onChange={(e) =>
                    setDraft({ ...draft, personalizer: { ...draft.personalizer, activityText: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Akzentfarbe</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.personalizer.accentColor}
                    onChange={(e) =>
                      setDraft({ ...draft, personalizer: { ...draft.personalizer, accentColor: e.target.value } })
                    }
                    className="w-10 h-9 rounded border border-[var(--t-border)] bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.personalizer.accentColor}
                    onChange={(e) =>
                      setDraft({ ...draft, personalizer: { ...draft.personalizer, accentColor: e.target.value } })
                    }
                    className="flex-1 px-3 py-2 text-xs font-mono t-input"
                  />
                </div>
              </div>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 13: MUSIC */}
        {activePluginTab === 'music' && (
          <PluginPageShell
            icon={Music}
            title="Musik & Queue"
            description="Verwalte DJ-Rolle, Standard-Lautstärke, 24/7-Modus und Warteschlangen-Limits für /play, /pause, /resume, /skip, /stop & /queue."
            enabled={draft.music.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, music: { ...draft.music, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 grid sm:grid-cols-2 gap-4">
              <DiscordRoleSelect
                label="DJ-Rolle (Steuerung für Pause/Skip/Stop)"
                value={draft.music.djRoleName}
                onChange={(djRoleName) => setDraft({ ...draft, music: { ...draft.music, djRoleName } })}
                resources={discordResources}
                emptyLabel="— Alle Mitglieder —"
              />
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Standard-Lautstärke ({draft.music.defaultVolume}%)</label>
                <input
                  type="range"
                  min={0}
                  max={150}
                  value={draft.music.defaultVolume}
                  onChange={(e) =>
                    setDraft({ ...draft, music: { ...draft.music, defaultVolume: Number(e.target.value) } })
                  }
                  className="w-full accent-[var(--t-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">Max. Queue-Länge</label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={draft.music.maxQueueLength}
                  onChange={(e) =>
                    setDraft({ ...draft, music: { ...draft.music, maxQueueLength: Number(e.target.value) || 50 } })
                  }
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <label className="flex items-center justify-between p-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] cursor-pointer">
                <span className="text-xs font-medium">24/7-Modus aktivieren</span>
                <input
                  type="checkbox"
                  checked={draft.music.twentyFourSeven}
                  onChange={(e) =>
                    setDraft({ ...draft, music: { ...draft.music, twentyFourSeven: e.target.checked } })
                  }
                />
              </label>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 14: WEB3 */}
        {activePluginTab === 'web3' && (
          <PluginPageShell
            icon={Globe}
            title="Web3, Krypto & NFT"
            description="Krypto-Ticker, NFT-Collection-Alerts und Token-Gated-Rollen (optional & kostenlos)."
            enabled={draft.web3.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, web3: { ...draft.web3, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-3 text-xs">
              <p className="font-semibold">Aktive Krypto-Ticker ({draft.web3.cryptoTickers.length})</p>
              <div className="flex flex-wrap gap-2">
                {draft.web3.cryptoTickers.map((t) => (
                  <span key={t.id} className="px-3 py-1.5 rounded border border-[var(--t-border)] bg-[var(--t-surface-alt)]">
                    {t.symbol} → {t.channelName}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    web3: {
                      ...draft.web3,
                      cryptoTickers: [
                        ...draft.web3.cryptoTickers,
                        { id: `tk-${Date.now().toString(36)}`, symbol: 'BTC', channelName: '#krypto', active: true },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold t-accent-btn rounded cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> BTC-Ticker hinzufügen
              </button>
            </div>
          </PluginPageShell>
        )}

        {/* PLUGIN 15: OPTIONAL AI ASSISTANT */}
        {activePluginTab === 'ai' && (
          <PluginPageShell
            icon={Cpu}
            title="KI-Assistent (Optional)"
            description="Optionaler /ai Server-Assistent, Moderations-Hilfe & Kanal-Zusammenfassungen. Funktioniert kostenlos lokal oder optional mit eigenem GEMINI_API_KEY."
            enabled={aiDraft.enabled}
            onToggleEnabled={(enabled) => setDraft({ ...draft, ai: { ...aiDraft, enabled } })}
            isDirty={isDirty}
            saving={saving}
            testing={testing}
            error={panelError}
            successMessage={panelSuccess}
            onSave={handleSaveCurrent}
            onDiscard={handleDiscard}
            onTest={handleTestCurrent}
          >
            <div className="t-surface p-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium t-muted mb-1">Persönlichkeit</label>
                  <select
                    value={aiDraft.personality}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        ai: { ...aiDraft, personality: e.target.value as typeof aiDraft.personality },
                      })
                    }
                    className="w-full px-3 py-2 text-xs t-input"
                  >
                    <option value="helpful">Hilfsbereiter Community-Assistent</option>
                    <option value="concise">Kompakt & Faktenorientiert</option>
                    <option value="moderator">Moderations- & Regel-Assistent</option>
                    <option value="creative">Kreativer Event-Ideengeber</option>
                  </select>
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiDraft.moderationAssistEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, ai: { ...aiDraft, moderationAssistEnabled: e.target.checked } })
                      }
                    />
                    <span>Moderations-Hilfe aktivieren</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiDraft.summarizeEnabled}
                      onChange={(e) =>
                        setDraft({ ...draft, ai: { ...aiDraft, summarizeEnabled: e.target.checked } })
                      }
                    />
                    <span>Kanal-Zusammenfassungen erlauben</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium t-muted mb-1">System-Anweisung (Prompt)</label>
                <textarea
                  rows={3}
                  value={aiDraft.systemPrompt}
                  onChange={(e) => setDraft({ ...draft, ai: { ...aiDraft, systemPrompt: e.target.value } })}
                  className="w-full px-3 py-2 text-xs t-input"
                />
              </div>
              <p className="text-[11px] t-muted inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Keine Pflicht-Kosten: Der Assistent bleibt komplett optional und pro Server steuerbar.
              </p>
            </div>
          </PluginPageShell>
        )}
      </section>
    </div>
  );
};
