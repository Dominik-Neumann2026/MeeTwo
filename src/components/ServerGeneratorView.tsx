import React, { useState } from 'react';
import {
  Wand2,
  Hash,
  Volume2,
  Megaphone,
  MessageSquare,
  Radio,
  Lock,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
} from 'lucide-react';
import type { GeneratorTemplate, GuildSnapshotResponse } from '../types/meetwo';

interface ServerGeneratorViewProps {
  snapshot: GuildSnapshotResponse;
  onApplyBlueprint: (payload: {
    serverName: string;
    discordGuildId: string;
    syncToDiscord: boolean;
    roles: GeneratorTemplate['roles'];
    channels: GeneratorTemplate['channels'];
  }) => Promise<{ syncedToDiscord: boolean; createdRoles: number; createdChannels: number }>;
}

export const ServerGeneratorView: React.FC<ServerGeneratorViewProps> = ({
  snapshot,
  onApplyBlueprint,
}) => {
  const { guild, generatorTemplates, runtime } = snapshot;
  const [selectedTemplateId, setSelectedTemplateId] = useState(generatorTemplates[0]?.id || '');
  const [serverName, setServerName] = useState(guild.name);
  const [discordGuildId, setDiscordGuildId] = useState(guild.discordGuildId);
  const [syncToDiscord, setSyncToDiscord] = useState(runtime.connected);

  const initialTpl = generatorTemplates[0];
  const [roles, setRoles] = useState<GeneratorTemplate['roles']>(initialTpl?.roles || []);
  const [channels, setChannels] = useState<GeneratorTemplate['channels']>(initialTpl?.channels || []);

  // Quick-add inputs
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#38BDF8');
  const [newChCategory, setNewChCategory] = useState('COMMUNITY');
  const [newChName, setNewChName] = useState('');
  const [newChType, setNewChType] = useState<'text' | 'voice' | 'announcement' | 'forum' | 'stage'>('text');
  const [newChPrivate, setNewChPrivate] = useState(false);

  const [applying, setApplying] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const loadTemplate = (tpl: GeneratorTemplate) => {
    setSelectedTemplateId(tpl.id);
    setRoles(tpl.roles.map((r) => ({ ...r, permissions: [...r.permissions] })));
    setChannels(tpl.channels.map((c) => ({ ...c, allowedRoles: [...c.allowedRoles] })));
    setResultMsg(null);
  };

  const handleApply = async () => {
    setApplying(true);
    setResultMsg(null);
    try {
      const res = await onApplyBlueprint({
        serverName: serverName.trim() || guild.name,
        discordGuildId: discordGuildId.trim() || guild.discordGuildId,
        syncToDiscord,
        roles,
        channels,
      });
      setResultMsg(
        res.syncedToDiscord
          ? `Server-Struktur generiert und live per Discord API synchronisiert (${res.createdRoles} Rollen, ${res.createdChannels} Kanäle).`
          : `Server-Struktur erfolgreich generiert (${roles.length} Rollen und ${channels.length} Kanäle im Workspace gespeichert).`
      );
    } finally {
      setApplying(false);
    }
  };

  const handleExportJson = () => {
    const blueprint = { serverName, generatedBy: 'MeeTwo Server Generator', roles, channels };
    const blob = new Blob([JSON.stringify(blueprint, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${serverName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const groupedCategories = Array.from(new Set(channels.map((c) => c.categoryName)));

  const renderChannelIcon = (type: string) => {
    if (type === 'voice') return <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (type === 'announcement') return <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    if (type === 'forum') return <MessageSquare className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    if (type === 'stage') return <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    return <Hash className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
  };

  return (
    <div className="space-y-6">
      {/* Template Selector */}
      <div className="grid md:grid-cols-3 gap-4">
        {generatorTemplates.map((tpl) => {
          const active = selectedTemplateId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => loadTemplate(tpl)}
              className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-500/10 border-[#5865F2] text-slate-900 dark:text-white'
                  : 'bg-[var(--t-surface)] border-[var(--t-border)] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="font-display text-sm font-semibold">{tpl.name}</p>
              <p className="text-xs text-[var(--t-accent)] mt-0.5">{tpl.subtitle}</p>
              <p className="text-xs text-[var(--t-muted)] mt-2 leading-relaxed">
                {tpl.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Configuration & Execution Header */}
      <div className="t-surface p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Discord Server-Generator</h2>
            <p className="text-xs text-[var(--t-muted)]">
              Passe Rollen, Berechtigungen, Kategorien und Kanäle an und generiere die komplette Server-Struktur mit einem Klick.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--t-border)] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Blueprint JSON</span>
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={handleApply}
              className="px-4 py-2 text-xs font-semibold rounded-lg t-accent-btn disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{applying ? 'Generiere Struktur…' : 'Server-Struktur jetzt generieren'}</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">Servername</label>
            <input
              type="text"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              className="w-full px-3 py-2 text-sm t-input"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--t-muted)] mb-1">
              Ziel Discord Guild-ID (für Live-Sync)
            </label>
            <input
              type="text"
              value={discordGuildId}
              onChange={(e) => setDiscordGuildId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono t-input"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={syncToDiscord}
                onChange={(e) => setSyncToDiscord(e.target.checked)}
                className="accent-[var(--t-accent)]"
              />
              <span>
                Direkt über Discord Bot API erstellen{' '}
                <span className="text-slate-500">
                  ({runtime.connected ? 'Bot verbunden' : 'erfordert DISCORD_BOT_TOKEN'})
                </span>
              </span>
            </label>
          </div>
        </div>

        {resultMsg && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}
      </div>

      {/* 2-Column Visual Blueprint Builder */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Roles Builder */}
        <div className="lg:col-span-5 t-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Rollen ({roles.length})</h3>
            <span className="text-xs text-slate-500">Hierarchie &amp; Farben</span>
          </div>

          <div className="flex gap-2">
            <input
              type="color"
              value={newRoleColor}
              onChange={(e) => setNewRoleColor(e.target.value)}
              className="w-10 h-9 p-1 rounded-lg bg-[var(--t-surface-alt)] border border-[var(--t-border)]"
            />
            <input
              type="text"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="Neue Rolle hinzufügen"
              className="flex-1 px-3 py-2 text-xs t-input"
            />
            <button
              type="button"
              onClick={() => {
                if (!newRoleName.trim()) return;
                setRoles([
                  ...roles,
                  {
                    name: newRoleName.trim(),
                    color: newRoleColor,
                    position: 25,
                    permissions: ['send_messages', 'connect_voice'],
                    dashboardAccess: 'none',
                  },
                ]);
                setNewRoleName('');
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[var(--t-border)] border-t border-[var(--t-border)]">
            {roles.map((role, idx) => (
              <div key={`${role.name}-${idx}`} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: role.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{role.name}</p>
                    <p className="text-xs text-[var(--t-muted)]">
                      {role.permissions.length} Rechte · Dashboard: {role.dashboardAccess}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRoles(roles.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Channels & Categories Preview Builder */}
        <div className="lg:col-span-7 t-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">
              Kategorien &amp; Kanäle ({channels.length})
            </h3>
            <span className="text-xs text-slate-500">Discord Struktur-Vorschau</span>
          </div>

          <div className="grid sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newChCategory}
              onChange={(e) => setNewChCategory(e.target.value)}
              placeholder="Kategorie"
              className="sm:col-span-3 px-2.5 py-2 text-xs t-input"
            />
            <input
              type="text"
              value={newChName}
              onChange={(e) => setNewChName(e.target.value)}
              placeholder="Kanalname"
              className="sm:col-span-4 px-2.5 py-2 text-xs t-input"
            />
            <select
              value={newChType}
              onChange={(e) => setNewChType(e.target.value as typeof newChType)}
              className="sm:col-span-3 px-2.5 py-2 text-xs t-input"
            >
              <option value="text">Text</option>
              <option value="voice">Sprachkanal</option>
              <option value="announcement">Ankündigung</option>
              <option value="forum">Forum</option>
              <option value="stage">Stage</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newChName.trim()) return;
                setChannels([
                  ...channels,
                  {
                    categoryName: newChCategory.trim().toUpperCase() || 'COMMUNITY',
                    name: newChName.trim(),
                    type: newChType,
                    topic: '',
                    isPrivate: newChPrivate,
                    allowedRoles: newChPrivate ? ['Admin', 'Moderator'] : ['Mitglied'],
                  },
                ]);
                setNewChName('');
              }}
              className="sm:col-span-2 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              + Kanal
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={newChPrivate}
              onChange={(e) => setNewChPrivate(e.target.checked)}
              className="accent-[var(--t-accent)]"
            />
            <span>Neuen Kanal als Privat (nur Team-Rollen) markieren</span>
          </label>

          <div className="space-y-4 pt-2 border-t border-[var(--t-border)] max-h-[420px] overflow-y-auto pr-1">
            {groupedCategories.map((cat) => (
              <div key={cat} className="space-y-1">
                <p className="text-[11px] font-semibold tracking-wider text-[var(--t-muted)] px-2">
                  {cat}
                </p>
                {channels
                  .map((ch, idx) => ({ ch, idx }))
                  .filter((item) => item.ch.categoryName === cat)
                  .map(({ ch, idx }) => (
                    <div
                      key={`${ch.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderChannelIcon(ch.type)}
                        <span className="text-sm truncate">{ch.name}</span>
                        {ch.isPrivate && (
                          <Lock className="w-3 h-3 text-amber-500 shrink-0" aria-label="Privater Kanal" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setChannels(channels.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
