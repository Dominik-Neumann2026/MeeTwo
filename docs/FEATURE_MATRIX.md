# MeeTwo Feature-Matrix (Vollständiger Umsetzungsstand)

Alle Funktionen sind **100 % kostenlos** und ohne Premium-Sperren oder künstliche Limits verfügbar.

| Kategorie | Funktion | Status | Implementierung |
|---|---|---|---|
| **Dashboard** | Linke Hauptnavigation + Serverauswahl | ✅ Fertig | `src/App.tsx`, `src/components/ServerSelectorView.tsx` |
| **Dashboard** | Kategorisierte Plugin-Navigation + Plugin-Seiten | ✅ Fertig | `src/components/plugins/PluginWorkspace.tsx`, `PluginPageShell.tsx` |
| **Dashboard** | Live Discord-Nachrichten- & Embed-Editor + Platzhalter | ✅ Fertig | `src/components/plugins/DiscordMessageEditor.tsx` |
| **Dashboard** | Entwurfs-Erkennung, Unsaved-Changes-Bar, Test-Aktion | ✅ Fertig | `PluginPageShell.tsx`, `PATCH/POST /api/guilds/:id/plugins/:pluginId` |
| **Dashboard** | Live Discord Kanal- & Rollen-Dropdowns | ✅ Fertig | `ChannelRoleSelect.tsx`, `GET /api/guilds/:id/discord-resources` |
| **A – Moderation** | `/ban`, `/unban`, `/kick`, `/mute`, `/unmute`, `/warn`, `/infractions`, `/clear`, `/slowmode`, `/lock`, `/unlock` | ✅ Fertig | `src/server/discordBot.ts`, `src/plugins/core/permissions.ts` |
| **A – Auto-Mod** | Sliding-Window Anti-Spam, Bad-Words, Invites, externe Links, Anti-Caps, Mass-Mentions, Emoji-Spam, Spoiler-Spam, Sanktionen | ✅ Fertig | `src/plugins/moderation/index.ts`, `member_warnings`, `moderation_actions` |
| **B – Community** | Welcome/Goodbye Embeds, Auto-Roles, Private DMs, Boost-Alerts | ✅ Fertig | `src/plugins/welcome/index.ts` |
| **B – Community** | Reaction Roles & Self-Roles (Buttons & Emojis, Normal/Unique/Verify) | ✅ Fertig | `src/plugins/reaction-roles/index.ts` |
| **C – Leveling** | XP-System, Cooldowns, Multiplikator, Voice-XP, No-XP Kanäle/Rollen, Level-Rollen, Rangliste | ✅ Fertig | `src/plugins/leveling/index.ts` |
| **D – Custom Commands** | Eigene Text- & Slash-Commands, Discord Guild-Sync, Platzhalter, Cooldowns | ✅ Fertig | `src/plugins/custom-commands/index.ts`, `POST /commands/sync-discord` |
| **E – Automation** | Zentraler IF-THEN Editor (10 Trigger, Bedingungen, Multi-Aktionen, Logs) | ✅ Fertig | `src/plugins/automation/index.ts`, `automations`, `automation_executions` |
| **F – Giveaways** | Interaktiver Button (`gw:enter`), Rollenfilter, Timer, Auto-Auslosung, `/reroll` | ✅ Fertig | `src/plugins/giveaways/index.ts`, `src/plugins/core/scheduler.ts` |
| **G – Polls** | Einzel-/Mehrfachwahl, Live-Balken-Buttons (`poll:vote`), Rollenfilter, Auto-Abschluss | ✅ Fertig | `src/plugins/polls/index.ts`, `polls`, `poll_votes` |
| **H – Economy** | Währung, 24h Daily, 1h Work, `/pay`, `/shop`, `/buy` (Rollenvergabe), `/inventory` | ✅ Fertig | `src/plugins/economy/index.ts`, `economy_transactions`, `member_inventory` |
| **I – Tickets** | Ticket-Panel, private Kanäle mit Support-Rechten, Claim/Close-Buttons, Transkripte | ✅ Fertig | `src/plugins/tickets/index.ts`, `tickets`, `ticket_messages` |
| **J – Social Alerts** | Twitch, YouTube Atom, Kick, Reddit, RSS/Podcast mit SSRF-Schutz & Duplikat-Filter | ✅ Fertig | `src/plugins/social-notifications/index.ts`, `notification_history` |
| **K – Utilities** | Starboard, Temp-Voice, Invite-Tracker, Geburtstage, Erinnerungen, Timer, Embed-Builder, Info-Befehle | ✅ Fertig | `src/plugins/utilities/index.ts`, `guild_birthdays`, `scheduled_tasks` |
| **L – Personalizer** | Bot-Nickname pro Server, Status (`online`/`idle`/`dnd`), Aktivität, Präfix, 8 Sprachen | ✅ Fertig | `src/plugins/personalization/index.ts` |
| **M – Musik** | `/play`, `/pause`, `/resume`, `/skip`, `/stop`, `/queue`, DJ-Rolle, Lautstärke, 24/7 | ✅ Fertig | `src/plugins/music/index.ts` |
| **N – KI (Optional)** | Optionaler `/ai` Assistent (lokal kostenlos + optionaler `GEMINI_API_KEY`) | ✅ Fertig | `src/plugins/ai/index.ts` |
| **Betrieb & Sicherheit** | Minimale Bot-Rechte (kein Admin `8`), ShardingManager, Graceful Shutdown, Rate-Limiting, Tests | ✅ Fertig | `src/server/shardManager.ts`, `server.ts`, `tests/*.test.ts` |
