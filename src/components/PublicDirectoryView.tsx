import React, { useEffect, useState } from 'react';
import { Globe, Search, Trophy, ArrowLeft, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { LANGUAGES, type LangCode, type UiStrings } from '../i18n/translations';
import type {
  PublicDirectoryResponse,
  PublicLeaderboardResponse,
} from '../types/meetwo';

interface PublicDirectoryViewProps {
  ui: UiStrings;
  uiLang: LangCode;
}

export const PublicDirectoryView: React.FC<PublicDirectoryViewProps> = ({ ui }) => {
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [directory, setDirectory] = useState<PublicDirectoryResponse | null>(null);
  const [selectedLeaderboard, setSelectedLeaderboard] =
    useState<PublicLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (langFilter !== 'all') params.set('lang', langFilter);

    apiRequest<PublicDirectoryResponse>(`/api/public/servers?${params.toString()}`)
      .then((res) => {
        if (active) setDirectory(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, langFilter]);

  const openLeaderboard = async (guildId: number) => {
    try {
      const data = await apiRequest<PublicLeaderboardResponse>(
        `/api/public/leaderboard/${guildId}`
      );
      setSelectedLeaderboard(data);
    } catch {
      // ignore
    }
  };

  if (selectedLeaderboard) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedLeaderboard(null)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--t-accent)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{ui.directoryTitle}</span>
        </button>

        <div className="t-surface overflow-hidden">
          <div className="px-6 py-5 border-b border-[var(--t-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">{selectedLeaderboard.guild.name}</h2>
              <p className="text-xs text-[var(--t-muted)] mt-0.5">
                {selectedLeaderboard.guild.language.toUpperCase()} ·{' '}
                {selectedLeaderboard.guild.memberCount.toLocaleString()} {ui.membersLabel} ·{' '}
                {ui.shardLabel} #{selectedLeaderboard.guild.shardId}
              </p>
            </div>
            <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--t-border)] text-xs text-slate-500">
                  <th className="py-3 px-6 font-medium">#</th>
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium text-right">Level</th>
                  <th className="py-3 px-4 font-medium text-right">XP</th>
                  <th className="py-3 px-6 font-medium text-right">Messages</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border)]">
                {selectedLeaderboard.members.map((m, idx) => (
                  <tr key={m.id}>
                    <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4 font-medium">{m.username}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{m.roleName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {m.level}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.xp.toLocaleString()}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-500">
                      {m.messagesCount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Global Scale Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Multi-Tenant Servers',
            value: (directory?.platformStats.totalGuilds ?? 0).toLocaleString(),
          },
          {
            label: 'Community Members',
            value: (directory?.platformStats.totalMembers ?? 0).toLocaleString(),
          },
          {
            label: 'Bot & UI Languages',
            value: String(directory?.platformStats.supportedLanguages ?? 8),
          },
          {
            label: 'Shard Cluster Pool',
            value: `${directory?.platformStats.shardsAllocated ?? 64} Shards`,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="t-surface p-5"
          >
            <p className="text-xs text-[var(--t-muted)]">{item.label}</p>
            <p className="font-display text-2xl font-bold tabular-nums mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Directory List */}
      <div className="t-surface p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-[var(--t-accent)] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold">{ui.directoryTitle}</h2>
              <p className="text-xs text-[var(--t-muted)]">{ui.directorySubtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ui.searchServers}
              className="w-full pl-9 pr-3 py-2 text-xs t-input"
            />
          </div>
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="px-3 py-2 text-xs t-input"
          >
            <option value="all">All 8 Languages</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} ({l.code.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse"
              />
            ))}
          </div>
        ) : !directory || directory.servers.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No public servers found.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {directory.servers.map((srv) => (
              <div
                key={srv.id}
                className="p-4 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[var(--t-accent)] text-[var(--t-accent-fg)] font-display text-xs font-bold flex items-center justify-center shrink-0">
                    {srv.icon || srv.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold truncate">{srv.name}</p>
                    <p className="text-xs text-[var(--t-muted)] mt-0.5 flex items-center gap-1.5">
                      <Users className="w-3 h-3 shrink-0" />
                      <span className="tabular-nums">{srv.memberCount.toLocaleString()}</span>
                      <span>·</span>
                      <span className="font-mono uppercase">{srv.language}</span>
                      <span>·</span>
                      <span className="font-mono">S{srv.shardId}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openLeaderboard(srv.id)}
                  className="w-full py-2 px-3 text-xs font-semibold rounded-lg border border-[var(--t-border)] hover:bg-[var(--t-surface)] transition-colors cursor-pointer"
                >
                  {ui.viewLeaderboard}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
