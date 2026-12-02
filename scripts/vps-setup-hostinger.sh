#!/usr/bin/env bash
# ============================================================================
# Téranga S'cool — Script d'initialisation VPS Hostinger (Ubuntu 24.04 LTS)
# À exécuter en root une seule fois après livraison du VPS :
#   chmod +x scripts/vps-setup-hostinger.sh
#   sudo ./scripts/vps-setup-hostinger.sh
# ============================================================================
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-deploy}"
APP_DIR="${APP_DIR:-/opt/teranga-scool}"
SWAP_SIZE="${SWAP_SIZE:-4G}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Erreur : ce script doit être exécuté en root (sudo)."
  exit 1
fi

echo "==> 1/7 Mise à jour du système et sécurité automatique..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y \
  ca-certificates curl gnupg lsb-release git ufw fail2ban \
  unattended-upgrades apt-listchanges htop

dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> 2/7 Création de l'utilisateur ${DEPLOY_USER} et copie des clés SSH..."
if ! id -u "${DEPLOY_USER}" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "${DEPLOY_USER}"
  usermod -aG sudo "${DEPLOY_USER}"
fi

if [ -f /root/.ssh/authorized_keys ]; then
  mkdir -p "/home/${DEPLOY_USER}/.ssh"
  cp /root/.ssh/authorized_keys "/home/${DEPLOY_USER}/.ssh/authorized_keys"
  chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "/home/${DEPLOY_USER}/.ssh"
  chmod 700 "/home/${DEPLOY_USER}/.ssh"
  chmod 600 "/home/${DEPLOY_USER}/.ssh/authorized_keys"
fi

echo "==> 3/7 Configuration du Swap (${SWAP_SIZE}) pour stabilité KVM..."
if ! swapon --show | grep -q "/swapfile"; then
  fallocate -l "${SWAP_SIZE}" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  if ! grep -q "^/swapfile " /etc/fstab; then
    echo "/swapfile none swap sw 0 0" >> /etc/fstab
  fi
  sysctl vm.swappiness=10
  echo "vm.swappiness=10" > /etc/sysctl.d/99-teranga-swap.conf
fi

echo "==> 4/7 Configuration du pare-feu UFW & Fail2ban..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

cat <<'EOF' > /etc/fail2ban/jail.local
[sshd]
enabled = true
port = ssh
maxretry = 5
bantime = 1h
findtime = 10m
EOF
systemctl enable --now fail2ban

echo "==> 5/7 Installation de Docker Engine & Docker Compose..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
usermod -aG docker "${DEPLOY_USER}"
systemctl enable --now docker

echo "==> 6/7 Préparation du dossier applicatif ${APP_DIR}..."
mkdir -p "${APP_DIR}" /var/backups/teranga-scool
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "${APP_DIR}" /var/backups/teranga-scool

echo "==> 7/7 Configuration du cron de sauvegarde quotidienne (03h00)..."
CRON_LINE="0 3 * * * ${APP_DIR}/scripts/vps-backup.sh >> /var/log/teranga-backup.log 2>&1"
(crontab -u "${DEPLOY_USER}" -l 2>/dev/null | grep -v "vps-backup.sh" || true; echo "${CRON_LINE}") | crontab -u "${DEPLOY_USER}" -

echo ""
echo "============================================================================"
echo "Provisioning VPS Hostinger terminé !"
echo "Prochaines étapes :"
echo "  1. Vérifie que tu peux te connecter en SSH avec : ssh ${DEPLOY_USER}@<IP_VPS>"
echo "  2. Une fois confirmé, désactive PermitRootLogin et PasswordAuthentication"
echo "     dans /etc/ssh/sshd_config puis : sudo systemctl reload ssh"
echo "  3. Dans Hostinger hPanel -> Firewall : autorise uniquement 22, 80, 443."
echo "  4. Clone le dépôt dans ${APP_DIR}, crée .env.production (chmod 600) et lance :"
echo "     docker compose -f docker-compose.prod.yml up -d"
echo "============================================================================"
