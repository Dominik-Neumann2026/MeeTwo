import React, { useState } from 'react';
import {
  ShieldAlert,
  Sparkles,
  Trophy,
  Bell,
  Ticket,
  Coins,
  Gift,
  Sliders,
  Plus,
  Trash2,
  Save,
  Play,
  Send,
  Check,
  Radio,
  Music,
  Wallet,
  Bot,
  Globe,
  ExternalLink,
  Workflow,
  SkipForward,
  Palette,
  ArrowUpRight,
} from 'lucide-react';
import { LANGUAGES, type UiStrings } from '../i18n/translations';
import type { AppTheme } from '../themes/themes';
import type {
  GuildModulesConfig,
  GuildRecord,
  GuildSnapshotResponse,
  SupportedLanguage,
} from '../types/meetwo';

interface OverviewAndModulesProps {
  ui: UiStrings;
  activeTheme: AppTheme;
  onOpenThemeStudio: () => void;
  snapshot: GuildSnapshotResponse;
  activeSubTab: ModuleSubTab;
  onSelectSubTab: (tab: ModuleSubTab) => void;
  onSaveModules: (
    nextConfig: GuildModulesConfig,
    auditNote: string,
    guildPatch?: Partial<
      Pick<
        GuildRecord,
        'prefix' | 'modLogChannel' | 'welcomeChannel' | 'name' | 'discordGuildId' | 'language' | 'isPublicLeaderboard'
      >
    >
  ) => Promise<void>;
  onTriggerAutomodTest: () => Promise<void>;
  onOpenCommandConsole: () => void;
  onOpenGenerator: () => void;
  saving: boolean;
}

export type ModuleSubTab =
  | 'overview'
  | 'automod'
  | 'welcome'
  | 'leveling'
  | 'reactionRoles'
  | 'socialAlerts'
  | 'ticketing'
  | 'economy'
  | 'music'
  | 'web3'
  | 'personalizer'
  | 'utilities';

const RANK_BANNER = '/src/assets/images/meetwo_rank_banner_1796154311938.jpg';
const WELCOME_BANNER = '/src/assets/images/meetwo_welcome_card_1796154311116.jpg';
const MASCOT_AVATAR = '/src/assets/images/meetwo_mascot_avatar_1796154309157.jpg';

type SocialPlatform = GuildModulesConfig['socialAlerts']['feeds'][number]['platform'];
type AutomationTrigger = GuildModulesConfig['automod']['automations'][number]['trigger'];
type AutomationAction = GuildModulesConfig['automod']['automations'][number]['action'];

