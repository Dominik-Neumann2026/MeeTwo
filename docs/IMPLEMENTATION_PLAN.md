# MeeTwo – Implementierungsplan (Phasen 1 bis 10)

**Grundprinzip:** Bestehende Funktionen bleiben erhalten und rückwärtskompatibel. Keine Umstellung weg von PostgreSQL + Drizzle ORM. Keine Premium-Sperren. Reihenfolge entsprechend Empfehlung: **Audit → Dashboard & Plugin-UX → Plugin-Engine & Minimale Berechtigungen → Reale Discord-Plugins → Slash-Commands → DB-Normalisierung → Sicherheit → Tests → Performance/Sharding**.

---

## Übersicht der Entwicklungsphasen

### PHASE 1 – Repository-Analyse & Bestandsaufnahme *(Abgeschlossen)*
- Vollständige Code-Analyse aller 27 Quelldateien, 25 API-Routen, 8 DB-Tabellen, 7 Discord-Events und 24 Slash-Commands.
- Erstellung von `docs/PROJECT_AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/FEATURE_MATRIX.md` und `docs/IMPLEMENTATION_PLAN.md`.
- Baseline-Verifikation (`npm run lint`, `npm run build`).

---

### PHASE 2 – Zielarchitektur, Plugin-Engine & Minimale Bot-Berechtigungen
**Ziel:** Technisches Fundament schaffen, ohne bestehende Funktionen zu brechen.
- `src/plugins/core/types.ts` – Einheitliches `MeeTwoPlugin`-Interface, Event- & Command-Kontexte, Validierungsvertrag.
- `src/plugins/core/registry.ts` – Zentrale `PluginRegistry` (`register`, `initialize`, `dispatchEvent`, `getPluginMetadata`, `shutdown`).
- `src/plugins/core/permissions.ts` – Ersetzt `permissions=8` (Administrator) durch minimale, explizite Discord-Berechtigungs-Bitmaske + Rollenhierarchie- und Bot-Permission-Checks.
- `src/plugins/core/placeholders.ts` – Zentrale Platzhalter-Auflösung (`{user}`, `{username}`, `{server}`, `{membercount}`, `{level}`, `{xp}`, `{rank}`, `{date}`, `{time}`, `{channel}`).
- `src/server/discordBot.ts` – Realistische Sharding-Metadaten (kein vorgetäuschtes `shardingReady: true`), saubere Anbindung an `PluginRegistry`, Entfernung von `postedToDiscord: posted || true`.
- Dokumentation: `docs/PLUGIN_SYSTEM.md`.

---

### PHASE 3 – Dashboard-Umbau (MEE6-Bedienkonzept & Einheitliche Plugin-Oberfläche)
**Ziel:** `src/components/OverviewAndModules.tsx` (2.869 LOC) modularisieren und ein durchgängiges, einheitliches Plugin-Dashboard schaffen.
- `src/App.tsx`: Klare linke Hauptnavigation (Logo, Serverauswahl, Übersicht, Plugins, Rangliste, Befehle, Server-Generator, Servereinstellungen, Aktivitätsprotokoll, Bot-Einstellungen, Team & Sicherheit, Themes).
- `src/components/plugins/PluginWorkspace.tsx`: Zweispaltiger Plugin-Bereich mit **linker Plugin-Navigation** (Kategorien, Icons, Namen, Aktivierungsstatus) und **rechtem Konfigurationsbereich**.
- `src/components/plugins/PluginPageShell.tsx`: Einheitliche Hülle für jedes Plugin (Titel, Beschreibung, Aktivieren/Deaktivieren-Schalter, Dirty-State-Erkennung, schwebende „Ungespeicherte Änderungen – Verwerfen / Speichern“-Leiste, Test-Button, Lade-/Fehler-/Erfolgsanzeige).
- `src/components/plugins/DiscordMessageEditor.tsx`: Zentraler Nachrichten- & Embed-Editor (Inhalt, Embed-Titel, Beschreibung, Farbe, Thumbnail, Bild, Footer, Zeitstempel, dynamische Felder, Platzhalter-Chips & realitätsnahe Discord-Vorschau).
- `src/components/plugins/ChannelRoleSelect.tsx`: Wiederverwendbare Dropdowns für Server-Kanäle und -Rollen (gespeist aus `guild_channels`/`guild_roles` sowie Live-Discord-Sync-API).
- Aufspaltung der Plugin-Einstellungsseiten in eigenständige, übersichtliche Komponenten unter `src/components/plugins/pages/`.

---

### PHASE 4 – Plugin-Backend & Vollständiges Discord-Event-System
**Ziel:** Alle Discord-Events sauber über `PluginRegistry` verteilen und persistente Hintergrundaufgaben ermöglichen.
- Erweiterung der Gateway-Intents (`GuildVoiceStates`, `GuildInvites`, `GuildModeration`).
- Event-Handler für: `interactionCreate` (Slash Commands, Buttons, Select-Menus, Modals), `messageCreate`, `guildMemberAdd`, `guildMemberRemove`, `guildMemberUpdate`, `messageReactionAdd`, `messageReactionRemove`, `voiceStateUpdate`, `channelCreate`/`Delete`, `roleCreate`/`Delete`, `guildCreate`/`Delete`.
- `src/plugins/core/scheduler.ts`: Persistenter Background-Worker für zeitgesteuerte Aufgaben (überlebt Neustarts).
- Live-Discord-Sync-Endpunkt (`GET /api/guilds/:guildId/discord-resources`) für reale Rollen & Kanäle.
- Dokumentation: `docs/DISCORD_INTEGRATION.md`.

---

