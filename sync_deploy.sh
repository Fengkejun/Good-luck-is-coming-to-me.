#!/bin/bash
set -e
cd "$(dirname "$0")"
rsync -a --delete web/ /var/www/ssq/ 2>/dev/null || sudo rsync -a --delete web/ /var/www/ssq/
sudo chown -R caddy:caddy /var/www/ssq 2>/dev/null || chown -R caddy:caddy /var/www/ssq
sudo chmod -R a+rX /var/www/ssq 2>/dev/null || chmod -R a+rX /var/www/ssq
echo "deployed -> https://wherethewindgoes.cn/ssq/"
