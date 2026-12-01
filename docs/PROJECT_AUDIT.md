# MeeTwo – Projekt-Audit & Bestandsaufnahme (Phase 1)

**Stand:** 2026-12-01  
**Codebasis:** 27 TypeScript/TSX-Quelldateien (~13.253 Zeilen Code) + Deployment-Skripte (`install.sh`, `SETUP.md`)  
**Tech-Stack:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide React, Motion, Node.js, Express 4, `discord.js` 14.28.1, PostgreSQL + Drizzle ORM (`node-postgres`), Firebase Authentication + Discord OAuth2 + RFC 6238 TOTP 2FA.

---

## 1. Repository-Struktur & Dateiinventar

| Bereich | Datei | Zeilen | Aufgabe |
|---|---|---:|---|
| **Server-Einstieg** | `server.ts` | 1.060 | Express-HTTP-Server, 25 REST/SSE-Endpunkte, Discord OAuth2 Callback, Vite-Dev-Middleware / Static-Dist-Auslieferung |
| **Frontend-Einstieg** | `src/App.tsx` | 1.121 | 3-stufiges Routing (`PlatformLanding` → `ServerSelectorView` → Dashboard), Firebase/Discord Auth-Hydration, SSE-Client, Theme/i18n-State |
| **Dashboard-Module** | `src/components/OverviewAndModules.tsx` | 2.869 | **Monolith:** Übersicht + 11 Plugin-Konfigurations-Subtabs in einer einzigen Datei |
| **Landing Page** | `src/components/PlatformLanding.tsx` | 769 | Öffentliche Plattform-Startseite mit Discord-Kanal-Vorschau, 22-Plugin-Explorer, Login-Modal & 2FA-Prompt |
| **Server-Auswahl** | `src/components/ServerSelectorView.tsx` | 223 | „Wähle einen Server aus“-Kartenübersicht nach dem Login |
| **Befehle & Konsole** | `src/components/CommandsAndConsole.tsx` | 535 | Befehls-Konfigurator (Create/Edit/Toggle/Delete) + Live-Befehls-Testkonsole |
| **RBAC & Sicherheit** | `src/components/RbacAndSecurityView.tsx` | 624 | Rollen-/Berechtigungsmatrix, Multi-Tenant Team-Mitgliedschaften, TOTP-2FA-Setup, Discord OAuth2/Bot-Status |
| **Server-Generator** | `src/components/ServerGeneratorView.tsx` | 382 | 3 Blueprint-Vorlagen (Gaming, Tech/SaaS, Creator), visueller Rollen-/Kanal-Builder, JSON-Export & Discord-Push |
| **Audit-Protokoll** | `src/components/AuditLogsView.tsx` | 209 | Durchsuchbares, filterbares Audit- & Moderations-Log mit Live-SSE-Indikator |
| **Öffentliches Verzeichnis** | `src/components/PublicDirectoryView.tsx` | 236 | Öffentliches Server-Verzeichnis & XP-Ranglisten |
| **Themes** | `src/components/ThemeStudioView.tsx`, `src/themes/themes.ts` | 896 | 15 umschaltbare visuelle Themes inkl. Typografie, Farben & generierter Bildassets |
| **Bot-Engine** | `src/server/discordBot.ts` | 989 | **Monolith:** Discord-Client, Slash-Command-Builder/Handler, Event-Listener, Mod-Log-Embeds, Blueprint-Push, Unified Command Engine |
| **Standardwerte** | `src/server/defaults.ts` | 620 | `ALL_PERMISSIONS`, `computeShardId`, `createDefaultModulesConfig`, 25 `DEFAULT_COMMANDS`, `DEFAULT_ROLES`, `DEFAULT_CHANNELS`, 3 `SERVER_GENERATOR_TEMPLATES` |
| **Bot-Lokalisierung** | `src/server/botLocalization.ts` | 217 | 8-sprachige Bot-Antworten (`de`, `en`, `es`, `fr`, `pt`, `it`, `tr`, `ja`) |
| **Session & 2FA** | `src/server/session.ts`, `src/server/totp.ts` | 170 | HMAC-SHA256-signierte Kurzzeit-Tokens (`discord_session`, `oauth_state`, `totp_verified`), RFC-6238-TOTP mit QR-Code |
| **Datenbank** | `src/db/schema.ts`, `src/db/repository.ts`, `src/db/index.ts`, `src/db/drizzle.config.ts` | 1.370 | Drizzle-Schema (8 Tabellen), Connection Pool (`max: 10`), Repository-Layer & In-Memory SSE-Event-Bus |
| **Auth-Middleware** | `src/middleware/auth.ts` | 126 | `requireAuth` (Discord-Session + Firebase ID Token), `requireTwoFactorPassed`, `requireMinRole` |
| **i18n & API & Types** | `src/i18n/translations.ts`, `src/lib/api.ts`, `src/types/meetwo.ts` | 818 | 8-sprachige UI-Texte, In-Memory Bearer-Token API-Client, TypeScript-Interfaces |
| **Deployment** | `install.sh`, `SETUP.md`, `.env.example` | — | Debian 11/12/13 & Ubuntu 24/25/26 Installer inkl. automatischer Plesk-Erkennung, Port 8500 & Certbot-HTTPS |

