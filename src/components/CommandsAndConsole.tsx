import React, { useState } from 'react';
import {
  Terminal,
  Plus,
  Search,
  Trash2,
  Play,
  Edit3,
  X,
  Save,
} from 'lucide-react';
import type { GuildCommandRecord, GuildSnapshotResponse } from '../types/meetwo';

interface CommandExecOutput {
  id: string;
  input: string;
  reply: string;
  ok: boolean;
  modLogPosted: boolean;
  timestamp: string;
  embed?: {
    title: string;
    description: string;
    color: string;
    channel: string;
    fields: Array<{ name: string; value: string }>;
  };
}

interface CommandsAndConsoleProps {
  snapshot: GuildSnapshotResponse;
  onCreateCommand: (payload: {
    name: string;
    category: string;
    description: string;
    responseTemplate: string;
    requiredRole: string;
    cooldownSeconds: number;
  }) => Promise<void>;
  onUpdateCommand: (cmdId: number, patch: Partial<GuildCommandRecord>) => Promise<void>;
  onDeleteCommand: (cmdId: number) => Promise<void>;
  onExecuteCommand: (rawCommand: string) => Promise<{
    ok: boolean;
    reply: string;
    modLogPosted: boolean;
    embed?: CommandExecOutput['embed'];
  }>;
}

const CATEGORIES = [
  { id: 'all', label: 'Alle' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'leveling', label: 'Leveling' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'utility', label: 'Utility' },
  { id: 'custom', label: 'Custom' },
];

