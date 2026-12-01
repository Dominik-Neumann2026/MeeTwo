#!/usr/bin/env bash
# ==============================================================================
# MeeTwo Discord Bot & Platform — Vollautomatisches Installations-Skript
# Unterstützte Systeme:
#   - Debian 11 (Bullseye), Debian 12 (Bookworm), Debian 13 (Trixie)
#   - Ubuntu 24.04 (Noble), Ubuntu 25.04 / 25.10, Ubuntu 26.04
#   - Automatische Plesk-Erkennung (zerstört KEINE Plesk Nginx/SSL-Konfiguration!)
# ==============================================================================

set -euo pipefail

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
# 1. Automatische Betriebssystem- & Plesk-Erkennung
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

  # Plesk-Erkennung
  PLESK_DETECTED="no"
  if [[ -d /usr/local/psa ]] || command -v plesk >/dev/null 2>&1 || dpkg -l plesk-core 2>/dev/null | grep -q '^ii'; then
    PLESK_DETECTED="yes"
  fi

  log_section "1. System- & Panel-Erkennung"
  log_info "Betriebssystem : ${BOLD}${OS_PRETTY}${NC} (${ARCH})"
  log_info "ID / Version   : ${OS_ID} / ${OS_VERSION_ID} (Codename: ${OS_CODENAME})"

  case "${OS_ID}" in
    debian)
      case "${OS_MAJOR}" in
        11|12|13) log_ok "Unterstütztes Debian-System erkannt: Debian ${OS_MAJOR}." ;;
        *) log_warn "Debian ${OS_VERSION_ID} außerhalb 11/12/13 — Kompatibilitätsmodus aktiv." ;;
      esac
      ;;
    ubuntu)
      case "${OS_MAJOR}" in
        24|25|26) log_ok "Unterstütztes Ubuntu-System erkannt: Ubuntu ${OS_VERSION_ID}." ;;
        *) log_warn "Ubuntu ${OS_VERSION_ID} außerhalb 24/25/26 — Kompatibilitätsmodus aktiv." ;;
      esac
      ;;
    *)
      log_error "Nicht unterstütztes Betriebssystem: ${OS_PRETTY}. Unterstützt: Debian 11/12/13 & Ubuntu 24/25/26."
      exit 1
      ;;
  esac

  if [[ "${PLESK_DETECTED}" == "yes" ]]; then
    echo ""
    log_warn "PLESK ERKANNT! Der Installer wechselt automatisch in den Plesk-Schutzmodus:"
    log_info "  - System-Nginx, Ports 80/443, Certbot und Plesk-Firewall bleiben UNANGETASTET."
    log_info "  - MeeTwo läuft sicher als eigener Dienst auf 127.0.0.1:8500."
    log_info "  - Am Ende erhältst du die fertige Plesk-Nginx-Proxy-Regel (inkl. SSL It! & SSE)."
  else
    log_ok "Kein Plesk erkannt — Standalone-Modus mit optionalem Nginx + Certbot HTTPS aktiv."
  fi
}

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
# 2. Interaktive Konfiguration per Terminal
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

  INSTALL_NGINX="no"
  INSTALL_SSL="no"
  HTTPS_MODE="443"
  NGINX_DOMAIN=""
  SSL_EMAIL=""
  BACKEND_PORT="${TARGET_PORT}"

  if [[ "${PLESK_DETECTED}" == "yes" ]]; then
    echo ""
    log_info "Plesk-Modus: SSL/HTTPS wird direkt über Plesk (SSL It! / Let's Encrypt) verwaltet."
    prompt_default "Deine Plesk-Domain für MeeTwo (z. B. bot.deinedomain.de)" "" NGINX_DOMAIN
    if [[ -n "${NGINX_DOMAIN}" ]]; then
      APP_URL="https://${NGINX_DOMAIN}"
    else
      prompt_default "Öffentliche URL (APP_URL)" "https://bot.deinedomain.de" APP_URL
    fi
    APP_URL="${APP_URL%/}"
  else
    echo ""
    if prompt_yes_no "Soll der Server direkt über HTTPS mit Nginx & Certbot (Let's Encrypt) eingerichtet werden?" "y"; then
      INSTALL_NGINX="yes"
      INSTALL_SSL="yes"
      log_info "Hinweis: Der DNS A-Record deiner Domain muss auf ${SERVER_IP} zeigen."
      prompt_default "Domain für HTTPS (z. B. bot.deinedomain.de)" "" NGINX_DOMAIN
      if [[ -z "${NGINX_DOMAIN}" ]]; then
        log_error "Für Let's Encrypt HTTPS wird eine gültige Domain benötigt."
        exit 1
      fi
      prompt_default "E-Mail-Adresse für Let's Encrypt" "" SSL_EMAIL

      echo ""
      echo -e "${BOLD}Wie soll Port ${TARGET_PORT} mit HTTPS genutzt werden?${NC}"
      echo -e "  ${CYAN}1)${NC} Standard HTTPS auf Port 443 (${GREEN}https://${NGINX_DOMAIN}${NC}) -> intern an MeeTwo Port ${TARGET_PORT} (Empfohlen)"
      echo -e "  ${CYAN}2)${NC} HTTPS direkt auf Port ${TARGET_PORT} (${GREEN}https://${NGINX_DOMAIN}:${TARGET_PORT}${NC}) -> intern an MeeTwo Port $((TARGET_PORT + 1))"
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

  GENERATED_SESSION_SECRET="$(openssl rand -hex 32)"
  echo ""
  prompt_secret "Eigenes SESSION_SECRET (leer lassen für sichere Auto-Generierung)" SESSION_SECRET
  if [[ -z "${SESSION_SECRET}" ]]; then
    SESSION_SECRET="${GENERATED_SESSION_SECRET}"
    log_ok "Sicheres 64-Zeichen SESSION_SECRET wurde automatisch erzeugt."
  fi

  echo ""
  CONFIGURE_FIREBASE="no"
  if prompt_yes_no "Zusätzlich Google-Login über Firebase konfigurieren?" "n"; then
    CONFIGURE_FIREBASE="yes"
    prompt_default "Firebase Project ID" "" FB_PROJECT_ID
    prompt_default "Firebase Web API Key" "" FB_API_KEY
    prompt_default "Firebase Auth Domain" "${FB_PROJECT_ID}.firebaseapp.com" FB_AUTH_DOMAIN
    prompt_default "Firebase App ID" "" FB_APP_ID
  fi

  CONFIGURE_UFW="no"
  if [[ "${PLESK_DETECTED}" == "no" ]]; then
    echo ""
    if prompt_yes_no "UFW Firewall automatisch einrichten (SSH + benötigte Web/HTTPS-Ports freigeben)?" "y"; then
      CONFIGURE_UFW="yes"
    fi
  else
    log_info "UFW wird im Plesk-Modus übersprungen, um die Plesk-Firewall nicht zu überschreiben."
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

  # Bei Plesk prüfen, ob bereits Plesk Node 22 unter /opt/plesk/node/22/bin vorhanden ist
  NODE_DIR=""
  if [[ "${PLESK_DETECTED}" == "yes" && -x /opt/plesk/node/22/bin/node ]]; then
    NODE_DIR="/opt/plesk/node/22/bin"
    export PATH="${NODE_DIR}:${PATH}"
    log_ok "Vorhandenes Plesk Node.js $(node -v) wird genutzt (System-Pakete bleiben unberührt)."
    return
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
    log_info "Überspringe lokale PostgreSQL-Installation."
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

  su - postgres -c "psql -v ON_ERROR_STOP=1 -d \"${SQL_DB_NAME}\"" <<EOF