---

## 2. Erfasste API-Endpunkte (`server.ts` – 25 Routen)

### Öffentlich (ohne Authentifizierung)
1. `GET /api/health` – Service-Status & `getBotRuntimeStatus()`
2. `GET /api/public/servers` – Öffentliches Server-Verzeichnis (Suche & Sprachfilter)
3. `GET /api/public/leaderboard/:guildId` – Öffentliche XP-Rangliste eines Servers
4. `GET /api/auth/discord/url` – Erzeugt signierten Discord-OAuth2-Autorisierungslink (`identify email guilds`)
5. `GET /auth/discord/callback` (+ `/auth/discord/callback/`) – Tauscht Code gegen Token, importiert bis zu 10 verwaltbare Discord-Server (`OWNER` / `MANAGE_GUILD` / `ADMINISTRATOR`), sendet Session-Token via `window.opener.postMessage`

### Authentifizierung & 2FA (`requireAuth`)
6. `GET /api/auth/me` – Aktuelles Benutzerprofil, Bot-Status, Discord Redirect URI
7. `POST /api/2fa/setup` – Generiert TOTP-Secret + QR-Data-URL
8. `POST /api/2fa/enable` – Verifiziert 6-stelligen Code, aktiviert TOTP, gibt `totpToken` zurück
9. `POST /api/2fa/verify` – Prüft TOTP-Code beim Login
10. `POST /api/2fa/disable` – Deaktiviert TOTP nach Code-Verifizierung

### Multi-Tenant Server & Konfiguration (`requireAuth`, `requireTwoFactorPassed`)
11. `GET /api/guilds` – Listet eigene + geteilte Server (erstellt Fallback-Workspace beim Erstlogin)
12. `POST /api/guilds` – Erstellt neuen Server-Workspace
13. `GET /api/guilds/:guildId/snapshot` – Vollständiger Guild-Snapshot (Settings, Commands, Roles, Channels, Logs, Members, Memberships, Templates)
14. `PATCH /api/guilds/:guildId` – Aktualisiert Kerneinstellungen & komplettes `modulesConfig` JSONB (Rolle ≥ `admin`)

### Team-Mitgliedschaften (Co-Admins)
15. `GET /api/guilds/:guildId/memberships` – Teamliste
16. `POST /api/guilds/:guildId/memberships` – Teammitglied per E-Mail & Rolle (`admin`/`moderator`/`viewer`) einladen (Rolle ≥ `admin`)
17. `DELETE /api/guilds/:guildId/memberships/:membershipId` – Teammitglied entfernen (Rolle = `owner`)

### Befehle & Live-Konsole
18. `POST /api/guilds/:guildId/commands` – Custom Command anlegen (Rolle ≥ `admin`)
19. `PATCH /api/guilds/:guildId/commands/:cmdId` – Befehl bearbeiten/toggeln (Rolle ≥ `moderator`)
20. `DELETE /api/guilds/:guildId/commands/:cmdId` – Befehl löschen (Rolle ≥ `admin`)
21. `POST /api/guilds/:guildId/commands/execute` – Befehl über `executeCommandEngine()` ausführen (Rolle ≥ `moderator`)

