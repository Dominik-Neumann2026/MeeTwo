import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Plus,
  Trash2,
  Copy,
  Check,
  Users,
  Lock,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import type { UiStrings } from '../i18n/translations';
import type {
  AuthUserProfile,
  GuildRoleRecord,
  GuildSnapshotResponse,
} from '../types/meetwo';

interface RbacAndSecurityViewProps {
  ui: UiStrings;
  snapshot: GuildSnapshotResponse;
  currentUser: AuthUserProfile;
  onCreateRole: (payload: {
    name: string;
    color: string;
    permissions: string[];
    dashboardAccess: string;
  }) => Promise<void>;
  onUpdateRole: (roleId: number, patch: Partial<GuildRoleRecord>) => Promise<void>;
  onDeleteRole: (roleId: number) => Promise<void>;
  onAddMembership: (email: string, role: 'admin' | 'moderator' | 'viewer') => Promise<void>;
  onRemoveMembership: (membershipId: number) => Promise<void>;
  onStartTwoFactorSetup: () => Promise<{ secret: string; qrDataUrl: string }>;
  onEnableTwoFactor: (code: string) => Promise<void>;
  onDisableTwoFactor: (code: string) => Promise<void>;
}

export const RbacAndSecurityView: React.FC<RbacAndSecurityViewProps> = ({
  ui,
  snapshot,
  currentUser,
  onCreateRole,
  onUpdateRole,
  onDeleteRole,
  onAddMembership,
  onRemoveMembership,
  onStartTwoFactorSetup,
  onEnableTwoFactor,
  onDisableTwoFactor,
}) => {
  const { roles, permissionsCatalog, runtime, memberships, currentGuildRole } = snapshot;
  const [selectedRoleId, setSelectedRoleId] = useState<number>(roles[0]?.id ?? 0);
  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0] || null;

  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#5865F2');
  const [savingRole, setSavingRole] = useState(false);

  // Per-server Team / Co-Admins state (Multi-tenant)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'moderator' | 'viewer'>('admin');
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamErr, setTeamErr] = useState<string | null>(null);

  // 2FA state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [manualSecret, setManualSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpMsg, setTotpMsg] = useState<string | null>(null);
  const [totpErr, setTotpErr] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  React.useEffect(() => {
    if (!roles.some((r) => r.id === selectedRoleId) && roles[0]) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId]);

  const redirectUri =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/discord/callback` : '';

  const canManageTeam = currentGuildRole === 'owner' || currentGuildRole === 'admin';

  const togglePermission = async (permKey: string) => {
    if (!selectedRole) return;
    setSavingRole(true);
    try {
      const has = selectedRole.permissions.includes(permKey);
      const nextPerms = has
        ? selectedRole.permissions.filter((p) => p !== permKey)
        : [...selectedRole.permissions, permKey];
      await onUpdateRole(selectedRole.id, { permissions: nextPerms });
    } finally {
      setSavingRole(false);
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setTeamBusy(true);
    setTeamErr(null);
    try {
      await onAddMembership(inviteEmail.trim(), inviteRole);
      setInviteEmail('');
    } catch (err: unknown) {
      setTeamErr(err instanceof Error ? err.message : 'Failed to invite team member.');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleSetup2FA = async () => {
    setTotpBusy(true);
    setTotpErr(null);
    setTotpMsg(null);
    try {
      const data = await onStartTwoFactorSetup();
      setQrDataUrl(data.qrDataUrl);
      setManualSecret(data.secret);
    } catch (err: unknown) {
      setTotpErr(err instanceof Error ? err.message : '2FA setup failed.');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setTotpErr(null);
    setTotpMsg(null);
    try {
      await onEnableTwoFactor(totpCode.trim());
      setQrDataUrl(null);
      setManualSecret(null);
      setTotpCode('');
      setTotpMsg('Two-Factor Authentication (TOTP) enabled.');
    } catch (err: unknown) {
      setTotpErr(err instanceof Error ? err.message : 'Invalid TOTP code.');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setTotpErr(null);
    setTotpMsg(null);
    try {
      await onDisableTwoFactor(totpCode.trim());
      setTotpCode('');
      setTotpMsg('Two-Factor Authentication disabled.');
    } catch (err: unknown) {
      setTotpErr(err instanceof Error ? err.message : 'Invalid TOTP code.');
    } finally {
      setTotpBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Role & Permission Matrix */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 t-surface p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold">Discord Roles &amp; RBAC</h2>
            <p className="text-xs text-[var(--t-muted)] mt-0.5">
              Select a role to configure Discord permissions and dashboard access levels.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="color"
              value={newRoleColor}
              onChange={(e) => setNewRoleColor(e.target.value)}
              className="w-9 h-9 p-1 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]"
            />
            <input
              type="text"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="New role name…"
              className="flex-1 px-3 py-2 text-xs t-input"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newRoleName.trim()) return;
                await onCreateRole({
                  name: newRoleName.trim(),
                  color: newRoleColor,
                  permissions: ['send_messages', 'connect_voice'],
                  dashboardAccess: 'none',
                });
                setNewRoleName('');
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg t-accent-btn cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            {roles.map((role) => {
              const active = selectedRole?.id === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: role.color }}
                    />
                    <span className="text-sm font-medium truncate">{role.name}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {role.permissions.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Permission Matrix */}
        <div className="lg:col-span-8 t-surface p-6 space-y-5">
          {selectedRole ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--t-border)]">
                <div className="flex items-center gap-3">
                  <span
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{ backgroundColor: selectedRole.color }}
                  />
                  <div>
                    <h3 className="font-display text-lg font-semibold">{selectedRole.name}</h3>
                    <p className="text-xs text-[var(--t-muted)]">
                      {selectedRole.memberCount} {ui.membersLabel} · Position {selectedRole.position}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={selectedRole.dashboardAccess}
                    onChange={(e) => onUpdateRole(selectedRole.id, { dashboardAccess: e.target.value })}
                    className="px-3 py-2 text-xs t-input"
                  >
                    <option value="owner">Dashboard: Owner</option>
                    <option value="admin">Dashboard: Admin</option>
                    <option value="moderator">Dashboard: Moderator</option>
                    <option value="viewer">Dashboard: Viewer</option>
                    <option value="none">Dashboard: No Access</option>
                  </select>
                  {selectedRole.dashboardAccess !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => onDeleteRole(selectedRole.id)}
                      className="p-2 text-slate-400 hover:text-red-500 rounded-lg border border-[var(--t-border)] cursor-pointer"
                      title="Delete role"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {permissionsCatalog.map((perm) => {
                  const checked = selectedRole.permissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`flex items-center justify-between gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-indigo-500/5 border-indigo-500/30'
                          : 'bg-[var(--t-surface-alt)] border-[var(--t-border)]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">{perm.label}</p>
                        <p className="text-[11px] text-[var(--t-muted)]">
                          {perm.group} · <span className="font-mono">{perm.key}</span>
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        disabled={savingRole}
                        checked={checked}
                        onChange={() => togglePermission(perm.key)}
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">No role selected.</p>
          )}
        </div>
      </div>

      {/* Section 2: Multi-Tenant Server Team & Co-Admins */}
      <div className="t-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--t-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[var(--t-accent)]" />
            <div>
              <h3 className="font-display text-base font-semibold">{ui.teamMembersTitle}</h3>
              <p className="text-xs text-[var(--t-muted)]">{ui.teamMembersDesc}</p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-500 shrink-0">
            Your Role: {currentGuildRole.toUpperCase()}
          </span>
        </div>

        {canManageTeam && (
          <form
            onSubmit={handleAddTeamMember}
            className="px-6 py-4 border-b border-[var(--t-border)] bg-[var(--t-surface-alt)] flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="E-Mail"
              className="flex-1 px-3 py-2 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'admin' | 'moderator' | 'viewer')}
              className="px-3 py-2 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
            >
              <option value="admin">Admin</option>
              <option value="moderator">Moderator</option>
              <option value="viewer">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={teamBusy}
              className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ui.addCoAdmin}
            </button>
          </form>
        )}

        {teamErr && (
          <div className="mx-6 mt-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{teamErr}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--t-border)] text-xs text-[var(--t-muted)]">
                <th className="py-3 px-6 font-medium">Account Email</th>
                <th className="py-3 px-4 font-medium">Server Role</th>
                <th className="py-3 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--t-border)]">
              {memberships.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-6">
                    <p className="font-medium text-xs sm:text-sm">{m.userEmail}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs uppercase text-[var(--t-accent)]">
                      {m.role}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-right">
                    {canManageTeam && m.role !== 'owner' && m.userUid !== currentUser.uid ? (
                      <button
                        type="button"
                        onClick={() => onRemoveMembership(m.id)}
                        className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                        title="Remove access"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Optional 2FA & Discord OAuth2 / Bot Invite */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 t-surface p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-500/10 text-[var(--t-accent)] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold">
                  Two-Factor Authentication (Optional)
                </h2>
                <p className="text-xs text-[var(--t-muted)]">
                  Protect your account with Google Authenticator, Authy or 1Password (TOTP).
                </p>
              </div>
            </div>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                currentUser.totpEnabled
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--t-muted)]'
              }`}
            >
              {currentUser.totpEnabled ? 'Active' : 'Disabled'}
            </span>
          </div>

          {!currentUser.totpEnabled ? (
            <div className="space-y-4">
              {!qrDataUrl ? (
                <button
                  type="button"
                  disabled={totpBusy}
                  onClick={handleSetup2FA}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{totpBusy ? 'Generating key…' : 'Set up Optional 2FA'}</span>
                </button>
              ) : (
                <form onSubmit={handleEnable2FA} className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]">
                    <img
                      src={qrDataUrl}
                      alt="2FA QR Code"
                      className="w-40 h-40 rounded-lg bg-white p-2 shrink-0"
                    />
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-sm">1. Scan QR Code</p>
                      <p className="text-[var(--t-muted)] leading-relaxed">
                        Scan with your authenticator app or enter this setup key manually:
                      </p>
                      <p className="font-mono text-xs bg-[var(--t-surface)] border border-[var(--t-border)] px-2.5 py-1.5 rounded select-all break-all">
                        {manualSecret}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit code"
                      className="flex-1 px-3 py-2 text-sm font-mono tracking-widest t-input"
                    />
                    <button
                      type="submit"
                      disabled={totpBusy || totpCode.length !== 6}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white whitespace-nowrap cursor-pointer"
                    >
                      Verify &amp; Enable
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleDisable2FA} className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Your account is protected by TOTP. Enter your current 6-digit code to disable 2FA.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Current 6-digit code"
                  className="flex-1 px-3 py-2 text-sm font-mono tracking-widest t-input"
                />
                <button
                  type="submit"
                  disabled={totpBusy || totpCode.length !== 6}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  Disable 2FA
                </button>
              </div>
            </form>
          )}

          {totpMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-400">
              {totpMsg}
            </div>
          )}
          {totpErr && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{totpErr}</span>
            </div>
          )}
        </div>

        {/* Discord OAuth2 & Global Bot Invite */}
        <div className="lg:col-span-6 t-surface p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold">
                Discord OAuth2 &amp; Multi-Server Bot Setup
              </h2>
              <p className="text-xs text-[var(--t-muted)]">
                Store Discord secrets server-side in environment variables (never in browser code).
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="font-medium text-[var(--t-muted)] mb-1">
                OAuth2 Redirect URI (Discord Developer Portal)
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={redirectUri}
                  className="flex-1 px-3 py-2 font-mono text-xs t-input"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(redirectUri);
                    setCopiedUri(true);
                    setTimeout(() => setCopiedUri(false), 1800);
                  }}
                  className="px-3 py-2 rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUri ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUri ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {runtime.botInviteUrl && (
              <div className="pt-1">
                <a
                  href={runtime.botInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-lg t-accent-btn text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{ui.inviteToDiscord}</span>
                </a>
              </div>
            )}

            <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)] pt-1">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--t-muted)]">Google Login (Firebase Auth)</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">Active</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--t-muted)]">Discord OAuth2 + Guild Auto-Sync</span>
                <span
                  className={`font-medium ${
                    runtime.discordOAuthConfigured
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {runtime.discordOAuthConfigured ? 'Configured' : 'Secrets Pending'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--t-muted)]">Discord Bot Gateway (64-Shard Ready)</span>
                <span
                  className={`font-medium ${
                    runtime.connected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {runtime.connected
                    ? `Connected (${runtime.botTag} · ${runtime.connectedGuildCount} guilds)`
                    : 'Dashboard Mode (Bot Token optional)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
