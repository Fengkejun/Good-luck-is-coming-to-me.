#!/bin/bash
set -e
cd "$(dirname "$0")"
node gen_pure.js
# 补上 CSS 追加部分（gen_pure 会覆盖 style.css，这里重新追加）
cat >> pure/style.css <<'CSSEOF'

/* ===== 纯静态页专用 ===== */
body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
a.bigbtn{
  display:block;text-align:center;text-decoration:none;padding:13px 18px;border-radius:12px;
  font-size:14px;font-weight:800;letter-spacing:.5px;margin-bottom:9px;transition:transform .15s;
}
a.bigbtn.primary{color:#fff;background:linear-gradient(135deg,#7c5cff,#4f8cff);box-shadow:0 6px 20px rgba(99,80,255,.35)}
a.bigbtn.primary:active{transform:scale(.98)}
a.bigbtn.ghost{color:#c3cbe6;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.12)}
a.bigbtn.ghost:active{background:rgba(255,255,255,.09)}
.ticket-static{position:relative;padding:11px 13px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08)}
.ticket-static .idx{position:absolute;top:9px;left:11px;font-size:10px;font-weight:800;color:#6b7590}
.ticket-static .balls{display:flex;flex-wrap:wrap;gap:5px;margin-left:20px}
.ticket-static .meta{display:flex;justify-content:flex-end;margin-top:6px}
.plain-nums{margin-top:7px;margin-left:20px;font-size:11.5px;letter-spacing:.4px;color:#8b95b0;font-variant-numeric:tabular-nums;user-select:all;-webkit-user-select:all}
details.inline{margin-top:8px;margin-left:20px;border-top:1px dashed rgba(255,255,255,.10);padding-top:7px}
details.inline summary{cursor:pointer;font-size:11.5px;font-weight:700;color:#a78bfa;list-style:none;padding:3px 0}
details.inline summary::-webkit-details-marker{display:none}
details.inline summary::before{content:"▸ "}
details.inline[open] summary::before{content:"▾ "}
CSSEOF
sudo rsync -a --delete pure/ /var/www/ssq-pure/
sudo chown -R caddy:caddy /var/www/ssq-pure
sudo chmod -R a+rX /var/www/ssq-pure
echo "pure deployed"
