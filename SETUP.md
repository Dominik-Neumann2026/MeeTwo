# MeeTwo — Setup-Anleitung für Debian (11, 12, 13) & Ubuntu (24, 25, 26)

Diese Anleitung beschreibt die vollständige Einrichtung von **MeeTwo** inklusive automatischer Installation aller System- und Projekt-Abhängigkeiten, **Port 8500** und **HTTPS über Nginx + Certbot (Let's Encrypt)**.

---

## Unterstützte Betriebssysteme

| Distribution | Versionen | Codename | PostgreSQL | Node.js |
| :--- | :--- | :--- | :--- | :--- |
| **Debian** | **11** | Bullseye | PostgreSQL 13 | Node.js 22 LTS |
| **Debian** | **12** | Bookworm | PostgreSQL 15 | Node.js 22 LTS |
| **Debian** | **13** | Trixie | PostgreSQL 17 | Node.js 22 LTS |
| **Ubuntu** | **24.04 LTS** | Noble Numbat | PostgreSQL 16 | Node.js 22 LTS |
| **Ubuntu** | **25.04 / 25.10** | Plucky / Questing | PostgreSQL 17 | Node.js 22 LTS |
| **Ubuntu** | **26.04 LTS** | Resolute | PostgreSQL 17 / 18 | Node.js 22 LTS |

---

## Was `install.sh` alles vollautomatisch installiert

Du musst **nichts vorab manuell installieren** — das Skript richtet auf einem frischen Server komplett alles ein:

1. **System-Tools & Compiler:** `curl`, `ca-certificates`, `gnupg`, `git`, `openssl`, `build-essential`, `python3`, `lsb-release` (und `apt-transport-https` unter Debian 11)
2. **Node.js 22 LTS & npm:** automatisch über das distributionsübergreifende NodeSource-Repository (`nodistro`)
3. **PostgreSQL Datenbank:** `postgresql` + `postgresql-contrib`, erstellt Datenbank, Benutzer, sicheres Passwort sowie `SCHEMA public`-Rechte (PostgreSQL 15–18) und legt alle Tabellen per Drizzle ORM an
4. **MeeTwo Bot & Dashboard:** installiert alle `npm`-Pakete (`discord.js`, `express`, `pg`, `drizzle-orm`, `react`, `vite` usw.), baut das Produktions-Frontend (`npm run build`) und startet den dauerhaften Hintergrunddienst `meetwo.service` unter eigenem Systembenutzer `meetwo`
5. **HTTPS mit Nginx & Certbot (Let's Encrypt):** installiert `nginx`, `certbot` und `python3-certbot-nginx`, stellt dein kostenloses SSL-Zertifikat aus, aktiviert Echtzeit-SSE-Streaming für Audit-Logs und aktiviert die automatische Zertifikatsverlängerung (`certbot.timer`)
6. **UFW Firewall:** öffnet automatisch SSH sowie die benötigten Ports (`80`, `443` bzw. `8500`)

---

## Port 8500 & HTTPS-Modi

`install.sh` nutzt standardmäßig **Port 8500** und bietet dir bei der Einrichtung mit Certbot/HTTPS zwei saubere Varianten:

1. **Empfohlen (Option 1):**
   - MeeTwo läuft intern auf **Port 8500** (`127.0.0.1:8500`).
   - Nginx liefert deine Seite über **HTTPS auf Port 443** (`https://bot.deinedomain.de`) mit Let's Encrypt Zertifikat aus und leitet HTTP (Port 80) automatisch auf HTTPS um.
2. **HTTPS direkt auf Port 8500 (Option 2):**
   - Nginx liefert **HTTPS direkt auf Port 8500** (`https://bot.deinedomain.de:8500`) mit dem Let's Encrypt Zertifikat aus und leitet intern an das MeeTwo-Backend (`127.0.0.1:8501`) weiter.
   - Port 80 bleibt ausschließlich für die automatische Let's Encrypt Verlängerung (ACME-Challenge) und Weiterleitung auf `:8500` offen.

---

## Vorbereitung im Discord Developer Portal

1. Öffne das [Discord Developer Portal](https://discord.com/developers/applications) und erstelle eine neue Anwendung.
2. Unter **Bot**:
   - **Bot Token** kopieren (`DISCORD_BOT_TOKEN`).
   - Alle 3 **Privileged Gateway Intents** aktivieren: `Presence Intent`, `Server Members Intent`, `Message Content Intent`.
3. Unter **OAuth2**:
   - **Client ID** und **Client Secret** kopieren.
   - Unter **Redirects** eintragen:
     - Bei Option 1 (HTTPS Port 443): `https://bot.deinedomain.de/auth/discord/callback`
     - Bei Option 2 (HTTPS Port 8500): `https://bot.deinedomain.de:8500/auth/discord/callback`

---

## Schnellinstallation mit `install.sh`

```bash
cd /opt/meetwo
chmod +x install.sh
sudo ./install.sh
```

Das Skript erkennt dein Betriebssystem automatisch und fragt alle wichtigen Werte (Port `8500`, Domain, Let's Encrypt E-Mail, Discord Token & OAuth2-Daten, PostgreSQL, optional Firebase, Firewall) direkt im Terminal ab.

---

## Manuelle Installation (Kurzreferenz)

### 1. Pakete, Node.js 22 & PostgreSQL
```bash
sudo apt update && sudo apt install -y curl ca-certificates gnupg git openssl build-essential python3 postgresql postgresql-contrib nginx certbot python3-certbot-nginx ufw

sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | sudo gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" | sudo tee /etc/apt/sources.list.d/nodesource.list
sudo apt update && sudo apt install -y nodejs
```

### 2. `.env` mit Port 8500
```env
NODE_ENV="production"
PORT="8500"
APP_URL="https://bot.deinedomain.de"
SESSION_SECRET="<openssl rand -hex 32>"

SQL_HOST="127.0.0.1"
SQL_DB_NAME="meetwo"
SQL_USER="meetwo_user"
SQL_PASSWORD="<STARKES_PASSWORT>"
SQL_ADMIN_USER="meetwo_user"
SQL_ADMIN_PASSWORD="<STARKES_PASSWORT>"

DISCORD_CLIENT_ID="<CLIENT_ID>"
DISCORD_CLIENT_SECRET="<CLIENT_SECRET>"
DISCORD_BOT_TOKEN="<BOT_TOKEN>"
```

### 3. Installieren, Schema pushen & bauen
```bash
cd /opt/meetwo
npm install
npx drizzle-kit push --config=src/db/drizzle.config.ts --force
npm run build
```

### 4. HTTPS mit Nginx & Certbot (Port 443 -> Backend Port 8500)
```nginx
server {
    listen 80;
    listen [::]:80;
    server_name bot.deinedomain.de;

    location / {
        proxy_pass http://127.0.0.1:8500;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }
}
```
Anschließend Zertifikat ausstellen:
```bash
sudo certbot --nginx -d bot.deinedomain.de --redirect
```

---

## Wichtige Verwaltungsbefehle

```bash
# Dienst-Status & Live-Logs
sudo systemctl status meetwo
sudo journalctl -u meetwo -f

# Dienst neu starten (nach Änderungen an .env)
sudo systemctl restart meetwo

# Automatische Certbot-Verlängerung testen
sudo certbot renew --dry-run

# Lokaler Healthcheck (Port 8500)
curl http://127.0.0.1:8500/api/health
```
