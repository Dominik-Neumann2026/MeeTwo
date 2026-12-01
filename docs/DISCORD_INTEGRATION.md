# MeeTwo Discord-Integration

## Minimale Bot-Berechtigungen (Kein Administrator-Flag)

MeeTwo fordert bei der Bot-Einladung (`src/plugins/core/permissions.ts`) ausschließlich die explizit benötigten Einzelberechtigungen an und schließt `PermissionsBitField.Flags.Administrator` (Bit `8`) bewusst aus:

- `ViewChannel`, `SendMessages`, `SendMessagesInThreads`, `EmbedLinks`, `AttachFiles`, `ReadMessageHistory`, `AddReactions`
- `ManageMessages`, `ManageRoles`, `ManageChannels`, `ManageNicknames`, `ViewAuditLog`
- `KickMembers`, `BanMembers`, `ModerateMembers`
- `Connect`, `Speak`, `MoveMembers`

## Rollen-Hierarchie & Berechtigungsprüfung

Vor jeder Moderations- oder Rollenaktion prüfen `checkBotPermission()`, `checkMemberHierarchy()` und `checkBotCanManageRole()`:
1. Verfügt das ausführende Mitglied über die jeweilige Discord-Berechtigung?
2. Verfügt MeeTwo über die benötigte Bot-Berechtigung?
3. Steht die höchste Rolle des Zielmitglieds unterhalb der höchsten Rolle von Moderator und MeeTwo?
4. Ist das Zielmitglied nicht der Server-Eigentümer?

## Gateway-Intents & Events

Der `discord.js` v14 Client (`src/server/discordBot.ts`) nutzt:
- `Guilds`, `GuildMessages`, `MessageContent`, `GuildMembers`, `GuildMessageReactions`, `GuildVoiceStates`, `GuildInvites`, `GuildModeration`
- Partials: `Message`, `Channel`, `Reaction`, `GuildMember`

Alle Events (`messageCreate`, `guildMemberAdd`, `guildMemberRemove`, `guildMemberUpdate`, `messageReactionAdd`, `messageReactionRemove`, `voiceStateUpdate`, `interactionCreate`) werden an die `PluginRegistry` delegiert.

## Persistenter Background-Scheduler

`src/plugins/core/scheduler.ts` läuft alle 30 Sekunden (mit Überlappungsschutz) und verarbeitet:
- Fällige Giveaways (automatische Gewinnerziehung & Bekanntgabe)
- Fällige Umfragen (Auswertung & Abschluss)
- Persistente Erinnerungen (`scheduled_tasks`)
- Tägliche Geburtstags-Gratulierung
- Wiederkehrende Server-Timer
- Social- & RSS-Feeds (alle 5 Minuten mit Duplikatschutz in `notification_history`)

## Multi-Shard-Skalierung

Für große Deployments (> 2.000 Server) steht `src/server/shardManager.ts` (`npm run shards`) mit echtem `discord.js` `ShardingManager`, automatischem Respawn und `SIGINT`/`SIGTERM` Shutdown bereit. Der Laufzeitstatus (`GET /api/health`) meldet ehrlich `shardingActive`, `shardCount` und `shardIds`.
