import React, { useState } from 'react';
import { Check, Palette, Sun, Moon, X } from 'lucide-react';
import { THEMES, type AppTheme } from '../themes/themes';

interface ThemeStudioViewProps {
  activeTheme: AppTheme;
  onSelectTheme: (themeId: string) => void;
  isModal?: boolean;
  onClose?: () => void;
}

export const ThemeStudioView: React.FC<ThemeStudioViewProps> = ({
  activeTheme,
  onSelectTheme,
  isModal = false,
  onClose,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'dark' | 'light'>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredThemes = THEMES.filter((t) =>
    filterMode === 'all' ? true : t.mode === filterMode
  );

  const darkCount = THEMES.filter((t) => t.mode === 'dark').length;
  const lightCount = THEMES.filter((t) => t.mode === 'light').length;

  const content = (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--t-muted)] mb-1">
            <Palette className="w-3.5 h-3.5 text-[var(--t-accent)]" />
            <span>Design Studio</span>
            <span aria-hidden="true">·</span>
            <span>{THEMES.length} individuelle Designs</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            15 Themenwelten
          </h2>
          <p className="text-sm text-[var(--t-muted)] mt-1 max-w-2xl">
            Jedes Thema verändert Farbwelt, Typografie, Geometrie, Hintergrundstruktur und Fotografie der gesamten Plattform in Echtzeit.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[var(--t-surface-alt)] border border-[var(--t-border)] rounded-[var(--t-radius-sm)]">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--t-radius-sm)] transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                  : 'text-[var(--t-muted)] hover:text-[var(--t-text)]'
              }`}
            >
              Alle ({THEMES.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('dark')}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--t-radius-sm)] transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                filterMode === 'dark'
                  ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                  : 'text-[var(--t-muted)] hover:text-[var(--t-text)]'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>Dark ({darkCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('light')}
              className={`px-3 py-1.5 text-xs font-medium rounded-[var(--t-radius-sm)] transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                filterMode === 'light'
                  ? 'bg-[var(--t-accent)] text-[var(--t-accent-fg)]'
                  : 'text-[var(--t-muted)] hover:text-[var(--t-text)]'
              }`}
            >
              <Sun className="w-3 h-3" />
              <span>Light ({lightCount})</span>
            </button>
          </div>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="p-2 border border-[var(--t-border)] rounded-[var(--t-radius-sm)] text-[var(--t-muted)] hover:text-[var(--t-text)] bg-[var(--t-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 15-Theme Visual Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredThemes.map((theme, idx) => {
          const isSelected = theme.id === activeTheme.id;
          const imgErr = Boolean(failedImages[theme.id]);

          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              style={{
                backgroundColor: theme.colors.surface,
                borderColor: isSelected ? theme.colors.accent : theme.colors.border,
                borderRadius: theme.radius,
                color: theme.colors.text,
              }}
              className="group text-left overflow-hidden border transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-accent)] cursor-pointer flex flex-col"
            >
              {/* Photographic Header */}
              <div className="relative h-36 w-full overflow-hidden">
                {!imgErr ? (
                  <img
                    src={theme.heroImage}
                    alt={theme.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [theme.id]: true }))
                    }
                    style={{
                      filter: theme.heroFilter,
                      objectPosition: theme.heroPosition,
                    }}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="w-full h-full"
                    style={{
                      background: `linear-gradient(135deg, ${theme.colors.bg}, ${theme.colors.accent})`,
                    }}
                  />
                )}

                <div
                  className="absolute inset-0"
                  style={{ background: theme.colors.scrim }}
                />

                {/* Top quiet index + active check */}
                <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-xs text-white/90">
                  <span className="font-mono tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {theme.category}
                  </span>
                  {isSelected && (
                    <span
                      style={{
                        backgroundColor: theme.colors.accent,
                        color: theme.colors.accentFg,
                        borderRadius: theme.radiusSm,
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold"
                    >
                      <Check className="w-3 h-3" />
                      <span>Aktiv</span>
                    </span>
                  )}
                </div>

                {/* Title in theme's actual display font */}
                <div className="absolute bottom-3 left-3.5 right-3.5">
                  <h3
                    style={{
                      fontFamily: theme.fontDisplay,
                      letterSpacing: theme.letterSpacingDisplay,
                    }}
                    className="text-xl font-bold text-white leading-tight"
                  >
                    {theme.name}
                  </h3>
                </div>
              </div>

              {/* Preview Body in theme's actual palette & font */}
              <div
                className="p-4 flex-1 flex flex-col justify-between gap-3"
                style={{ fontFamily: theme.fontSans }}
              >
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: theme.colors.muted }}
                >
                  {theme.subtitle}
                </p>

                {/* Swatches + Typographic Metadata */}
                <div
                  className="pt-3 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: theme.colors.border }}
                >
                  <div className="flex items-center gap-1.5">
                    {[
                      theme.colors.bg,
                      theme.colors.surface,
                      theme.colors.border,
                      theme.colors.accent,
                    ].map((swatch, sIdx) => (
                      <span
                        key={sIdx}
                        style={{
                          backgroundColor: swatch,
                          borderColor: theme.colors.border,
                          borderRadius: theme.radius === '0px' ? '0px' : '9999px',
                        }}
                        className="w-4 h-4 border block shrink-0"
                      />
                    ))}
                  </div>
                  <div
                    className="text-[11px] flex items-center gap-1.5 truncate"
                    style={{ color: theme.colors.muted }}
                  >
                    <span>{theme.mode === 'dark' ? 'Dark' : 'Light'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{theme.fontLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{theme.radiusLabel}</span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-6xl max-h-[90vh] overflow-y-auto t-surface p-6 sm:p-8">
          {content}
        </div>
      </div>
    );
  }

  return content;
};
