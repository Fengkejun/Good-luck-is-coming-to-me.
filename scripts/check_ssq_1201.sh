#!/usr/bin/env bash
# 条件脚本：今天(2026-12-01)的双色球开奖数据是否已公布
# 退出 0 = 已公布（触发 agent 任务）；非 0 = 未公布（跳过，零 token 消耗）
URL='https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=1&pageNo=1&pageSize=1&systemType=PC'
OUT=$(curl -s --max-time 25 "$URL" \
  -H 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' \
  -H 'Referer: https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/')

if [ -z "$OUT" ]; then exit 1; fi

echo "$OUT" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    r = (d.get('result') or [{}])[0]
    date = r.get('date','')
    code = r.get('code','')
    red = r.get('red','')
    blue = r.get('blue','')
    print('latest:', code, date, red, blue, file=sys.stderr)
    sys.exit(0 if '2026-12-01' in date else 1)
except Exception as e:
    print('parse error', e, file=sys.stderr)
    sys.exit(1)
"
