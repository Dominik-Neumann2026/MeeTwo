#!/usr/bin/env bash
# ==============================================================================
# MeeTwo Discord Bot & Control Center — Vollautomatisches Installations-Skript
# Unterstützte Systeme:
#   - Debian 11 (Bullseye), Debian 12 (Bookworm), Debian 13 (Trixie)
#   - Ubuntu 24.04 (Noble), Ubuntu 25.04 / 25.10, Ubuntu 26.04
#
# Installiert automatisch ALLES Benötigte:
#   - System-Pakete (curl, git, gnupg, openssl, build-essential, python3, ufw)
#   - Node.js 22 LTS & npm
#   - PostgreSQL Server + Datenbank + Benutzer + Drizzle Schema-Migration
#   - MeeTwo npm-Pakete, Produktions-Build & Systemd-Service (Standard-Port 8500)
#   - Nginx Reverse Proxy (inkl. SSE Live-Logs) & Certbot Let's Encrypt HTTPS
# ==============================================================================

set -euo pipefail

# Farben für Terminal-Ausgaben
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_ok()      { echo -e "${GREEN}[OK]${NC}   $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error()   { echo -e "${RED}[ERR]${NC}  $1" >&2; }
log_section() { echo -e "\n${BOLD}${CYAN}=== $1 ===${NC}\n"; }

if [[ "${EUID}" -ne 0 ]]; then
  log_error "Bitte starte dieses Skript mit Root-Rechten: sudo bash install.sh"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

# ==============================================================================
# 1. Automatische Betriebssystem-Erkennung
# ==============================================================================
detect_os() {
  if [[ ! -r /etc/os-release ]]; then
    log_error "/etc/os-release nicht gefunden. Betriebssystem kann nicht erkannt werden."
    exit 1
  fi

  # shellcheck disable=SC1091
  source /etc/os-release

  OS_ID="${ID:-unknown}"
  OS_VERSION_ID="${VERSION_ID:-unknown}"
  OS_MAJOR="${OS_VERSION_ID%%.*}"
  OS_CODENAME="${VERSION_CODENAME:-unknown}"
  OS_PRETTY="${PRETTY_NAME:-${OS_ID} ${OS_VERSION_ID}}"
  ARCH="$(dpkg --print-architecture 2>/dev/null || uname -m)"

  log_section "1. Betriebssystem-Erkennung"
  log_info "Erkanntes System : ${BOLD}${OS_PRETTY}${NC} (${ARCH})"
  log_info "ID / Version     : ${OS_ID} / ${OS_VERSION_ID} (Codename: ${OS_CODENAME})"

  case "${OS_ID}" in
    debian)
      case "${OS_MAJOR}" in
        11|12|13)
          log_ok "Unterstütztes Debian-System erkannt: Debian ${OS_MAJOR} (${OS_CODENAME})."
          ;;
        *)
          log_warn "Debian ${OS_VERSION_ID} außerhalb 11/12/13 — Kompatibilitätsmodus aktiv."
          ;;
      esac
      ;;
    ubuntu)
      case "${OS_MAJOR}" in
        24|25|26)
          log_ok "Unterstütztes Ubuntu-System erkannt: Ubuntu ${OS_VERSION_ID} (${OS_CODENAME})."
          ;;
        *)
          log_warn "Ubuntu ${OS_VERSION_ID} außerhalb 24/25/26 — Kompatibilitätsmodus aktiv."
          ;;
      esac
      ;;
    *)
      log_error "Nicht unterstütztes Betriebssystem: ${OS_PRETTY}."
      log_error "Unterstützt werden Debian 11/12/13 sowie Ubuntu 24/25/26."
      exit 1
      ;;
  esac
}

# ==============================================================================
# Hilfsfunktionen für sichere Benutzereingaben
# ==============================================================================
prompt_default() {
  local prompt_text="$1"
  local default_val="$2"
  local var_name="$3"
  local input=""
  if [[ -n "${default_val}" ]]; then
    read -r -p "$(echo -e "${BOLD}${prompt_text}${NC} [${default_val}]: ")" input
    printf -v "${var_name}" '%s' "${input:-$default_val}"
  else
    read -r -p "$(echo -e "${BOLD}${prompt_text}${NC}: ")" input
    printf -v "${var_name}" '%s' "${input}"
  fi
}