export const CommandsAndConsole: React.FC<CommandsAndConsoleProps> = ({
  snapshot,
  onCreateCommand,
  onUpdateCommand,
  onDeleteCommand,
  onExecuteCommand,
}) => {
  const { guild, commands } = snapshot;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCmd, setEditingCmd] = useState<GuildCommandRecord | null>(null);

  // Create form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('custom');
  const [description, setDescription] = useState('');
  const [responseTemplate, setResponseTemplate] = useState('Hallo {user}, willkommen auf {server}!');
  const [requiredRole, setRequiredRole] = useState('everyone');
  const [cooldownSeconds, setCooldownSeconds] = useState(5);

  // Live Console state
  const [consoleInput, setConsoleInput] = useState('');
  const [consoleRunning, setConsoleRunning] = useState(false);
  const [consoleHistory, setConsoleHistory] = useState<CommandExecOutput[]>([]);

  const filteredCommands = commands.filter((cmd) => {
    const matchesCat = categoryFilter === 'all' || cmd.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      cmd.name.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.responseTemplate.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleRunCommand = async (raw?: string) => {
    const cmdText = (raw ?? consoleInput).trim();
    if (!cmdText || consoleRunning) return;
    setConsoleRunning(true);
    try {
      const res = await onExecuteCommand(cmdText);
      setConsoleHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          input: cmdText,
          reply: res.reply,
          ok: res.ok,
          modLogPosted: res.modLogPosted,
          embed: res.embed,
          timestamp: new Date().toLocaleTimeString('de-DE', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        },
        ...prev,
      ]);
      if (!raw) setConsoleInput('');
    } finally {
      setConsoleRunning(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateCommand({
      name: name.trim(),
      category,
      description: description.trim() || `Benutzerdefinierter Befehl /${name.trim()}`,
      responseTemplate: responseTemplate.trim() || 'Antwort von MeeTwo',
      requiredRole,
      cooldownSeconds,
    });
    setName('');
    setDescription('');
    setResponseTemplate('Hallo {user}, willkommen auf {server}!');
    setShowCreateForm(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCmd) return;
    await onUpdateCommand(editingCmd.id, {
      description: editingCmd.description,
      responseTemplate: editingCmd.responseTemplate,
      requiredRole: editingCmd.requiredRole,
      cooldownSeconds: editingCmd.cooldownSeconds,
      category: editingCmd.category,
    });
    setEditingCmd(null);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Left: Command Configurator */}
      <div className="lg:col-span-7 space-y-4">
        <div className="t-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">Befehls-Konfigurator</h2>
              <p className="text-xs text-[var(--t-muted)]">
                Steuere alle Bot-Funktionen über Slash-Befehle (/) oder Präfix ({guild.prefix}) — unbegrenzte Custom Commands.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Neuer Befehl</span>
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateSubmit}
              className="p-4 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)] space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Benutzerdefinierten Befehl erstellen</p>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Befehlsname"
                  className="px-3 py-2 text-xs font-mono bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
                />
                <select
                  value={requiredRole}
                  onChange={(e) => setRequiredRole(e.target.value)}
                  className="px-3 py-2 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
                >
                  <option value="everyone">Rolle: Alle</option>
                  <option value="moderator">Rolle: Moderator+</option>
                  <option value="admin">Rolle: Admin+</option>
                  <option value="owner">Rolle: Owner</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={cooldownSeconds}
                  onChange={(e) => setCooldownSeconds(Number(e.target.value) || 0)}
                  placeholder="Cooldown (s)"
                  className="px-3 py-2 text-xs font-mono bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
                />
              </div>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kurzbeschreibung für die Slash-Command Hilfe"
                className="w-full px-3 py-2 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
              />
              <textarea
                rows={2}
                value={responseTemplate}
                onChange={(e) => setResponseTemplate(e.target.value)}
                placeholder="Antwort-Vorlage (Variablen: {user}, {target}, {reason}, {server}, {args})"
                className="w-full px-3 py-2 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-[var(--t-surface)] border border-[var(--t-border)] rounded-lg"
                >
                  <option value="custom">Kategorie: Custom</option>
                  <option value="moderation">Kategorie: Moderation</option>
                  <option value="utility">Kategorie: Utility</option>
                  <option value="engagement">Kategorie: Engagement</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg t-accent-btn cursor-pointer"
                >
                  Befehl speichern
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search Row */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Befehl suchen…"
                className="w-full pl-9 pr-3 py-2 text-xs t-input"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-[var(--t-surface-alt)] border border-[var(--t-border)] rounded-lg overflow-x-auto">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Commands List */}
          <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
            {filteredCommands.map((cmd) => (
              <div key={cmd.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-semibold text-[var(--t-accent)]">
                      /{cmd.name}
                    </span>
                    <span className="text-xs text-[var(--t-muted)]">
                      · {cmd.category} · {cmd.requiredRole} · {cmd.cooldownSeconds}s ·{' '}
                      <span className="font-mono tabular-nums">{cmd.usageCount}x</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{cmd.description}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRunCommand(`/${cmd.name}`)}
                    title="In Konsole testen"
                    className="p-1.5 text-slate-400 hover:text-indigo-500 rounded cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCmd(cmd)}
                    title="Bearbeiten"
                    className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cmd.enabled}
                    onClick={() => onUpdateCommand(cmd.id, { enabled: !cmd.enabled })}
                    className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                      cmd.enabled ? 'bg-[var(--t-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform mt-0.5 ${
                        cmd.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  {cmd.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCommand(cmd.id)}
                      title="Löschen"
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Inline Edit Drawer */}
        {editingCmd && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-[var(--t-surface)] border border-indigo-500/40 rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold">
                Befehl <span className="font-mono text-indigo-500">/{editingCmd.name}</span> bearbeiten
              </h3>
              <button
                type="button"
                onClick={() => setEditingCmd(null)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Erforderliche Rolle</label>
                <select
                  value={editingCmd.requiredRole}
                  onChange={(e) => setEditingCmd({ ...editingCmd, requiredRole: e.target.value })}
                  className="w-full px-3 py-2 text-xs t-input"
                >
                  <option value="everyone">Alle</option>
                  <option value="moderator">Moderator+</option>
                  <option value="admin">Admin+</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Cooldown (Sekunden)</label>
                <input
                  type="number"
                  min={0}
                  value={editingCmd.cooldownSeconds}
                  onChange={(e) =>
                    setEditingCmd({ ...editingCmd, cooldownSeconds: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono t-input"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Beschreibung</label>
              <input
                type="text"
                value={editingCmd.description}
                onChange={(e) => setEditingCmd({ ...editingCmd, description: e.target.value })}
                className="w-full px-3 py-2 text-xs t-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Antwort-Vorlage</label>
              <textarea
                rows={2}
                value={editingCmd.responseTemplate}
                onChange={(e) => setEditingCmd({ ...editingCmd, responseTemplate: e.target.value })}
                className="w-full px-3 py-2 text-xs t-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCmd(null)}
                className="px-3.5 py-2 text-xs rounded-lg border border-[var(--t-border)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Änderungen speichern</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Right: Live Discord Bot Command Terminal */}
      <div className="lg:col-span-5 t-surface p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[var(--t-accent)]" />
            <div>
              <h2 className="font-display text-base font-semibold">Live Befehls-Konsole</h2>
              <p className="text-xs text-[var(--t-muted)]">
                Bot-Sprache: <span className="font-mono uppercase font-semibold">{guild.language}</span> · Mod-Log in {guild.modLogChannel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              '/rank',
              '/leaderboard',
              '/daily',
              '/work',
              '/balance',
              '/lock',
              '/unlock',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleRunCommand(preset)}
                className="px-2.5 py-1 text-[11px] font-mono rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunCommand();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={consoleInput}
              onChange={(e) => setConsoleInput(e.target.value)}
              placeholder="/warn @Nutzer Grund…"
              className="flex-1 px-3 py-2 text-xs font-mono t-input focus:outline-none focus:ring-2 focus:ring-[var(--t-accent)]"
            />
            <button
              type="submit"
              disabled={consoleRunning}
              className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {consoleRunning ? 'Läuft…' : 'Ausführen'}
            </button>
          </form>

          {/* Output Feed */}
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {consoleHistory.length === 0 ? (
              <div className="p-6 text-center rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]">
                <p className="text-xs text-[var(--t-muted)]">
                  Klicke oben auf einen Schnellbefehl oder gib einen eigenen Slash-/Präfix-Befehl ein, um die Live-Reaktion und das Moderations-Log zu testen.
                </p>
              </div>
            ) : (
              consoleHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)] space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>{item.input}</span>
                    <span className="tabular-nums">{item.timestamp}</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${item.ok ? 'text-slate-800 dark:text-slate-200' : 'text-red-500'}`}>
                    {item.reply}
                  </p>
                  {item.embed && (
                    <div className="rounded-md bg-[#2B2D31] p-3 text-slate-100 border border-slate-700/80 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-semibold text-white">{item.embed.title}</span>
                        <span className="font-mono">{item.embed.channel}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {item.embed.fields.map((f) => (
                          <div key={f.name}>
                            <p className="text-[10px] text-slate-400">{f.name}</p>
                            <p className="text-xs text-slate-100 truncate">{f.value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
