# MeeTwo Test- & Verifikationskonzept

MeeTwo nutzt den integrierten Node.js Test Runner mit `tsx` ohne zusätzliche externe Test-Frameworks:

```bash
npm test
```

## Automatisierte Testsuiten (`tests/`)

1. **`tests/permissions.test.ts`**
   - Prüft, dass das minimale Bot-Berechtigungs-Bitfield das `Administrator`-Flag (Bit 8) explizit ausschließt.
   - Verifiziert die generierte Bot-Invite-URL (Scopes & Bitfield).
   - Testet die Discord-Rollen-Hierarchie-Sperre (`checkBotCanManageRole`).
2. **`tests/placeholders.test.ts`**
   - Verifiziert alle 10+ Standard-Platzhalter (`{user}`, `{username}`, `{server}`, `{membercount}`, `{level}`, `{xp}`, `{rank}`, `{channel}`, `{date}`, `{time}`).
   - Prüft URL- und Hex-Farb-Sanitizing gegen `javascript:`/`file:`-Angriffe.
   - Testet den `buildDiscordEmbedFromTemplate()`-Builder.
3. **`tests/plugins.test.ts`**
   - Prüft die Registrierung aller 16 MeeTwo-Plugins inkl. Standardkonfiguration & Validator.
   - Testet sämtliche Auto-Mod-Regeln (Bad-Words, Invites, Anti-Caps, Mass-Mentions, Emoji-Spam, Spoiler-Spam, Sliding-Window Anti-Spam mit Multi-Server-Isolation & Deaktivierungs-Check).
   - Verifiziert die IF-THEN Automations-Bedingungslogik.
   - Prüft den SSRF-URL-Validator gegen `127.0.0.1`, `localhost`, `169.254.169.254`, `10.x`, `192.168.x` und `ftp://`.
   - Testet die Per-Guild/Per-User Cooldown-Isolation bei Custom Commands.
4. **`tests/security.test.ts`**
   - End-to-End-Test für TOTP-Secret-Generierung, `otpauth://`-URI und Code-Verifikation.
   - Testet HMAC-Session-Token-Signatur, Kind-Prüfung, Manipulationsabwehr und Ablaufzeit.

## Build- & Typ-Prüfung

```bash
npm run lint   # TypeScript Strict Check (tsc --noEmit)
npm run build  # Vite Produktions-Build
```
