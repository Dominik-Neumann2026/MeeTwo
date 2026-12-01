import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Globe,
  Palette,
} from 'lucide-react';
import { LANGUAGES, type LangCode, type UiStrings } from '../i18n/translations';
import { THEMES, THEME_IMAGES, type AppTheme } from '../themes/themes';
import { ThemeStudioView } from './ThemeStudioView';
import type { AuthUserProfile } from '../types/meetwo';

interface AuthGateProps {
  ui: UiStrings;
  uiLang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  activeTheme: AppTheme;
  onSelectTheme: (themeId: string) => void;
  onGoogleLogin: () => Promise<void>;
  onDiscordLogin: () => Promise<void>;
  authError: string | null;
  authLoading: boolean;
  pendingTwoFactorUser: AuthUserProfile | null;
  onVerifyTwoFactor: (code: string) => Promise<void>;
  onCancelTwoFactor: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  ui,
  uiLang,
  onChangeLang,
  activeTheme,
  onSelectTheme,
  onGoogleLogin,
  onDiscordLogin,
  authError,
  authLoading,
  pendingTwoFactorUser,
  onVerifyTwoFactor,
  onCancelTwoFactor,
}) => {
  const [totpCode, setTotpCode] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [brandImgFailed, setBrandImgFailed] = useState(false);
  const [secondaryImgFailed, setSecondaryImgFailed] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);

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
              <h1 className="font-display text-lg font-bold tracking-tight">
                {ui.twoFactorTitle}
              </h1>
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
    <div className="min-h-screen t-canvas grid lg:grid-cols-12 items-stretch">
      {/* Left Cinematic Visual & Editorial Column */}
      <div className="lg:col-span-7 relative flex flex-col justify-between overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--t-border)] min-h-[540px]">
        {/* Full-bleed Theme Photography */}
        {!heroImgFailed ? (
          <img
            key={activeTheme.id}
            src={activeTheme.heroImage}
            alt={activeTheme.name}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            style={{
              filter: activeTheme.heroFilter,
              objectPosition: activeTheme.heroPosition,
            }}
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.colors.bg}, ${activeTheme.colors.accent})`,
            }}
          />
        )}

        {/* Measured Contrast Scrim */}
        <div
          className="absolute inset-0"
          style={{ background: activeTheme.colors.scrim }}
        />

        {/* Top Bar inside Hero */}
        <div className="relative z-10 flex items-center justify-between gap-4 p-6 lg:px-12 lg:pt-10">
          <div className="flex items-center gap-3">
            {!brandImgFailed ? (
              <img
                src={THEME_IMAGES.mascot}
                alt="MeeTwo Emblem"
                referrerPolicy="no-referrer"
                onError={() => setBrandImgFailed(true)}
                className="w-9 h-9 object-cover border border-white/25 shrink-0"
                style={{ borderRadius: activeTheme.radiusSm }}
              />
            ) : (
              <div
                className="w-9 h-9 font-display text-xs font-bold flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: activeTheme.colors.accent,
                  color: activeTheme.colors.accentFg,
                  borderRadius: activeTheme.radiusSm,
                }}
              >
                M2
              </div>
            )}
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              MeeTwo
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-black/45 hover:bg-black/65 border border-white/20 backdrop-blur-sm transition-colors whitespace-nowrap cursor-pointer"
              style={{ borderRadius: activeTheme.radiusSm }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: activeTheme.colors.accent }} />
              <span>{activeTheme.name}</span>
              <span className="text-white/60">· 15</span>
            </button>

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black/45 border border-white/20 backdrop-blur-sm" style={{ borderRadius: activeTheme.radiusSm }}>
              <Globe className="w-3.5 h-3.5 text-white/75 shrink-0" />
              <select
                value={uiLang}
                onChange={(e) => onChangeLang(e.target.value as LangCode)}
                aria-label={ui.uiLanguage}
                className="text-xs font-medium text-white bg-transparent focus:outline-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900 bg-white">
                    {l.native}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Center Hero Copy */}
        <div className="relative z-10 px-6 lg:px-12 py-10 max-w-2xl">
          <p className="text-xs font-medium text-white/80 mb-3">
            {ui.tagline} · {activeTheme.name}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-[1.1] mb-5">
            {ui.heroTitle}
          </h1>
          <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-8 max-w-xl">
            {ui.heroSubtitle}
          </p>

          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4 pt-6 border-t border-white/15">
            {[
              {
                title: '22 Pro Plugins · 100% Free',
                desc: 'Auto-Mod, Automations, Music, Web3/NFT, Leveling, Tickets, Giveaways, Economy, Reaction Roles & 10 Social Feeds.',
              },
              {
                title: '15 Themes · 8 Languages',
                desc: 'Switch between 15 distinct architectural, editorial & atmospheric themes across 8 native languages.',
              },
              {
                title: 'Multi-Tenant & Sharding Architecture',
                desc: 'Connect unlimited Discord servers, invite co-admins, and share public XP leaderboards.',
              },
              {
                title: 'Server Generator, RBAC & 2FA',
                desc: 'Generate complete role & channel structures in clicks with live mod logs and optional TOTP 2FA.',
              },
            ].map((item) => (
              <div key={item.title} className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <CheckCircle2
                    className="w-4 h-4 shrink-0"
                    style={{ color: activeTheme.colors.accent }}
                  />
                  <span>{item.title}</span>
                </div>
                <p className="text-xs text-white/70 leading-relaxed pl-6">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Live 15-Theme Quick Switcher Rail */}
        <div className="relative z-10 px-6 lg:px-12 pb-8 pt-4">
          <div className="flex items-center justify-between gap-4 mb-2.5">
            <span className="text-xs font-medium text-white/80">
              15 Themenwelten live testen · {activeTheme.name} ({activeTheme.fontLabel})
            </span>
            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              className="text-xs font-semibold text-white underline underline-offset-4 hover:text-white/80 cursor-pointer whitespace-nowrap"
            >
              Galerie öffnen
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {THEMES.map((t) => {
              const selected = t.id === activeTheme.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setHeroImgFailed(false);
                    setSecondaryImgFailed(false);
                    onSelectTheme(t.id);
                  }}
                  title={`${t.name} (${t.mode === 'dark' ? 'Dark' : 'Light'})`}
                  style={{
                    borderColor: selected ? t.colors.accent : 'rgba(255,255,255,0.22)',
                    backgroundColor: selected ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.42)',
                    borderRadius: t.radiusSm,
                  }}
                  className="shrink-0 flex items-center gap-2 px-2.5 py-1.5 border backdrop-blur-sm text-xs text-white transition-colors hover:bg-black/65 cursor-pointer"
                >
                  <span
                    className="w-3 h-3 block shrink-0 border border-white/30"
                    style={{
                      backgroundColor: t.colors.accent,
                      borderRadius: t.radius === '0px' ? '0px' : '9999px',
                    }}
                  />
                  <span className="whitespace-nowrap font-medium">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-5 flex flex-col justify-center p-8 lg:p-14 t-sidebar">
        <div className="w-full max-w-sm mx-auto space-y-7">
          {/* Compact Architectural Accent Visual */}
          <div
            className="relative h-28 w-full overflow-hidden border border-[var(--t-border)]"
            style={{ borderRadius: activeTheme.radius }}
          >
            {!secondaryImgFailed ? (
              <img
                key={`${activeTheme.id}-sec`}
                src={activeTheme.secondaryImage}
                alt={`${activeTheme.name} Atmosphere`}
                referrerPolicy="no-referrer"
                onError={() => setSecondaryImgFailed(true)}
                style={{ filter: activeTheme.heroFilter }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full"
                style={{
                  background: `linear-gradient(120deg, ${activeTheme.colors.surfaceAlt}, ${activeTheme.colors.accent})`,
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white">
              <span className="font-display font-semibold">{activeTheme.name}</span>
              <span className="text-white/75 font-mono text-[11px]">
                {activeTheme.mode === 'dark' ? 'DARK' : 'LIGHT'} · {activeTheme.radiusLabel}
              </span>
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight mb-2">
              {ui.loginTitle}
            </h2>
            <p className="text-sm t-muted">{ui.loginSubtitle}</p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={authLoading}
              className="w-full py-3 px-4 t-accent-btn disabled:opacity-60 text-sm font-semibold flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.92h5.3c-.23 1.48-1.69 4.35-5.3 4.35-3.19 0-5.79-2.64-5.79-5.9s2.6-5.9 5.79-5.9c1.82 0 3.03.78 3.73 1.45l2.54-2.46C16.82 4.04 14.71 3.1 12.17 3.1 7.12 3.1 3.02 7.2 3.02 12.25s4.1 9.15 9.15 9.15c5.28 0 8.78-3.71 8.78-8.94 0-.6-.06-1.06-.15-1.36z"
                />
              </svg>
              <span>{authLoading ? ui.signingIn : ui.signInGoogle}</span>
            </button>

            <button
              type="button"
              onClick={onDiscordLogin}
              disabled={authLoading}
              className="w-full py-3 px-4 t-surface-alt border hover:opacity-90 disabled:opacity-60 text-sm font-semibold transition-opacity flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
            >
              <svg
                className="w-4 h-4 shrink-0"
                style={{ color: activeTheme.colors.accent }}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028z" />
              </svg>
              <span>{ui.signInDiscord}</span>
            </button>
          </div>

          {authError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-[var(--t-radius-sm)] bg-red-500/10 border border-red-500/25 text-xs text-red-500 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="pt-5 border-t border-[var(--t-border)] space-y-2.5 text-xs t-muted">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Optional TOTP 2FA &amp; per-server RBAC included for every workspace.</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Strict multi-tenant server isolation with in-memory session tokens.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Full 15-Theme Studio Modal */}
      {showThemeModal && (
        <ThemeStudioView
          activeTheme={activeTheme}
          onSelectTheme={(id) => {
            setHeroImgFailed(false);
            setSecondaryImgFailed(false);
            onSelectTheme(id);
          }}
          isModal
          onClose={() => setShowThemeModal(false)}
        />
      )}
    </div>
  );
};
