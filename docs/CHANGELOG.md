# MeeTwo Changelog

## [2.0.0] – Vollständiger Plugin-Ausbau, Datenbank-Normalisierung & MEE6-orientiertes Dashboard

### Hinzugefügt
- **16 modulare Plugins (`src/plugins/`)** mit einheitlichem Vertrag (`MeeTwoPlugin`), Validierung, Discord-Event-Dispatching & Test-Aktionen:
  `automod`, `automation`, `welcome`, `leveling`, `reactionRoles`, `custom-commands`, `giveaways`, `polls`, `economy`, `ticketing`, `socialAlerts`, `utilities`, `personalizer`, `music`, `web3`, `ai`.
- **17 neue PostgreSQL-Tabellen** (insgesamt 25 Tabellen via Drizzle ORM auf Cloud SQL angewendet & verifiziert):
  `guild_plugin_configs`, `member_warnings`, `moderation_actions`, `automations`, `automation_executions`, `giveaways`, `giveaway_entries`, `polls`, `poll_votes`, `tickets`, `ticket_messages`, `economy_transactions`, `member_inventory`, `social_feeds`, `notification_history`, `guild_birthdays`, `scheduled_tasks`.
- **MEE6-orientierte Plugin-Oberfläche (`src/components/plugins/`)**:
  - `PluginWorkspace.tsx` (kategorisierte Plugin-Navigation links + Live-Konfiguration rechts)
  - `PluginPageShell.tsx` (Master-Schalter, Test-Button, schwebende „Änderungen speichern / Verwerfen“-Leiste)
  - `DiscordMessageEditor.tsx` (Embed-Builder, klickbare Platzhalter & Discord-Dark-Mode-Live-Vorschau)
  - `ChannelRoleSelect.tsx` (Live-Kanäle & Rollen vom Discord-Server mit DB-Fallback)
- **Persistenter Background-Scheduler** (`src/plugins/core/scheduler.ts`) für Giveaways, Umfragen, Erinnerungen, Geburtstage, Timer & SSRF-geprüfte Social/RSS-Feeds.
- **Produktions-ShardingManager** (`src/server/shardManager.ts`) & Graceful Shutdown (`SIGINT`/`SIGTERM`).
- **Neue API-Routen**: `GET /api/plugins`, `GET /api/guilds/:id/discord-resources`, `GET /api/guilds/:id/warnings`, `PATCH /api/guilds/:id/plugins/:pluginId`, `POST /api/guilds/:id/plugins/:pluginId/test`, `POST /api/guilds/:id/commands/sync-discord`.
- **Automatisierte Testsuiten** (`tests/permissions.test.ts`, `tests/placeholders.test.ts`, `tests/plugins.test.ts`, `tests/security.test.ts`).
- **Vollständige Projektdokumentation** (`PLUGIN_SYSTEM.md`, `DATABASE.md`, `DISCORD_INTEGRATION.md`, `SECURITY.md`, `TESTING.md`).

### Geändert & Gehärtet
- **Minimale Bot-Berechtigungen**: `permissions=8` (Administrator) vollständig entfernt und durch explizites Minimal-Bitfield ersetzt.
- **Rollen-Hierarchie & Berechtigungsprüfungen** vor allen Moderations- und Rollenaktionen ergänzt.
- **Sicherheit**: Query-Tokens auf SSE `/events` beschränkt, exakte `postMessage`-Origin im Discord-OAuth2-Flow, strikte `parseId()`-Validierung auf allen Routen, Sliding-Window-Rate-Limiting und ehrliche `postedToDiscord`/`shardingActive`-Statusmeldungen.

## [1.0.0] – Phase 1 Repository-Audit & Architektur-Dokumentation
- Erstes vollständiges Audit (`PROJECT_AUDIT.md`, `ARCHITECTURE.md`, `FEATURE_MATRIX.md`, `IMPLEMENTATION_PLAN.md`).