prompt_secret() {
  local prompt_text="$1"
  local var_name="$2"
  local input=""
  read -r -s -p "$(echo -e "${BOLD}${prompt_text}${NC}: ")" input
  echo ""
  printf -v "${var_name}" '%s' "${input}"
}

prompt_yes_no() {
  local prompt_text="$1"
  local default_yn="$2"
  local answer=""
  if [[ "${default_yn}" == "y" ]]; then
    read -r -p "$(echo -e "${BOLD}${prompt_text}${NC} [J/n]: ")" answer
    answer="${answer:-j}"
  else
    read -r -p "$(echo -e "${BOLD}${prompt_text}${NC} [j/N]: ")" answer
    answer="${answer:-n}"
  fi
  case "${answer,,}" in
    j|ja|y|yes) return 0 ;;
    *) return 1 ;;
  esac
}

env_escape() {
  local val="$1"
  val="${val//\\/\\\\}"
  val="${val//\"/\\\"}"
  val="${val//\$/\\\$}"
  printf '%s' "${val}"
}

# ==============================================================================
# 2. Interaktive Abfrage aller Bot-, Port-, HTTPS- & Datenbank-Daten
# ==============================================================================
collect_configuration() {
  log_section "2. MeeTwo Konfiguration (Terminal-Eingabe)"

  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  DEFAULT_INSTALL_DIR="/opt/meetwo"
  if [[ -f "${SCRIPT_DIR}/package.json" && -f "${SCRIPT_DIR}/server.ts" ]]; then
    DEFAULT_INSTALL_DIR="${SCRIPT_DIR}"
  fi

  prompt_default "Installationsverzeichnis für MeeTwo" "${DEFAULT_INSTALL_DIR}" INSTALL_DIR

  SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  SERVER_IP="${SERVER_IP:-127.0.0.1}"

  echo ""
  prompt_default "MeeTwo Port (Standard: 8500)" "8500" TARGET_PORT
  if [[ ! "${TARGET_PORT}" =~ ^[0-9]+$ ]] || (( TARGET_PORT < 1 || TARGET_PORT > 65535 )); then
    log_error "Ungültiger Port '${TARGET_PORT}'."
    exit 1
  fi

  # HTTPS + Nginx + Certbot Abfrage (Standard: Ja!)
  echo ""
  INSTALL_NGINX="no"
  INSTALL_SSL="no"
  HTTPS_MODE="443"
  NGINX_DOMAIN=""
  SSL_EMAIL=""
  BACKEND_PORT="${TARGET_PORT}"

  if prompt_yes_no "Soll der Server direkt über HTTPS mit Nginx & Certbot (Let's Encrypt) eingerichtet werden?" "y"; then
    INSTALL_NGINX="yes"
    INSTALL_SSL="yes"
    log_info "Hinweis: Deine Domain (A-Record) muss bereits auf diese Server-IP (${SERVER_IP}) zeigen."
    prompt_default "Domain für HTTPS (z. B. bot.deinedomain.de)" "" NGINX_DOMAIN
    if [[ -z "${NGINX_DOMAIN}" ]]; then
      log_error "Für Let's Encrypt HTTPS wird eine gültige Domain benötigt."
      exit 1
    fi
    prompt_default "E-Mail-Adresse für Let's Encrypt Zertifikat" "" SSL_EMAIL

    echo ""
    echo -e "${BOLD}Wie soll Port ${TARGET_PORT} mit HTTPS verwendet werden?${NC}"
    echo -e "  ${CYAN}1)${NC} Standard HTTPS auf Port 443 (${GREEN}https://${NGINX_DOMAIN}${NC}) -> proxyt intern an MeeTwo auf Port ${TARGET_PORT} (Empfohlen)"
    echo -e "  ${CYAN}2)${NC} HTTPS direkt auf Port ${TARGET_PORT} (${GREEN}https://${NGINX_DOMAIN}:${TARGET_PORT}${NC}) -> proxyt intern an MeeTwo auf Port $((TARGET_PORT + 1))"
    prompt_default "Auswahl (1 oder 2)" "1" HTTPS_CHOICE

    if [[ "${HTTPS_CHOICE}" == "2" ]]; then
      HTTPS_MODE="custom"
      BACKEND_PORT="$((TARGET_PORT + 1))"
      APP_URL="https://${NGINX_DOMAIN}:${TARGET_PORT}"
    else
      HTTPS_MODE="443"
      BACKEND_PORT="${TARGET_PORT}"
      APP_URL="https://${NGINX_DOMAIN}"
    fi
  else
    BACKEND_PORT="${TARGET_PORT}"
    prompt_default "Öffentliche URL (APP_URL)" "http://${SERVER_IP}:${TARGET_PORT}" APP_URL
    APP_URL="${APP_URL%/}"
  fi

  echo ""
  log_info "Discord Developer Portal: https://discord.com/developers/applications"
  log_info "Aktiviere unter Bot -> Privileged Gateway Intents: Presence, Server Members & Message Content."
  prompt_secret "Discord Bot Token (DISCORD_BOT_TOKEN, leer lassen zum späteren Nachtragen)" DISCORD_BOT_TOKEN
  prompt_default "Discord Application / Client ID (DISCORD_CLIENT_ID)" "" DISCORD_CLIENT_ID
  prompt_secret "Discord OAuth2 Client Secret (DISCORD_CLIENT_SECRET)" DISCORD_CLIENT_SECRET

  echo ""
  log_info "WICHTIG: Trage im Discord Developer Portal unter OAuth2 -> Redirects folgende URL ein:"
  echo -e "  ${GREEN}${BOLD}${APP_URL}/auth/discord/callback${NC}"
  echo ""

  # Datenbank-Konfiguration
  if prompt_yes_no "PostgreSQL lokal auf diesem Server automatisch installieren & einrichten?" "y"; then
    INSTALL_LOCAL_PG="yes"
    SQL_HOST="127.0.0.1"
    prompt_default "PostgreSQL Datenbankname (SQL_DB_NAME)" "meetwo" SQL_DB_NAME
    prompt_default "PostgreSQL Benutzername (SQL_USER)" "meetwo_user" SQL_USER
    GENERATED_DB_PASS="$(openssl rand -hex 20)"
    prompt_secret "PostgreSQL Passwort (leer lassen für automatisch generiertes Passwort)" SQL_PASSWORD
    if [[ -z "${SQL_PASSWORD}" ]]; then
      SQL_PASSWORD="${GENERATED_DB_PASS}"
      log_ok "Sicheres Datenbank-Passwort wurde automatisch generiert."
    fi
    SQL_ADMIN_USER="${SQL_USER}"
    SQL_ADMIN_PASSWORD="${SQL_PASSWORD}"
  else
    INSTALL_LOCAL_PG="no"
    prompt_default "Externer PostgreSQL Host (SQL_HOST)" "127.0.0.1" SQL_HOST
    prompt_default "PostgreSQL Datenbankname (SQL_DB_NAME)" "meetwo" SQL_DB_NAME
    prompt_default "PostgreSQL App-Benutzer (SQL_USER)" "meetwo_user" SQL_USER
    prompt_secret "PostgreSQL App-Passwort (SQL_PASSWORD)" SQL_PASSWORD
    prompt_default "PostgreSQL Admin-Benutzer für Schema-Migration (SQL_ADMIN_USER)" "${SQL_USER}" SQL_ADMIN_USER
    prompt_secret "PostgreSQL Admin-Passwort (leer = wie App-Passwort)" SQL_ADMIN_PASSWORD
    SQL_ADMIN_PASSWORD="${SQL_ADMIN_PASSWORD:-$SQL_PASSWORD}"
  fi

  # Session Secret
  GENERATED_SESSION_SECRET="$(openssl rand -hex 32)"
  echo ""
  prompt_secret "Eigenes SESSION_SECRET (leer lassen für sichere Auto-Generierung)" SESSION_SECRET
  if [[ -z "${SESSION_SECRET}" ]]; then
    SESSION_SECRET="${GENERATED_SESSION_SECRET}"
    log_ok "Sicheres 64-Zeichen SESSION_SECRET wurde automatisch erzeugt."
  fi

  # Optional: Firebase / Google Login
  echo ""
  CONFIGURE_FIREBASE="no"
  if prompt_yes_no "Möchtest du zusätzlich Google-Login über Firebase konfigurieren?" "n"; then
    CONFIGURE_FIREBASE="yes"
    prompt_default "Firebase Project ID" "" FB_PROJECT_ID
    prompt_default "Firebase Web API Key" "" FB_API_KEY
    prompt_default "Firebase Auth Domain" "${FB_PROJECT_ID}.firebaseapp.com" FB_AUTH_DOMAIN
    prompt_default "Firebase App ID" "" FB_APP_ID
  fi

  # Optional: UFW Firewall (Standard: Ja!)
  echo ""
  CONFIGURE_UFW="no"
  if prompt_yes_no "UFW Firewall automatisch einrichten (SSH + benötigte Web/HTTPS-Ports freigeben)?" "y"; then
    CONFIGURE_UFW="yes"
  fi
}

