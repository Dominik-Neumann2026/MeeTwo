# MeeTwo – Zielarchitektur (Phase 1 / 2 Blueprint)

Diese Architektur baut direkt auf dem bestehenden MeeTwo-Tech-Stack (**React 19, TypeScript, Vite 8, Tailwind CSS 4, Express, `discord.js` 14, PostgreSQL + Drizzle ORM**) auf und überführt den aktuellen Monolithen schrittweise und rückwärtskompatibel in ein modulares, MEE6-orientiertes Discord-Management-System – vollständig kostenlos und ohne Premium-Sperren.

---

## 1. Gesamtsystem-Überblick

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     MeeTwo Web Dashboard (React 19)                     │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────────────────┐  │
│  │ Linke Haupt- │  │ Plugin-Index /   │  │ Rechter Konfigurations-   │  │
│  │ navigation   │  │ Kategorisierte   │  │ bereich (PluginLayout)    │  │
│  │ (Server,     │  │ Plugin-Liste     │  │ - Titel, Toggle, Status   │  │
│  │  Übersicht,  │  │ (Icon, Name,     │  │ - Dirty-State & Save-Bar  │  │
│  │  Plugins,    │  │  Aktiv-Punkt)    │  │ - Embed-/Message-Editor   │  │
│  │  Befehle...) │  │                  │  │ - Live-Vorschau & Test    │  │
│  └──────────────┘  └──────────────────┘  └───────────────────────────┘  │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ REST JSON + SSE (/api/guilds/:id/events)
┌───────────────────────────────▼─────────────────────────────────────────┐
│                  Express API & Auth Layer (server.ts)                   │
│  - Firebase Auth + Discord OAuth2 + TOTP 2FA                            │
│  - Serverseitiges RBAC (Owner / Admin / Moderator / Viewer)             │
│  - Plugin-Config-Validierung & Versionierung                            │
│  - Discord Live-Meta API (reale Rollen & Kanäle pro Server)             │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │                                     │
┌───────────────▼──────────────────┐   ┌──────────────▼───────────────────┐
│  PostgreSQL + Drizzle ORM        │   │  MeeTwo Plugin-Engine & Bot      │
│  - Bestehende 8 Tabellen         │   │  (src/plugins/ + discord.js 14)  │
│  - Neue normalisierte Tabellen   │   │  - Zentrale PluginRegistry       │
│    (Plugin-Configs, Warnings,    │   │  - Event-Dispatcher (12+ Events) │
│     Automations, Giveaways,      │   │  - Slash & Prefix Command Router │
│     Polls, Tickets, Economy-Tx,  │   │  - Background Scheduler / Queue  │
│     Social-Feeds, ScheduledTasks)│   │  - Echtes ShardingManager-Setup  │
└──────────────────────────────────┘   └──────────────────────────────────┘
```

---

## 2. Dashboard-Architektur (MEE6-Bedienkonzept)

### Dreistufiger Nutzerfluss
1. **Öffentliche Plattform (`PlatformLanding`)**: Produktvorstellung, interaktive Discord-Vorschau, Plugin-Übersicht, öffentliche Ranglisten, Bot-Einladung, Discord-/Google-Login.
2. **Serverauswahl (`ServerSelectorView`)**: Kartenübersicht aller Discord-Server, für die der Benutzer berechtigt ist (inkl. Live-Bot-Status „Verbunden“ vs. „Bot einladen“).
3. **Server-Dashboard (2-Zonen-/3-Zonen-Layout)**:
   - **Linke Haupt-Seitenleiste**: MeeTwo-Logo, aktueller Server + Serverwechsel, Übersicht, Plugins, Rangliste, Befehle, Server-Generator, Servereinstellungen, Aktivitätsprotokoll, Bot-Einstellungen, Team & Sicherheit, Themes.
   - **Plugin-Navigation (links im Plugin-Bereich)**: Nach Kategorien gegliederte Plugin-Liste mit Icon, Namen, Kurzbeschreibung und Echtzeit-Aktivierungsstatus (an/aus).
   - **Rechter Plugin-Konfigurationsbereich (`PluginPageShell`)**:
     - Einheitlicher Header mit Plugin-Icon, Titel, Beschreibung, Master-Toggle (Aktivieren/Deaktivieren) und Statusanzeige.
     - Formularsektionen mit einheitlichen Controls: Dropdowns für **echte Discord-Kanäle** und **echte Discord-Rollen**, Eingabefelder, Schalter, Multi-Selects.
     - Zentraler **Discord Nachrichten- & Embed-Editor** (`DiscordMessageEditor`) mit Platzhalter-Chips (`{user}`, `{username}`, `{server}`, `{membercount}`, `{level}`, `{xp}`, `{rank}`, `{date}`, `{time}`, `{channel}`) und pixelnaher Discord-Vorschau.
     - **Test-Funktion** (sendet echte Test-Nachricht/Test-Event an Discord oder validiert Regelausführung).
     - **Floating Unsaved-Changes-Bar**: Erkennt lokale Entwurfsänderungen (Dirty-State), bietet „Verwerfen“ und „Änderungen speichern“ mit Ladeanzeige, verständlicher Fehlerdarstellung und Erfolgs-Toast.

---

## 3. Modulare Plugin-Engine (`src/plugins/`)

Die Geschäftslogik wird aus dem 989-Zeilen-Monolithen `src/server/discordBot.ts` in entkoppelte Plugin-Module überführt:

```
src/plugins/
  core/
    types.ts              # Einheitliches MeeTwoPlugin-Interface, Context, Event-Typen
    registry.ts           # Zentrale PluginRegistry (register, init, dispatchEvent, shutdown)
    permissions.ts        # Minimale Discord-Berechtigungs-Bitmaske & Hierarchie-Prüfung
    placeholders.ts       # Zentrale Platzhalter-Auflösung ({user}, {server}, {membercount}...)
    scheduler.ts          # Persistenter Task-Runner (Giveaways, Polls, Timers, Birthdays, Feeds)
  moderation/             # Auto-Mod (inkl. Anti-Spam & Emoji-Spam), Sanktionen, Warn-Historie
  welcome/                # Welcome/Goodbye Embeds, Cards, DM, Auto-Roles, Boost-Alerts
  leveling/               # Text- & Voice-XP mit Cooldown, No-XP-Kanäle/Rollen, Level-Rollen
  reaction-roles/         # Reaction- & Button-Role-Panels (normal, unique, verify)
  custom-commands/        # Eigene Slash- & Prefix-Befehle mit Bedingungen & Aktionsketten
  automation/             # Zentrale IF-THEN Automation-Engine (10 Trigger, 7 Aktionen)
  giveaways/              # Interaktive Button-Giveaways, Teilnahmebedingungen, Auto-Auslosung
  polls/                  # Einzel-/Mehrfachauswahl-Umfragen mit Laufzeit & Auto-Auswertung
  economy/                # Währung, Daily-Cooldown, Work, Shop, Inventar, Transfers
  tickets/                # Ticket-Panel, private Discord-Kanäle, Claim/Close, Transkripte
  social-notifications/   # Adapter-Architektur für Twitch, YouTube, Kick, Reddit, RSS
  utilities/              # Starboard, Invite-Tracker, Birthdays, Temp-Voice, Stats, Timers, Embeds
  personalization/        # Bot-Nickname, Presence/Activity, Prefix, Sprache
  music/                  # Warteschlange, DJ-Rolle, 24/7-Option, optionale Voice-Adapter
  ai/                     # Optionaler KI-Chat/Mod-Helfer ohne Pflicht-Bezahl-API
