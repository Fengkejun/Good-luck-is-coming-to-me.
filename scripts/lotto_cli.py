#!/usr/bin/env python3
"""
全彩种 Crypto 规则选号、开奖奖池查询、自动兑奖、SQLite 持久化与竞彩赔率 CLI
融合 lotto-agent + YoungAi 彩票 Skill 核心能力（零第三方依赖，纯 Python 标准库）。
"""
import argparse
import datetime as dt
import json
import os
import re
import secrets
import sqlite3
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.environ.get("LOTTO_AGENT_DB", os.path.join(ROOT, "data", "lotto_agent.db"))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"

GAMES = {
    "ssq": {"name": "双色球", "cat": "fucai", "type": "combo", "min": 1, "max": 33, "pick": 6, "emin": 1, "emax": 16, "epick": 1, "days": [1, 3, 6]},
    "dlt": {"name": "大乐透", "cat": "ticai", "type": "combo", "min": 1, "max": 35, "pick": 5, "emin": 1, "emax": 12, "epick": 2, "days": [0, 2, 5]},
    "qxc": {"name": "七星彩", "cat": "ticai", "type": "digit", "min": 0, "max": 9, "pick": 6, "emin": 0, "emax": 14, "epick": 1, "days": [1, 4, 6]},
    "kl8": {"name": "快乐8", "cat": "fucai", "type": "combo", "min": 1, "max": 80, "pick": 10, "emin": 0, "emax": 0, "epick": 0, "days": [0, 1, 2, 3, 4, 5, 6]},
    "qlc": {"name": "七乐彩", "cat": "fucai", "type": "combo", "min": 1, "max": 30, "pick": 7, "emin": 0, "emax": 0, "epick": 0, "days": [0, 2, 4]},
    "fc3d": {"name": "福彩3D", "cat": "fucai", "type": "digit", "min": 0, "max": 9, "pick": 3, "emin": 0, "emax": 0, "epick": 0, "days": [0, 1, 2, 3, 4, 5, 6]},
    "pl3": {"name": "排列3", "cat": "ticai", "type": "digit", "min": 0, "max": 9, "pick": 3, "emin": 0, "emax": 0, "epick": 0, "days": [0, 1, 2, 3, 4, 5, 6]},
    "pl5": {"name": "排列5", "cat": "ticai", "type": "digit", "min": 0, "max": 9, "pick": 5, "emin": 0, "emax": 0, "epick": 0, "days": [0, 1, 2, 3, 4, 5, 6]},
}

KL8_PAYOUT = {
    10: {10: 5000000, 9: 8000, 8: 800, 7: 80, 6: 5, 5: 3, 0: 2},
    9: {9: 300000, 8: 2000, 7: 200, 6: 20, 5: 5, 4: 3, 0: 2},
    8: {8: 50000, 7: 800, 6: 88, 5: 10, 4: 3, 0: 2},
    7: {7: 10000, 6: 288, 5: 28, 4: 4, 0: 2},
    6: {6: 3000, 5: 30, 4: 10, 3: 3},
    5: {5: 1000, 4: 21, 3: 3},
    4: {4: 100, 3: 5, 2: 3},
    3: {3: 53, 2: 3},
    2: {2: 19},
    1: {1: 4.6},
}

