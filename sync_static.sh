#!/bin/bash
set -e
cd "$(dirname "$0")"
node build_all.js
sudo rsync -a --delete static/ /var/www/ssq-static/
sudo chown -R caddy:caddy /var/www/ssq-static
sudo chmod -R a+rX /var/www/ssq-static
echo "static deployed"