### Rollen, Generator & Logs/SSE
22. `POST /api/guilds/:guildId/roles`, `PATCH /api/guilds/:guildId/roles/:roleId`, `DELETE /api/guilds/:guildId/roles/:roleId` – Rollen-CRUD (Rolle ≥ `admin`)
23. `POST /api/guilds/:guildId/generator/apply` – Ersetzt Rollen/Kanäle aus Blueprint & pusht optional live zu Discord (Rolle ≥ `admin`)
24. `GET /api/guilds/:guildId/logs`, `POST /api/guilds/:guildId/logs/test-automod` – Logs lesen / Auto-Mod-Test auslösen
25. `GET /api/guilds/:guildId/events` – Server-Sent Events (SSE) für Echtzeit-Updates (`audit_log`, `guild_updated`)

---

## 3. Erfasste Datenbanktabellen (`src/db/schema.ts` – 8 Tabellen)

PostgreSQL mit Drizzle ORM (`pg-core`):
1. `users` – Benutzerkonten (`uid` unique, `email`, `authProvider`, `discordId`, `systemRole`, `totpEnabled`, `totpSecret`)
2. `guilds` – Server-Workspaces (`discordGuildId` unique, `slug` unique, `prefix`, `language`, `modLogChannel`, `welcomeChannel`, `ownerUid`, `memberCount`, `shardId`, `isPublicLeaderboard`, `botConnected`, `modulesConfig` als großes JSONB-Objekt mit 12 Unterobjekten)
3. `guild_memberships` – Multi-Tenant Dashboard-Zugriffsrechte (`guildId` FK cascade, `userUid`, `userEmail`, `role`)
4. `guild_commands` – Built-in & Custom Commands pro Server (`name`, `category`, `responseTemplate`, `requiredRole`, `cooldownSeconds`, `enabled`, `isCustom`, `usageCount`)
5. `guild_roles` – Rollen & Berechtigungs-Arrays (`name`, `color`, `position`, `discordRoleId`, `permissions` JSONB, `dashboardAccess`)
6. `guild_channels` – Kanalstruktur (`categoryName`, `name`, `type`, `topic`, `isPrivate`, `allowedRoles` JSONB, `discordChannelId`)
7. `audit_logs` – Protokolleinträge (`logType`, `severity`, `action`, `actorName`, `targetName`, `channelName`, `details`, `postedToDiscord`)
8. `leaderboard_members` – Mitglieder-Statistiken (`discordUserId`, `username`, `xp`, `level`, `messagesCount`, `coins`, `warnings`, `invites`, `roleName`)

**Strukturelle Defizite im Schema:**
- Keine dedizierten relationalen Tabellen für Plugin-Konfigurationen mit Versionierung, Verwarnungen (`member_warnings`), Moderationsaktionen (`moderation_actions`), Automationen (`automations`, `automation_executions`), Giveaways (`giveaways`, `giveaway_entries`), Umfragen (`polls`, `poll_votes`), Tickets (`tickets`, `ticket_messages`), Economy-Transaktionen (`economy_transactions`), Social-Feeds & Benachrichtigungshistorie (`social_feeds`, `notification_history`) oder geplante Aufgaben (`scheduled_tasks`).
- `leaderboard_members` hat keinen eindeutigen zusammengesetzten Index auf `(guild_id, discord_user_id)` und wird in `repository.ts` aktuell per `username` statt per stabiler `discordUserId` gesucht.

---

## 4. Erfasste Discord-Events & Befehle (`src/server/discordBot.ts`)

### Aktive Gateway-Intents (5)
- `Guilds`, `GuildMessages`, `MessageContent`, `GuildMembers`, `GuildMessageReactions`
- **Fehlend für vollständige Plugins:** `GuildVoiceStates` (Voice-XP & Temp-Voice), `GuildInvites` (Invite-Tracker), `GuildModeration` (Audit-Log-Sync).

### Aktive Event-Handler (7)
1. `ready` – Setzt Status, registriert 24 globale Slash-Commands über `REST` (`Routes.applicationCommands`)
2. `interactionCreate` – Verarbeitet ausschließlich `ChatInputCommandInteraction` (keine Buttons, Select-Menus, Modals oder Autocomplete)
3. `guildMemberAdd` – Auto-Role (per Rollenname), Welcome-Embed in Textkanal, optionale DM, Audit-Log
4. `guildMemberRemove` – Goodbye-Textnachricht im Welcome-Kanal
5. `guildCreate` / `guildDelete` – Aktualisiert lediglich `connectedGuildCount`
6. `messageCreate` – Teilweiser Auto-Mod-Check, XP-Vergabe (+ Level-Up-Nachricht + Rollenbelohnung), Prefix-Befehlsausführung