sysrand = secrets.SystemRandom()


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game TEXT NOT NULL,
            play_type TEXT DEFAULT '',
            issue TEXT DEFAULT '',
            draw_date TEXT DEFAULT '',
            nums_json TEXT NOT NULL,
            extra_json TEXT NOT NULL,
            multiple INTEGER DEFAULT 1,
            additional INTEGER DEFAULT 0,
            cost REAL NOT NULL,
            status TEXT DEFAULT 'purchased',
            prize_level TEXT DEFAULT '',
            prize_amount REAL DEFAULT 0,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS draws (
            game TEXT NOT NULL,
            code TEXT NOT NULL,
            draw_date TEXT NOT NULL,
            main_json TEXT NOT NULL,
            extra_json TEXT NOT NULL,
            sales TEXT DEFAULT '',
            pool TEXT DEFAULT '',
            prizes_json TEXT DEFAULT '[]',
            PRIMARY KEY (game, code)
        );
        """
    )
    return conn


def http_json(url, referer=None):
    headers = {"User-Agent": UA}
    if referer:
        headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fmt_ball(v, game):
    return str(v) if GAMES[game]["type"] == "digit" else f"{int(v):02d}"


def format_ticket(game, nums, extra):
    m = " ".join(fmt_ball(v, game) for v in nums)
    if extra:
        e = " ".join(f"{int(v):02d}" for v in extra)
        return f"{m} + {e}"
    return m


def crypto_generate_one(game, play_type=""):
    g = GAMES[game]
    if g["type"] == "combo":
        k = int(play_type) if (game == "kl8" and str(play_type).isdigit()) else g["pick"]
        k = max(1, min(20, k))
        nums = sorted(sysrand.sample(range(g["min"], g["max"] + 1), k))
    else:
        if game in ("fc3d", "pl3") and play_type == "group3":
            d1 = secrets.randbelow(10)
            d2 = secrets.randbelow(10)
            while d2 == d1:
                d2 = secrets.randbelow(10)
            nums = sorted([d1, d1, d2])
        elif game in ("fc3d", "pl3") and play_type == "group6":
            nums = sorted(sysrand.sample(range(10), 3))
        else:
            nums = [g["min"] + secrets.randbelow(g["max"] - g["min"] + 1) for _ in range(g["pick"])]

    extra = []
    if g["epick"] > 0:
        if g["epick"] == 1:
            extra = [g["emin"] + secrets.randbelow(g["emax"] - g["emin"] + 1)]
        else:
            extra = sorted(sysrand.sample(range(g["emin"], g["emax"] + 1), g["epick"]))
    return nums, extra


def fetch_official_draws(game, count=10):
    cwl_map = {"ssq": "ssq", "qlc": "qlc", "kl8": "kl8", "fc3d": "3d"}
    spt_map = {"dlt": "85", "qxc": "04", "pl3": "35", "pl5": "350133"}
    rows = []
    if game in cwl_map:
        url = f"https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name={cwl_map[game]}&issueCount={count}"
        data = http_json(url, "https://www.cwl.gov.cn/ygkj/wqkjgg/")
        for r in data.get("result") or []:
            reds = [int(x) for x in str(r.get("red", "")).split(",") if x.strip().isdigit()]
            blue = [int(r["blue"])] if str(r.get("blue", "")).strip().isdigit() else []
            prizes = [
                {"level": str(p.get("type", "")), "count": str(p.get("typenum", "0")), "amount": str(p.get("typemoney", "0"))}
                for p in (r.get("prizegrades") or [])
                if p.get("typenum") or p.get("typemoney")
            ]
            rows.append({
                "code": str(r.get("code", "")),
                "date": str(r.get("date", ""))[:10],
                "main": reds,
                "extra": blue,
                "sales": str(r.get("sales", "")),
                "pool": str(r.get("poolmoney", "")),
                "prizes": prizes,
            })
    elif game in spt_map:
        url = f"https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo={spt_map[game]}&provinceId=0&pageSize={count}&isVerify=1&pageNo=1"
        data = http_json(url, "https://static.sporttery.cn/")
        for r in ((data.get("value") or {}).get("list") or []):
            nums = [int(x) for x in str(r.get("lotteryDrawResult", "")).split() if x.isdigit()]
            if game == "dlt":
                main, extra = sorted(nums[:5]), sorted(nums[5:7])
            elif game == "qxc":
                main, extra = nums[:6], nums[6:7]
            else:
                main, extra = nums, []
            prizes = [
                {"level": str(p.get("prizeLevel", "")), "count": str(p.get("stakeCount", "0")), "amount": str(p.get("stakeAmount", "0"))}
                for p in (r.get("prizeLevelList") or [])
            ]
            rows.append({
                "code": str(r.get("lotteryDrawNum", "")),
                "date": str(r.get("lotteryDrawTime", ""))[:10],
                "main": main,
                "extra": extra,
                "sales": str(r.get("totalSaleAmount", "")),
                "pool": str(r.get("poolBalanceAfterdraw", "")),
                "prizes": prizes,
            })
    return rows


def evaluate_prize(game, nums, extra, draw_main, draw_extra, play_type="", multiple=1, additional=False):
    level = ""
    unit_amt = 0.0
    if game == "ssq":
        h = len(set(nums) & set(draw_main))
        b = 1 if (extra and draw_extra and extra[0] == draw_extra[0]) else 0
        if h == 6 and b == 1: level, unit_amt = "一等奖", 5000000
        elif h == 6: level, unit_amt = "二等奖", 200000
        elif h == 5 and b == 1: level, unit_amt = "三等奖", 3000
        elif h == 5 or (h == 4 and b == 1): level, unit_amt = "四等奖", 200
        elif h == 4 or (h == 3 and b == 1): level, unit_amt = "五等奖", 10
        elif b == 1: level, unit_amt = "六等奖", 5
    elif game == "dlt":
        h = len(set(nums) & set(draw_main))
        b = len(set(extra) & set(draw_extra))
        if h == 5 and b == 2: level, unit_amt = "一等奖", 10000000 * (1.8 if additional else 1.0)
        elif h == 5 and b == 1: level, unit_amt = "二等奖", 100000 * (1.8 if additional else 1.0)
        elif h == 5: level, unit_amt = "三等奖", 10000
        elif h == 4 and b == 2: level, unit_amt = "四等奖", 3000
        elif h == 4 and b == 1: level, unit_amt = "五等奖", 300
        elif h == 3 and b == 2: level, unit_amt = "六等奖", 200
        elif h == 4: level, unit_amt = "七等奖", 100
        elif (h == 3 and b == 1) or (h == 2 and b == 2): level, unit_amt = "八等奖", 15
        elif (h == 3) or (h == 1 and b == 2) or (h == 2 and b == 1) or (h == 0 and b == 2): level, unit_amt = "九等奖", 5
    elif game == "qxc":
        f = sum(1 for a, b in zip(nums[:6], draw_main[:6]) if a == b)
        b = 1 if (extra and draw_extra and extra[0] == draw_extra[0]) else 0
        if f == 6 and b == 1: level, unit_amt = "一等奖", 5000000
        elif f == 6: level, unit_amt = "二等奖", 100000
        elif f == 5 and b == 1: level, unit_amt = "三等奖", 3000
        elif f == 5 or (f == 4 and b == 1): level, unit_amt = "四等奖", 500
        elif f == 4 or (f == 3 and b == 1): level, unit_amt = "五等奖", 30
        elif f == 3 or b == 1: level, unit_amt = "六等奖", 5
    elif game == "qlc":
        h = len(set(nums) & set(draw_main))
        sp = bool(draw_extra and draw_extra[0] in nums)
        if h == 7: level, unit_amt = "一等奖", 1000000
        elif h == 6 and sp: level, unit_amt = "二等奖", 50000
        elif h == 6: level, unit_amt = "三等奖", 2000
        elif h == 5 and sp: level, unit_amt = "四等奖", 200
        elif h == 5: level, unit_amt = "五等奖", 50
        elif h == 4 and sp: level, unit_amt = "六等奖", 10
        elif h == 4: level, unit_amt = "七等奖", 5
    elif game in ("fc3d", "pl3"):
        pt = play_type or "direct"
        if pt == "direct" and nums == draw_main:
            level, unit_amt = "直选奖", 1040
        elif pt == "group3" and len(set(nums)) == 2 and sorted(nums) == sorted(draw_main):
            level, unit_amt = "组选三", 346
        elif pt == "group6" and len(set(nums)) == 3 and sorted(nums) == sorted(draw_main):
            level, unit_amt = "组选六", 173
    elif game == "pl5":
        if nums == draw_main:
            level, unit_amt = "一等奖", 100000
    elif game == "kl8":
        k = int(play_type) if str(play_type).isdigit() else len(nums)
        hits = len(set(nums) & set(draw_main))
        table = KL8_PAYOUT.get(k, {})
        if hits in table:
            level, unit_amt = f"选{k}中{hits}", float(table[hits])
    return level, round(unit_amt * max(1, int(multiple)), 2)


def crypto_generate_batch(game, count, play_type="", strategy="coverage"):
    g = GAMES[game]
    if strategy == "pure" or count <= 1:
        return [crypto_generate_one(game, play_type) for _ in range(count)]

    # 大候选池贪心集合覆盖 + 后区无重复轮转（提升多注覆盖效率与保底命中率）
    cand_pool = []
    seen = set()
    for _ in range(max(count * 12, 60)):
        nums, extra = crypto_generate_one(game, play_type)
        k = tuple(nums)
        if k in seen:
            continue
        seen.add(k)
        cand_pool.append((nums, extra))

    picked = []
    num_freq = {}
    used_idx = set()
    for _ in range(min(count, len(cand_pool))):
        best_i = -1
        best_val = -1e9
        for i, (nums, _) in enumerate(cand_pool):
            if i in used_idx:
                continue
            fresh = sum(1 for v in nums if num_freq.get(v, 0) == 0)
            rep = sum(num_freq.get(v, 0) for v in nums)
            val = fresh * 10 - rep * 1.8
            if val > best_val:
                best_val = val
                best_i = i
        if best_i < 0:
            break
        used_idx.add(best_i)
        nums, extra = cand_pool[best_i]
        for v in nums:
            num_freq[v] = num_freq.get(v, 0) + 1
        picked.append([nums, extra])

    # 后区/蓝球全轮转无重复分配
    if g["epick"] == 1:
        epool = list(range(g["emin"], g["emax"] + 1))
        bag = []
        for item in picked:
            if not bag:
                bag = sysrand.sample(epool, len(epool))
            item[1] = [bag.pop()]
    elif g["epick"] == 2:
        epool = list(range(g["emin"], g["emax"] + 1))
        efreq = {v: 0 for v in epool}
        used_pairs = set()
        for item in picked:
            shuf = sysrand.sample(epool, len(epool))
            best_pair, best_cost = None, 1e9
            for i in range(len(shuf)):
                for j in range(i + 1, len(shuf)):
                    pair = tuple(sorted((shuf[i], shuf[j])))
                    cost = efreq[pair[0]] + efreq[pair[1]] + (100 if pair in used_pairs else 0)
                    if cost < best_cost:
                        best_cost, best_pair = cost, pair
            used_pairs.add(best_pair)
            efreq[best_pair[0]] += 1
            efreq[best_pair[1]] += 1
            item[1] = list(best_pair)
    return [(x[0], x[1]) for x in picked]


def cmd_generate(args):
    conn = init_db()
    game = args.lottery_type
    unit = 3 if (game == "dlt" and args.additional) else 2
    mult = max(1, args.multiple)
    cnt = args.count
    if args.budget and args.budget > 0:
        cnt = max(1, int(args.budget // (unit * mult)))

    # 绑定最新期号推算下一期
    latest = conn.execute("SELECT code FROM draws WHERE game=? ORDER BY CAST(code AS INTEGER) DESC LIMIT 1", (game,)).fetchone()
    next_issue = str(int(latest["code"]) + 1).zfill(len(latest["code"])) if (latest and str(latest["code"]).isdigit()) else ""

    out = []
    now = dt.datetime.now().isoformat(timespec="seconds")
    status = "preview" if args.preview else "purchased"
    batch = crypto_generate_batch(game, cnt, args.play_type or "", args.strategy)
    for nums, extra in batch:
        cost = unit * mult
        conn.execute(
            "INSERT INTO tickets(game, play_type, issue, nums_json, extra_json, multiple, additional, cost, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (game, args.play_type or "", next_issue, json.dumps(nums), json.dumps(extra), mult, int(bool(args.additional)), cost, status, now),
        )
        out.append({"nums": nums, "extra": extra, "text": format_ticket(game, nums, extra), "cost": cost})
    conn.commit()
    if args.message_text:
        for t in out:
            print(t["text"])
    else:
        print(json.dumps({"ok": True, "game": game, "strategy": args.strategy, "issue": next_issue, "engine": "Python secrets CSPRNG", "tickets": out}, ensure_ascii=False, indent=2))


def cmd_fetch_draw(args):
    conn = init_db()
    targets = list(GAMES.keys()) if args.lottery_type == "all" else [args.lottery_type]
    summary = []
    for g in targets:
        try:
            rows = fetch_official_draws(g, count=10)
            for r in rows:
                conn.execute(
                    "INSERT OR REPLACE INTO draws(game, code, draw_date, main_json, extra_json, sales, pool, prizes_json) VALUES (?,?,?,?,?,?,?,?)",
                    (g, r["code"], r["date"], json.dumps(r["main"]), json.dumps(r["extra"]), r["sales"], r["pool"], json.dumps(r["prizes"], ensure_ascii=False)),
                )
            summary.append({"game": g, "fetched": len(rows), "latest": rows[0] if rows else None})
        except Exception as e:
            summary.append({"game": g, "error": str(e)})
    conn.commit()
    print(json.dumps({"ok": True, "summary": summary}, ensure_ascii=False, indent=2))


def cmd_check_prize(args):
    conn = init_db()
    if args.text:
        # 直接核对命令行输入的单注号码
        game = args.lottery_type
        nums_all = [int(x) for x in re.findall(r"\d+", args.text)]
        g = GAMES[game]
        k = int(args.play_type) if (game == "kl8" and str(args.play_type).isdigit()) else g["pick"]
        main = nums_all[:k]
        extra = nums_all[k : k + g["epick"]] if g["epick"] else []
        rows = fetch_official_draws(game, count=1)
        if not rows:
            print(json.dumps({"ok": False, "error": "无法获取开奖数据"}, ensure_ascii=False))
            return
        d = rows[0]
        lv, amt = evaluate_prize(game, main, extra, d["main"], d["extra"], args.play_type or "", args.multiple, args.additional)
        print(json.dumps({
            "ok": True, "game": game, "issue": d["code"], "draw_date": d["date"],
            "draw": format_ticket(game, d["main"], d["extra"]),
            "ticket": format_ticket(game, main, extra),
            "won": bool(lv), "level": lv or "未中奖", "amount": amt,
        }, ensure_ascii=False, indent=2))
        return

    pending = conn.execute("SELECT * FROM tickets WHERE status='purchased'").fetchall()
    checked, won, total_amt = 0, 0, 0.0
    for t in pending:
        d = conn.execute("SELECT * FROM draws WHERE game=? AND code=?", (t["game"], t["issue"])).fetchone()
        if not d:
            continue
        lv, amt = evaluate_prize(
            t["game"], json.loads(t["nums_json"]), json.loads(t["extra_json"]),
            json.loads(d["main_json"]), json.loads(d["extra_json"]),
            t["play_type"], t["multiple"], bool(t["additional"]),
        )
        checked += 1
        if lv:
            won += 1
            total_amt += amt
        conn.execute(
            "UPDATE tickets SET status=?, prize_level=?, prize_amount=? WHERE id=?",
            ("won" if lv else "lost", lv, amt, t["id"]),
        )
    conn.commit()
    print(json.dumps({"ok": True, "checked": checked, "won": won, "total_prize": round(total_amt, 2)}, ensure_ascii=False, indent=2))


def cmd_report(args):
    conn = init_db()
    rows = conn.execute("SELECT * FROM tickets WHERE status IN ('purchased','won','lost')").fetchall()
    cost = sum(float(r["cost"]) for r in rows)
    prize = sum(float(r["prize_amount"] or 0) for r in rows)
    won = sum(1 for r in rows if r["status"] == "won")
    pending = sum(1 for r in rows if r["status"] == "purchased")
    print(json.dumps({
        "ok": True, "type": args.report_type, "total_tickets": len(rows),
        "won": won, "pending": pending, "total_cost": round(cost, 2),
        "total_prize": round(prize, 2), "net": round(prize - cost, 2),
        "roi_pct": round((prize / cost * 100), 1) if cost else 0.0,
    }, ensure_ascii=False, indent=2))


def cmd_sports(args):
    sport = args.sport
    url = (
        "https://webapi.sporttery.cn/gateway/jc/football/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001"
        if sport == "football"
        else "https://webapi.sporttery.cn/gateway/jc/basketball/getMatchCalculatorV1.qry?channelCode=i_jc&clientCode=3001"
    )
    j = http_json(url, "https://www.sporttery.cn/")
    out = []
    for grp in ((j.get("value") or {}).get("matchInfoList") or []):
        for m in (grp.get("subMatchList") or []):
            item = {
                "num": m.get("matchNumStr"),
                "league": m.get("leagueAbbName"),
                "time": f"{m.get('matchDate','')} {str(m.get('matchTime',''))[:5]}",
                "home": m.get("homeTeamAbbName"),
                "away": m.get("awayTeamAbbName"),
            }
            if sport == "football":
                item["had"] = m.get("had")
                item["hhad"] = m.get("hhad")
            else:
                item["mnl"] = m.get("mnl")
                item["hdc"] = m.get("hdc")
                item["hilo"] = m.get("hilo")
            out.append(item)
    print(json.dumps({"ok": True, "sport": sport, "count": len(out), "matches": out[: args.limit]}, ensure_ascii=False, indent=2))


def main():
    p = argparse.ArgumentParser(description="全彩种 Crypto 规则选号与查询 CLI")
    sub = p.add_subparsers(dest="action", required=True)

    g = sub.add_parser("generate")
    g.add_argument("--lottery-type", choices=list(GAMES.keys()), default="dlt")
    g.add_argument("--count", type=int, default=5)
    g.add_argument("--play-type", default="")
    g.add_argument("--multiple", type=int, default=1)
    g.add_argument("--additional", action="store_true")
    g.add_argument("--budget", type=float, default=0)
    g.add_argument("--strategy", choices=["coverage", "pure"], default="coverage")
    g.add_argument("--preview", action="store_true")
    g.add_argument("--message-text", action="store_true")
    g.set_defaults(func=cmd_generate)

    f = sub.add_parser("fetch_draw")
    f.add_argument("--lottery-type", choices=list(GAMES.keys()) + ["all"], default="all")
    f.set_defaults(func=cmd_fetch_draw)

    c = sub.add_parser("check_prize")
    c.add_argument("--lottery-type", choices=list(GAMES.keys()), default="dlt")
    c.add_argument("--text", default="")
    c.add_argument("--play-type", default="")
    c.add_argument("--multiple", type=int, default=1)
    c.add_argument("--additional", action="store_true")
    c.set_defaults(func=cmd_check_prize)

    r = sub.add_parser("report")
    r.add_argument("--report-type", choices=["daily", "weekly", "monthly", "all"], default="monthly")
    r.set_defaults(func=cmd_report)

    s = sub.add_parser("sports")
    s.add_argument("--sport", choices=["football", "basketball"], default="football")
    s.add_argument("--limit", type=int, default=10)
    s.set_defaults(func=cmd_sports)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