```

### Einheitliches Plugin-Interface (`MeeTwoPlugin`)
```ts
export interface MeeTwoPlugin<TConfig = Record<string, unknown>> {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  icon: string;
  configVersion: number;
  requiredBotPermissions: bigint[];
  getDefaultConfig(): TConfig;
  validateConfig(raw: unknown): { ok: true; data: TConfig } | { ok: false; errors: string[] };
  initialize?(ctx: PluginRuntimeContext): Promise<void>;
  handleDiscordEvent?(event: MeeTwoDiscordEvent, ctx: PluginGuildContext<TConfig>): Promise<void>;
  executeCommand?(cmd: PluginCommandContext<TConfig>): Promise<PluginCommandResult>;
  shutdown?(): Promise<void>;
}
```

Plugins kommunizieren **niemals** durch direkten Zugriff auf interne Zustände anderer Plugins, sondern ausschließlich über gemeinsame Services (`AuditLogService`, `MemberService`, `RoleService`, `EventBus`).

---

## 4. Discord-Integration & Echtes Sharding

### Minimale Bot-Berechtigungen (statt Administrator `8`)
Statt `permissions=8` wird eine präzise berechnete Bitmaske für die tatsächlich benötigten Bot-Funktionen verwendet:
- `ViewChannel`, `SendMessages`, `SendMessagesInThreads`, `EmbedLinks`, `AttachFiles`, `ReadMessageHistory`, `AddReactions`, `ManageMessages`
- `ManageRoles`, `ManageChannels`, `KickMembers`, `BanMembers`, `ModerateMembers`, `ManageNicknames`, `ViewAuditLog`, `Connect`, `Speak`, `MoveMembers`

Vor jeder Moderations- oder Rollenaktion prüft ein zentraler Guard (`src/plugins/core/permissions.ts`):
1. Hat der ausführende Nutzer die erforderliche Discord-/Dashboard-Berechtigung?
2. Hat der Bot die benötigte `GuildMember`-Berechtigung im Zielkanal/-server?
3. Liegt die höchste Rolle des Bots **über** der Zielrolle bzw. dem Zielmitglied (Discord-Rollenhierarchie)?

### Echtes Sharding (kein Fake-Flag)
- `getBotRuntimeStatus()` meldet reale Runtime-Werte: `shardingActive: Boolean(discordClient?.shard)`, `shardCount: discordClient?.shard?.count ?? 1`, `shardIds: discordClient?.shard?.ids ?? [0]`.
- Dedizierter Einstiegspunkt `src/server/shardManager.ts` mit `discord.js` `ShardingManager` für den produktiven Mehrserverbetrieb (> 2.000 Server) inkl. Graceful Shutdown (`SIGINT`/`SIGTERM`).

---

## 5. Datenbank-Erweiterung (PostgreSQL & Drizzle ORM)

PostgreSQL + Drizzle ORM bleiben unverändert die einzige Datenbank. Bestehende Tabellen und `guilds.modules_config` bleiben zur vollen Rückwärtskompatibilität erhalten; neue relationale Tabellen werden additiv mit Foreign Keys (`onDelete: 'cascade'`), stabilen Discord-IDs (`discord_user_id`, `discord_role_id`, `discord_channel_id`, `discord_message_id`) und Indizes ergänzt:

- `guild_plugin_configs` – Versionierte Plugin-Konfigurationen pro `(guild_id, plugin_id)` mit `enabled`, `version`, `config` JSONB, `updated_at`
- `member_warnings` & `moderation_actions` – Nachvollziehbare Moderations- & Verwarnungshistorie mit Moderator-ID, Ziel-ID, Grund, Ablaufzeit
- `automations` & `automation_executions` – Strukturierte Trigger-/Bedingungs-/Aktionsketten + Ausführungsprotokoll
- `giveaways` & `giveaway_entries` – Echte Gewinnspiel-Verwaltung mit Discord-Message-ID, Endzeit, Gewinnern und Teilnehmer-Eindeutigkeit
- `polls` & `poll_votes` – Umfragen mit Optionen, Mehrfachwahl-Flag, Rollenbeschränkung und Stimmen-Persistenz
- `tickets` & `ticket_messages` – Support-Tickets mit Discord-Channel-ID, Status, Kategorie, Bearbeiter und Transkript-Nachrichten
- `economy_transactions` & `member_inventory` – Buchungsjournal, Daily-Timestamps und Shop-Inventar
- `social_feeds` & `notification_history` – Feed-Quellen + Duplikatschutz (`external_item_id`)
- `scheduled_tasks` – Neustart-sichere Hintergrundaufgaben (`giveaway_end`, `poll_end`, `reminder`, `timer`, `unmute`, `birthday_check`)

---

## 6. Sicherheits- & Betriebsarchitektur

- **Strikt serverseitige Autorisierung**: Alle `/api/guilds/:guildId/*`-Routen prüfen gültige Integer-IDs, authentifizierte Session, 2FA-Status und Guild-Rolle (`owner`/`admin`/`moderator`/`viewer`).
- **OAuth2-Origin-Härtung**: `postMessage` nutzt den exakten App-Origin statt `*`; Frontend akzeptiert `event.origin === window.location.origin`.
- **Query-Token-Eingrenzung**: `?token=` ausschließlich auf SSE-Stream `/api/guilds/:guildId/events` zulässig.
- **Transaktionen & Rate-Limits**: Kritische Mehrschritt-Writes (z. B. Server-Generator, Economy-Transfers) laufen in `db.transaction()`.
- **Mehrsprachigkeit**: Strikte Trennung zwischen persönlicher **Dashboard-UI-Sprache** (8 Sprachen) und **serverbezogener Bot-Sprache** (8 Sprachen).
