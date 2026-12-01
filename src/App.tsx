import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  LayoutGrid,
  Terminal,
  Wand2,
  ShieldCheck,
  ScrollText,
  Globe,
  Palette,
  LogOut,
  Plus,
  X,
  Menu,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ArrowLeft,
  Settings,
  Sliders,
  Bot,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { apiRequest, clearApiTokens, getApiTokens, setApiTokens } from './lib/api';
import { getUiStrings, LANGUAGES, type LangCode } from './i18n/translations';
import {
  applyThemeToDocument,
  getStoredThemeId,
  getThemeById,
  saveThemeId,
  THEME_IMAGES,
} from './themes/themes';
import { PlatformLanding } from './components/PlatformLanding';
import { ServerSelectorView } from './components/ServerSelectorView';
import { PluginWorkspace, type PluginTabId } from './components/plugins/PluginWorkspace';
import { CommandsAndConsole } from './components/CommandsAndConsole';
import { ServerGeneratorView } from './components/ServerGeneratorView';
import { RbacAndSecurityView } from './components/RbacAndSecurityView';
import { AuditLogsView } from './components/AuditLogsView';
import { PublicDirectoryView } from './components/PublicDirectoryView';
import { ThemeStudioView } from './components/ThemeStudioView';
import type {
  AuditLogRecord,
  AuthUserProfile,
  DiscordLiveResources,
  GuildCommandRecord,
  GuildRecord,
  GuildRoleRecord,
  GuildSnapshotResponse,
  MemberWarningRecord,
} from './types/meetwo';

type NavSection =
  | 'modules'
  | 'commands'
  | 'generator'
  | 'security'
  | 'logs'
  | 'directory'
  | 'themes';

interface SidebarEntry {
  key: string;
  label: string;
  nav: NavSection;
  subTab?: PluginTabId;
  icon: React.ComponentType<{ className?: string }>;
}