export const OverviewAndModules: React.FC<OverviewAndModulesProps> = ({
  ui,
  activeTheme,
  onOpenThemeStudio,
  snapshot,
  activeSubTab,
  onSelectSubTab,
  onSaveModules,
  onTriggerAutomodTest,
  onOpenCommandConsole,
  onOpenGenerator,
  saving,
}) => {
  const { guild, commands, roles, channels, logs, members, runtime } = snapshot;
  const [draft, setDraft] = useState<GuildModulesConfig>(guild.modulesConfig);
  const [prefix, setPrefix] = useState(guild.prefix);
  const [modLogChannel, setModLogChannel] = useState(guild.modLogChannel);
  const [discordGuildId, setDiscordGuildId] = useState(guild.discordGuildId);
  const [botLanguage, setBotLanguage] = useState<SupportedLanguage>(
    (guild.language as SupportedLanguage) || 'de'
  );
  const [isPublicLeaderboard, setIsPublicLeaderboard] = useState<boolean>(
    guild.isPublicLeaderboard
  );

  React.useEffect(() => {
    setDraft(guild.modulesConfig);
    setPrefix(guild.prefix);
    setModLogChannel(guild.modLogChannel);
    setDiscordGuildId(guild.discordGuildId);
    setBotLanguage((guild.language as SupportedLanguage) || 'de');
    setIsPublicLeaderboard(guild.isPublicLeaderboard);
  }, [
    guild.id,
    guild.modulesConfig,
    guild.prefix,
    guild.modLogChannel,
    guild.discordGuildId,
    guild.language,
    guild.isPublicLeaderboard,
  ]);

  const subTabs: Array<{ id: ModuleSubTab; label: string }> = [
    { id: 'overview', label: ui.subOverview },
    { id: 'automod', label: ui.subAutomod },
    { id: 'welcome', label: ui.subWelcome },
    { id: 'leveling', label: ui.subLeveling },
    { id: 'reactionRoles', label: ui.subReactionRoles },
    { id: 'socialAlerts', label: ui.subSocialAlerts },
    { id: 'ticketing', label: ui.subTicketing },
    { id: 'economy', label: ui.subEconomy },
    { id: 'music', label: ui.subMusic },
    { id: 'web3', label: ui.subWeb3 },
    { id: 'personalizer', label: ui.subPersonalizer },
    { id: 'utilities', label: ui.subUtilities },
  ];

  // Local inputs
  const [newBadWord, setNewBadWord] = useState('');
  const [newAutoName, setNewAutoName] = useState('');
  const [newAutoTrigger, setNewAutoTrigger] = useState<AutomationTrigger>('member_join');
  const [newAutoCondition, setNewAutoCondition] = useState('');
  const [newAutoAction, setNewAutoAction] = useState<AutomationAction>('assign_role');
  const [newAutoActionValue, setNewAutoActionValue] = useState('');

  const [newRewardLevel, setNewRewardLevel] = useState('5');
  const [newRewardRole, setNewRewardRole] = useState('');
  const [newNoXpChannel, setNewNoXpChannel] = useState('');

  const [newFeedPlatform, setNewFeedPlatform] = useState<SocialPlatform>('twitch');
  const [newFeedHandle, setNewFeedHandle] = useState('');
  const [newFeedChannel, setNewFeedChannel] = useState('#stream-alerts');

  const [newRrTitle, setNewRrTitle] = useState('');
  const [newRrEmoji, setNewRrEmoji] = useState('⭐');
  const [newRrRole, setNewRrRole] = useState('');

  const [newShopName, setNewShopName] = useState('');
  const [newShopPrice, setNewShopPrice] = useState('500');
  const [newShopRole, setNewShopRole] = useState('');
  const [newGiveawayPrize, setNewGiveawayPrize] = useState('');

  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');

  const [newCryptoSymbol, setNewCryptoSymbol] = useState('');
  const [newCryptoChannel, setNewCryptoChannel] = useState('');
  const [newNftCollection, setNewNftCollection] = useState('');
  const [newNftChain, setNewNftChain] = useState<'ETH' | 'SOL' | 'MATIC'>('ETH');
  const [newGateSymbol, setNewGateSymbol] = useState('');
  const [newGateAmount, setNewGateAmount] = useState('1');
  const [newGateRole, setNewGateRole] = useState('');

  const [newEmbedTitle, setNewEmbedTitle] = useState('');
  const [newEmbedDesc, setNewEmbedDesc] = useState('');
  const [newEmbedChannel, setNewEmbedChannel] = useState('#ankündigungen');
  const [newEmbedColor, setNewEmbedColor] = useState('#5865F2');
  const [newTimerMsg, setNewTimerMsg] = useState('');
  const [newTimerMinutes, setNewTimerMinutes] = useState('120');

  const [welcomeImgErr, setWelcomeImgErr] = useState(false);
  const [rankImgErr, setRankImgErr] = useState(false);
  const [avatarImgErr, setAvatarImgErr] = useState(false);
  const [heroBannerErr, setHeroBannerErr] = useState(false);
  const [secondaryBannerErr, setSecondaryBannerErr] = useState(false);

  // Count active plugins across all 22 modules
  const activePluginCount = [
    draft.automod.enabled,
    draft.automod.automations.some((a) => a.enabled),
    commands.some((c) => c.category === 'moderation' && c.enabled),
    commands.some((c) => c.isCustom && c.enabled),
    draft.welcome.enabled,
    draft.welcome.goodbyeEnabled,
    draft.leveling.enabled,
    draft.leveling.voiceXpEnabled,
    draft.reactionRoles.enabled,
    draft.socialAlerts.enabled,
    draft.ticketing.enabled,
    draft.economy.enabled,
    draft.giveaways.enabled,
    draft.music.enabled,
    draft.web3.enabled,
    Boolean(draft.personalizer.botNickname),
    draft.utilities.starboardEnabled,
    draft.utilities.tempVoiceEnabled,
    draft.utilities.birthdaysEnabled,
    draft.utilities.inviteTrackerEnabled,
    draft.utilities.statCountersEnabled,
    draft.utilities.pollsEnabled && draft.utilities.searchAnythingEnabled,
  ].filter(Boolean).length;

  const totalCommandRuns = commands.reduce((acc, c) => acc + c.usageCount, 0);

  const handleQuickToggle = async (
    key:
      | 'automod'
      | 'welcome'
      | 'leveling'
      | 'reactionRoles'
      | 'socialAlerts'
      | 'ticketing'
      | 'economy'
      | 'giveaways'
      | 'music'
      | 'web3',
    label: string
  ) => {
    const next: GuildModulesConfig = {
      ...draft,
      [key]: { ...draft[key], enabled: !draft[key].enabled },
    };
    setDraft(next);
    await onSaveModules(
      next,
      `Plugin "${label}" ${next[key].enabled ? 'enabled' : 'disabled'}.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1 p-1 bg-[var(--t-surface)] border border-[var(--t-border)] rounded-[var(--t-radius-sm)] overflow-x-auto">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectSubTab(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-[var(--t-radius-sm)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === tab.id
                ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                : 't-muted hover:text-[var(--t-text)] hover:bg-[var(--t-surface-alt)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="space-y-8">
          {/* Cinematic Architectural Hero Banner */}
          <div
            className="relative overflow-hidden border border-[var(--t-border)] min-h-[240px] sm:min-h-[270px] flex flex-col justify-between p-6 sm:p-8"
            style={{ borderRadius: activeTheme.radius }}
          >
            {!heroBannerErr ? (
              <img
                key={activeTheme.id}
                src={activeTheme.heroImage}
                alt={`${guild.name} — ${activeTheme.name}`}
                referrerPolicy="no-referrer"
                onError={() => setHeroBannerErr(true)}
                style={{
                  filter: activeTheme.heroFilter,
                  objectPosition: activeTheme.heroPosition,
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(135deg, ${activeTheme.colors.bg}, ${activeTheme.colors.accent})`,
                }}
              />
            )}
            <div
              className="absolute inset-0"
              style={{ background: activeTheme.colors.scrim }}
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-white/80">
                <span>{activeTheme.name}</span>
                <span aria-hidden="true">·</span>
                <span>{ui.shardLabel} #{guild.shardId}</span>
                <span aria-hidden="true">·</span>
                <span>{guild.language.toUpperCase()}</span>
              </div>
              <button
                type="button"
                onClick={onOpenThemeStudio}
                style={{ borderRadius: activeTheme.radiusSm }}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-black/45 hover:bg-black/65 border border-white/20 backdrop-blur-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" style={{ color: activeTheme.colors.accent }} />
                <span>15 Themen wechseln</span>
              </button>
            </div>

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 pt-10">
              <div className="max-w-2xl">
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                  {guild.name}
                </h1>
                <p className="text-sm text-white/80 mt-2 leading-relaxed">
                  {activePluginCount} / 22 Module aktiv · {roles.length} Rollen · {channels.length} Kanäle · Alle Funktionen kostenlos freigeschaltet.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCommandConsole}
                  style={{ borderRadius: activeTheme.radiusSm }}
                  className="px-4 py-2 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  {ui.navCommands}
                </button>
                <button
                  type="button"
                  onClick={onOpenGenerator}
                  className="px-4 py-2 text-xs font-semibold t-accent-btn whitespace-nowrap cursor-pointer"
                >
                  {ui.navGenerator}
                </button>
              </div>
            </div>
          </div>

          {/* 4-column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: ui.activePlugins,
                value: `${activePluginCount} / 22`,
                sub: ui.allPremiumFree,
              },
              {
                label: ui.executedCommands,
                value: totalCommandRuns.toLocaleString(),
                sub: `${commands.filter((c) => c.enabled).length} / ${commands.length} Slash & Prefix`,
              },
              {
                label: ui.rolesChannels,
                value: `${roles.length} / ${channels.length}`,
                sub: `${guild.memberCount.toLocaleString()} ${ui.membersLabel} · ${ui.shardLabel} #${guild.shardId}`,
              },
              {
                label: ui.loggedEvents,
                value: logs.length.toLocaleString(),
                sub: `${guild.modLogChannel} · ${guild.language.toUpperCase()}`,
              },
            ].map((stat) => (
              <div key={stat.label} className="t-surface p-5">
                <p className="text-xs t-muted mb-1.5">{stat.label}</p>
                <p className="font-display text-2xl font-bold tabular-nums">{stat.value}</p>
                <p className="text-xs t-muted mt-1 truncate">{stat.sub}</p>
              </div>
            ))}
          </div>

          {/* 3-Card Photographic Feature Showcase */}
          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                title: '15 Themen & Design Studio',
                desc: 'Wechsle zwischen 15 komplett unterschiedlichen Farb-, Schrift- und Fotowelten.',
                meta: `${activeTheme.name} · ${activeTheme.fontLabel}`,
                img: activeTheme.secondaryImage,
                filter: activeTheme.heroFilter,
                failed: secondaryBannerErr,
                onErr: () => setSecondaryBannerErr(true),
                onClick: onOpenThemeStudio,
              },
              {
                title: 'Willkommens-Karten & Auto-Role',
                desc: 'Gestalte individuelle Willkommens-Banner und automatische Begrüßungs-DMs.',
                meta: `${draft.welcome.channelName} · @${draft.welcome.autoRoleName}`,
                img: WELCOME_BANNER,
                filter: 'contrast(1.03)',
                failed: welcomeImgErr,
                onErr: () => setWelcomeImgErr(true),
                onClick: () => onSelectSubTab('welcome'),
              },
              {
                title: 'Rank-Karten & XP-Rangliste',
                desc: 'Konfiguriere Chat- & Voice-XP, Rollen-Belohnungen und öffentliche Leaderboards.',
                meta: `${draft.leveling.xpRate}x XP · ${draft.leveling.roleRewards.length} Belohnungen`,
                img: RANK_BANNER,
                filter: 'contrast(1.03)',
                failed: rankImgErr,
                onErr: () => setRankImgErr(true),
                onClick: () => onSelectSubTab('leveling'),
              },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={card.onClick}
                className="group t-surface overflow-hidden text-left flex flex-col transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="relative h-36 w-full overflow-hidden">
                  {!card.failed ? (
                    <img
                      src={card.img}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      onError={card.onErr}
                      style={{ filter: card.filter }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{
                        background: `linear-gradient(135deg, ${activeTheme.colors.surfaceAlt}, ${activeTheme.colors.accent})`,
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-white">
                    <span className="font-display text-sm font-bold truncate">{card.title}</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <p className="text-xs t-muted leading-relaxed">{card.desc}</p>
                  <p className="text-[11px] font-medium text-[var(--t-accent)] truncate">
                    {card.meta}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {/* Core Bot Settings + Per-Server Language + Public Leaderboard + Bot Invite */}
          <div className="t-surface p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold">
                  Server &amp; Bot Core Configuration
                </h2>
                <p className="text-xs text-[var(--t-muted)] mt-0.5">
                  {ui.multiTenantReady} · {ui.shardLabel} #{guild.shardId} · 8 Bot Languages
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {runtime.botInviteUrl && (
                  <a
                    href={runtime.botInviteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-indigo-500/40 text-[var(--t-accent)] hover:bg-indigo-500/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{ui.inviteBot}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onOpenCommandConsole}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {ui.navCommands}
                </button>
                <button
                  type="button"
                  onClick={onOpenGenerator}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg t-accent-btn transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {ui.navGenerator}
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Discord Guild ID
                </label>
                <input
                  type="text"
                  value={discordGuildId}
                  onChange={(e) => setDiscordGuildId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono t-input focus:outline-none focus:ring-2 focus:ring-[var(--t-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  {ui.botLanguage}
                </label>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={botLanguage}
                    onChange={(e) => setBotLanguage(e.target.value as SupportedLanguage)}
                    className="w-full pl-8 pr-3 py-2 text-sm t-input focus:outline-none focus:ring-2 focus:ring-[var(--t-accent)]"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.native} ({l.code.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Prefix (in addition to /)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono t-input focus:outline-none focus:ring-2 focus:ring-[var(--t-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Mod-Log Channel
                </label>
                <input
                  type="text"
                  value={modLogChannel}
                  onChange={(e) => setModLogChannel(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono t-input focus:outline-none focus:ring-2 focus:ring-[var(--t-accent)]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[var(--t-border)]">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublicLeaderboard}
                  onChange={(e) => setIsPublicLeaderboard(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--t-accent)]"
                />
                <div>
                  <p className="text-xs font-semibold">{ui.publicLeaderboard}</p>
                  <p className="text-xs text-[var(--t-muted)]">
                    {ui.publicLeaderboardDesc}
                  </p>
                </div>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  onSaveModules(
                    draft,
                    `Core settings saved (Lang: ${botLanguage.toUpperCase()}, Prefix: ${prefix}, Mod-Log: ${modLogChannel}).`,
                    {
                      prefix,
                      modLogChannel,
                      discordGuildId,
                      language: botLanguage,
                      isPublicLeaderboard,
                    }
                  )
                }
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn disabled:opacity-60 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? ui.saving : ui.saveSettings}</span>
              </button>
            </div>
          </div>

          {/* All 22 Plugins Grid (12 Interactive Module Cards) */}
          <div>
            <div className="flex items-baseline justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  MeeTwo Module Suite — {ui.allPremiumFree}
                </h2>
                <p className="text-xs text-[var(--t-muted)] mt-0.5">
                  All 22 modules unlocked globally for unlimited Discord servers.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  key: 'automod' as const,
                  tab: 'automod' as ModuleSubTab,
                  title: 'Auto-Mod & Automations',
                  desc: 'Anti-Spam, Bad Words, Invites, Caps, Emoji/Spoiler filters & Bot Maker IF-THEN rules.',
                  meta: `${draft.automod.badWordsList.length} words · ${draft.automod.automations.length} automations`,
                  enabled: draft.automod.enabled,
                  icon: ShieldAlert,
                },
                {
                  key: 'welcome' as const,
                  tab: 'welcome' as ModuleSubTab,
                  title: 'Welcome, Goodbye & Auto-Role',
                  desc: 'Custom Welcome Cards, automatic join roles, welcome DMs & leave announcements.',
                  meta: `${draft.welcome.channelName} · @${draft.welcome.autoRoleName}`,
                  enabled: draft.welcome.enabled,
                  icon: Sparkles,
                },
                {
                  key: 'leveling' as const,
                  tab: 'leveling' as ModuleSubTab,
                  title: 'Leveling, Voice XP & Rank Cards',
                  desc: 'Chat + Voice XP multipliers, No-XP channels, role rewards & public XP leaderboards.',
                  meta: `${draft.leveling.xpRate}x XP · ${draft.leveling.roleRewards.length} rewards`,
                  enabled: draft.leveling.enabled,
                  icon: Trophy,
                },
                {
                  key: 'reactionRoles' as const,
                  tab: 'reactionRoles' as ModuleSubTab,
                  title: 'Reaction Roles & Menus',
                  desc: 'Self-assignable Discord roles via emoji reactions, unique menus or verification panels.',
                  meta: `${draft.reactionRoles.menus.length} active menus`,
                  enabled: draft.reactionRoles.enabled,
                  icon: Sliders,
                },
                {
                  key: 'socialAlerts' as const,
                  tab: 'socialAlerts' as ModuleSubTab,
                  title: 'Social Alerts (10 Platforms)',
                  desc: 'Unlimited feeds for Twitch, YouTube, Kick, X, TikTok, Instagram, Reddit, Bluesky, Podcast & RSS.',
                  meta: `${draft.socialAlerts.feeds.length} connected feeds`,
                  enabled: draft.socialAlerts.enabled,
                  icon: Bell,
                },
                {
                  key: 'ticketing' as const,
                  tab: 'ticketing' as ModuleSubTab,
                  title: 'Support Ticketing System',
                  desc: 'Private ticket channels, staff assignment, status tracking & automatic transcripts.',
                  meta: `${draft.ticketing.openTickets.filter((t) => t.status !== 'closed').length} open tickets`,
                  enabled: draft.ticketing.enabled,
                  icon: Ticket,
                },
                {
                  key: 'economy' as const,
                  tab: 'economy' as ModuleSubTab,
                  title: 'Economy, /work & Server Shop',
                  desc: 'Virtual currency, /daily, /work, /balance, optional /rob & custom role shop.',
                  meta: `${draft.economy.currencyName} · ${draft.economy.shopItems.length} shop items`,
                  enabled: draft.economy.enabled,
                  icon: Coins,
                },
                {
                  key: 'giveaways' as const,
                  tab: 'economy' as ModuleSubTab,
                  title: 'Giveaways & Raffles',
                  desc: 'Automated timed giveaways with multi-winner draws & instant winner selection.',
                  meta: `${draft.giveaways.activeGiveaways.length} giveaways`,
                  enabled: draft.giveaways.enabled,
                  icon: Gift,
                },
                {
                  key: 'music' as const,
                  tab: 'music' as ModuleSubTab,
                  title: 'Music & 24/7 Audio Queue',
                  desc: 'High-quality voice playback, /play, /skip, DJ roles, 24/7 mode & queue manager.',
                  meta: `${draft.music.queue.length} queued · ${draft.music.defaultVolume}% vol`,
                  enabled: draft.music.enabled,
                  icon: Music,
                },
                {
                  key: 'web3' as const,
                  tab: 'web3' as ModuleSubTab,
                  title: 'Web3, Crypto & NFT Tools',
                  desc: 'Live crypto price channels, NFT floor/sales alerts & Token-Gated Discord roles.',
                  meta: `${draft.web3.cryptoTickers.length} tickers · ${draft.web3.tokenGates.length} token gates`,
                  enabled: draft.web3.enabled,
                  icon: Wallet,
                },
                {
                  key: null,
                  tab: 'personalizer' as ModuleSubTab,
                  title: 'Bot Personalizer',
                  desc: 'Custom bot nickname, Discord activity presence & server accent color per guild.',
                  meta: `${draft.personalizer.botNickname} · ${draft.personalizer.activityType}`,
                  enabled: true,
                  icon: Bot,
                },
                {
                  key: null,
                  tab: 'utilities' as ModuleSubTab,
                  title: 'Embeds, Search, Starboard & More',
                  desc: 'Embed Builder, /search, Starboard, Temp-Voice, Birthdays, Invite Tracker, Stats, Polls & Timers.',
                  meta: `${draft.utilities.embeds.length} embeds · ${draft.utilities.timers.length} timers`,
                  enabled: draft.utilities.starboardEnabled || draft.utilities.tempVoiceEnabled,
                  icon: Radio,
                },
              ].map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.title}
                    className="t-surface p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-[var(--t-accent)] shrink-0" />
                          <h3 className="font-display text-sm font-semibold truncate">{mod.title}</h3>
                        </div>
                        {mod.key && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={mod.enabled}
                            onClick={() => handleQuickToggle(mod.key, mod.title)}
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                              mod.enabled ? 'bg-[var(--t-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                                mod.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[var(--t-muted)] leading-relaxed">
                        {mod.desc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[var(--t-border)] gap-2">
                      <span className="text-xs text-[var(--t-muted)] truncate">
                        {mod.meta}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectSubTab(mod.tab)}
                        className="text-xs font-semibold text-[var(--t-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Configure
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AUTO-MOD & CUSTOM AUTOMATIONS (BOT MAKER) */}
      {activeSubTab === 'automod' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 t-surface p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold">Auto-Moderation &amp; Filters</h2>
                  <p className="text-xs text-[var(--t-muted)] mt-0.5">
                    Real-time protection against spam, slurs, invites, links, caps, emoji floods &amp; spoilers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onTriggerAutomodTest}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-amber-500" />
                  <span>Test Mod-Log</span>
                </button>
              </div>

              <div className="divide-y divide-[var(--t-border)]">
                {[
                  { key: 'antiSpam' as const, label: 'Anti-Spam & Message Flood', desc: 'Blocks rapid duplicate messages and flood attacks.' },
                  { key: 'badWords' as const, label: 'Bad Words & Scam Filter', desc: 'Deletes prohibited words and phishing phrases automatically.' },
                  { key: 'blockInvites' as const, label: 'Block Discord Invites', desc: 'Removes unauthorized discord.gg server invite links.' },
                  { key: 'blockExternalLinks' as const, label: 'Restrict External URLs', desc: 'Filters unapproved external web links in public channels.' },
                  { key: 'massMentions' as const, label: 'Mass Mentions Guard', desc: `Limits pings to max ${draft.automod.maxMentions} users per message.` },
                  { key: 'antiCaps' as const, label: 'Excessive CAPS Filter', desc: 'Flags messages exceeding 70% uppercase characters.' },
                  { key: 'antiEmojiSpam' as const, label: 'Emoji Spam Filter', desc: 'Removes messages flooded with excessive emojis.' },
                  { key: 'antiSpoilerSpam' as const, label: 'Spoiler Spam Filter', desc: 'Blocks abusive ||spoiler|| wall spam messages.' },
                  { key: 'postToModLog' as const, label: 'Auto-Post to #mod-logs', desc: 'Sends structured moderation embeds directly to the Mod-Log channel.' },
                ].map((rule) => (
                  <label key={rule.key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                    <div>
                      <p className="text-sm font-medium">{rule.label}</p>
                      <p className="text-xs text-[var(--t-muted)]">{rule.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.automod[rule.key]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          automod: { ...draft.automod, [rule.key]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 rounded accent-[var(--t-accent)]"
                    />
                  </label>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                    Default Punishment
                  </label>
                  <select
                    value={draft.automod.punishment}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        automod: {
                          ...draft.automod,
                          punishment: e.target.value as GuildModulesConfig['automod']['punishment'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm t-input"
                  >
                    <option value="warn">Delete + Warn</option>
                    <option value="mute">Delete + Timeout (10 min)</option>
                    <option value="kick">Kick Member</option>
                    <option value="ban">Permanent Ban</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                    Max Mentions / Message
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    value={draft.automod.maxMentions}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        automod: { ...draft.automod, maxMentions: Number(e.target.value) || 5 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onSaveModules(draft, 'Auto-Moderation & Automations saved.')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? ui.saving : ui.saveSettings}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 t-surface p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold">Blocked Words &amp; Phrases</h3>
                <p className="text-xs text-[var(--t-muted)] mt-0.5">
                  Automatically deleted and logged in {guild.modLogChannel}.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBadWord}
                  onChange={(e) => setNewBadWord(e.target.value)}
                  placeholder="Add blocked word…"
                  className="flex-1 px-3 py-2 text-sm t-input"
                />
                <button
                  type="button"
                  onClick={() => {
                    const w = newBadWord.trim().toLowerCase();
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
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
                {draft.automod.badWordsList.map((word) => (
                  <div key={word} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-mono text-xs">{word}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          automod: {
                            ...draft.automod,
                            badWordsList: draft.automod.badWordsList.filter((item) => item !== word),
                          },
                        })
                      }
                      className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Custom Automations (IF-THEN Bot Maker — 100% Free) */}
          <div className="t-surface p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <Workflow className="w-4 h-4 text-[var(--t-accent)]" />
              <div>
                <h3 className="font-display text-base font-semibold">
                  Custom Automations (IF-THEN Bot Maker)
                </h3>
                <p className="text-xs text-[var(--t-muted)]">
                  Trigger custom Discord actions automatically when events happen — unlocked free without limits.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                value={newAutoName}
                onChange={(e) => setNewAutoName(e.target.value)}
                placeholder="Rule Name"
                className="px-3 py-2 text-xs t-input"
              />
              <select
                value={newAutoTrigger}
                onChange={(e) => setNewAutoTrigger(e.target.value as AutomationTrigger)}
                className="px-3 py-2 text-xs t-input"
              >
                <option value="member_join">When: Member Joins</option>
                <option value="boost_added">When: Server Boosted</option>
                <option value="level_reached">When: Level Reached</option>
                <option value="message_contains">When: Message Contains</option>
                <option value="reaction_added">When: Reaction Added</option>
              </select>
              <input
                type="text"
                value={newAutoCondition}
                onChange={(e) => setNewAutoCondition(e.target.value)}
                placeholder="Condition"
                className="px-3 py-2 text-xs t-input"
              />
              <select
                value={newAutoAction}
                onChange={(e) => setNewAutoAction(e.target.value as AutomationAction)}
                className="px-3 py-2 text-xs t-input"
              >
                <option value="assign_role">Action: Assign Role</option>
                <option value="send_message">Action: Send Message</option>
                <option value="send_dm">Action: Send DM</option>
                <option value="post_modlog">Action: Post Mod-Log</option>
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAutoActionValue}
                  onChange={(e) => setNewAutoActionValue(e.target.value)}
                  placeholder="Role or text…"
                  className="flex-1 min-w-0 px-3 py-2 text-xs t-input"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAutoName.trim() || !newAutoActionValue.trim()) return;
                    const next: GuildModulesConfig = {
                      ...draft,
                      automod: {
                        ...draft.automod,
                        automations: [
                          {
                            id: `auto-${Date.now().toString(36)}`,
                            name: newAutoName.trim(),
                            trigger: newAutoTrigger,
                            condition: newAutoCondition.trim() || 'Always',
                            action: newAutoAction,
                            actionValue: newAutoActionValue.trim(),
                            enabled: true,
                          },
                          ...draft.automod.automations,
                        ],
                      },
                    };
                    setDraft(next);
                    setNewAutoName('');
                    setNewAutoCondition('');
                    setNewAutoActionValue('');
                    await onSaveModules(next, `Automation "${newAutoName.trim()}" added.`);
                  }}
                  className="px-3 py-2 text-xs font-semibold rounded-lg t-accent-btn shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.automod.automations.map((rule) => (
                <div key={rule.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{rule.name}</p>
                    <p className="text-xs text-[var(--t-muted)]">
                      IF <span className="font-mono">{rule.trigger}</span> ({rule.condition}) → THEN{' '}
                      <span className="font-mono">{rule.action}</span>: {rule.actionValue}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={async (e) => {
                        const next: GuildModulesConfig = {
                          ...draft,
                          automod: {
                            ...draft.automod,
                            automations: draft.automod.automations.map((a) =>
                              a.id === rule.id ? { ...a, enabled: e.target.checked } : a
                            ),
                          },
                        };
                        setDraft(next);
                        await onSaveModules(next, `Automation "${rule.name}" updated.`);
                      }}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const next: GuildModulesConfig = {
                          ...draft,
                          automod: {
                            ...draft.automod,
                            automations: draft.automod.automations.filter((a) => a.id !== rule.id),
                          },
                        };
                        setDraft(next);
                        await onSaveModules(next, `Automation "${rule.name}" removed.`);
                      }}
                      className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WELCOME & GOODBYE */}
      {activeSubTab === 'welcome' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Welcome, Auto-Role &amp; Goodbye</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Welcome Channel
                </label>
                <input
                  type="text"
                  value={draft.welcome.channelName}
                  onChange={(e) =>
                    setDraft({ ...draft, welcome: { ...draft.welcome, channelName: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-sm font-mono t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Auto-Role on Join
                </label>
                <input
                  type="text"
                  value={draft.welcome.autoRoleName}
                  onChange={(e) =>
                    setDraft({ ...draft, welcome: { ...draft.welcome, autoRoleName: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-sm t-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                Welcome Message ({'{user}'}, {'{server}'}, {'{memberCount}'})
              </label>
              <textarea
                rows={2}
                value={draft.welcome.message}
                onChange={(e) =>
                  setDraft({ ...draft, welcome: { ...draft.welcome, message: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                Direct Message (DM) to New Members
              </label>
              <textarea
                rows={2}
                value={draft.welcome.dmMessage}
                onChange={(e) =>
                  setDraft({ ...draft, welcome: { ...draft.welcome, dmMessage: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                Goodbye Message
              </label>
              <input
                type="text"
                value={draft.welcome.goodbyeMessage}
                onChange={(e) =>
                  setDraft({ ...draft, welcome: { ...draft.welcome, goodbyeMessage: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.welcome.showWelcomeCard}
                  onChange={(e) =>
                    setDraft({ ...draft, welcome: { ...draft.welcome, showWelcomeCard: e.target.checked } })
                  }
                  className="accent-[var(--t-accent)]"
                />
                <span>Send Welcome Card</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.welcome.sendDm}
                  onChange={(e) =>
                    setDraft({ ...draft, welcome: { ...draft.welcome, sendDm: e.target.checked } })
                  }
                  className="accent-[var(--t-accent)]"
                />
                <span>Send Private DM</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.welcome.goodbyeEnabled}
                  onChange={(e) =>
                    setDraft({ ...draft, welcome: { ...draft.welcome, goodbyeEnabled: e.target.checked } })
                  }
                  className="accent-[var(--t-accent)]"
                />
                <span>Goodbye Message Active</span>
              </label>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => onSaveModules(draft, 'Welcome & Goodbye module updated.')}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? ui.saving : ui.saveSettings}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Live Welcome Card Preview</h3>
            <div className="relative overflow-hidden rounded-xl border border-slate-800 aspect-video bg-slate-900">
              {!welcomeImgErr ? (
                <img
                  src={WELCOME_BANNER}
                  alt="Welcome Card Backdrop"
                  referrerPolicy="no-referrer"
                  onError={() => setWelcomeImgErr(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25" />
              <div className="relative h-full flex flex-col justify-end p-5 text-white">
                <p className="text-xs font-mono text-indigo-300 mb-1">
                  {draft.welcome.channelName} · Auto-Role: @{draft.welcome.autoRoleName}
                </p>
                <p className="font-display text-lg font-bold">{'{user}'}</p>
                <p className="text-xs text-slate-200 mt-1 line-clamp-2">
                  {draft.welcome.message
                    .replaceAll('{server}', guild.name)
                    .replaceAll('{memberCount}', String(guild.memberCount))}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LEVELING, VOICE XP & LEADERBOARD */}
      {activeSubTab === 'leveling' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 t-surface p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold">Leveling, Voice XP &amp; Role Rewards</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                    XP Multiplier
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min={0.5}
                    max={5}
                    value={draft.leveling.xpRate}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leveling: { ...draft.leveling, xpRate: Number(e.target.value) || 1 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                    Cooldown (sec)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={draft.leveling.cooldownSeconds}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leveling: { ...draft.leveling, cooldownSeconds: Number(e.target.value) || 45 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                    Level-Up Channel
                  </label>
                  <input
                    type="text"
                    value={draft.leveling.announceChannel}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leveling: { ...draft.leveling, announceChannel: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono t-input"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between py-2.5 border-y border-[var(--t-border)] cursor-pointer">
                <div>
                  <p className="text-sm font-medium">Voice Channel XP</p>
                  <p className="text-xs text-[var(--t-muted)]">
                    Award XP automatically for active voice chat participation.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.leveling.voiceXpEnabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      leveling: { ...draft.leveling, voiceXpEnabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[var(--t-accent)]"
                />
              </label>

              {/* No-XP Channels */}
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  No-XP Channels
                </p>
                <div className="flex gap-2 mb-2.5">
                  <input
                    type="text"
                    value={newNoXpChannel}
                    onChange={(e) => setNewNoXpChannel(e.target.value)}
                    placeholder="#channel"
                    className="flex-1 px-3 py-1.5 text-xs font-mono t-input"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ch = newNoXpChannel.trim();
                      if (!ch || draft.leveling.noXpChannels.includes(ch)) return;
                      setDraft({
                        ...draft,
                        leveling: {
                          ...draft.leveling,
                          noXpChannels: [...draft.leveling.noXpChannels, ch],
                        },
                      });
                      setNewNoXpChannel('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {draft.leveling.noXpChannels.map((ch) => (
                    <span
                      key={ch}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono"
                    >
                      {ch}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            leveling: {
                              ...draft.leveling,
                              noXpChannels: draft.leveling.noXpChannels.filter((x) => x !== ch),
                            },
                          })
                        }
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Role Rewards */}
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                  Automatic Role Rewards (Free)
                </p>
                <div className="flex gap-2 mb-3">
                  <input
                    type="number"
                    min={1}
                    value={newRewardLevel}
                    onChange={(e) => setNewRewardLevel(e.target.value)}
                    placeholder="Level"
                    className="w-24 px-3 py-2 text-sm font-mono t-input"
                  />
                  <input
                    type="text"
                    value={newRewardRole}
                    onChange={(e) => setNewRewardRole(e.target.value)}
                    placeholder="Role Name"
                    className="flex-1 px-3 py-2 text-sm t-input"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newRewardRole.trim()) return;
                      setDraft({
                        ...draft,
                        leveling: {
                          ...draft.leveling,
                          roleRewards: [
                            ...draft.leveling.roleRewards,
                            { level: Number(newRewardLevel) || 10, roleName: newRewardRole.trim(), color: '#5865F2' },
                          ].sort((a, b) => a.level - b.level),
                        },
                      });
                      setNewRewardRole('');
                    }}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
                  {draft.leveling.roleRewards.map((rw, idx) => (
                    <div key={`${rw.level}-${idx}`} className="flex items-center justify-between py-2.5 text-sm">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs tabular-nums text-[var(--t-accent)]">
                          Level {rw.level}
                        </span>
                        <span className="font-medium">{rw.roleName}</span>
                      </div>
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
                        className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onSaveModules(draft, 'Leveling & Voice XP saved.')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? ui.saving : ui.saveSettings}</span>
                </button>
              </div>
            </div>

            {/* Live Rank Card Preview */}
            <div className="lg:col-span-5 t-surface p-6 space-y-4">
              <h3 className="font-display text-base font-semibold">Live Rank Card (/rank)</h3>
              <div className="relative overflow-hidden rounded-xl border border-slate-800 aspect-video bg-slate-900">
                {!rankImgErr ? (
                  <img
                    src={RANK_BANNER}
                    alt="Rank Card Backdrop"
                    referrerPolicy="no-referrer"
                    onError={() => setRankImgErr(true)}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-indigo-950" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/25" />
                <div className="relative h-full flex flex-col justify-end p-5 text-white">
                  <div className="flex items-end justify-between gap-2 mb-3">
                    <div>
                      <p className="text-xs font-mono text-indigo-300">
                        RANK #{members[0] ? 1 : 0} · LEVEL {members[0]?.level ?? 0}
                      </p>
                      <p className="font-display text-xl font-bold">{members[0]?.username ?? guild.name}</p>
                    </div>
                    <p className="font-mono text-xs tabular-nums text-slate-200">
                      {(members[0]?.xp ?? 0).toLocaleString()} XP
                    </p>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div className="h-full w-3/4 rounded-full bg-[var(--t-accent)]" />
                  </div>
                </div>
              </div>
              <p className="text-xs text-[var(--t-muted)]">
                {draft.leveling.xpRate}x XP · Voice XP {draft.leveling.voiceXpEnabled ? 'ON' : 'OFF'} ·{' '}
                {draft.leveling.announceChannel}
              </p>
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="t-surface overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--t-border)]">
              <h3 className="font-display text-base font-semibold">
                Server Leaderboard (XP, Coins, Invites &amp; Warnings)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--t-border)] text-xs text-[var(--t-muted)]">
                    <th className="py-3 px-6 font-medium">#</th>
                    <th className="py-3 px-4 font-medium">Member</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium text-right">Level</th>
                    <th className="py-3 px-4 font-medium text-right">XP</th>
                    <th className="py-3 px-4 font-medium text-right">Coins</th>
                    <th className="py-3 px-4 font-medium text-right">Invites</th>
                    <th className="py-3 px-6 font-medium text-right">Warnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border)]">
                  {members.map((m, idx) => (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500">#{idx + 1}</td>
                      <td className="py-3 px-4 font-medium">{m.username}</td>
                      <td className="py-3 px-4 text-xs text-[var(--t-muted)]">{m.roleName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{m.level}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{m.xp.toLocaleString()}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{m.coins.toLocaleString()}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{m.invites}</td>
                      <td
                        className={`py-3 px-6 text-right font-mono tabular-nums ${
                          m.warnings > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {m.warnings}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REACTION ROLES */}
      {activeSubTab === 'reactionRoles' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Create Reaction Role Menu</h2>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Title</label>
              <input
                type="text"
                value={newRrTitle}
                onChange={(e) => setNewRrTitle(e.target.value)}
                placeholder="Menu Title"
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newRrEmoji}
                onChange={(e) => setNewRrEmoji(e.target.value)}
                placeholder="Emoji"
                className="px-3 py-2 text-sm t-input"
              />
              <input
                type="text"
                value={newRrRole}
                onChange={(e) => setNewRrRole(e.target.value)}
                placeholder="Role Name"
                className="col-span-2 px-3 py-2 text-sm t-input"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!newRrTitle.trim() || !newRrRole.trim()) return;
                const next: GuildModulesConfig = {
                  ...draft,
                  reactionRoles: {
                    ...draft.reactionRoles,
                    menus: [
                      {
                        id: `rr-${Date.now().toString(36)}`,
                        title: newRrTitle.trim(),
                        channelName: '#rollen',
                        description: 'Click a reaction below to self-assign your server role.',
                        mode: 'normal',
                        items: [{ emoji: newRrEmoji || '⭐', roleName: newRrRole.trim(), label: newRrRole.trim() }],
                      },
                      ...draft.reactionRoles.menus,
                    ],
                  },
                };
                setDraft(next);
                setNewRrTitle('');
                setNewRrRole('');
                await onSaveModules(next, `Reaction Role menu "${newRrTitle.trim()}" created.`);
              }}
              className="w-full py-2.5 px-4 rounded-lg t-accent-btn text-xs font-semibold cursor-pointer"
            >
              Create &amp; Save Menu
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {draft.reactionRoles.menus.map((menu) => (
              <div
                key={menu.id}
                className="t-surface p-5"
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div>
                    <h3 className="font-display text-base font-semibold">{menu.title}</h3>
                    <p className="text-xs text-[var(--t-muted)]">
                      {menu.channelName} · Mode: {menu.mode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        reactionRoles: {
                          ...draft.reactionRoles,
                          menus: draft.reactionRoles.menus.filter((m) => m.id !== menu.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Reaction Role menu "${menu.title}" removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">{menu.description}</p>
                <div className="flex flex-wrap gap-2">
                  {menu.items.map((item, i) => (
                    <div
                      key={`${menu.id}-${i}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-2"
                    >
                      <span>{item.emoji}</span>
                      <span>@{item.roleName}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SOCIAL ALERTS — ALL 10 PLATFORMS */}
      {activeSubTab === 'socialAlerts' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Add Social Alert (10 Platforms)</h2>
            <p className="text-xs text-[var(--t-muted)]">
              Unlimited live notifications for Twitch, YouTube, Kick, X, TikTok, Instagram, Reddit, Bluesky, Podcast &amp; RSS.
            </p>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Platform</label>
              <select
                value={newFeedPlatform}
                onChange={(e) => setNewFeedPlatform(e.target.value as SocialPlatform)}
                className="w-full px-3 py-2 text-sm t-input"
              >
                <option value="twitch">Twitch Live Alerts</option>
                <option value="youtube">YouTube Uploads &amp; Shorts</option>
                <option value="kick">Kick Live Streams</option>
                <option value="x">X (Twitter) Posts</option>
                <option value="tiktok">TikTok Videos</option>
                <option value="instagram">Instagram Posts &amp; Reels</option>
                <option value="reddit">Reddit Subreddit</option>
                <option value="bluesky">Bluesky Posts</option>
                <option value="podcast">Podcast Episodes</option>
                <option value="rss">RSS / Atom Feed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Handle / Feed URL</label>
              <input
                type="text"
                value={newFeedHandle}
                onChange={(e) => setNewFeedHandle(e.target.value)}
                placeholder="Handle / Channel URL"
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Discord Channel</label>
              <input
                type="text"
                value={newFeedChannel}
                onChange={(e) => setNewFeedChannel(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono t-input"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!newFeedHandle.trim()) return;
                const next: GuildModulesConfig = {
                  ...draft,
                  socialAlerts: {
                    ...draft.socialAlerts,
                    feeds: [
                      {
                        id: `feed-${Date.now().toString(36)}`,
                        platform: newFeedPlatform,
                        handle: newFeedHandle.trim(),
                        channelName: newFeedChannel.trim() || '#stream-alerts',
                        message: `New update from {handle} on ${newFeedPlatform.toUpperCase()}: {url}`,
                        active: true,
                      },
                      ...draft.socialAlerts.feeds,
                    ],
                  },
                };
                setDraft(next);
                setNewFeedHandle('');
                await onSaveModules(next, `Social Alert (${newFeedPlatform}: ${newFeedHandle.trim()}) connected.`);
              }}
              className="w-full py-2.5 px-4 rounded-lg t-accent-btn text-xs font-semibold cursor-pointer"
            >
              Connect Feed
            </button>
          </div>

          <div className="lg:col-span-7 t-surface overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--t-border)]">
              <h3 className="font-display text-base font-semibold">
                Connected Social Feeds ({draft.socialAlerts.feeds.length})
              </h3>
            </div>
            <div className="divide-y divide-[var(--t-border)]">
              {draft.socialAlerts.feeds.map((feed) => (
                <div key={feed.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">
                      {feed.handle}{' '}
                      <span className="font-normal text-xs text-[var(--t-muted)]">
                        · {feed.platform.toUpperCase()} · {feed.channelName}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--t-muted)] mt-0.5">{feed.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        socialAlerts: {
                          ...draft.socialAlerts,
                          feeds: draft.socialAlerts.feeds.filter((f) => f.id !== feed.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Social Alert ${feed.handle} removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 p-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TICKETING */}
      {activeSubTab === 'ticketing' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Ticketing Panel</h2>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Panel Title</label>
              <input
                type="text"
                value={draft.ticketing.panelTitle}
                onChange={(e) =>
                  setDraft({ ...draft, ticketing: { ...draft.ticketing, panelTitle: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">Support Role</label>
              <input
                type="text"
                value={draft.ticketing.supportRoleName}
                onChange={(e) =>
                  setDraft({ ...draft, ticketing: { ...draft.ticketing, supportRoleName: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={draft.ticketing.saveTranscripts}
                onChange={(e) =>
                  setDraft({ ...draft, ticketing: { ...draft.ticketing, saveTranscripts: e.target.checked } })
                }
                className="accent-[var(--t-accent)]"
              />
              <span>Auto-archive transcripts on close</span>
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => onSaveModules(draft, 'Ticketing configuration saved.')}
              className="w-full py-2.5 px-4 rounded-lg t-accent-btn text-xs font-semibold cursor-pointer"
            >
              {saving ? ui.saving : ui.saveSettings}
            </button>
          </div>

          <div className="lg:col-span-7 t-surface overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--t-border)]">
              <h3 className="font-display text-base font-semibold">Support Tickets</h3>
            </div>
            <div className="divide-y divide-[var(--t-border)]">
              {draft.ticketing.openTickets.map((tkt) => (
                <div key={tkt.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">
                      #{tkt.ticketNumber} · {tkt.subject}
                    </p>
                    <p className="text-xs text-[var(--t-muted)] mt-0.5">
                      {tkt.author} · Assignee: {tkt.assignee} · {tkt.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tkt.status === 'open' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const next: GuildModulesConfig = {
                            ...draft,
                            ticketing: {
                              ...draft.ticketing,
                              openTickets: draft.ticketing.openTickets.map((item) =>
                                item.id === tkt.id ? { ...item, status: 'claimed', assignee: 'Staff' } : item
                              ),
                            },
                          };
                          setDraft(next);
                          await onSaveModules(next, `Ticket #${tkt.ticketNumber} claimed.`);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Claim
                      </button>
                    )}
                    {tkt.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const next: GuildModulesConfig = {
                            ...draft,
                            ticketing: {
                              ...draft.ticketing,
                              openTickets: draft.ticketing.openTickets.map((item) =>
                                item.id === tkt.id ? { ...item, status: 'closed' } : item
                              ),
                            },
                          };
                          setDraft(next);
                          await onSaveModules(next, `Ticket #${tkt.ticketNumber} closed.`);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Close</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ECONOMY & GIVEAWAYS */}
      {activeSubTab === 'economy' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Economy, /work &amp; Server Shop</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Currency</label>
                <input
                  type="text"
                  value={draft.economy.currencyName}
                  onChange={(e) =>
                    setDraft({ ...draft, economy: { ...draft.economy, currencyName: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-sm t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">/daily</label>
                <input
                  type="number"
                  value={draft.economy.dailyAmount}
                  onChange={(e) =>
                    setDraft({ ...draft, economy: { ...draft.economy, dailyAmount: Number(e.target.value) || 250 } })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">/work max</label>
                <input
                  type="number"
                  value={draft.economy.workMax}
                  onChange={(e) =>
                    setDraft({ ...draft, economy: { ...draft.economy, workMax: Number(e.target.value) || 350 } })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                />
              </div>
            </div>

            <label className="flex items-center justify-between py-2 border-y border-[var(--t-border)] cursor-pointer">
              <span className="text-xs font-medium">Allow /rob mini-game between members</span>
              <input
                type="checkbox"
                checked={draft.economy.robEnabled}
                onChange={(e) =>
                  setDraft({ ...draft, economy: { ...draft.economy, robEnabled: e.target.checked } })
                }
                className="h-4 w-4 accent-[var(--t-accent)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder="Shop Item"
                className="px-3 py-2 text-xs t-input"
              />
              <input
                type="number"
                value={newShopPrice}
                onChange={(e) => setNewShopPrice(e.target.value)}
                placeholder="Price"
                className="px-3 py-2 text-xs font-mono t-input"
              />
              <input
                type="text"
                value={newShopRole}
                onChange={(e) => setNewShopRole(e.target.value)}
                placeholder="Role"
                className="px-3 py-2 text-xs t-input"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!newShopName.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    economy: {
                      ...draft.economy,
                      shopItems: [
                        ...draft.economy.shopItems,
                        {
                          id: `shop-${Date.now().toString(36)}`,
                          name: newShopName.trim(),
                          price: Number(newShopPrice) || 1000,
                          roleGrant: newShopRole.trim() || 'VIP',
                          description: 'Redeemable in the server shop.',
                        },
                      ],
                    },
                  };
                  setDraft(next);
                  setNewShopName('');
                  setNewShopRole('');
                  await onSaveModules(next, `Shop item "${newShopName.trim()}" created.`);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn cursor-pointer"
              >
                + Add Shop Item
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onSaveModules(draft, 'Economy settings saved.')}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {ui.saveSettings}
              </button>
            </div>

            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.economy.shopItems.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-[var(--t-muted)]">
                      {item.price.toLocaleString()} {draft.economy.currencyName} · @{item.roleGrant}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        economy: {
                          ...draft.economy,
                          shopItems: draft.economy.shopItems.filter((s) => s.id !== item.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Shop item "${item.name}" removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Automated Giveaways</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newGiveawayPrize}
                onChange={(e) => setNewGiveawayPrize(e.target.value)}
                placeholder="Giveaway Prize"
                className="flex-1 px-3 py-2 text-sm t-input"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newGiveawayPrize.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    giveaways: {
                      ...draft.giveaways,
                      activeGiveaways: [
                        {
                          id: `gw-${Date.now().toString(36)}`,
                          prize: newGiveawayPrize.trim(),
                          channelName: '#giveaways',
                          winnersCount: 1,
                          entriesCount: 0,
                          endsAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
                          status: 'active',
                        },
                        ...draft.giveaways.activeGiveaways,
                      ],
                    },
                  };
                  setDraft(next);
                  setNewGiveawayPrize('');
                  await onSaveModules(next, `Giveaway "${newGiveawayPrize.trim()}" started.`);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn whitespace-nowrap cursor-pointer"
              >
                Start
              </button>
            </div>

            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.giveaways.activeGiveaways.map((gw) => (
                <div key={gw.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">{gw.prize}</p>
                    <p className="text-xs text-[var(--t-muted)]">
                      {gw.channelName} · {gw.entriesCount} entries ·{' '}
                      {gw.status === 'ended' ? `Winner: ${gw.winner}` : 'Active'}
                    </p>
                  </div>
                  {gw.status === 'active' && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (members.length === 0) return;
                        const picked = members[Math.floor(Math.random() * members.length)].username;
                        const next: GuildModulesConfig = {
                          ...draft,
                          giveaways: {
                            ...draft.giveaways,
                            activeGiveaways: draft.giveaways.activeGiveaways.map((g) =>
                              g.id === gw.id ? { ...g, status: 'ended', winner: picked } : g
                            ),
                          },
                        };
                        setDraft(next);
                        await onSaveModules(next, `Giveaway "${gw.prize}" drawn · Winner: ${picked}`);
                      }}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      Draw Winner
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MUSIC & 24/7 AUDIO PLAYER */}
      {activeSubTab === 'music' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Music Player &amp; 24/7 Audio</h2>
            <p className="text-xs text-[var(--t-muted)]">
              Configure DJ permissions, default volume, queue limits, and 24/7 stage playback (/play, /skip).
            </p>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">DJ Role Name</label>
              <input
                type="text"
                value={draft.music.djRoleName}
                onChange={(e) =>
                  setDraft({ ...draft, music: { ...draft.music, djRoleName: e.target.value } })
                }
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Volume ({draft.music.defaultVolume}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={draft.music.defaultVolume}
                  onChange={(e) =>
                    setDraft({ ...draft, music: { ...draft.music, defaultVolume: Number(e.target.value) } })
                  }
                  className="w-full accent-[var(--t-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Max Queue Size
                </label>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={draft.music.maxQueueLength}
                  onChange={(e) =>
                    setDraft({ ...draft, music: { ...draft.music, maxQueueLength: Number(e.target.value) || 100 } })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums t-input"
                />
              </div>
            </div>

            <label className="flex items-center justify-between py-2.5 border-y border-[var(--t-border)] cursor-pointer">
              <div>
                <p className="text-sm font-medium">24/7 Voice Mode</p>
                <p className="text-xs text-[var(--t-muted)]">Keep MeeTwo connected to the music voice channel.</p>
              </div>
              <input
                type="checkbox"
                checked={draft.music.twentyFourSeven}
                onChange={(e) =>
                  setDraft({ ...draft, music: { ...draft.music, twentyFourSeven: e.target.checked } })
                }
                className="h-4 w-4 accent-[var(--t-accent)]"
              />
            </label>

            <button
              type="button"
              disabled={saving}
              onClick={() => onSaveModules(draft, 'Music & Audio settings saved.')}
              className="w-full py-2.5 px-4 rounded-lg t-accent-btn text-xs font-semibold cursor-pointer"
            >
              {saving ? ui.saving : ui.saveSettings}
            </button>
          </div>

          <div className="lg:col-span-7 t-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-semibold">
                Live Music Queue ({draft.music.queue.length})
              </h3>
              {draft.music.queue.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const skipped = draft.music.queue[0];
                    const next: GuildModulesConfig = {
                      ...draft,
                      music: { ...draft.music, queue: draft.music.queue.slice(1) },
                    };
                    setDraft(next);
                    await onSaveModules(next, `Skipped track "${skipped.title}".`);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip Current</span>
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newTrackTitle}
                onChange={(e) => setNewTrackTitle(e.target.value)}
                placeholder="Track title…"
                className="px-3 py-2 text-xs t-input"
              />
              <input
                type="text"
                value={newTrackArtist}
                onChange={(e) => setNewTrackArtist(e.target.value)}
                placeholder="Artist / Playlist"
                className="px-3 py-2 text-xs t-input"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newTrackTitle.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    music: {
                      ...draft.music,
                      queue: [
                        ...draft.music.queue,
                        {
                          id: `trk-${Date.now().toString(36)}`,
                          title: newTrackTitle.trim(),
                          artist: newTrackArtist.trim() || 'Community Mix',
                          duration: '03:45',
                          requestedBy: 'Dashboard DJ',
                        },
                      ],
                    },
                  };
                  setDraft(next);
                  setNewTrackTitle('');
                  setNewTrackArtist('');
                  await onSaveModules(next, `Queued track "${newTrackTitle.trim()}".`);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg t-accent-btn cursor-pointer"
              >
                + Add to Queue
              </button>
            </div>

            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.music.queue.map((trk, idx) => (
                <div key={trk.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      <span className="font-mono text-xs text-indigo-500 mr-2">
                        {idx === 0 ? 'NOW' : `#${idx + 1}`}
                      </span>
                      {trk.title}
                    </p>
                    <p className="text-xs text-[var(--t-muted)]">
                      {trk.artist} · {trk.duration} · Requested by {trk.requestedBy}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        music: {
                          ...draft.music,
                          queue: draft.music.queue.filter((item) => item.id !== trk.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Removed "${trk.title}" from queue.`);
                    }}
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WEB3, CRYPTO & NFT */}
      {activeSubTab === 'web3' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Crypto Tickers */}
          <div className="lg:col-span-4 t-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">Crypto Price Stat Channels</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCryptoSymbol}
                onChange={(e) => setNewCryptoSymbol(e.target.value.toUpperCase())}
                placeholder="Symbol"
                className="w-20 px-2.5 py-2 text-xs font-mono t-input"
              />
              <input
                type="text"
                value={newCryptoChannel}
                onChange={(e) => setNewCryptoChannel(e.target.value)}
                placeholder="#channel"
                className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono t-input"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newCryptoSymbol.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    web3: {
                      ...draft.web3,
                      cryptoTickers: [
                        ...draft.web3.cryptoTickers,
                        {
                          id: `cr-${Date.now().toString(36)}`,
                          symbol: newCryptoSymbol.trim().toUpperCase(),
                          channelName: newCryptoChannel.trim() || `#${newCryptoSymbol.toLowerCase()}-price`,
                          active: true,
                        },
                      ],
                    },
                  };
                  setDraft(next);
                  await onSaveModules(next, `Crypto ticker ${newCryptoSymbol} added.`);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--t-accent)] text-[var(--t-accent-fg)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.web3.cryptoTickers.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span>
                    <strong className="font-mono">{t.symbol}</strong> · {t.channelName}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        web3: {
                          ...draft.web3,
                          cryptoTickers: draft.web3.cryptoTickers.filter((x) => x.id !== t.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Crypto ticker ${t.symbol} removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* NFT Alerts */}
          <div className="lg:col-span-4 t-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">NFT Floor &amp; Sales Alerts</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newNftCollection}
                onChange={(e) => setNewNftCollection(e.target.value)}
                placeholder="Collection name…"
                className="flex-1 min-w-0 px-2.5 py-2 text-xs t-input"
              />
              <select
                value={newNftChain}
                onChange={(e) => setNewNftChain(e.target.value as 'ETH' | 'SOL' | 'MATIC')}
                className="px-2 py-2 text-xs font-mono t-input"
              >
                <option value="ETH">ETH</option>
                <option value="SOL">SOL</option>
                <option value="MATIC">MATIC</option>
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!newNftCollection.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    web3: {
                      ...draft.web3,
                      nftAlerts: [
                        ...draft.web3.nftAlerts,
                        {
                          id: `nft-${Date.now().toString(36)}`,
                          collection: newNftCollection.trim(),
                          chain: newNftChain,
                          channelName: '#nft-sales',
                          active: true,
                        },
                      ],
                    },
                  };
                  setDraft(next);
                  setNewNftCollection('');
                  await onSaveModules(next, `NFT alert "${newNftCollection.trim()}" added.`);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--t-accent)] text-[var(--t-accent-fg)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.web3.nftAlerts.map((n) => (
                <div key={n.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span>
                    <strong>{n.collection}</strong> · {n.chain} · {n.channelName}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        web3: {
                          ...draft.web3,
                          nftAlerts: draft.web3.nftAlerts.filter((x) => x.id !== n.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `NFT alert ${n.collection} removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Token-Gated Roles */}
          <div className="lg:col-span-4 t-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">Token-Gated Roles</h2>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newGateSymbol}
                onChange={(e) => setNewGateSymbol(e.target.value.toUpperCase())}
                placeholder="Token"
                className="px-2.5 py-2 text-xs font-mono t-input"
              />
              <input
                type="number"
                step="0.1"
                value={newGateAmount}
                onChange={(e) => setNewGateAmount(e.target.value)}
                placeholder="Min"
                className="px-2.5 py-2 text-xs font-mono t-input"
              />
              <input
                type="text"
                value={newGateRole}
                onChange={(e) => setNewGateRole(e.target.value)}
                placeholder="Role"
                className="px-2.5 py-2 text-xs t-input"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!newGateSymbol.trim() || !newGateRole.trim()) return;
                const next: GuildModulesConfig = {
                  ...draft,
                  web3: {
                    ...draft.web3,
                    tokenGates: [
                      ...draft.web3.tokenGates,
                      {
                        id: `tg-${Date.now().toString(36)}`,
                        tokenSymbol: newGateSymbol.trim().toUpperCase(),
                        minAmount: Number(newGateAmount) || 1,
                        roleName: newGateRole.trim(),
                      },
                    ],
                  },
                };
                setDraft(next);
                await onSaveModules(next, `Token gate ${newGateAmount} ${newGateSymbol} -> @${newGateRole} added.`);
              }}
              className="w-full py-2 text-xs font-semibold rounded-lg t-accent-btn cursor-pointer"
            >
              + Add Token Gate
            </button>
            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
              {draft.web3.tokenGates.map((g) => (
                <div key={g.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span>
                    ≥ {g.minAmount} <strong className="font-mono">{g.tokenSymbol}</strong> → @{g.roleName}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const next: GuildModulesConfig = {
                        ...draft,
                        web3: {
                          ...draft.web3,
                          tokenGates: draft.web3.tokenGates.filter((x) => x.id !== g.id),
                        },
                      };
                      setDraft(next);
                      await onSaveModules(next, `Token gate removed.`);
                    }}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BOT PERSONALIZER */}
      {activeSubTab === 'personalizer' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Bot Personalizer (Per Server)</h2>
            <p className="text-xs text-[var(--t-muted)]">
              Customize MeeTwo&apos;s server nickname, live activity status, and embed accent color — completely free.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Bot Nickname
                </label>
                <input
                  type="text"
                  value={draft.personalizer.botNickname}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: { ...draft.personalizer, botNickname: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Activity Type
                </label>
                <select
                  value={draft.personalizer.activityType}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: {
                        ...draft.personalizer,
                        activityType: e.target.value as GuildModulesConfig['personalizer']['activityType'],
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-sm t-input"
                >
                  <option value="Playing">Playing</option>
                  <option value="Watching">Watching</option>
                  <option value="Listening">Listening to</option>
                  <option value="Competing">Competing in</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Status Text
                </label>
                <input
                  type="text"
                  value={draft.personalizer.activityText}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: { ...draft.personalizer, activityText: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1.5">
                  Embed Accent
                </label>
                <input
                  type="color"
                  value={draft.personalizer.accentColor}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      personalizer: { ...draft.personalizer, accentColor: e.target.value },
                    })
                  }
                  className="w-full h-10 p-1 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => onSaveModules(draft, 'Bot Personalizer profile saved.')}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? ui.saving : ui.saveSettings}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 t-surface p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Discord Bot Profile Preview</h3>
            <div className="rounded-xl overflow-hidden bg-[#1E1F22] text-white border border-slate-800">
              <div className="h-16" style={{ backgroundColor: draft.personalizer.accentColor }} />
              <div className="px-5 pb-5 -mt-7">
                {!avatarImgErr ? (
                  <img
                    src={MASCOT_AVATAR}
                    alt="MeeTwo Avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarImgErr(true)}
                    className="w-14 h-14 rounded-full object-cover border-4 border-[#1E1F22]"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[var(--t-accent)] border-4 border-[#1E1F22] flex items-center justify-center font-bold">
                    M2
                  </div>
                )}
                <div className="mt-2.5">
                  <p className="font-display text-base font-bold flex items-center gap-2">
                    <span>{draft.personalizer.botNickname || 'MeeTwo'}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--t-accent)] text-[var(--t-accent-fg)]">
                      APP
                    </span>
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    {draft.personalizer.activityType} {draft.personalizer.activityText}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800">
                    Language: {botLanguage.toUpperCase()} · {ui.shardLabel} #{guild.shardId} · Prefix {prefix}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UTILITIES & EMBED BUILDER */}
      {activeSubTab === 'utilities' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 t-surface p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Embed Builder (Rich Announcements)</h2>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Title</label>
                <input
                  type="text"
                  value={newEmbedTitle}
                  onChange={(e) => setNewEmbedTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm t-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Accent</label>
                <input
                  type="color"
                  value={newEmbedColor}
                  onChange={(e) => setNewEmbedColor(e.target.value)}
                  className="w-full h-9 p-1 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Description</label>
              <textarea
                rows={3}
                value={newEmbedDesc}
                onChange={(e) => setNewEmbedDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm t-input"
              />
            </div>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Channel</label>
                <input
                  type="text"
                  value={newEmbedChannel}
                  onChange={(e) => setNewEmbedChannel(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono t-input"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!newEmbedTitle.trim()) return;
                  const next: GuildModulesConfig = {
                    ...draft,
                    utilities: {
                      ...draft.utilities,
                      embeds: [
                        {
                          id: `emb-${Date.now().toString(36)}`,
                          title: newEmbedTitle.trim(),
                          description: newEmbedDesc.trim(),
                          color: newEmbedColor,
                          channelName: newEmbedChannel.trim() || '#ankündigungen',
                          footer: `${draft.personalizer.botNickname || 'MeeTwo'} · Announcement`,
                          sentAt: new Date().toISOString(),
                        },
                        ...draft.utilities.embeds,
                      ],
                    },
                  };
                  setDraft(next);
                  await onSaveModules(next, `Embed "${newEmbedTitle.trim()}" published to ${newEmbedChannel}.`);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Embed</span>
              </button>
            </div>

            <div className="rounded-lg bg-[#2B2D31] text-slate-100 p-4 border border-slate-700/60">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: newEmbedColor }} />
                <span className="font-mono">{newEmbedChannel}</span>
              </div>
              <p className="font-semibold text-sm text-white">{newEmbedTitle || 'Embed Title'}</p>
              <p className="text-xs text-slate-300 mt-1 whitespace-pre-line">{newEmbedDesc}</p>
              <p className="text-[11px] text-slate-400 mt-3">{draft.personalizer.botNickname || 'MeeTwo'}</p>
            </div>
          </div>

          <div className="lg:col-span-6 t-surface p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold">
              Starboard, Temp-Voice, Search, Birthdays &amp; Timers
            </h2>
            <div className="divide-y divide-[var(--t-border)]">
              {[
                { key: 'starboardEnabled' as const, label: 'Starboard', desc: `Pins top messages (${draft.utilities.starboardThreshold}★) to ${draft.utilities.starboardChannel}.` },
                { key: 'tempVoiceEnabled' as const, label: 'Temporary Voice Channels', desc: `Auto-creates voice channels when joining "${draft.utilities.tempVoiceHubChannel}".` },
                { key: 'birthdaysEnabled' as const, label: 'Birthdays (/birthday)', desc: `Automatic birthday announcements in ${draft.utilities.birthdaysChannel}.` },
                { key: 'inviteTrackerEnabled' as const, label: 'Invite Tracker', desc: 'Tracks invite links, referrals & fake joins.' },
                { key: 'statCountersEnabled' as const, label: 'Server Stat Channels', desc: 'Live voice-channel counters for total members & online count.' },
                { key: 'pollsEnabled' as const, label: 'Community Polls (/poll)', desc: 'Interactive voting directly via slash command.' },
                { key: 'searchAnythingEnabled' as const, label: 'Search Anything (/search)', desc: 'Instant search for anime, manga, YouTube, Wikipedia & memes.' },
              ].map((util) => (
                <label key={util.key} className="flex items-center justify-between py-2.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium">{util.label}</p>
                    <p className="text-xs text-[var(--t-muted)]">{util.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.utilities[util.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        utilities: { ...draft.utilities, [util.key]: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[var(--t-accent)]"
                  />
                </label>
              ))}
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Recurring Timers</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTimerMsg}
                  onChange={(e) => setNewTimerMsg(e.target.value)}
                  placeholder="Scheduled announcement…"
                  className="flex-1 px-3 py-2 text-xs t-input"
                />
                <input
                  type="number"
                  min={5}
                  value={newTimerMinutes}
                  onChange={(e) => setNewTimerMinutes(e.target.value)}
                  className="w-20 px-2.5 py-2 text-xs font-mono t-input"
                  title="Interval (minutes)"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTimerMsg.trim()) return;
                    setDraft({
                      ...draft,
                      utilities: {
                        ...draft.utilities,
                        timers: [
                          ...draft.utilities.timers,
                          {
                            id: `timer-${Date.now().toString(36)}`,
                            channelName: '#allgemein',
                            intervalMinutes: Number(newTimerMinutes) || 120,
                            message: newTimerMsg.trim(),
                            active: true,
                          },
                        ],
                      },
                    });
                    setNewTimerMsg('');
                  }}
                  className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  + Timer
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => onSaveModules(draft, 'Utility plugins & timers updated.')}
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? ui.saving : ui.saveSettings}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