### Registrierte globale Slash-Commands (24) & Default-Commands (25)
- Moderation: `/ban`, `/kick`, `/mute`, `/unmute`, `/warn`, `/infractions`, `/clear`, `/slowmode`, `/lock`, `/unlock` (`/unban` fehlt im `buildGlobalSlashCommands()`, existiert nur in `DEFAULT_COMMANDS`!)
- Leveling: `/rank`, `/leaderboard`
- Economy & Engagement: `/daily`, `/work`, `/balance`, `/giveaway`, `/play`, `/skip`
- Utilities & Support: `/ticket`, `/poll`, `/birthday`, `/remind`, `/search`, `/crypto`

---

## 5. Tatsächliche Ausführungsprüfung (Realität vs. UI-Anzeige)

| Bereich | Tatsächlicher Ausführungsstand in Discord |
|---|---|
| **Moderation Slash-Commands** (`/ban`, `/kick`, `/mute`, `/unmute`, `/clear`, `/slowmode`, `/lock`, `/unlock`) | **Funktioniert teilweise:** Führt Discord-API-Aktionen aus, prüft aber **nicht** vorab Bot-Berechtigungen oder Rollenhierarchie gegenüber Zielmitgliedern; `/unban` fehlt als Slash-Command; `/warn` schreibt nur Zähler statt strukturierter Warn-Historie. |
| **Auto-Moderation** | **Teilweise:** `badWords`, `blockInvites`, `blockExternalLinks`, `massMentions`, `antiCaps`, `antiSpoilerSpam` löschen Nachrichten und loggen. **ABER:** `antiSpam` (Flood-Erkennung) und `antiEmojiSpam` werden im Bot-Code gar nicht geprüft! Außerdem wird `automod.punishment` (`mute`, `kick`, `ban`) nur als Text geloggt, **nicht** tatsächlich in Discord vollstreckt! |
| **Welcome & Goodbye** | **Funktioniert grundlegend:** Embed, Auto-Role & DM funktionieren. Aber keine Kanal-/Rollen-ID-Bindung (nur Namens-Matching), keine echten Platzhalter wie `{membercount}`, `{username}`, `{date}`, keine Boost-Meldungen. |
| **Leveling & XP** | **Teilweise:** Text-XP + Level-Up + Rollenbelohnung funktionieren. **ABER:** `cooldownSeconds` wird nicht erzwungen (jede Nachricht gibt XP!), `announceChannel` wird ignoriert (sendet immer in `message.channel`), `voiceXpEnabled` hat keinen `voiceStateUpdate`-Handler, `noXpRoles` fehlt komplett. |
| **Automationen (IF-THEN)** | **Nur UI + JSONB:** Regeln werden gespeichert, aber im Bot existiert **keinerlei** Ausführungs-Engine für Trigger/Bedingungen/Aktionen. |
| **Reaction Roles** | **Nur UI + JSONB:** Kein `messageReactionAdd`/`messageReactionRemove`- oder Button-Handler, kein Posten des Panels in Discord. |
| **Giveaways** | **Nur UI + JSONB:** `/giveaway` speichert ein JSON-Objekt, postet aber kein interaktives Giveaway-Embed mit Teilnahme-Button/Reaktion und hat keinen Scheduler für automatische Auslosung. |
| **Polls** | **Minimal:** `/poll` postet einfache Ja/Nein-Reaktionen (`👍`/`👎`), aber keine Mehrfachoptionen, Dauer, Rollenbeschränkung, Persistenz oder Auswertung. |
| **Economy** | **Minimal:** `/daily`, `/work`, `/balance` ändern `coins` (mit Cooldown-Lücke: kein 24h-Daily-Lock!). Shop-Käufe, Inventar und Geldtransfers (`/pay`) fehlen in Discord. |
| **Ticketing** | **Nur UI + JSONB:** `/ticket` fügt einen Eintrag ins JSONB-Array ein, erstellt aber **keinen** privaten Discord-Kanal, kein Ticket-Panel mit Button und keine Transkripte. |
| **Social Alerts** | **Nur UI + JSONB:** Kein Hintergrund-Poller für Twitch, YouTube, Kick, Reddit oder RSS, keine Duplikaterkennung. |
| **Utilities** (Starboard, Temp-Voice, Birthdays, Invite-Tracker, Stat-Counters, Timers, Embed-Builder) | **Nur UI + JSONB** (bzw. Text-Antworten bei `/birthday`, `/remind`, `/search`). Kein Starboard-Listener, kein `voiceStateUpdate`-Temp-Voice-Manager, kein Timer/Birthday-Scheduler, kein Live-Versand aus dem Embed-Builder. |
| **Bot Personalizer** | **Nur UI + JSONB:** Nickname und Presence (`Playing`/`Watching`/...) werden nie auf den Discord-Client bzw. Guild-Bot angewendet. |
| **Musik & KI** | **Musik:** Nur Queue-Array im JSONB, kein Voice-Playback. **KI:** Noch nicht implementiert. |

