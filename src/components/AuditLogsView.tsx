import React, { useState } from 'react';
import {
  Search,
  AlertTriangle,
  Info,
  ShieldAlert,
  Send,
  RefreshCw,
} from 'lucide-react';
import type { AuditLogRecord, GuildSnapshotResponse } from '../types/meetwo';

interface AuditLogsViewProps {
  snapshot: GuildSnapshotResponse;
  liveConnected: boolean;
  onRefreshLogs: () => Promise<void>;
  onTriggerAutomodTest: () => Promise<void>;
}

const LOG_FILTERS = [
  { id: 'all', label: 'Alle' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'automod', label: 'Auto-Mod' },
  { id: 'command', label: 'Befehle' },
  { id: 'config', label: 'Konfiguration' },
  { id: 'security', label: 'Sicherheit & 2FA' },
  { id: 'generator', label: 'Server-Generator' },
];

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({
  snapshot,
  liveConnected,
  onRefreshLogs,
  onTriggerAutomodTest,
}) => {
  const { guild, logs } = snapshot;
  const [filterType, setFilterType] = useState('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filteredLogs = logs.filter((log) => {
    const matchesType = filterType === 'all' || log.logType === filterType;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      (log.targetName || '').toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const renderSeverity = (severity: AuditLogRecord['severity']) => {
    if (severity === 'critical') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Kritisch</span>
        </span>
      );
    }
    if (severity === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Warnung</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--t-muted)]">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>Info</span>
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <div className="t-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Audit- &amp; Moderations-Protokoll</h2>
            <p className="text-xs text-[var(--t-muted)] mt-0.5">
              Lückenlose Nachvollziehbarkeit aller Bot-Befehle, Konfigurationsänderungen und automatischen Moderations-Logs in {guild.modLogChannel} ·{' '}
              <span>{liveConnected ? 'Echtzeit-Stream aktiv' : 'Manuelle Aktualisierung'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onTriggerAutomodTest}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-amber-500" />
              <span>Mod-Log testen</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                try {
                  await onRefreshLogs();
                } finally {
                  setRefreshing(false);
                }
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Aktualisieren</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nach Aktion, Moderator, Ziel oder Details filtern…"
              className="w-full pl-9 pr-3 py-2 text-xs t-input"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[var(--t-surface-alt)] border border-[var(--t-border)] rounded-lg overflow-x-auto">
            {LOG_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === f.id
                    ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* High-density Audit Table */}
        <div className="overflow-x-auto border-t border-[var(--t-border)] -mx-5 px-5">
          {filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--t-muted)]">
              Keine Protokolleinträge für diesen Filter gefunden.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--t-border)] text-xs text-[var(--t-muted)]">
                  <th className="py-3 pr-4 font-medium">Zeitpunkt</th>
                  <th className="py-3 px-3 font-medium">Stufe</th>
                  <th className="py-3 px-3 font-medium">Aktion &amp; Details</th>
                  <th className="py-3 px-3 font-medium">Akteur / Ziel</th>
                  <th className="py-3 pl-3 font-medium text-right">Discord Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border)]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('de-DE', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{renderSeverity(log.severity)}</td>
                    <td className="py-3 px-3">
                      <p className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {log.action}
                        <span className="font-sans font-normal text-[var(--t-muted)]">
                          {' '}
                          · {log.logType}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {log.details}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{log.actorName}</p>
                      {log.targetName && (
                        <p className="text-[var(--t-muted)]">Ziel: {log.targetName}</p>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-xs text-right whitespace-nowrap">
                      {log.postedToDiscord ? (
                        <span className="font-mono text-[var(--t-accent)]">
                          {log.channelName || guild.modLogChannel}
                        </span>
                      ) : (
                        <span className="text-slate-400">Dashboard</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
