# MeeTwo Datenbank-Architektur (PostgreSQL + Drizzle ORM)

MeeTwo verwendet ausschließlich **PostgreSQL** mit **Drizzle ORM** (`src/db/schema.ts`, `src/db/repository.ts`). Alle Tabellen sind mehrbenutzer- und mehrserverfähig (`guild_id` Foreign Keys mit `onDelete: 'cascade'`).

## Überblick: 25 Produktiv-Tabellen

### 1. Kern- & Auth-Tabellen (8 Bestandstabellen)
1. `users` – Benutzerkonten (Firebase Google & Discord OAuth2), TOTP 2FA-Secrets
2. `guilds` – Verbundene Discord-Server (Präfix, Sprache, Kanäle, `modules_config` JSONB, Shard-Zuordnung)
3. `guild_memberships` – Co-Admin-RBAC pro Server (`owner`, `admin`, `moderator`, `viewer`)
4. `guild_commands` – Eingebaute (37) & benutzerdefinierte Befehle pro Server
5. `guild_roles` – Server-Rollen & Dashboard-Berechtigungen
6. `guild_channels` – Kanalstruktur inkl. Server-Generator-Blueprints
7. `audit_logs` – Echtzeit-Audit- & Moderationsprotokolle (SSE-gestreamt)
8. `leaderboard_members` – XP, Level, Nachrichten, Coins, Verwarnungen, Invites, `last_daily_at`, `last_work_at` (mit stabiler `discord_user_id`-Auflösung)

### 2. Normalisierte Plugin-Tabellen (17 neue Tabellen)
9. `guild_plugin_configs` – Versionierte Plugin-Konfigurationen pro Server (`UNIQUE(guild_id, plugin_id)`)
10. `member_warnings` – Persistente Verwarnungshistorie inkl. Moderator & Grund
11. `moderation_actions` – Vollständige Moderations-Aktionen (`ban`, `unban`, `kick`, `timeout`, `warn`)
12. `automations` – Strukturierte Automations-Definitionen
13. `automation_executions` – Ausführungs- & Fehlerprotokoll der Automations-Engine
14. `giveaways` – Laufende & beendete Gewinnspiele inkl. Endzeit & Gewinner-Array
15. `giveaway_entries` – Eindeutige Teilnehmer je Gewinnspiel (`UNIQUE(giveaway_id, discord_user_id)`)
16. `polls` – Umfragen inkl. Optionen, Mehrfachwahl-Flag & Endzeit
17. `poll_votes` – Einzelne Stimmen je Umfrage & Option
18. `tickets` – Support-Tickets mit fortlaufender Nummer, Kanal-ID, Status & Bearbeiter
19. `ticket_messages` – Persistente Ticket-Transkripte
20. `economy_transactions` – Buchungshistorie (Daily, Work, Transfers, Shop-Käufe)
21. `member_inventory` – Gekaufte Shop-Artikel je Mitglied
22. `social_feeds` – Social-Media- & RSS-Feed-Definitionen
23. `notification_history` – Duplikatschutz für bereits gepostete Social/RSS-Benachrichtigungen
24. `guild_birthdays` – Gespeicherte Geburtstage je Server & Mitglied (`UNIQUE(guild_id, discord_user_id)`)
25. `scheduled_tasks` – Persistente geplante Aufgaben (Erinnerungen, zeitgesteuerte Aktionen)

## Performance & Integrität

- **TTL-Cache**: `getGuildByDiscordId()` nutzt einen 15-Sekunden-In-Memory-Cache mit sofortiger Invalidierung bei Einstellungsänderungen (`invalidateGuildCache()`).
- **Transaktionen**: `replaceGuildStructureFromBlueprint()` läuft vollständig atomar innerhalb von `db.transaction()`.
- **Parametrisierte Abfragen**: Alle Queries laufen typsicher über Drizzle ORM ohne String-Konkatenation.