export default function App() {
  const [themeId, setThemeId] = useState<string>(() => getStoredThemeId());
  const activeTheme = getThemeById(themeId);
  const [showThemeModal, setShowThemeModal] = useState(false);

  const [uiLang, setUiLang] = useState<LangCode>('de');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [publicBotInviteUrl, setPublicBotInviteUrl] = useState<string | null>(null);

  const ui = getUiStrings(uiLang);

  // Auth state
  const [authInitialized, setAuthInitialized] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(null);
  const [pendingTwoFactorUser, setPendingTwoFactorUser] = useState<AuthUserProfile | null>(null);

  // App workspace state (showServerPicker = true shows iconic "Select a Server" grid first!)
  const [showServerPicker, setShowServerPicker] = useState(true);
  const [activeNav, setActiveNav] = useState<NavSection>('modules');
  const [moduleSubTab, setModuleSubTab] = useState<PluginTabId>('overview');
  const [guildsList, setGuildsList] = useState<GuildRecord[]>([]);
  const [selectedGuildId, setSelectedGuildId] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<GuildSnapshotResponse | null>(null);
  const [discordResources, setDiscordResources] = useState<DiscordLiveResources | null>(null);
  const [warnings, setWarnings] = useState<MemberWarningRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [brandImgErr, setBrandImgErr] = useState(false);

  // New server modal
  const [showNewServerModal, setShowNewServerModal] = useState(false);
  const [newServerName, setNewServerName] = useState('');
  const [newServerDiscordId, setNewServerDiscordId] = useState('');
  const [newServerLanguage, setNewServerLanguage] = useState<LangCode>('de');

  const toastTimerRef = useRef<number | null>(null);

  const sidebarGroups: Array<{ group: string; items: SidebarEntry[] }> = [
    {
      group: 'Server-Dashboard',
      items: [
        { key: 'overview', label: 'Übersicht', nav: 'modules', subTab: 'overview', icon: LayoutGrid },
        { key: 'plugins', label: 'Plugins (15)', nav: 'modules', subTab: 'automod', icon: Sliders },
        { key: 'directory', label: 'Rangliste', nav: 'directory', icon: Globe },
        { key: 'commands', label: ui.navCommands, nav: 'commands', icon: Terminal },
      ],
    },
    {
      group: 'Verwaltung & Einstellungen',
      items: [
        { key: 'settings', label: 'Servereinstellungen', nav: 'modules', subTab: 'settings', icon: Settings },
        { key: 'personalizer', label: 'Bot-Einstellungen', nav: 'modules', subTab: 'personalizer', icon: Bot },
        { key: 'logs', label: 'Aktivitätsprotokoll', nav: 'logs', icon: ScrollText },
        { key: 'generator', label: ui.navGenerator, nav: 'generator', icon: Wand2 },
        { key: 'security', label: ui.navSecurity, nav: 'security', icon: ShieldCheck },
      ],
    },
    {
      group: 'Erscheinungsbild',
      items: [{ key: 'themes', label: '15 Themes', nav: 'themes', icon: Palette }],
    },
  ];

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const handleSelectTheme = useCallback(
    (nextThemeId: string) => {
      const next = getThemeById(nextThemeId);
      setThemeId(next.id);
      saveThemeId(next.id);
      applyThemeToDocument(next);
      notify(`Theme "${next.name}" aktiviert.`);
    },
    [notify]
  );

  useEffect(() => {
    applyThemeToDocument(activeTheme);
  }, [activeTheme]);

  // Fetch public health/botInviteUrl for landing page CTA
  useEffect(() => {
    apiRequest<{ ok: boolean; runtime?: { botInviteUrl?: string | null } }>('/api/health')
      .then((res) => {
        if (res.runtime?.botInviteUrl) {
          setPublicBotInviteUrl(res.runtime.botInviteUrl);
        }
      })
      .catch(() => {});
  }, []);

  const loadGuildSnapshot = useCallback(async (guildId: number) => {
    const [data, resources, warnRes] = await Promise.all([
      apiRequest<GuildSnapshotResponse>(`/api/guilds/${guildId}/snapshot`),
      apiRequest<DiscordLiveResources>(`/api/guilds/${guildId}/discord-resources`).catch(() => null),
      apiRequest<{ warnings: MemberWarningRecord[] }>(`/api/guilds/${guildId}/warnings`).catch(() => ({ warnings: [] })),
    ]);
    setSnapshot(data);
    if (resources) setDiscordResources(resources);
    setWarnings(warnRes.warnings ?? []);
  }, []);

  const loadWorkspace = useCallback(
    async (preferredGuildId?: number, openDashboardImmediately = false) => {
      setLoadingWorkspace(true);
      try {
        const res = await apiRequest<{ guilds: GuildRecord[] }>('/api/guilds');
        setGuildsList(res.guilds);
        const targetId =
          preferredGuildId && res.guilds.some((g) => g.id === preferredGuildId)
            ? preferredGuildId
            : res.guilds[0]?.id ?? null;
        setSelectedGuildId(targetId);
        if (targetId) {
          await loadGuildSnapshot(targetId);
        }
        if (openDashboardImmediately) {
          setShowServerPicker(false);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Workspace konnte nicht geladen werden.';
        notify(msg, 'err');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [loadGuildSnapshot, notify]
  );

  const hydrateAuthenticatedSession = useCallback(async () => {
    try {
      const me = await apiRequest<{ user: AuthUserProfile }>('/api/auth/me');
      if (me.user.totpEnabled && !me.user.totpVerified) {
        setPendingTwoFactorUser(me.user);
        setCurrentUser(null);
      } else {
        setPendingTwoFactorUser(null);
        setCurrentUser(me.user);
        await loadWorkspace();
      }
    } catch (err: unknown) {
      console.error('Session hydration error:', err);
      clearApiTokens();
      setCurrentUser(null);
      setPendingTwoFactorUser(null);
    }
  }, [loadWorkspace]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          setApiTokens({ accessToken: idToken });
          await hydrateAuthenticatedSession();
        } catch (err) {
          console.error('Firebase token error:', err);
        }
      } else if (!getApiTokens().accessToken) {
        setCurrentUser(null);
        setPendingTwoFactorUser(null);
      }
      setAuthInitialized(true);
    });
    return () => unsubscribe();
  }, [hydrateAuthenticatedSession]);

  // Discord OAuth2 Popup listener (strict exact-origin verification)
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && typeof event.data?.token === 'string') {
        setAuthError(null);
        setApiTokens({ accessToken: event.data.token });
        await hydrateAuthenticatedSession();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [hydrateAuthenticatedSession]);

  // Real-time SSE log & config updates
  useEffect(() => {
    if (!currentUser || !selectedGuildId) {
      setLiveConnected(false);
      return;
    }
    const { accessToken: token, totpToken } = getApiTokens();
    if (!token) return;

    const params = new URLSearchParams({ token });
    if (totpToken) params.set('totp', totpToken);

    const es = new EventSource(`/api/guilds/${selectedGuildId}/events?${params.toString()}`);

    es.onopen = () => setLiveConnected(true);
    es.onerror = () => setLiveConnected(false);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as { type: string; payload?: unknown };
        if (parsed.type === 'audit_log' && parsed.payload) {
          const newLog = parsed.payload as AuditLogRecord;
          setSnapshot((prev) => {
            if (!prev || prev.logs.some((l) => l.id === newLog.id)) return prev;
            return { ...prev, logs: [newLog, ...prev.logs].slice(0, 100) };
          });
        }
      } catch {
        // ignore keepalive parse errors
      }
    };

    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [currentUser, selectedGuildId]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      setApiTokens({ accessToken: idToken });
      await hydrateAuthenticatedSession();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDiscordLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const data = await apiRequest<{ url: string }>('/api/auth/discord/url');
      const popup = window.open(data.url, 'discord_oauth_popup', 'width=540,height=720');
      if (!popup) {
        setAuthError('Popup blocked by browser. Please allow popups for this site.');
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Discord OAuth2 is not configured yet.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (code: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiRequest<{ ok: boolean; totpToken: string }>('/api/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setApiTokens({ totpToken: res.totpToken });
      await hydrateAuthenticatedSession();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Invalid 2FA code.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore if signed in via Discord
    }
    clearApiTokens();
    setCurrentUser(null);
    setPendingTwoFactorUser(null);
    setSnapshot(null);
    setGuildsList([]);
    setSelectedGuildId(null);
    setShowServerPicker(true);
  };

  const handleSelectGuild = async (guildId: number) => {
    setSelectedGuildId(guildId);
    setShowServerPicker(false);
    setActiveNav('modules');
    setModuleSubTab('overview');
    setLoadingWorkspace(true);
    try {
      await loadGuildSnapshot(guildId);
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServerName.trim()) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ guild: GuildRecord }>('/api/guilds', {
        method: 'POST',
        body: JSON.stringify({
          name: newServerName.trim(),
          discordGuildId: newServerDiscordId.trim() || undefined,
          language: newServerLanguage,
        }),
      });
      setNewServerName('');
      setNewServerDiscordId('');
      setShowNewServerModal(false);
      await loadWorkspace(res.guild.id, true);
      notify(`Server "${res.guild.name}" (${newServerLanguage.toUpperCase()}) erstellt.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Error creating server.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePluginConfig = async (pluginId: string, config: unknown) => {
    if (!selectedGuildId) return { ok: false };
    setSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; note?: string }>(
        `/api/guilds/${selectedGuildId}/plugins/${pluginId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ config }),
        }
      );
      await loadGuildSnapshot(selectedGuildId);
      notify(res.note || `Plugin „${pluginId}“ gespeichert.`);
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Speichern fehlgeschlagen.';
      notify(msg, 'err');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleTestPluginAction = async (pluginId: string) => {
    if (!selectedGuildId) {
      return { ok: false, postedToDiscord: false, message: 'Kein Server ausgewählt.' };
    }
    const res = await apiRequest<{ ok: boolean; postedToDiscord: boolean; message: string }>(
      `/api/guilds/${selectedGuildId}/plugins/${pluginId}/test`,
      { method: 'POST' }
    );
    await loadGuildSnapshot(selectedGuildId);
    notify(res.message, res.ok ? 'ok' : 'err');
    return res;
  };

  const handleSaveGuildSettings = async (
    patch: Partial<
      Pick<
        GuildRecord,
        'name' | 'discordGuildId' | 'prefix' | 'language' | 'modLogChannel' | 'welcomeChannel' | 'isPublicLeaderboard'
      >
    >
  ) => {
    if (!selectedGuildId) return;
    setSaving(true);
    try {
      await apiRequest(`/api/guilds/${selectedGuildId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, auditNote: 'Servereinstellungen aktualisiert.' }),
      });
      await loadGuildSnapshot(selectedGuildId);
      notify('Servereinstellungen gespeichert.');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', 'err');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerAutomodTest = async () => {
    if (!selectedGuildId) return;
    try {
      await apiRequest(`/api/guilds/${selectedGuildId}/logs/test-automod`, { method: 'POST' });
      await loadGuildSnapshot(selectedGuildId);
      notify('Auto-Mod event logged and dispatched to Mod-Log.');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Test failed.', 'err');
    }
  };

  const handleSidebarClick = (item: SidebarEntry) => {
    setActiveNav(item.nav);
    if (item.subTab) {
      setModuleSubTab(item.subTab);
    }
    setMobileMenuOpen(false);
  };

  const isSidebarItemActive = (item: SidebarEntry): boolean => {
    if (item.nav !== activeNav) return false;
    if (item.nav === 'modules' && item.subTab) {
      if (item.key === 'plugins') {
        return !['overview', 'settings', 'personalizer'].includes(moduleSubTab);
      }
      return moduleSubTab === item.subTab;
    }
    return true;
  };

  const newServerModalEl = showNewServerModal && (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <form onSubmit={handleCreateGuild} className="w-full max-w-md t-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold">Discord-Server verbinden</h3>
          <button
            type="button"
            onClick={() => setShowNewServerModal(false)}
            className="t-muted hover:text-[var(--t-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div>
          <label className="block text-xs font-medium t-muted mb-1">Server Name</label>
          <input
            type="text"
            required
            value={newServerName}
            onChange={(e) => setNewServerName(e.target.value)}
            placeholder="Server Name"
            className="w-full px-3 py-2 text-sm t-input"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium t-muted mb-1">{ui.botLanguage}</label>
            <select
              value={newServerLanguage}
              onChange={(e) => setNewServerLanguage(e.target.value as LangCode)}
              className="w-full px-3 py-2 text-sm t-input"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.code.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium t-muted mb-1">
              Discord Guild ID (optional)
            </label>
            <input
              type="text"
              value={newServerDiscordId}
              onChange={(e) => setNewServerDiscordId(e.target.value)}
              placeholder="18-digit Guild ID"
              className="w-full px-3 py-2 text-sm font-mono t-input"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setShowNewServerModal(false)}
            style={{ borderRadius: activeTheme.radiusSm }}
            className="px-4 py-2 text-xs border border-[var(--t-border)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold t-accent-btn cursor-pointer"
          >
            {saving ? ui.saving : 'Server erstellen'}
          </button>
        </div>
      </form>
    </div>
  );

  if (!authInitialized) {
    return (
      <div className="min-h-screen t-canvas flex items-center justify-center">
        <p className="text-xs font-mono t-muted">MeeTwo wird geladen…</p>
      </div>
    );
  }

  // Stage 1: Public 1:1 Discord Bot Platform Landing Page
  if (!currentUser) {
    return (
      <PlatformLanding
        ui={ui}
        uiLang={uiLang}
        onChangeLang={setUiLang}
        activeTheme={activeTheme}
        onSelectTheme={handleSelectTheme}
        botInviteUrl={publicBotInviteUrl}
        onGoogleLogin={handleGoogleLogin}
        onDiscordLogin={handleDiscordLogin}
        authError={authError}
        authLoading={authLoading}
        pendingTwoFactorUser={pendingTwoFactorUser}
        onVerifyTwoFactor={handleVerifyTwoFactor}
        onCancelTwoFactor={handleSignOut}
      />
    );
  }

  // Stage 2: Iconic Discord Bot "Select a Server" Grid
  if (showServerPicker) {
    return (
      <>
        <ServerSelectorView
          ui={ui}
          uiLang={uiLang}
          onChangeLang={setUiLang}
          activeTheme={activeTheme}
          onOpenThemeStudio={() => setShowThemeModal(true)}
          currentUser={currentUser}
          guilds={guildsList}
          botInviteUrl={snapshot?.runtime.botInviteUrl ?? publicBotInviteUrl}
          onSelectGuild={handleSelectGuild}
          onOpenNewServer={() => {
            setNewServerLanguage(uiLang);
            setShowNewServerModal(true);
          }}
          onOpenPublicDirectory={() => {
            setShowServerPicker(false);
            setActiveNav('directory');
          }}
          onSignOut={handleSignOut}
        />
        {showThemeModal && (
          <ThemeStudioView
            activeTheme={activeTheme}
            onSelectTheme={handleSelectTheme}
            isModal
            onClose={() => setShowThemeModal(false)}
          />
        )}
        {newServerModalEl}
      </>
    );
  }

  const allEntries = sidebarGroups.flatMap((g) => g.items);
  const currentTitle =
    allEntries.find((item) => isSidebarItemActive(item))?.label ?? 'Plugin-Übersicht';

  // Stage 3: Full 1:1 Discord Bot Plugin Dashboard
  return (
    <div className="min-h-screen t-canvas flex">
      {/* Left Categorized Discord Bot Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between t-sidebar border-r p-4 overflow-y-auto max-h-screen sticky top-0">
        <div className="space-y-5">
          {/* Brand + Back to All Servers */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {!brandImgErr ? (
                <img
                  src={THEME_IMAGES.mascot}
                  alt="MeeTwo"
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
              <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
                MeeTwo
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowServerPicker(true)}
              title="Alle Server anzeigen"
              className="text-xs t-muted hover:text-[var(--t-text)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Server</span>
            </button>
          </div>

          {/* Guild Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium t-muted">{ui.discordServers}</span>
              <button
                type="button"
                onClick={() => {
                  setNewServerLanguage(uiLang);
                  setShowNewServerModal(true);
                }}
                className="text-[11px] font-medium text-[var(--t-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{ui.newServer}</span>
              </button>
            </div>
            <select
              value={selectedGuildId ?? ''}
              onChange={(e) => handleSelectGuild(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-xs font-medium t-input"
            >
              {guildsList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.language.toUpperCase()})
                </option>
              ))}
            </select>
            {snapshot?.runtime.botInviteUrl ? (
              <a
                href={snapshot.runtime.botInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] text-[var(--t-accent)] hover:bg-[var(--t-accent-soft)] transition-colors"
                style={{ borderRadius: activeTheme.radiusSm }}
              >
                <ExternalLink className="w-3 h-3" />
                <span>{ui.inviteBot}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveNav('security');
                  notify('Set DISCORD_CLIENT_ID in Secrets to activate the 1-click Bot Invite URL.');
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] t-muted hover:text-[var(--t-text)] hover:bg-[var(--t-surface-alt)] transition-colors cursor-pointer"
                style={{ borderRadius: activeTheme.radiusSm }}
              >
                <ExternalLink className="w-3 h-3" />
                <span>{ui.inviteBot}</span>
              </button>
            )}
          </div>

          {/* Categorized Plugin Navigation (1:1 Discord Bot Platform Structure) */}
          <nav className="space-y-4">
            {sidebarGroups.map((group) => (
              <div key={group.group} className="space-y-1">
                <p className="px-2 text-[11px] font-semibold t-muted">{group.group}</p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isSidebarItemActive(item);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSidebarClick(item)}
                      style={{ borderRadius: activeTheme.radiusSm }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                          : 't-muted hover:bg-[var(--t-surface-alt)] hover:text-[var(--t-text)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="pt-4 mt-4 border-t border-[var(--t-border)] space-y-2.5">
          <div className="px-1">
            <p className="text-xs font-semibold truncate">{currentUser.displayName}</p>
            <p className="text-[11px] t-muted truncate">
              {snapshot?.currentGuildRole ?? currentUser.systemRole} ·{' '}
              {currentUser.totpEnabled ? '2FA ON' : '2FA Optional'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            style={{ borderRadius: activeTheme.radiusSm }}
            className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium t-muted hover:text-[var(--t-text)] hover:bg-[var(--t-surface-alt)] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{ui.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] t-sidebar p-5 flex flex-col justify-between h-full border-r overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold">MeeTwo</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 t-muted cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowServerPicker(true);
                }}
                style={{ borderRadius: activeTheme.radiusSm }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-[var(--t-border)] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Alle Server anzeigen</span>
              </button>
              <nav className="space-y-4">
                {sidebarGroups.map((group) => (
                  <div key={group.group} className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold t-muted">{group.group}</p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isSidebarItemActive(item);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSidebarClick(item)}
                          style={{ borderRadius: activeTheme.radiusSm }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium cursor-pointer ${
                            active
                              ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                              : 't-muted'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              style={{ borderRadius: activeTheme.radiusSm }}
              className="w-full mt-4 flex items-center gap-2 px-3 py-2 text-xs font-medium border border-[var(--t-border)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{ui.signOut}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-14 shrink-0 t-sidebar border-b px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 t-muted hover:text-[var(--t-text)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => setShowServerPicker(true)}
                className="t-muted hover:text-[var(--t-text)] truncate max-w-[140px] sm:max-w-xs cursor-pointer"
              >
                {snapshot?.guild.name || 'Server'}
              </button>
              <span className="t-muted" aria-hidden="true">/</span>
              <span className="font-display font-semibold truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={uiLang}
              onChange={(e) => setUiLang(e.target.value as LangCode)}
              aria-label={ui.uiLanguage}
              className="px-2.5 py-1.5 text-xs font-medium t-input cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              style={{ borderRadius: activeTheme.radiusSm }}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] bg-[var(--t-surface-alt)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap cursor-pointer"
              aria-label="15 Themes öffnen"
            >
              <span
                className="w-2.5 h-2.5 block shrink-0"
                style={{
                  backgroundColor: activeTheme.colors.accent,
                  borderRadius: activeTheme.radius === '0px' ? '0px' : '9999px',
                }}
              />
              <span className="hidden sm:inline">{activeTheme.name}</span>
              <Palette className="w-3.5 h-3.5 t-muted sm:hidden" />
            </button>

            <button
              type="button"
              onClick={() => setActiveNav('commands')}
              className="px-3.5 py-2 text-xs font-semibold t-accent-btn whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ui.runCommand}
            </button>
          </div>
        </header>

        {/* Feedback Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md t-surface px-4 py-3 flex items-center gap-2.5 text-xs">
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeNav === 'themes' ? (
            <ThemeStudioView activeTheme={activeTheme} onSelectTheme={handleSelectTheme} />
          ) : activeNav === 'directory' ? (
            <PublicDirectoryView ui={ui} uiLang={uiLang} />
          ) : loadingWorkspace || !snapshot ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 t-surface animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {activeNav === 'modules' && (
                <PluginWorkspace
                  snapshot={snapshot}
                  activePluginTab={moduleSubTab}
                  onSelectPluginTab={setModuleSubTab}
                  discordResources={discordResources}
                  warnings={warnings}
                  onRefreshResources={async () => {
                    if (!selectedGuildId) return;
                    const res = await apiRequest<DiscordLiveResources>(
                      `/api/guilds/${selectedGuildId}/discord-resources`
                    );
                    setDiscordResources(res);
                    notify(
                      res.connected
                        ? `Live von Discord geladen (${res.channels.length} Kanäle, ${res.roles.length} Rollen).`
                        : 'Lokale Server-Kanäle & Rollen aktualisiert.'
                    );
                  }}
                  onSavePlugin={handleSavePluginConfig}
                  onTestPlugin={handleTestPluginAction}
                  onSaveGuildSettings={handleSaveGuildSettings}
                  onOpenCommands={() => setActiveNav('commands')}
                  onOpenGenerator={() => setActiveNav('generator')}
                  saving={saving}
                />
              )}

              {activeNav === 'commands' && (
                <CommandsAndConsole
                  snapshot={snapshot}
                  onCreateCommand={async (payload) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/commands`, {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify(`Command /${payload.name} created.`);
                  }}
                  onUpdateCommand={async (cmdId, patch: Partial<GuildCommandRecord>) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/commands/${cmdId}`, {
                      method: 'PATCH',
                      body: JSON.stringify(patch),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Command updated.');
                  }}
                  onDeleteCommand={async (cmdId) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/commands/${cmdId}`, {
                      method: 'DELETE',
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Command removed.');
                  }}
                  onExecuteCommand={async (rawCommand) => {
                    const res = await apiRequest<{
                      ok: boolean;
                      reply: string;
                      modLogPosted: boolean;
                      embed?: {
                        title: string;
                        description: string;
                        color: string;
                        channel: string;
                        fields: Array<{ name: string; value: string }>;
                      };
                    }>(`/api/guilds/${snapshot.guild.id}/commands/execute`, {
                      method: 'POST',
                      body: JSON.stringify({ command: rawCommand }),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    return res;
                  }}
                />
              )}

              {activeNav === 'generator' && (
                <ServerGeneratorView
                  snapshot={snapshot}
                  onApplyBlueprint={async (payload) => {
                    const res = await apiRequest<{
                      ok: boolean;
                      discordSync: {
                        syncedToDiscord: boolean;
                        createdRoles: number;
                        createdChannels: number;
                      };
                    }>(`/api/guilds/${snapshot.guild.id}/generator/apply`, {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    await loadWorkspace(snapshot.guild.id, true);
                    notify('Server blueprint generated successfully.');
                    return res.discordSync;
                  }}
                />
              )}

              {activeNav === 'security' && (
                <RbacAndSecurityView
                  ui={ui}
                  snapshot={snapshot}
                  currentUser={currentUser}
                  onCreateRole={async (payload) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/roles`, {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify(`Role "${payload.name}" created.`);
                  }}
                  onUpdateRole={async (roleId, patch: Partial<GuildRoleRecord>) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/roles/${roleId}`, {
                      method: 'PATCH',
                      body: JSON.stringify(patch),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Role permissions saved.');
                  }}
                  onDeleteRole={async (roleId) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/roles/${roleId}`, {
                      method: 'DELETE',
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Role deleted.');
                  }}
                  onAddMembership={async (email, role) => {
                    await apiRequest(`/api/guilds/${snapshot.guild.id}/memberships`, {
                      method: 'POST',
                      body: JSON.stringify({ email, role }),
                    });
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify(`Added ${email} as ${role}.`);
                  }}
                  onRemoveMembership={async (membershipId) => {
                    await apiRequest(
                      `/api/guilds/${snapshot.guild.id}/memberships/${membershipId}`,
                      { method: 'DELETE' }
                    );
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Team member removed.');
                  }}
                  onStartTwoFactorSetup={async () => {
                    return apiRequest<{ secret: string; qrDataUrl: string }>('/api/2fa/setup', {
                      method: 'POST',
                    });
                  }}
                  onEnableTwoFactor={async (code) => {
                    const res = await apiRequest<{ ok: boolean; totpToken: string }>('/api/2fa/enable', {
                      method: 'POST',
                      body: JSON.stringify({ code }),
                    });
                    setApiTokens({ totpToken: res.totpToken });
                    const me = await apiRequest<{ user: AuthUserProfile }>('/api/auth/me');
                    setCurrentUser(me.user);
                    await loadGuildSnapshot(snapshot.guild.id);
                  }}
                  onDisableTwoFactor={async (code) => {
                    await apiRequest('/api/2fa/disable', {
                      method: 'POST',
                      body: JSON.stringify({ code }),
                    });
                    setApiTokens({ totpToken: null });
                    const me = await apiRequest<{ user: AuthUserProfile }>('/api/auth/me');
                    setCurrentUser(me.user);
                    await loadGuildSnapshot(snapshot.guild.id);
                  }}
                />
              )}

              {activeNav === 'logs' && (
                <AuditLogsView
                  snapshot={snapshot}
                  liveConnected={liveConnected}
                  onRefreshLogs={async () => {
                    await loadGuildSnapshot(snapshot.guild.id);
                    notify('Audit logs refreshed.');
                  }}
                  onTriggerAutomodTest={handleTriggerAutomodTest}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Quick Theme Studio Modal */}
      {showThemeModal && (
        <ThemeStudioView
          activeTheme={activeTheme}
          onSelectTheme={handleSelectTheme}
          isModal
          onClose={() => setShowThemeModal(false)}
        />
      )}

      {newServerModalEl}
    </div>
  );
}