### PHASE 5 – Vollständige Implementierung der Plugins (Kategorien A–N)
Schrittweise echte Discord- & Backend-Logik pro Plugin:
1. **A – Moderation**: Anti-Spam (Sliding Window), Emoji-Spam, echte Discord-Sanktionen (`timeout`/`kick`/`ban` mit Hierarchie-Check), `/unban`, strukturierte Warnungshistorie, Moderatorenübersicht.
2. **B – Community**: Welcome/Goodbye Embeds & Cards, Private DMs, Auto-Roles (ID-basiert), Booster-Benachrichtigungen, echte Reaction-/Button-Roles (Normal, Unique, Verify).
3. **C – Leveling**: Serverseitige XP-Cooldowns, `announceChannel`-Routing, `noXpRoles`, Voice-XP via `voiceStateUpdate`, individuelle Rank-Cards.
4. **D – Custom Commands**: Guild-Slash-Command-Sync, Embed-Antworten, Rollen-/Kanalaktionen, Bedingungen, Cooldown-Enforcement.
5. **E – Automation**: Vollständige IF-THEN-Engine für alle 10 Trigger und 7 Aktionen inkl. Bedingungen und Mehrfachaktionen.
6. **F & G – Giveaways & Polls**: Interaktive Button-Giveaways mit Bedingungen/Auto-Auslosung/Reroll; Einzel-/Mehrfachwahl-Polls mit Laufzeit & Auto-Auswertung.
7. **H – Economy**: 24h-Daily-Lock, `/work`-Cooldown, `/pay`-Transfers, Shop-Kauf (`/buy`) mit Rollenvergabe & Inventar.
8. **I – Ticketsystem**: Discord-Ticket-Panel mit Button, automatische private Kanäle mit Support-Rollen-Rechten, Claim/Close, Transkript-Speicherung.
9. **J – Social Notifications**: Adapter-System für RSS, Reddit, YouTube, Twitch, Kick mit Duplikatschutz & Fehlerlog.
10. **K & L – Utilities & Personalization**: Starboard, Invite-Tracker, Geburtstage, Temp-Voice, Statistik-Kanäle, Timer/Erinnerungen, Live-Embed-Versand, Info-Commands (`/serverinfo`, `/userinfo`), Live-Bot-Nickname & Presence.
11. **M & N – Music & AI (Optional)**: Erweiterte Queue-Steuerung/DJ-Rolle sowie optionaler KI-Helfer ohne Pflicht-Bezahl-API.

---

### PHASE 6 – Slash Commands & Command-System
- Serverbezogene Konfiguration aller Slash Commands (Aktivieren/Deaktivieren, Rollen, Cooldowns, Kanalbeschränkungen).
- Automatischer Sync von Custom Commands als Guild Application Commands bei Änderungen.
- Parallele Unterstützung von Prefix-Befehlen ohne Funktionsverlust.

---

### PHASE 7 – Datenbank & Persistenz vervollständigen
- Additive Erweiterung von `src/db/schema.ts` um die normalisierten Tabellen (`guild_plugin_configs`, `member_warnings`, `moderation_actions`, `automations`, `automation_executions`, `giveaways`, `giveaway_entries`, `polls`, `poll_votes`, `tickets`, `ticket_messages`, `economy_transactions`, `social_feeds`, `notification_history`, `scheduled_tasks`).
- Umstellung von `leaderboard_members` auf eindeutige `(guild_id, discord_user_id)`-Identifikation.
- Transaktionale Ausführung kritischer Operationen (`replaceGuildStructureFromBlueprint`, Economy-Transfers).
- **Migrations- & Rückfallplan:** Alle neuen Tabellen sind rein additiv (`CREATE TABLE IF NOT EXISTS`). `guilds.modules_config` bleibt les- und schreibbar, sodass bestehende Installationen ohne Datenverlust aktualisiert und bei Bedarf zurückgerollt werden können.
- Dokumentation: `docs/DATABASE.md`.

---

### PHASE 8 – Berechtigungen & Sicherheit
- Fix OAuth2 `postMessage` Origin (`window.location.origin` statt `*`).
- Eingrenzung von `?token=` ausschließlich auf SSE-Stream.
- Striktes Input-Validating (`Number.isInteger(guildId)`, Schema-Validierung für alle Plugin-Konfigurationen).
- Plugin-spezifische Berechtigungsprüfungen serverseitig (Owner/Admin/Mod/Viewer) + Rate-Limiting für API-Schreibrouten.
- Dokumentation: `docs/SECURITY.md`.

---

### PHASE 9 – Automatisierte Tests & Qualitätssicherung
- Einrichtung von Tests (`node:test` / Vitest) für:
  - Plugin-Registry, Konfigurationsvalidierung, Platzhalter-Engine, Berechtigungs-/Hierarchie-Checks
  - Alle Plugin-Module (deaktiviert, aktiviert, fehlende Discord-Rechte, ungültige Config, Multi-Server, API-Fehler)
  - API-Routen & RBAC-Zugriffsschutz
  - Datenbank-Repository & Migrations-Kompatibilität
- Dokumentation: `docs/TESTING.md`.

---

### PHASE 10 – Performance, Echtes Sharding & Produktionsbereitstellung
- Implementierung von `src/server/shardManager.ts` (echter `discord.js` `ShardingManager`).
- In-Memory-Caching mit TTL für Guild-Konfigurationen (Invalidierung bei `PATCH`), Rate-Limit-Backoff, Graceful Shutdown (`SIGINT`/`SIGTERM`).
- Abschließende Aktualisierung von `docs/FEATURE_MATRIX.md`, `docs/CHANGELOG.md`, `install.sh` und `SETUP.md`.
