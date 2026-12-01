import React from 'react';
import { Plus, Trash2, Eye, Sparkles } from 'lucide-react';
import type { DiscordEmbedTemplate } from '../../db/schema';

export const PLACEHOLDER_TOKENS = [
  { token: '{user}', label: 'Mention (@User)' },
  { token: '{username}', label: 'Benutzername' },
  { token: '{server}', label: 'Servername' },
  { token: '{membercount}', label: 'Mitgliederzahl' },
  { token: '{level}', label: 'Level' },
  { token: '{xp}', label: 'XP' },
  { token: '{rank}', label: 'Rang' },
  { token: '{channel}', label: 'Kanal' },
  { token: '{date}', label: 'Datum' },
  { token: '{time}', label: 'Uhrzeit' },
] as const;

interface DiscordMessageEditorProps {
  label?: string;
  message: string;
  onChangeMessage: (next: string) => void;
  embed?: DiscordEmbedTemplate;
  onChangeEmbed?: (next: DiscordEmbedTemplate) => void;
  serverName: string;
  botName?: string;
  showEmbedEditor?: boolean;
}

function previewPlaceholders(raw: string, serverName: string): string {
  const now = new Date();
  return (raw || '')
    .replaceAll('{user}', '@Alex')
    .replaceAll('{username}', 'Alex')
    .replaceAll('{server}', serverName || 'Mein Discord Server')
    .replaceAll('{membercount}', '1.428')
    .replaceAll('{level}', '12')
    .replaceAll('{xp}', '14.400')
    .replaceAll('{rank}', '3')
    .replaceAll('{channel}', '#allgemein')
    .replaceAll('{date}', now.toLocaleDateString('de-DE'))
    .replaceAll('{time}', now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
}

export const DiscordMessageEditor: React.FC<DiscordMessageEditorProps> = ({
  label = 'Nachricht & Embed-Editor',
  message,
  onChangeMessage,
  embed,
  onChangeEmbed,
  serverName,
  botName = 'MeeTwo',
  showEmbedEditor = true,
}) => {
  const safeEmbed: DiscordEmbedTemplate = embed ?? {
    enabled: false,
    title: 'Willkommen auf {server}!',
    description: 'Schön, dass du da bist, {user}!',
    color: '#5865F2',
    thumbnailUrl: '',
    imageUrl: '',
    footer: 'MeeTwo · Mitglied #{membercount}',
    includeTimestamp: true,
    fields: [],
  };

  const insertToken = (token: string) => {
    onChangeMessage(message ? `${message} ${token}` : token);
  };

  const updateEmbed = (patch: Partial<DiscordEmbedTemplate>) => {
    if (!onChangeEmbed) return;
    onChangeEmbed({ ...safeEmbed, ...patch });
  };

  const fields = safeEmbed.fields ?? [];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-xs font-semibold">{label}</label>
          <span className="text-[11px] t-muted inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Klicke auf Platzhalter zum Einfügen
          </span>
        </div>

        <textarea
          rows={3}
          value={message}
          onChange={(e) => onChangeMessage(e.target.value)}
          placeholder="Nachrichtentext eingeben..."
          className="w-full px-3 py-2 text-sm t-input resize-y"
        />

        <div className="flex flex-wrap gap-1.5">
          {PLACEHOLDER_TOKENS.map((item) => (
            <button
              key={item.token}
              type="button"
              onClick={() => insertToken(item.token)}
              title={item.label}
              className="px-2 py-1 text-[11px] font-mono border border-[var(--t-border)] bg-[var(--t-surface-alt)] hover:border-[var(--t-accent)] rounded transition-colors cursor-pointer"
            >
              {item.token}
            </button>
          ))}
        </div>
      </div>

      {showEmbedEditor && onChangeEmbed && (
        <div className="p-4 border border-[var(--t-border)] bg-[var(--t-surface-alt)] rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold">Discord Embed aktivieren</p>
              <p className="text-[11px] t-muted">Farbige Karte mit Titel, Feldern, Thumbnail, Banner & Footer</p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={safeEmbed.enabled}
                onChange={(e) => updateEmbed({ enabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--t-accent)]"
              />
              <span>{safeEmbed.enabled ? 'Aktiv' : 'Aus'}</span>
            </label>
          </div>

          {safeEmbed.enabled && (
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--t-border)]">
              <div>
                <label className="block text-[11px] font-medium t-muted mb-1">Embed-Titel</label>
                <input
                  type="text"
                  value={safeEmbed.title}
                  onChange={(e) => updateEmbed({ title: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium t-muted mb-1">Akzentfarbe</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={safeEmbed.color || '#5865F2'}
                    onChange={(e) => updateEmbed({ color: e.target.value })}
                    className="h-8 w-10 rounded border border-[var(--t-border)] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={safeEmbed.color}
                    onChange={(e) => updateEmbed({ color: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono t-input"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium t-muted mb-1">Embed-Beschreibung</label>
                <textarea
                  rows={2}
                  value={safeEmbed.description}
                  onChange={(e) => updateEmbed({ description: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium t-muted mb-1">Thumbnail-URL (optional)</label>
                <input
                  type="url"
                  value={safeEmbed.thumbnailUrl || ''}
                  onChange={(e) => updateEmbed({ thumbnailUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-1.5 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium t-muted mb-1">Banner-Bild-URL (optional)</label>
                <input
                  type="url"
                  value={safeEmbed.imageUrl || ''}
                  onChange={(e) => updateEmbed({ imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-1.5 text-xs t-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium t-muted mb-1">Footer-Text</label>
                <input
                  type="text"
                  value={safeEmbed.footer || ''}
                  onChange={(e) => updateEmbed({ footer: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs t-input"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safeEmbed.includeTimestamp !== false}
                    onChange={(e) => updateEmbed({ includeTimestamp: e.target.checked })}
                    className="w-4 h-4 accent-[var(--t-accent)]"
                  />
                  <span>Zeitstempel anzeigen</span>
                </label>
              </div>

              {/* Dynamic Embed Fields */}
              <div className="sm:col-span-2 space-y-2 pt-2 border-t border-[var(--t-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold t-muted">Embed-Felder ({fields.length}/10)</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateEmbed({
                        fields: [...fields.slice(0, 9), { name: 'Feld', value: 'Wert', inline: true }],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-[var(--t-border)] hover:border-[var(--t-accent)] rounded cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Feld hinzufügen
                  </button>
                </div>
                {fields.map((field, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={field.name}
                      onChange={(e) => {
                        const next = [...fields];
                        next[idx] = { ...field, name: e.target.value };
                        updateEmbed({ fields: next });
                      }}
                      placeholder="Titel"
                      className="col-span-4 px-2 py-1 text-xs t-input"
                    />
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => {
                        const next = [...fields];
                        next[idx] = { ...field, value: e.target.value };
                        updateEmbed({ fields: next });
                      }}
                      placeholder="Inhalt"
                      className="col-span-5 px-2 py-1 text-xs t-input"
                    />
                    <label className="col-span-2 inline-flex items-center gap-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(field.inline)}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...field, inline: e.target.checked };
                          updateEmbed({ fields: next });
                        }}
                      />
                      <span>Inline</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => updateEmbed({ fields: fields.filter((_, i) => i !== idx) })}
                      className="col-span-1 text-red-400 hover:text-red-300 cursor-pointer flex justify-center"
                      aria-label="Feld entfernen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Realistic Discord Dark-Mode Live Preview */}
      <div className="rounded-lg bg-[#313338] text-[#dbdee1] p-4 border border-black/30 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#949ba4] pb-1 border-b border-white/10">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Eye className="w-3.5 h-3.5" /> Live Discord-Vorschau
          </span>
          <span>Heute um {new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>

        <div className="flex items-start gap-3 pt-1">
          <div className="w-9 h-9 rounded-full bg-[#5865F2] text-white font-bold text-xs flex items-center justify-center shrink-0">
            M2
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-white">{botName}</span>
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#5865F2] text-white leading-none">
                APP
              </span>
            </div>

            {message.trim() && (
              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-[#dbdee1]">
                {previewPlaceholders(message, serverName)}
              </p>
            )}

            {safeEmbed.enabled && (
              <div
                className="max-w-lg rounded bg-[#2b2d31] p-3 border-l-4 space-y-2"
                style={{ borderLeftColor: safeEmbed.color || '#5865F2' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    {safeEmbed.title && (
                      <p className="text-sm font-semibold text-white">
                        {previewPlaceholders(safeEmbed.title, serverName)}
                      </p>
                    )}
                    {safeEmbed.description && (
                      <p className="text-xs text-[#dbdee1] whitespace-pre-wrap">
                        {previewPlaceholders(safeEmbed.description, serverName)}
                      </p>
                    )}
                  </div>
                  {safeEmbed.thumbnailUrl && (
                    <img
                      src={safeEmbed.thumbnailUrl}
                      alt=""
                      className="w-14 h-14 rounded object-cover shrink-0"
                    />
                  )}
                </div>

                {fields.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {fields.map((f, i) => (
                      <div key={i} className={f.inline ? 'col-span-1' : 'col-span-2'}>
                        <p className="text-[11px] font-semibold text-white">
                          {previewPlaceholders(f.name, serverName)}
                        </p>
                        <p className="text-xs text-[#b5bac1]">
                          {previewPlaceholders(f.value, serverName)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {safeEmbed.imageUrl && (
                  <img
                    src={safeEmbed.imageUrl}
                    alt=""
                    className="w-full max-h-48 object-cover rounded mt-2"
                  />
                )}

                {(safeEmbed.footer || safeEmbed.includeTimestamp !== false) && (
                  <p className="text-[11px] text-[#949ba4] pt-1">
                    {previewPlaceholders(safeEmbed.footer || '', serverName)}
                    {safeEmbed.footer && safeEmbed.includeTimestamp !== false ? ' • ' : ''}
                    {safeEmbed.includeTimestamp !== false ? 'Heute' : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