# ==============================================================================
# 3. System-Pakete & Node.js 22 LTS installieren
# ==============================================================================
install_system_packages() {
  log_section "3. System-Pakete & Node.js 22 LTS installieren"

  apt-get update -y
  apt-get install -y \
    curl \
    ca-certificates \
    gnupg \
    git \
    openssl \
    build-essential \
    python3 \
    lsb-release

  if [[ "${OS_ID}" == "debian" && "${OS_MAJOR}" == "11" ]]; then
    apt-get install -y apt-transport-https
  fi

  NEED_NODE="yes"
  if command -v node >/dev/null 2>&1; then
    CURRENT_NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
    if [[ "${CURRENT_NODE_MAJOR}" -ge 22 ]]; then
      log_ok "Node.js $(node -v) ist bereits installiert."
      NEED_NODE="no"
    else
      log_warn "Vorhandenes Node.js $(node -v) ist älter als v22. Aktualisiere auf Node.js 22 LTS..."
    fi
  fi

  if [[ "${NEED_NODE}" == "yes" ]]; then
    log_info "Installiere Node.js 22 LTS über NodeSource (Debian 11–13 & Ubuntu 24–26 kompatibel)..."
    mkdir -p /etc/apt/keyrings
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
      | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
    chmod 644 /etc/apt/keyrings/nodesource.gpg

    cat <<'EOF' > /etc/apt/sources.list.d/nodesource.list
deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main
EOF

    apt-get update -y
    apt-get install -y nodejs
    log_ok "Node.js $(node -v) und npm $(npm -v) erfolgreich installiert."
  fi
}