---

## 6. Kritische Fehler, Sicherheitslücken & Technische Schulden

1. **Übermäßige Bot-Berechtigung (`src/server/discordBot.ts:33`)**: `getBotInviteUrl()` fordert `permissions: '8'` (**Administrator**) an. Muss durch eine minimale, gezielte Berechtigungs-Bitmaske ersetzt werden.
2. **Vorgetäuschtes Sharding (`src/server/discordBot.ts:49`, `src/server/defaults.ts:19`, `src/db/repository.ts:451`)**: `shardingReady: true`, `shardsAllocated: 64` und `computeShardId()` simulieren einen 64-Shard-Cluster, obwohl aktuell nur eine einzelne `Client`-Instanz ohne `ShardingManager` läuft.
3. **Monolithische Komponenten & Bot-Datei**:
   - `src/components/OverviewAndModules.tsx` (2.869 Zeilen): Vermischt alle 12 Modul-UIs, keine einheitliche Plugin-Hülle, keine Erkennung ungespeicherter Änderungen (Dirty-State), kein zentraler Discord-Nachrichten-/Embed-Editor.
   - `src/server/discordBot.ts` (989 Zeilen): Vermischt Client-Lifecycle, Slash-Commands, Events, Mod-Logs und Geschäftslogik ohne Plugin-Registry.
4. **Fälschliche `postedToDiscord: true`-Markierung (`server.ts:994`, `src/server/discordBot.ts:841`)**: `postedToDiscord: posted || true` setzt das Flag auch dann auf `true`, wenn der Bot offline ist oder das Senden fehlgeschlagen ist.
5. **Discord OAuth2 `postMessage` & Origin-Prüfung (`server.ts:288`, `src/App.tsx:272`)**: Callback nutzt `postMessage(..., '*')` und Frontend erlaubt nur `.run.app` oder `localhost` – bricht Self-Hosting auf eigenen Domains! Muss auf `window.location.origin` umgestellt werden.
6. **Query-Token auf allen Routen (`src/middleware/auth.ts:26`)**: `?token=` wird global akzeptiert statt ausschließlich für den SSE-Endpunkt `/api/guilds/:guildId/events`.
7. **Fehlende `Number.isInteger(guildId)`-Validierung** auf mehreren Routen in `server.ts` (Zeilen 551, 603, 636, 678, 718, 748, 770, 807, 844, 877, 953, 968, 1005).
8. **Nicht-transaktionaler Blueprint-Austausch (`src/db/repository.ts:783-825`)**: `replaceGuildStructureFromBlueprint` löscht zuerst alle Rollen/Kanäle und fügt danach neu ein – ohne `db.transaction()`. Bei einem Fehler droht Datenverlust.
9. **Instabile Benutzer-Identifikation in `adjustMemberMetrics` (`src/db/repository.ts:832`)**: Sucht Mitglieder nach `username` statt nach stabiler Discord-User-ID (`discordUserId`).
10. **Fehlende Test-Suite & Git-Initialisierung**: Es existieren noch keine automatisierten Unit-/Integrations-/API-Tests, und im Workspace ist aktuell kein `.git`-Repository initialisiert.