ALTER SCHEMA public OWNER TO "${SQL_USER}";
GRANT ALL PRIVILEGES ON DATABASE "${SQL_DB_NAME}" TO "${SQL_USER}";
GRANT ALL ON SCHEMA public TO "${SQL_USER}";
EOF

  log_ok "PostgreSQL Datenbank '${SQL_DB_NAME}' und Benutzer '${SQL_USER}' eingerichtet."
}

# ==============================================================================
# 5. MeeTwo Anwendung, .env, Abhängigkeiten, Schema & Build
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
    cp -a "${SCRIPT_DIR}/." "${INSTALL_DIR}/"
  fi

  if [[ ! -f "${INSTALL_DIR}/package.json" ]]; then
    log_error "In ${INSTALL_DIR} wurde keine package.json gefunden."
    exit 1
  fi

  cat <<EOF > "${INSTALL_DIR}/.env"
NODE_ENV="production"
PORT="${BACKEND_PORT}"
APP_URL="$(env_escape "${APP_URL}")"
SESSION_SECRET="$(env_escape "${SESSION_SECRET}")"

SQL_HOST="$(env_escape "${SQL_HOST}")"
SQL_DB_NAME="$(env_escape "${SQL_DB_NAME}")"
SQL_USER="$(env_escape "${SQL_USER}")"
SQL_PASSWORD="$(env_escape "${SQL_PASSWORD}")"
SQL_ADMIN_USER="$(env_escape "${SQL_ADMIN_USER}")"
SQL_ADMIN_PASSWORD="$(env_escape "${SQL_ADMIN_PASSWORD}")"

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
  log_info "Installiere alle npm-Abhängigkeiten..."
  if ! npm install --no-audit --no-fund; then
    log_warn "Peer-Dependency-Konflikt erkannt – wiederhole Installation mit --legacy-peer-deps..."
    npm install --no-audit --no-fund --legacy-peer-deps
  fi

  log_info "Synchronisiere PostgreSQL-Tabellen (Drizzle ORM)..."
  npx drizzle-kit push --config=src/db/drizzle.config.ts --force

  log_info "Baue MeeTwo Produktions-Frontend..."
  npm run build

  # Für Plesk-Nutzer fertige Proxy-Snippets (Nginx & Apache) ablegen
  if [[ "${PLESK_DETECTED}" == "yes" ]]; then
    cat <<EOF > "${INSTALL_DIR}/plesk-nginx.conf"