# ==============================================================================
# 4. PostgreSQL lokal installieren & einrichten
# ==============================================================================
setup_local_postgresql() {
  if [[ "${INSTALL_LOCAL_PG}" != "yes" ]]; then
    log_info "Überspringe lokale PostgreSQL-Installation (externer Datenbank-Server gewählt)."
    return
  fi

  log_section "4. PostgreSQL Datenbank installieren & einrichten"

  apt-get install -y postgresql postgresql-contrib
  systemctl enable --now postgresql

  for _ in $(seq 1 20); do
    if su - postgres -c "pg_isready -q"; then
      break
    fi
    sleep 1
  done

  if [[ ! "${SQL_DB_NAME}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]]; then
    log_error "Ungültiger Datenbankname '${SQL_DB_NAME}'."
    exit 1
  fi
  if [[ ! "${SQL_USER}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]]; then
    log_error "Ungültiger Benutzername '${SQL_USER}'."
    exit 1
  fi

  SQL_PASS_ESCAPED="${SQL_PASSWORD//\'/\'\'}"

  su - postgres -c "psql -v ON_ERROR_STOP=1" <<EOF
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${SQL_USER}') THEN
    CREATE ROLE "${SQL_USER}" LOGIN PASSWORD '${SQL_PASS_ESCAPED}';
  ELSE
    ALTER ROLE "${SQL_USER}" WITH LOGIN PASSWORD '${SQL_PASS_ESCAPED}';
  END IF;
END
\$\$;
EOF

  DB_EXISTS="$(su - postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='${SQL_DB_NAME}'\"")"
  if [[ "${DB_EXISTS}" != "1" ]]; then
    su - postgres -c "psql -v ON_ERROR_STOP=1 -c 'CREATE DATABASE \"${SQL_DB_NAME}\" OWNER \"${SQL_USER}\";'"
  fi

  # PostgreSQL 15/16/17/18 Rechte für Schema public
  su - postgres -c "psql -v ON_ERROR_STOP=1 -d \"${SQL_DB_NAME}\"" <<EOF
ALTER SCHEMA public OWNER TO "${SQL_USER}";
GRANT ALL PRIVILEGES ON DATABASE "${SQL_DB_NAME}" TO "${SQL_USER}";
GRANT ALL ON SCHEMA public TO "${SQL_USER}";
EOF

  log_ok "PostgreSQL Datenbank '${SQL_DB_NAME}' und Benutzer '${SQL_USER}' eingerichtet."
}

# ==============================================================================
# 5. MeeTwo Anwendung, .env, Abhängigkeiten, DB-Schema & Build
# ==============================================================================
setup_application() {
  log_section "5. MeeTwo installieren, Schema migrieren & bauen"

  if ! id -u meetwo >/dev/null 2>&1; then
    useradd --system --create-home --home-dir /home/meetwo --shell /usr/sbin/nologin meetwo
    log_ok "Systembenutzer 'meetwo' erstellt."
  fi

  mkdir -p "${INSTALL_DIR}"

  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [[ "${SCRIPT_DIR}" != "${INSTALL_DIR}" && -f "${SCRIPT_DIR}/package.json" && -f "${SCRIPT_DIR}/server.ts" ]]; then
    log_info "Kopiere Projektdateien nach ${INSTALL_DIR}..."
    cp -a "${SCRIPT_DIR}/." "${INSTALL_DIR}/"
  fi

  if [[ ! -f "${INSTALL_DIR}/package.json" ]]; then
    log_error "In ${INSTALL_DIR} wurde keine package.json gefunden."
    exit 1
  fi

  log_info "Schreibe ${INSTALL_DIR}/.env (Port: ${BACKEND_PORT})..."
  cat <<EOF > "${INSTALL_DIR}/.env"
NODE_ENV="production"
PORT="${BACKEND_PORT}"
APP_URL="$(env_escape "${APP_URL}")"
SESSION_SECRET="$(env_escape "${SESSION_SECRET}")"

# PostgreSQL Verbindung
SQL_HOST="$(env_escape "${SQL_HOST}")"
SQL_DB_NAME="$(env_escape "${SQL_DB_NAME}")"
SQL_USER="$(env_escape "${SQL_USER}")"
SQL_PASSWORD="$(env_escape "${SQL_PASSWORD}")"
SQL_ADMIN_USER="$(env_escape "${SQL_ADMIN_USER}")"
SQL_ADMIN_PASSWORD="$(env_escape "${SQL_ADMIN_PASSWORD}")"

# Discord Bot & OAuth2
DISCORD_CLIENT_ID="$(env_escape "${DISCORD_CLIENT_ID}")"
DISCORD_CLIENT_SECRET="$(env_escape "${DISCORD_CLIENT_SECRET}")"
DISCORD_BOT_TOKEN="$(env_escape "${DISCORD_BOT_TOKEN}")"
EOF

  chmod 600 "${INSTALL_DIR}/.env"

  if [[ "${CONFIGURE_FIREBASE}" == "yes" ]]; then
    cat <<EOF > "${INSTALL_DIR}/firebase-applet-config.json"
{
  "projectId": "$(env_escape "${FB_PROJECT_ID}")",
  "appId": "$(env_escape "${FB_APP_ID}")",
  "apiKey": "$(env_escape "${FB_API_KEY}")",
  "authDomain": "$(env_escape "${FB_AUTH_DOMAIN}")"
}
EOF
    log_ok "firebase-applet-config.json konfiguriert."
  elif [[ ! -f "${INSTALL_DIR}/firebase-applet-config.json" ]]; then
    cat <<'EOF' > "${INSTALL_DIR}/firebase-applet-config.json"
{
  "projectId": "meetwo-discord-only",
  "appId": "",
  "apiKey": "",
  "authDomain": ""
}
EOF
  fi

  cd "${INSTALL_DIR}"

  log_info "Installiere alle npm-Abhängigkeiten (inkl. discord.js, express, pg, drizzle-orm, react, vite)..."
  npm install --no-audit --no-fund

  log_info "Erstelle / aktualisiere PostgreSQL-Tabellen (Drizzle ORM)..."
  npx drizzle-kit push --config=src/db/drizzle.config.ts --force

  log_info "Erstelle Produktions-Build (Frontend)..."
  npm run build

  chown -R meetwo:meetwo "${INSTALL_DIR}"
  chmod 600 "${INSTALL_DIR}/.env"
  log_ok "MeeTwo erfolgreich installiert & gebaut."
}

# ==============================================================================
# 6. Systemd Service einrichten
# ==============================================================================
setup_systemd_service() {
  log_section "6. Systemd Hintergrunddienst (meetwo.service) einrichten"

  NPX_BIN="$(command -v npx)"

  cat <<EOF > /etc/systemd/system/meetwo.service
[Unit]
Description=MeeTwo Discord Bot & Web Control Center
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=meetwo
Group=meetwo
WorkingDirectory=${INSTALL_DIR}
EnvironmentFile=${INSTALL_DIR}/.env
Environment=NODE_ENV=production
ExecStart=${NPX_BIN} tsx ${INSTALL_DIR}/server.ts
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable --now meetwo.service

  log_info "Prüfe Healthcheck auf http://127.0.0.1:${BACKEND_PORT}/api/health ..."
  for _ in $(seq 1 20); do
    if curl -fsS "http://127.0.0.1:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
      log_ok "MeeTwo Backend läuft erfolgreich auf Port ${BACKEND_PORT}."
      return
    fi
    sleep 1
  done

  log_warn "Healthcheck auf Port ${BACKEND_PORT} noch ohne Antwort. Logs: journalctl -u meetwo -n 50 --no-pager"
}

# ==============================================================================
# 7. Nginx Reverse Proxy & Certbot Let's Encrypt HTTPS
# ==============================================================================
setup_nginx_and_certbot() {
  if [[ "${INSTALL_NGINX}" != "yes" ]]; then
    return
  fi

  log_section "7. Nginx Reverse Proxy & Certbot HTTPS einrichten"
  apt-get install -y nginx certbot python3-certbot-nginx

  # Schritt A: HTTP-Serverblock für ACME-Challenge (Port 80 wird von Certbot benötigt)
  cat <<EOF > /etc/nginx/sites-available/meetwo
server {
    listen 80;
    listen [::]:80;
    server_name ${NGINX_DOMAIN};

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";

        # Echtzeit-SSE-Logs (/api/guilds/*/events)
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }
}
EOF

  ln -sf /etc/nginx/sites-available/meetwo /etc/nginx/sites-enabled/meetwo
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx

  if [[ "${INSTALL_SSL}" == "yes" ]]; then
    # Vor Certbot sicherstellen, dass Port 80/443 nicht durch UFW blockiert sind (falls UFW schon aktiv)
    if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
      ufw allow 80/tcp >/dev/null 2>&1 || true
      ufw allow 443/tcp >/dev/null 2>&1 || true
    fi

    if [[ "${HTTPS_MODE}" == "443" ]]; then
      log_info "Fordere Let's Encrypt SSL-Zertifikat für ${NGINX_DOMAIN} (HTTPS Port 443 -> Backend Port ${BACKEND_PORT}) an..."
      if [[ -n "${SSL_EMAIL}" ]]; then
        certbot --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos -m "${SSL_EMAIL}" --redirect
      else
        certbot --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect
      fi
      log_ok "HTTPS (Port 443) mit automatischer Weiterleitung erfolgreich aktiviert!"
    else
      log_info "Fordere Let's Encrypt Zertifikat für ${NGINX_DOMAIN} an und konfiguriere HTTPS direkt auf Port ${TARGET_PORT}..."
      if [[ -n "${SSL_EMAIL}" ]]; then
        certbot certonly --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos -m "${SSL_EMAIL}"
      else
        certbot certonly --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email
      fi

      cat <<EOF > /etc/nginx/sites-available/meetwo
# Port 80 nur für automatische Certbot-Erneuerung & Weiterleitung auf HTTPS Port ${TARGET_PORT}
server {
    listen 80;
    listen [::]:80;
    server_name ${NGINX_DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host:${TARGET_PORT}\$request_uri;
    }
}

# MeeTwo HTTPS direkt auf Port ${TARGET_PORT}
server {
    listen ${TARGET_PORT} ssl http2;
    listen [::]:${TARGET_PORT} ssl http2;
    server_name ${NGINX_DOMAIN};

    ssl_certificate /etc/letsencrypt/live/${NGINX_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${NGINX_DOMAIN}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$http_host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Connection "";

        # Echtzeit-SSE-Logs (/api/guilds/*/events)
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }
}
EOF
      nginx -t
      systemctl reload nginx
      log_ok "HTTPS direkt auf Port ${TARGET_PORT} (https://${NGINX_DOMAIN}:${TARGET_PORT}) erfolgreich aktiviert!"
    fi

    # Automatische SSL-Verlängerung sicherstellen
    if systemctl list-unit-files | grep -q "^certbot.timer"; then
      systemctl enable --now certbot.timer
      log_ok "Automatische Zertifikats-Verlängerung (certbot.timer) ist aktiv."
    fi
  fi
}

# ==============================================================================
# 8. UFW Firewall
# ==============================================================================
setup_firewall() {
  if [[ "${CONFIGURE_UFW}" != "yes" ]]; then
    return
  fi

  log_section "8. UFW Firewall konfigurieren"
  apt-get install -y ufw
  ufw allow OpenSSH

  if [[ "${INSTALL_NGINX}" == "yes" ]]; then
    ufw allow 80/tcp
    if [[ "${HTTPS_MODE}" == "443" ]]; then
      ufw allow 443/tcp
    else
      ufw allow "${TARGET_PORT}/tcp"
    fi
  else
    ufw allow "${TARGET_PORT}/tcp"
  fi

  ufw --force enable
  log_ok "UFW Firewall aktiviert."
}

# ==============================================================================
# Zusammenfassung
# ==============================================================================
print_summary() {
  log_section "Installation vollständig abgeschlossen!"
  echo -e "  ${BOLD}Betriebssystem :${NC} ${OS_PRETTY}"
  echo -e "  ${BOLD}Verzeichnis    :${NC} ${INSTALL_DIR}"
  echo -e "  ${BOLD}Backend-Port   :${NC} ${BACKEND_PORT}"
  echo -e "  ${BOLD}Dashboard URL  :${NC} ${GREEN}${APP_URL}${NC}"
  echo -e "  ${BOLD}OAuth Redirect :${NC} ${CYAN}${APP_URL}/auth/discord/callback${NC}"
  echo -e "  ${BOLD}Service-Status :${NC} systemctl status meetwo"
  echo -e "  ${BOLD}Live-Logs      :${NC} journalctl -u meetwo -f"
  echo -e "  ${BOLD}SSL-Test       :${NC} certbot renew --dry-run"
  echo -e "  ${BOLD}Konfiguration  :${NC} ${INSTALL_DIR}/.env (chmod 600)"
  echo ""
  if [[ -z "${DISCORD_BOT_TOKEN}" ]]; then
    log_warn "DISCORD_BOT_TOKEN wurde noch nicht gesetzt. Trage ihn in ${INSTALL_DIR}/.env ein und führe 'sudo systemctl restart meetwo' aus."
  fi
}

main() {
  detect_os
  collect_configuration
  install_system_packages
  setup_local_postgresql
  setup_application
  setup_systemd_service
  setup_nginx_and_certbot
  setup_firewall
  print_summary
}

main "$@"
