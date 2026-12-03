---
name: lottery-assistant
description: 融合 lotto-agent 与 YoungAi 彩票 Skill 能力的全彩种规则选号、奖池明细查询、精准规则兑奖、台账报表与竞彩赛程赔率查询技能。
---

# 全彩种彩票辅助 Skill（lotto-agent + YoungAi 融合版）

本技能坚持「大模型负责意图理解与结果呈现，选号/开奖抓取/兑奖/台账由规则代码完成」原则，绝不预测中奖号码或承诺提高中奖率。

## 支持彩种（8 大数字彩 + 竞彩足球/篮球）
- **福彩**：双色球 (`ssq`)、快乐8 (`kl8`，支持选一至选十)、七乐彩 (`qlc`)、福彩3D (`fc3d`，支持直选/组三/组六)
- **体彩**：大乐透 (`dlt`，支持追加)、七星彩 (`qxc`)、排列3 (`pl3`，支持直选/组三/组六)、排列5 (`pl5`)
- **竞彩**：竞彩足球 (`football`)、竞彩篮球 (`basketball`) 实时赛程与官方赔率

## 统一入口
```bash
python scripts/lotto_cli.py <action> [options]
```

## 常用指令映射
- **Crypto 级规则选号（自动绑定下期期号并写入 SQLite）**：
  - `python scripts/lotto_cli.py generate --lottery-type dlt --count 5 --multiple 2 --additional`
  - `python scripts/lotto_cli.py generate --lottery-type kl8 --play-type 10 --count 5 --message-text`
  - `python scripts/lotto_cli.py generate --lottery-type ssq --budget 50`
- **拉取官方最新开奖、奖池滚存与奖级明细**：
  - `python scripts/lotto_cli.py fetch_draw --lottery-type all`
- **核对号码中没中 / 自动兑奖台账**：
  - `python scripts/lotto_cli.py check_prize --lottery-type dlt --text "05 06 08 17 19 + 06 08" --additional`
  - `python scripts/lotto_cli.py check_prize`
- **生成盈亏报表**：
  - `python scripts/lotto_cli.py report --report-type monthly`
- **查询竞彩足球 / 篮球赛程赔率**：
  - `python scripts/lotto_cli.py sports --sport football --limit 10`
  - `python scripts/lotto_cli.py sports --sport basketball --limit 10`