# OPTION A (Empfohlen — Nginx):
# In Plesk unter: Domains -> ${NGINX_DOMAIN:-deinedomain.de} -> Hosting & DNS -> Apache & nginx
# 1. Haken bei "Proxy-Modus" ENTFERNEN (deaktivieren)
# 2. Ganz unten in "Zusätzliche nginx-Anweisungen" einfügen (NICHT bei HTTP/HTTPS Apache!):

location / {
    proxy_pass http://127.0.0.1:${BACKEND_PORT};
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Connection "";

    # Erforderlich für Echtzeit-SSE-Logs (/api/guilds/*/events)
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 86400s;
}
EOF

    cat <<EOF > "${INSTALL_DIR}/plesk-apache.conf"
# OPTION B (Apache — falls kein Nginx aktiv ist oder du "Zusätzliche Anweisungen für HTTPS" nutzt):
# In Plesk unter: Domains -> ${NGINX_DOMAIN:-deinedomain.de} -> Hosting & DNS -> Apache & nginx
# In "Zusätzliche Anweisungen für HTTPS" (vhost_ssl.conf) einfügen:

ProxyPreserveHost On
ProxyRequests Off
ProxyTimeout 86400
ProxyPass / http://127.0.0.1:${BACKEND_PORT}/ flushpackets=on
ProxyPassReverse / http://127.0.0.1:${BACKEND_PORT}/
RequestHeader set X-Forwarded-Proto "https"
EOF
  fi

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
  SERVICE_PATH_ENV="$(dirname "${NPX_BIN}"):/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

  cat <<EOF > /etc/systemd/system/meetwo.service
[Unit]
Description=MeeTwo Discord Bot & Web Platform
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=simple
User=meetwo
Group=meetwo
WorkingDirectory=${INSTALL_DIR}
EnvironmentFile=${INSTALL_DIR}/.env
Environment=NODE_ENV=production
Environment=PATH=${SERVICE_PATH_ENV}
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

  for _ in $(seq 1 20); do
    if curl -fsS "http://127.0.0.1:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
      log_ok "MeeTwo läuft erfolgreich auf http://127.0.0.1:${BACKEND_PORT}."
      return
    fi
    sleep 1
  done

  log_warn "Healthcheck auf Port ${BACKEND_PORT} noch ohne Antwort. Logs: journalctl -u meetwo -n 50 --no-pager"
}

