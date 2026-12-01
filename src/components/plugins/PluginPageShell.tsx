import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  RotateCcw,
  Save,
} from 'lucide-react';

interface PluginPageShellProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  enabled: boolean;
  onToggleEnabled?: (next: boolean) => void;
  isDirty: boolean;
  saving: boolean;
  testing?: boolean;
  error?: string | null;
  successMessage?: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onTest?: () => void;
  testLabel?: string;
  children: React.ReactNode;
}

export const PluginPageShell: React.FC<PluginPageShellProps> = ({
  icon: Icon,
  title,
  description,
  enabled,
  onToggleEnabled,
  isDirty,
  saving,
  testing = false,
  error,
  successMessage,
  onSave,
  onDiscard,
  onTest,
  testLabel = 'Test senden',
  children,
}) => {
  return (
    <div className="space-y-5 pb-20">
      {/* Unified Plugin Header */}
      <div className="t-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-lg bg-[var(--t-accent-soft)] text-[var(--t-accent)] flex items-center justify-center shrink-0 border border-[var(--t-border)]">
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded ${
                  enabled
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                {enabled ? 'Aktiv' : 'Deaktiviert'}
              </span>
            </div>
            <p className="text-xs t-muted mt-1 leading-relaxed">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onTest && (
            <button
              type="button"
              disabled={testing}
              onClick={onTest}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--t-border)] bg-[var(--t-surface-alt)] hover:border-[var(--t-accent)] rounded-md transition-colors cursor-pointer disabled:opacity-60"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{testLabel}</span>
            </button>
          )}

          {onToggleEnabled && (
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => onToggleEnabled(!enabled)}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer ${
                enabled ? 'bg-emerald-500' : 'bg-slate-600'
              }`}
              title={enabled ? 'Plugin deaktivieren' : 'Plugin aktivieren'}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Validation / API Error or Success Feedback */}
      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && !error && (
        <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Plugin Configuration Body */}
      <div className="space-y-4">{children}</div>

      {/* Floating Unsaved-Changes Bar (MEE6-style UX) */}
      {isDirty && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-2xl t-surface border-2 border-[var(--t-accent)] shadow-2xl px-4 py-3 flex items-center justify-between gap-4 rounded-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <p className="text-xs font-medium truncate">
              Du hast ungespeicherte Änderungen in <strong>{title}</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={onDiscard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--t-border)] hover:bg-[var(--t-surface-alt)] rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Verwerfen</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold t-accent-btn rounded-md cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Speichere…' : 'Änderungen speichern'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
