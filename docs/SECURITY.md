# MeeTwo Sicherheitskonzept

## 1. Authentifizierung & Sitzungssicherheit

- **Firebase Auth & Discord OAuth2**: Alle geschützten Endpunkte erzwingen serverseitige Token-Verifikation (`src/middleware/auth.ts`).
- **HMAC-SHA256 Session-Tokens**: OAuth-State, Discord-Session und TOTP-Freigabe-Tokens sind kryptografisch signiert und zeitlich begrenzt (`src/server/session.ts`).
- **Query-Token-Beschränkung**: `?token=` und `?totp=` werden ausschließlich für den SSE-Event-Stream (`/api/guilds/:guildId/events`) akzeptiert; alle anderen API-Routen erfordern den `Authorization: Bearer`-Header.
- **Exakte OAuth2 `postMessage`-Origin**: Der Discord-OAuth2-Callback sendet das Session-Token ausschließlich an die konfigurierte App-Origin (kein `'*'`), und das Frontend verifiziert `event.origin === window.location.origin`.

## 2. Optionale Zwei-Faktor-Authentifizierung (TOTP)

- RFC-6238-kompatible 6-stellige Authenticator-Codes (`src/server/totp.ts`) inkl. QR-Code-Einrichtung.
- Mutierende 2FA-Endpunkte sind zusätzlich durch Rate-Limiting (`authRateLimit`) geschützt.

## 3. Rollenbasierte Zugriffskontrolle (RBAC) & Eingabevalidierung

- Jeder Server-Endpunkt prüft über `getGuildAccessForUser()` sowohl die Server-Zugehörigkeit als auch die Mindestrolle (`viewer`, `moderator`, `admin`, `owner`).
- Alle Pfad-Parameter (`:guildId`, `:cmdId`, `:roleId`, `:membershipId`) werden strikt per `parseId()` als positive Ganzzahlen validiert.
- Plugin-Konfigurationen werden vor dem Speichern durch `plugin.validateConfig()` bereinigt und begrenzt.
- Mutierende Endpunkte nutzen ein Sliding-Window Rate-Limit (`mutationRateLimit`).

## 4. SSRF- & XSS-Schutz

- **SSRF-Schutz bei Social/RSS-Feeds**: `validateExternalFeedUrl()` (`src/plugins/social-notifications/index.ts`) erlaubt ausschließlich `http:`/`https:`-URLs und blockiert `localhost`, Loopback (`127.x`), Link-Local (`169.254.x`), private Netze (`10.x`, `172.16-31.x`, `192.168.x`) sowie IPv6-Loopback (`::1`).
- **Sichere Embed-URLs & Farben**: `isSafeHttpUrl()` und `sanitizeHexColor()` verhindern `javascript:`-URIs und ungültige Farbwerte.
- **Keine Geheimnisse im Client**: `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_SECRET`, `SQL_PASSWORD` und optionale API-Keys verbleiben ausschließlich in serverseitigen Umgebungsvariablen.