# ==============================================================================
# 7. Standalone Nginx & Certbot (NUR wenn KEIN Plesk vorhanden ist!)
# ==============================================================================
setup_nginx_and_certbot() {
  if [[ "${PLESK_DETECTED}" == "yes" || "${INSTALL_NGINX}" != "yes" ]]; then
    return
  fi

  log_section "7. Nginx Reverse Proxy & Certbot HTTPS einrichten"
  apt-get install -y nginx certbot python3-certbot-nginx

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
    if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
      ufw allow 80/tcp >/dev/null 2>&1 || true
      ufw allow 443/tcp >/dev/null 2>&1 || true
    fi

    if [[ "${HTTPS_MODE}" == "443" ]]; then
      if [[ -n "${SSL_EMAIL}" ]]; then
        certbot --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos -m "${SSL_EMAIL}" --redirect
      else
        certbot --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect
      fi
      log_ok "HTTPS (Port 443 -> Backend ${BACKEND_PORT}) aktiv!"
    else
      if [[ -n "${SSL_EMAIL}" ]]; then
        certbot certonly --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos -m "${SSL_EMAIL}"
      else
        certbot certonly --nginx -d "${NGINX_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email
      fi

      cat <<EOF > /etc/nginx/sites-available/meetwo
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
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }
}
EOF
      nginx -t
      systemctl reload nginx
      log_ok "HTTPS direkt auf Port ${TARGET_PORT} aktiv!"
    fi

    if systemctl list-unit-files | grep -q "^certbot.timer"; then
      systemctl enable --now certbot.timer
    fi
  fi
}

setup_firewall() {
  if [[ "${PLESK_DETECTED}" == "yes" || "${CONFIGURE_UFW}" != "yes" ]]; then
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

print_summary() {
  log_section "Installation vollständig abgeschlossen!"
  echo -e "  ${BOLD}Betriebssystem :${NC} ${OS_PRETTY}"
  echo -e "  ${BOLD}Plesk-Modus    :${NC} ${PLESK_DETECTED}"
  echo -e "  ${BOLD}Verzeichnis    :${NC} ${INSTALL_DIR}"
  echo -e "  ${BOLD}Backend-Port   :${NC} 127.0.0.1:${BACKEND_PORT}"
  echo -e "  ${BOLD}Dashboard URL  :${NC} ${GREEN}${APP_URL}${NC}"
  echo -e "  ${BOLD}OAuth Redirect :${NC} ${CYAN}${APP_URL}/auth/discord/callback${NC}"
  echo -e "  ${BOLD}Service-Status :${NC} systemctl status meetwo"
  echo -e "  ${BOLD}Live-Logs      :${NC} journalctl -u meetwo -f"
  echo ""

  if [[ "${PLESK_DETECTED}" == "yes" ]]; then
    echo -e "${YELLOW}${BOLD}=== WICHTIGE PLESK-SCHRITTE (2 Minuten) ===${NC}"
    echo -e "1. Öffne in Plesk deine Domain ${BOLD}${NGINX_DOMAIN:-deinedomain.de}${NC} -> ${BOLD}SSL/TLS-Zertifikate${NC} -> Let's Encrypt installieren & HTTPS-Weiterleitung aktivieren."
    echo -e "2. Öffne ${BOLD}Hosting & DNS -> Apache & nginx-Einstellungen${NC}:"
    echo -e "   - ${BOLD}Option A (Nginx, empfohlen):${NC} Haken bei ${BOLD}Proxy-Modus${NC} entfernen und den Inhalt aus ${BOLD}${INSTALL_DIR}/plesk-nginx.conf${NC} ganz unten bei ${BOLD}Zusätzliche nginx-Anweisungen${NC} einfügen (NICHT bei Apache HTTP/HTTPS!)."
    echo -e "   - ${BOLD}Option B (Apache):${NC} Falls nur Apache genutzt wird, den Inhalt aus ${BOLD}${INSTALL_DIR}/plesk-apache.conf${NC} bei ${BOLD}Zusätzliche Anweisungen für HTTPS${NC} einfügen."
    echo ""
    cat "${INSTALL_DIR}/plesk-nginx.conf"
    echo ""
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
