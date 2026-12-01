# MeeTwo Plugin-System

Alle Funktionen von MeeTwo sind als einheitliche, vollständig kostenlose Plugins nach dem `MeeTwoPlugin<TConfig>`-Vertrag (`src/plugins/core/types.ts`) umgesetzt.

## Einheitliche Plugin-Architektur

Jedes Plugin besitzt:
- **Eindeutige Plugin-ID** (`id`) & Metadaten (`name`, `description`, `category`, `icon`, `configVersion`)
- **Minimale Discord-Berechtigungen** (`requiredBotPermissions`)
- **Standard-Konfiguration** (`getDefaultConfig()`)
- **Server-seitige Validierung** (`validateConfig(raw)`)
- **Aktivierungsprüfung pro Server** (`isEnabled(modules)`)
- **Optionale Discord-Event-Handler** (`handleDiscordEvent(event, ctx)`)
- **Optionale Lifecycle-Hooks** (`initialize()`, `shutdown()`)

## Registrierte Plugins (16 Module)

| Plugin-ID | Kategorie | Hauptfunktionen |
|---|---|---|
| `automod` | Moderation | Anti-Spam (Sliding Window), Bad-Words, Invites, externe Links, Anti-Caps, Mass-Mentions, Emoji-Spam, Spoiler-Spam, echte Sanktionen (`warn`/`timeout`/`kick`/`ban`) |
| `automation` | Moderation & Workflow | Zentraler IF-THEN Editor (10 Trigger, Bedingungen, Multi-Aktionen, Ausführungsprotokoll) |
| `welcome` | Community | Begrüßungs-Embeds, Auto-Roles mit Hierarchieprüfung, private DMs, Goodbye-Nachrichten, Server-Boost-Alerts |
| `reactionRoles` | Community | Button-Panels (`rr:<menuId>:<idx>`) & Emoji-Reaktionen in den Modi `normal`, `unique`, `verify` |
| `leveling` | Engagement | XP-Multiplikator, Cooldowns, Voice-XP, Level-Up-Kanal, No-XP Kanäle/Rollen, Level-Rollenbelohnungen |
| `custom-commands` | Engagement | Eigene Text- & Slash-Commands pro Server inkl. Discord Guild-Sync & Per-User Cooldowns |
| `giveaways` | Engagement | Interaktive Button-Teilnahme (`gw:enter:<id>`), Rollenfilter, automatische Gewinnerziehung & Reroll |
| `polls` | Engagement | Einzel-/Mehrfachwahl-Umfragen (`poll:vote:<id>:<idx>`), Live-Fortschrittsbalken, Rollenbeschränkung |
| `economy` | Engagement | Virtuelle Währung, 24h Daily-Cooldown, 1h Work-Cooldown, `/pay` Transfers, `/shop`, `/buy` (mit Rollenvergabe), `/inventory` |
| `ticketing` | Verwaltung | Ticket-Panel (`ticket:create`), private Discord-Kanäle unter Kategorie mit Support-Rollenrechten, Claim/Close & PostgreSQL-Transkripte |
| `socialAlerts` | Benachrichtigungen | SSRF-geprüfte Adapter für Reddit, YouTube Atom, RSS/Podcast, Twitch & Kick mit Duplikaterkennung |
| `utilities` | Tools | Starboard, Temp-Voice-Kanäle, Invite-Tracker, Geburtstage, persistente Erinnerungen, Timer & Live Embed-Builder |
| `personalizer` | Personalisierung | Bot-Nickname pro Server, Online/Idle/DND-Status, Aktivitätstyp & Dashboard-Akzentfarbe |
| `music` | Optional | Play/Pause/Resume/Skip/Stop/Queue, DJ-Rollenprüfung, Lautstärke & 24/7-Einstellungen |
| `web3` | Optional | Krypto-Ticker, NFT-Alerts & Token-Gated-Rollen |
| `ai` | Optional | Optionaler `/ai` Assistent (100% kostenlos lokal, optional mit serverseitigem `GEMINI_API_KEY`) |

## Event-Ausführungsreihenfolge

Die `PluginRegistry` (`src/plugins/core/registry.ts`) führt `automod` bei `messageCreate` immer als erstes aus. Blockiert Auto-Mod eine Nachricht (`return true`), wird die weitere Verarbeitung (z. B. XP-Vergabe oder Präfix-Befehle) sauber gestoppt.

## API-Endpunkte

- `GET /api/plugins` – Liefert den gesamten Plugin-Katalog inkl. erforderlicher Bot-Berechtigungen.
- `PATCH /api/guilds/:guildId/plugins/:pluginId` – Validiert und speichert die Plugin-Konfiguration pro Server in `guild_plugin_configs` und `guilds.modules_config`.
- `POST /api/guilds/:guildId/plugins/:pluginId/test` – Führt eine reale Testaktion im verbundenen Discord-Server oder Mod-Log aus.
