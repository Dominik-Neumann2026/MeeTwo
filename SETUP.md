# MeeTwo — Setup-Anleitung für Debian (11, 12, 13), Ubuntu (24, 25, 26) & Plesk

Vollständige Installationsanleitung für **MeeTwo** — inklusive **automatischer Betriebssystem- und Plesk-Erkennung**, **Port 8500** und **HTTPS über Certbot (ohne Plesk) bzw. Plesk SSL It! (mit Plesk)**.

---

## Unterstützte Systeme & Panels

| Umgebung | Versionen | Webserver & SSL | MeeTwo Port |
| :--- | :--- | :--- | :--- |
| **Debian** (ohne Panel) | 11 (Bullseye), 12 (Bookworm), 13 (Trixie) | Nginx + Certbot (automatisch) | 8500 (intern) / 443 oder 8500 (HTTPS) |
| **Ubuntu** (ohne Panel) | 24.04, 25.04/25.10, 26.04 | Nginx + Certbot (automatisch) | 8500 (intern) / 443 oder 8500 (HTTPS) |
| **Debian / Ubuntu mit Plesk** | Alle o. g. Versionen + Plesk Obsidian | Plesk Nginx + Plesk SSL It! (geschützt) | `127.0.0.1:8500` -> Plesk Reverse Proxy |

---

## Schnellinstallation (erkennt OS & Plesk automatisch)

```bash
cd /opt/meetwo
chmod +x install.sh
sudo ./install.sh
```

### Wie `install.sh` mit **Plesk** umgeht (wichtig!)
Wenn auf dem Server **Plesk** installiert ist (`/usr/local/psa` oder `plesk-core`):
- Das Skript erkennt Plesk automatisch und **fasst System-Nginx, Ports 80/443, Certbot und die Plesk-Firewall NICHT an**, damit bestehende Websites und Plesk-Dienste ungestört weiterlaufen.
- Nutzt automatisch Plesk Node.js 22 (falls vorhanden unter `/opt/plesk/node/22/bin`) oder installiert Node.js 22 LTS sauber.
- Installiert PostgreSQL, richtet Datenbank & Schema ein, baut MeeTwo und startet den Dienst dauerhaft auf `127.0.0.1:8500`.
- Erzeugt automatisch die fertige Konfigurationsdatei `/opt/meetwo/plesk-nginx.conf` zum direkten Einfügen in Plesk.

---

## Einrichtung in Plesk (2 Schritte nach `install.sh`)

1. **HTTPS-Zertifikat in Plesk aktivieren:**
   - Öffne in Plesk: **Websites & Domains → deine Domain → SSL/TLS-Zertifikate → Kostenloses Basis-Zertifikat von Let's Encrypt installieren**.
   - Aktiviere **Dauerhafte, für SEO geeignete Weiterleitung von HTTP zu HTTPS**.

2. **Reverse Proxy zu MeeTwo (Port 8500) in Plesk eintragen:**
   - Öffne: **Websites & Domains → deine Domain → Hosting & DNS → Apache & nginx-Einstellungen**.
   - Scrolle zu **Zusätzliche nginx-Anweisungen** und füge ein:

```nginx
location / {
    proxy_pass http://127.0.0.1:8500;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Connection "";

    # Wichtig für Live-Audit-Logs (SSE)
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 86400s;
}
```
   - Klicke auf **OK / Übernehmen** — fertig! Deine Plattform ist sofort unter `https://deinedomain.de` erreichbar.

---

## Einrichtung auf Servern OHNE Plesk (Standalone Nginx + Certbot)

Auf einem normalen Debian 11/12/13 oder Ubuntu 24/25/26 Server ohne Plesk richtet `install.sh` alles komplett selbst ein:
- **System-Pakete & Node.js 22 LTS**
- **PostgreSQL + Datenbank + Drizzle-Schema**
- **MeeTwo Backend (`meetwo.service`) auf Port 8500**
- **Nginx + Certbot (Let's Encrypt) inkl. `certbot.timer` Auto-Verlängerung** — wahlweise:
  - **Option 1 (Empfohlen):** HTTPS auf Port `443` (`https://bot.deinedomain.de`) → intern Port `8500`
  - **Option 2:** HTTPS direkt auf Port `8500` (`https://bot.deinedomain.de:8500`) → intern Port `8501`
- **UFW Firewall**

---

## Discord Developer Portal (Pflicht-Einstellungen)

1. Öffne [discord.com/developers/applications](https://discord.com/developers/applications).
2. Unter **Bot**:
   - **Bot Token** kopieren (`DISCORD_BOT_TOKEN`).
   - Alle 3 **Privileged Gateway Intents** aktivieren (`Presence`, `Server Members`, `Message Content`).
3. Unter **OAuth2 → Redirects** eintragen:
   - `https://deinedomain.de/auth/discord/callback` (bzw. mit `:8500` bei Option 2).

---

## Nützliche Befehle

```bash
sudo systemctl status meetwo          # Status prüfen
sudo systemctl restart meetwo         # Neu starten nach .env-Änderung
sudo journalctl -u meetwo -f          # Live-Logs anzeigen
curl http://127.0.0.1:8500/api/health # Lokaler Gesundheitscheck
```
