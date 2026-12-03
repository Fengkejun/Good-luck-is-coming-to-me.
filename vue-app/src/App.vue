<template>
  <div class="toast-wrap">
    <div class="toast" :class="{ on: toastOn }">{{ toastMsg }}</div>
  </div>

  <div class="wrap">
    <!-- 头部 -->
    <div class="hero">
      <div class="kicker"><i></i>基于真实开奖数据的结构分析 · 不预测号码</div>
      <h1><span class="g">{{ G.name }}</span> <span class="h1r">选号辅助器</span></h1>
      <p>{{ G.rules }}</p>
    </div>

    <!-- 游戏切换 -->
    <nav class="gameNav">
      <button v-for="k in ORDER" :key="k" type="button"
              class="gnav" :class="{ on: k === gameKey }"
              @click="switchGame(k)">{{ GAMES[k].name }}
        <span v-if="k === gameKey" class="gnav-sub">{{ drawShort }}</span>
      </button>
    </nav>

    <!-- 开奖时间条（显眼位置） -->
    <div class="drawbar" :class="{ soon: drawSoon }">
      <div class="db-ic">🎯</div>
      <div class="db-main">
        <div class="db-title">
          <b>下期开奖：{{ drawWhen }}</b>
          <span class="db-badge">{{ G.name }}</span>
        </div>
        <div class="db-sub">{{ drawText }}</div>
        <div class="db-data" :class="{ fresh: dataFresh }">{{ dataNote }}</div>
      </div>
      <div class="db-count" v-if="drawCountdown">{{ drawCountdown }}</div>
    </div>

    <!-- 顶部主操作 -->
    <div class="topbar">
      <button type="button" class="gen-big" :disabled="generating" @click="doGenerate">
        <span class="gen-ico">⟳</span>
        <span>{{ generating ? '分析中…' : '生成号码' }}</span>
      </button>
      <button type="button" class="toggle-param" :class="{ open: showParams }" @click="showParams = !showParams">
        <span class="tg-arrow">▸</span>
        <span>{{ showParams ? '收起参数' : '修改参数' }}</span>
        <span class="tg-badge">{{ presetName }}</span>
      </button>
    </div>

    <!-- 警示 -->
    <div class="truth">
      <div class="ic">!</div>
      <div>一等奖概率固定为 <span class="prob">{{ G.jackpot }}</span>，每期开奖是独立随机事件，任何"分析"都不能提高中奖率。
        评分只代表"结构是否常见、是否容易被别人同样选中"。买彩娱乐，量力而行。</div>
    </div>

    <div class="grid">
      <!-- 左栏 -->
      <div class="left-col">
        <div class="param-panel" :class="{ open: showParams }">
          <div class="card">
            <h2><span class="dot"></span>当前参数
              <span class="hint">{{ manual ? '已手动微调' : '来自「' + presetName + '」' }}
                <span v-if="manual" class="manual-tag">手动</span>
              </span>
            </h2>
            <div class="psum">
              <div class="psum-item" v-for="it in psumItems" :key="it[0]">
                <span>{{ it[0] }}</span><b>{{ it[1] }}</b>
              </div>
            </div>
          </div>

          <div class="card">
            <h2><span class="dot"></span>推荐配置 <span class="hint">点一下同步参数</span></h2>
            <div class="presets">
              <label v-for="p in G.presets" :key="p.id" class="preset" :class="{ on: p.id === presetId }">
                <input type="radio" name="preset" :value="p.id" :checked="p.id === presetId"
                       @change="applyPreset(p.id)">
                <div class="pbody">
                  <div class="pt">{{ p.name }}</div>
                  <div class="pd">{{ p.desc }}</div>
                </div>
              </label>
            </div>
          </div>

          <div class="card">
            <h2><span class="dot"></span>选号参数 <span class="hint">可手动微调</span></h2>
            <div class="field" v-for="f in numFields" :key="f.key">
              <div class="lab"><span>{{ f.label }}</span><b>{{ opts[f.key + 'Min'] }} ~ {{ opts[f.key + 'Max'] }}</b></div>
              <div class="duo">
                <input type="number" v-model.number="opts[f.key + 'Min']" @input="markManual">
                <input type="number" v-model.number="opts[f.key + 'Max']" @input="markManual">
              </div>
            </div>

            <div class="field" v-if="G.key !== 'pl3'">
              <div class="lab"><span>最大连号 ≤</span><b>{{ opts.maxConsec }}</b></div>
              <input type="range" min="1" max="8" v-model.number="opts.maxConsec" @input="markManual">
            </div>

            <div class="field">
              <div class="lab"><span>结构贴合阈值</span><b>{{ fitFloor }}</b></div>
              <input type="range" min="40" max="92" v-model.number="fitFloor" @input="markManual">
            </div>

              <div class="field" style="margin-bottom:0">
                <div class="lab"><span>生成组数</span><b>{{ count }}</b></div>
                <input type="range" min="1" max="30" v-model.number="count" @input="markManual">
              </div>

              <div class="field" style="margin-bottom:0">
                <div class="lab"><span>组间去重（最多重号）</span><b>{{ maxOverlap === 0 ? '关闭' : maxOverlap + ' 个' }}</b></div>
                <input type="range" min="0" max="3" v-model.number="maxOverlap" @input="markManual">
                <div class="hint" style="margin-top:4px;font-size:11px">
                  任两注之间红球最多重复几个。1 个时各注互相独立分散，0 为关闭（原逻辑）
                </div>
              </div>
          </div>

          <div class="card">
            <h2><span class="dot"></span>数据概览</h2>
            <div class="stats">
              <div class="stat"><div class="k">历史期数</div><div class="v">{{ statN }}</div></div>
              <div class="stat"><div class="k">最新期号</div><div class="v">{{ statLast }}</div></div>
              <div class="stat"><div class="k">开奖日期</div><div class="v">{{ statDate }}</div></div>
              <div class="stat"><div class="k">起始期号</div><div class="v">{{ statFirst }}</div></div>
            </div>
          </div>
        </div>

        <div class="mini-sum" v-show="!showParams">
          <div class="mini-row">
            <span class="mini-lab">当前</span>
            <span class="mini-name">{{ presetName }}</span>
            <span v-if="manual" class="manual-tag">手动</span>
          </div>
          <div class="mini-items">
            <span v-for="it in psumItems" :key="it[0]">{{ it[0] }} <b>{{ it[1] }}</b></span>
          </div>
        </div>

        <div class="card act-card">
          <div class="btnrow">
            <button type="button" class="ghost" @click="keepSelected">保留所选</button>
          </div>
          <div class="btnrow2">
            <button type="button" class="ghost main-ghost" @click="openSelect">🎯 批量精选</button>
            <button type="button" class="ghost" @click="openPaste">粘贴号码分析</button>
            <button type="button" class="ghost" @click="analyzeSelected">分析所选</button>
            <button type="button" class="ghost" @click="copySelected">复制所选</button>
            <button type="button" class="ghost" @click="copyAll">全复制</button>
          </div>
        </div>
      </div>


      <!-- 右栏 -->
      <div>
        <div class="tabs">
          <button v-for="t in tabs" :key="t.id" type="button" class="tab" :class="{ on: tab === t.id }"
                  @click="tab = t.id">{{ t.name }}</button>
        </div>

        <div class="pane" v-show="tab === 'pick'">
          <div class="card" style="margin-top:0">
            <div class="selbar" v-if="tickets.length">
              <span class="sb-info">已勾选 <b>{{ selected.size }}</b> / {{ tickets.length }} 组</span>
              <div class="sb-btns">
                <button type="button" class="ghost sm" @click="selectAll">全选</button>
                <button type="button" class="ghost sm" @click="selectNone">取消全选</button>
                <button type="button" class="ghost sm" @click="selectInvert">反选</button>
              </div>
            </div>
            <div class="tickets" v-if="tickets.length">
              <div v-for="(a, i) in tickets" :key="a.key + i"
                   class="ticket" :class="{ sel: selected.has(i), locked: i < keptN }">
                <span v-if="i < keptN" class="badge-keep">已保留</span>
                <div class="pick" @click="toggleSelect(i)"></div>
                <span class="idx">{{ i + 1 }}</span>
                <div class="balls" @click="toggleSelect(i)">
                  <span v-for="v in a.st.nums" :key="'m' + v" class="ball" :class="G.main.cls">{{ pad(v) }}</span>
                  <template v-if="a.extra && a.extra.length">
                    <span class="sep">|</span>
                    <span v-for="v in a.extra" :key="'e' + v" class="ball" :class="G.extra.cls">{{ pad(v) }}</span>
                  </template>
                </div>
                <div class="meta">
                  <span class="score" :class="scoreClass(a.score)" title="结构贴合度，不代表中奖概率">结构贴合 {{ a.score }}</span>
                  <button type="button" class="view-btn" @click.stop="openSingle(i)">查看分析</button>
                </div>
                <div class="plain-nums">{{ ticketText(a) }}</div>
              </div>
            </div>
            <div v-else class="empty">
              <span class="big">◦</span>约束太严格，一组都没凑出来<br>
              <span style="font-size:12px">换一个推荐配置，或放宽参数</span>
            </div>
            <div class="footnote" v-if="tickets.length">
              共 {{ tickets.length }} 组<template v-if="keptN"> · 其中 {{ keptN }} 组为已保留</template>
              · 尝试 {{ tries }} 次 · 已勾选 {{ selected.size }}/{{ tickets.length }} 组
            </div>
          </div>
        </div>

        <div class="pane" v-show="tab === 'freq'">
          <div class="card" style="margin-top:0">
            <h2><span class="dot"></span>号码频次 <span class="hint">全历史出现次数 · 条形越长越常出</span></h2>
            <div class="fq-list">
              <div v-for="x in freqList" :key="'f' + x.v" class="fq-row">
                <span class="ball sm" :class="G.main.cls">{{ pad(x.v) }}</span>
                <div class="fq-bar"><i :style="{ width: (x.all / freqMax * 100) + '%' }"></i></div>
                <span class="fq-num">{{ x.all }}<em>次</em></span>
              </div>
            </div>
          </div>
        </div>
        <div class="pane" v-show="tab === 'omit'">
          <div class="card" style="margin-top:0">
            <h2><span class="dot"></span>遗漏分析 <span class="hint">距最近一次出现的期数 · 遗漏大不代表「该出了」</span></h2>
            <div class="hc-grid">
              <div class="hc-col">
                <div class="hc-title">近 30 期较热</div>
                <div v-for="x in hc.hotTop" :key="'h' + x.v" class="hc-row">
                  <span class="ball sm" :class="G.main.cls">{{ pad(x.v) }}</span>
                  <span class="hc-txt">近 {{ hc.N }} 期 <b>{{ x.recent }}</b> 次 · 遗漏 {{ x.omit }} 期</span>
                </div>
              </div>
              <div class="hc-col">
                <div class="hc-title">遗漏最久</div>
                <div v-for="x in hc.coldTop" :key="'c' + x.v" class="hc-row">
                  <span class="ball sm" :class="G.main.cls">{{ pad(x.v) }}</span>
                  <span class="hc-txt">已 <b>{{ x.omit }}</b> 期未出 · 全历史 {{ x.all }} 次</span>
                </div>
              </div>
            </div>
            <div class="pm-honest" style="margin-top:12px">
              冷热和遗漏<strong>都不是预测信号</strong>：每期开奖独立随机，某个号「很久没出」也不会更容易出。
              这里的数据只用来判断<strong>你的号码是否属于大众热门款</strong>，从而估算平分风险。
            </div>
          </div>
        </div>
        <div class="pane" v-show="tab === 'recent'">
          <div class="card" style="margin-top:0">
            <div class="rc-head">
              <h2 style="margin:0"><span class="dot"></span>近期开奖 <span class="hint">数据来自本地历史库，已同步到最新一期</span></h2>
              <div class="rc-tools">
                <button v-for="n in [20, 30, 50]" :key="n" type="button" class="ghost sm"
                        :class="{ on: recentN === n }" @click="setRecent(n)">最近{{ n }}期</button>
                <button type="button" class="ghost sm" :class="{ on: recentN === 0 }" @click="setRecent(0)">全部</button>
                <input class="rc-search" v-model="recentQ" placeholder="搜索期号/年份，如 2026" />
              </div>
            </div>
            <div class="rc-list" v-if="recentList.length">
              <div class="rc-row rc-top">
                <span>期号</span><span>开奖日期</span><span>开奖号码</span>
              </div>
              <div v-for="(r, i) in recentList" :key="r.code + i" class="rc-row" :class="{ latest: i === 0 && !recentQ }">
                <span class="rc-code">{{ r.code }}<i v-if="i === 0 && !recentQ && recentN !== 0" class="rc-tag">最新</i></span>
                <span class="rc-date">{{ r.date }}<em>{{ wdOf(r.date) }}</em></span>
                <span class="rc-balls">
                  <span v-for="v in r.main" :key="'m' + v" class="ball sm" :class="G.main.cls">{{ pad(v) }}</span>
                  <template v-if="r.extra && r.extra.length">
                    <span class="sep">|</span>
                    <span v-for="v in r.extra" :key="'e' + v" class="ball sm" :class="G.extra.cls">{{ pad(v) }}</span>
                  </template>
                </span>
              </div>
            </div>
            <div v-else class="empty"><span class="big">◦</span>没有匹配的期号</div>
            <div class="footnote">
              当前显示 {{ recentList.length }} 期 · 共 {{ statN }} 期历史数据 ·
              <button type="button" class="link-btn" @click="copyRecent">复制这些号码</button>
            </div>
          </div>
        </div>
        <div class="pane" v-show="tab === 'backtest'">
          <div class="card" style="margin-top:0">
            <h2><span class="dot"></span>历史回测 <span class="hint">用当前配置逐期生成，对照真实开奖</span></h2>
            <div class="btnrow2" style="margin-bottom:10px">
              <button type="button" class="ghost" @click="runBacktest(100)">回测最近 100 期</button>
              <button type="button" class="ghost" @click="runBacktest(300)">回测最近 300 期</button>
              <button type="button" class="ghost" @click="runBacktest(0)">回测全部</button>
            </div>
            <div v-html="btHTML"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- 分析弹窗 -->
  <div class="modal" :class="{ on: modalOpen }">
    <div class="modal-box">
      <div class="modal-head">
        <span class="ttl">{{ modalTitle }}</span>
        <button type="button" class="x" @click="modalOpen = false">×</button>
      </div>
      <div class="modal-body" v-html="modalBody"></div>
      <div class="modal-foot">
        <button type="button" class="primary" @click="copyModal">复制所选</button>
        <button type="button" class="ghost" @click="modalOpen = false">关闭</button>
      </div>
    </div>
  </div>

  <!-- 批量精选弹窗 -->
  <div class="modal" :class="{ on: selectOpen }">
    <div class="modal-box wide">
      <div class="modal-head">
        <span class="ttl">🎯 批量精选 · {{ G.name }}</span>
        <button type="button" class="x" @click="selectOpen = false">×</button>
      </div>
      <div class="modal-body">
        <div class="sl-bar">
          <span class="sl-cnt">候选池 <b>{{ selectPool.length }}</b> 组</span>
          <div class="sl-btns">
            <button type="button" class="ghost sm" @click="selectAddFromTickets">加入当前列表</button>
            <button type="button" class="ghost sm" :disabled="selectBusy" @click="selectGenMore(30)">再生成 30 组</button>
            <button type="button" class="ghost sm" :disabled="selectBusy" @click="selectGenMore(60)">再生成 60 组</button>
            <button type="button" class="ghost sm" @click="selectClear">清空</button>
          </div>
        </div>
        <div class="sl-paste">
          <textarea v-model="selectPasteText" placeholder="也可以把之前的号码粘贴进来（每行一组，可带 + 蓝球），会自动加入候选池"></textarea>
          <button type="button" class="ghost sm" @click="parseSelectPool(selectPasteText)">加入</button>
        </div>
        <div class="sl-opt">
          <label>精选组数
            <input type="number" v-model.number="selectCount" min="1" :max="selectPool.length || 30" />
          </label>
          <label>组间最多重号
            <input type="number" v-model.number="maxOverlap" min="0" max="3" />
          </label>
          <button type="button" class="primary" :disabled="selectBusy || !selectPool.length" @click="runSelect">
            {{ selectBusy ? '计算中…' : '开始精选' }}
          </button>
        </div>

        <div v-if="selectResult" class="sl-result">
          <div class="sl-report">
            <div class="sl-rep-item"><span>候选→通过→精选</span><b>{{ selectResult.report.total }} → {{ selectResult.report.passed }} → {{ selectResult.report.count }}</b></div>
            <div class="sl-rep-item"><span>平均结构贴合</span><b>{{ selectResult.report.avgScore }}</b></div>
            <div class="sl-rep-item"><span>和值标准差</span><b>{{ selectResult.report.sumSd }} <em>/ 真实 {{ selectResult.report.realSumSd }}</em></b></div>
            <div class="sl-rep-item"><span>和值范围</span><b>{{ selectResult.report.sumRange[0] }} ~ {{ selectResult.report.sumRange[1] }}</b></div>
            <div class="sl-rep-item"><span>组间平均重号</span><b>{{ selectResult.report.avgOverlap }} <em>最多 {{ selectResult.report.maxOverlap }}</em></b></div>
            <div class="sl-rep-item"><span>号码覆盖</span><b>{{ selectResult.report.coverage }}/{{ selectResult.report.coverageMax }}</b></div>
            <div class="sl-rep-item"><span>三区形态种类</span><b>{{ selectResult.report.zoneKinds }} 种</b></div>
            <div class="sl-rep-item"><span>蓝球/后区去重</span><b>{{ selectResult.report.extraDistinct }}/{{ selectResult.report.extraTotal }}</b></div>
          </div>
          <div class="sl-list">
            <div v-for="(x, xi) in selectResult.picked" :key="'sk' + xi" class="sl-row">
              <span class="sl-idx">{{ xi + 1 }}</span>
              <span class="balls sm">
                <span v-for="v in x.nums" :key="'sn' + v" class="ball" :class="G.main.cls">{{ pad(v) }}</span>
                <template v-if="x.extra && x.extra.length">
                  <span class="sep">|</span>
                  <span v-for="v in x.extra" :key="'se' + v" class="ball" :class="G.extra.cls">{{ pad(v) }}</span>
                </template>
              </span>
              <span class="sl-tag">贴合 {{ x.score }}</span>
              <span class="sl-tag">和值 {{ x.sum }}</span>
              <span class="sl-tag">三区 {{ x.zone }}</span>
            </div>
          </div>
          <div class="pm-honest">
            精选只做三件事：<strong>让这一批结构分散</strong>（和值拉开、三区形态不同）、<strong>互不撞号</strong>（组间与蓝球去重）、<strong>覆盖面尽量广</strong>。
            它<strong>不提高任何一注的中奖概率</strong>，中奖概率始终是固定的。
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="primary" @click="applySelect">用精选结果更新列表</button>
        <button type="button" class="ghost" @click="selectCopy">复制精选项</button>
        <button type="button" class="ghost" @click="selectOpen = false">关闭</button>
      </div>
    </div>
  </div>

  <!-- 粘贴分析弹窗 -->
  <div class="modal" :class="{ on: pasteOpen }">
    <div class="modal-box">
      <div class="modal-head">
        <span class="ttl">粘贴号码分析 · {{ G.name }}</span>
        <button type="button" class="x" @click="pasteOpen = false">×</button>
      </div>
      <div class="modal-body">
        <div v-if="!pasteResults.length">
          <div class="paste-area">
            <textarea id="pmText" v-model="pasteText" placeholder="把你的号码粘贴进来，每行一组。&#10;双色球示例：03 08 15 22 27 31 + 09&#10;也支持：03,08,15,22,27,31,09&#10;也可带前缀：第1注：03 08 15 22 27 31 09"></textarea>
            <div class="pm-hint">支持逗号/空格/顿号/加号分隔；每行一组；可带"第X注"等前缀</div>
          </div>
        </div>
        <div v-else class="paste-result">
          <div class="pm-sum">
            <div class="pm-sum-item">
              <span>共分析</span><b>{{ pasteResults.length }} 组</b>
            </div>
            <div class="pm-sum-item">
              <span>平均结构贴合</span>
              <b>{{ avgBefore }} <em>→</em> {{ avgAfter }}</b>
            </div>
            <div class="pm-sum-item">
              <span>改动数量</span><b>{{ totalChanges }} 个号</b>
            </div>
          </div>
          <div class="pm-honest">
            「贴合」是<strong>结构贴合度</strong>（和值/奇偶/跨度等与历史开奖分布的接近程度），<strong>不代表中奖概率更高</strong>——
            任一注的中奖概率都是固定的。真正的价值是：降低与他人<strong>平分风险</strong>、让这一批号码<strong>覆盖更多组合</strong>。
          </div>

          <div v-for="(r, ri) in pasteResults" :key="ri" class="pm-group">
            <div class="pm-ghead">
              <span>第 {{ ri + 1 }} 组<em class="pm-rank" v-if="r.rankLabel">{{ r.rankLabel }}</em></span>
              <span class="gain" :class="gainClass(r)">{{ r.before.score }} → {{ r.after.score }}</span>
            </div>
            <div class="pm-row">
              <span class="pm-lab">原始</span>
              <span class="balls sm">
                <span v-for="v in r.before.nums" :key="'b' + v" class="ball" :class="G.main.cls">{{ pad(v) }}</span>
                <template v-if="r.before.extra && r.before.extra.length">
                  <span class="sep">|</span>
                  <span v-for="v in r.before.extra" :key="'be' + v" class="ball" :class="G.extra.cls">{{ pad(v) }}</span>
                </template>
              </span>
            </div>
            <div class="pm-row opt">
              <span class="pm-lab">优化后</span>
              <span class="balls sm">
                <span v-for="v in r.after.nums" :key="'a' + v" class="ball" :class="G.main.cls">{{ pad(v) }}</span>
                <template v-if="r.after.extra && r.after.extra.length">
                  <span class="sep">|</span>
                  <span v-for="v in r.after.extra" :key="'ae' + v" class="ball" :class="G.extra.cls">{{ pad(v) }}</span>
                </template>
              </span>
            </div>
            <div class="pm-chg" v-if="r.changed.length">
              <span v-for="(c, ci) in r.changed" :key="ci">
                去掉 {{ fmtArr(c.out) }} → 换成 {{ fmtArr(c.in) }}
              </span>
            </div>
            <div class="pm-adv">
              <div v-for="(a, ai) in r.advice" :key="ai" :class="a.c">{{ a.t }}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="primary" @click="runPasteAnalyze">开始分析</button>
        <button type="button" class="ghost" @click="pmUseOptimized">用优化后号码再生成</button>
        <button type="button" class="ghost" @click="pmCopyResult">复制优化结果</button>
        <button type="button" class="ghost" @click="pasteOpen = false">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { GAMES, ORDER } from './games.js';
import { DRAW_SCHEDULE, nextDraw, ymd, fmtYMD } from './games.js';
import { S, norm, buildStats, analyze, structureOf, pickNumbers, parsePasted, splitGroup, pad, hotCold, hotColdNote } from './engine.js';
import { diagnose, optimizeGroup, adjustAdvice } from './optimize.js';
import { selectBest } from './select.js';

/* ---------- 状态 ---------- */
const gameKey = ref('ssq');
const G = computed(() => GAMES[gameKey.value]);
const presetId = ref('recommended');
const presetName = computed(() => (G.value.presets.find(p => p.id === presetId.value) || {}).name || '自定义');
const manual = ref(false);
const showParams = ref(false);  // 参数面板默认收起

const opts = ref({});
const fitFloor = ref(45);
const count = ref(10);
/* 组间去重：任两注红球最多重号数，0 = 关闭 */
const maxOverlap = ref(0);
/* 快乐8 可选空间小，贴合阈值自动下浮 12，保证能凑满组数 */
const effFitFloor = computed(() => fitFloor.value) /* KL8 阈值下浮在 engine.pickNumbers 内按 40% 处理 */;

const tickets = ref([]);
const selected = ref(new Set());
const kept = ref([]);
const keptN = ref(0);
const tries = ref(0);
const generating = ref(false);
const tab = ref('pick');

const statN = ref('-');
const dataVersion = ref(0); // 数据装载完成计数，用于驱动频次/冷热等 computed 重算
const statLast = ref('-');
const statDate = ref('-');
const statFirst = ref('-');
/* 开奖数据自动更新：页面打开时先直接内联抓取最新开奖，失败则静默回落本地快照 */
const dataNote = ref('');       // 数据状态提示（更新成功 / 使用本地快照）
const dataFresh = ref(false);   // 是否已拉到最新

const nowTick = ref(Date.now());
setInterval(() => { nowTick.value = Date.now(); }, 1000);

const WD_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/* 下期开奖推算：含跨年校准（新年首期从 1 重新计数），并给出预计期号 */
const drawInfo = computed(() => {
  const now = new Date(nowTick.value);
  const key = gameKey.value;
  const sc = DRAW_SCHEDULE[key];
  const nd = nextDraw(key, now);
  if (!nd || !sc) return null;
  const nowYear = now.getFullYear();
  const when = nd.inDays === 0 ? '今天' : nd.inDays === 1 ? '明天' : WD_CN[nd.date.getDay()];
  let title = `${when} ${sc.time}`;
  if (nd.inDays >= 2) title += `（${nd.inDays} 天后）`;
  if (nd.inDays === 0 && nd.passed) title = `今天 ${sc.time} 已开奖`;

  // 预计期号
  const last = S.DATA && S.DATA.length ? S.DATA.at(-1) : null;
  let code = '';
  if (last && /^\d+$/.test(String(last.code))) {
    let step = 0;
    const cur = ymd(last.date);
    const gap = Math.round((ymd(fmtYMD(nd.date)) - cur) / 86400000);
    for (let i = 1; i <= gap; i++) {
      const d = new Date(cur.getTime() + i * 86400000);
      if (sc.weekday.includes(d.getDay())) step++;
    }
    const lastYear = cur.getFullYear();
    const raw = Number(last.code) + step;
    if (nd.date.getFullYear() !== lastYear) {
      // 跨年：新年首期按 1 起算（数字期号规则：年份+序号）
      let inNewYear = 0;
      for (let i = 1; i <= gap; i++) {
        const d = new Date(cur.getTime() + i * 86400000);
        if (d.getFullYear() === nd.date.getFullYear() && sc.weekday.includes(d.getDay())) inNewYear++;
      }
      const prefix = String(nd.date.getFullYear()).slice(2);
      code = `${prefix}${String(inNewYear).padStart(3, '0')}`;
    } else {
      code = String(raw);
    }
  }
  return { nd, sc, title, code, note: sc.note, passed: nd.inDays === 0 && nd.passed };
});

const drawText = computed(() => {
  const d = drawInfo.value;
  if (!d) return '-';
  const parts = [];
  if (d.code) parts.push(`预计第 ${d.code} 期`);
  parts.push(d.note);
  return parts.join(' · ');
});
const drawWhen = computed(() => (drawInfo.value ? drawInfo.value.title : '-'));
const drawShort = computed(() => (drawInfo.value ? `${drawInfo.value.title} 开奖` : ''));
/* 倒计时：距离开奖 < 6 小时时高亮 */
const drawCountdown = computed(() => {
  const d = drawInfo.value;
  if (!d || d.passed) return '';
  const ms = d.nd.at.getTime() - nowTick.value;
  if (ms <= 0) return '';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return h > 0 ? `${h}时${String(m).padStart(2, '0')}分后开奖` : `${m}分${String(s).padStart(2, '0')}秒后开奖`;
});
const drawSoon = computed(() => {
  const d = drawInfo.value;
  if (!d || d.passed) return false;
  return d.nd.at.getTime() - nowTick.value < 6 * 3600000;
});

const toastMsg = ref('');
const toastOn = ref(false);
let toastTimer = null;

const modalOpen = ref(false);
const modalTitle = ref('结构分析');
const modalBody = ref('');
const modalTickets = ref([]);

/* ---------- 批量精选 ---------- */
const selectOpen = ref(false);
const selectPasteText = ref('');
const selectCount = ref(10);
const selectPool = ref([]);      // 候选池 [{nums, extra, source}]
const selectResult = ref(null);  // selectBest 返回值
const selectBusy = ref(false);

function openSelect() {
  /* 默认把当前列表作为候选池 */
  selectPool.value = tickets.value.map(t => ({ nums: t.st.nums.slice(), extra: (t.extra || []).slice(), source: 'list' }));
  selectCount.value = Math.min(10, Math.max(1, tickets.value.length));
  selectResult.value = null;
  selectOpen.value = true;
  if (!tickets.value.length) toast('先点「生成号码」或粘贴号码，再来自动精选');
}

function selectAddFromTickets() {
  const have = new Set(selectPool.value.map(x => x.nums.join(',') + '|' + (x.extra || []).join(',')));
  let added = 0;
  tickets.value.forEach(t => {
    const k = t.st.nums.join(',') + '|' + (t.extra || []).join(',');
    if (have.has(k)) return;
    have.add(k);
    selectPool.value.push({ nums: t.st.nums.slice(), extra: (t.extra || []).slice(), source: 'list' });
    added++;
  });
  toast(added ? `已加入 ${added} 组` : '当前列表已全部在候选池里');
}

function selectGenMore(n) {
  selectBusy.value = true;
  setTimeout(() => {
    try {
      const o = { ...opts.value, count: n, fitFloor: Math.min(0.45, effFitFloor.value / 100), maxOverlap: 0, maxExtraOverlap: 0 };
      const { out } = pickNumbers(o, []);
      const have = new Set(selectPool.value.map(x => x.nums.join(',')));
      let added = 0;
      out.forEach(t => {
        const k = t.st.nums.join(',');
        if (have.has(k)) return;
        have.add(k);
        selectPool.value.push({ nums: t.st.nums.slice(), extra: (t.extra || []).slice(), source: 'gen' });
        added++;
      });
      toast(`新增 ${added} 组，候选池共 ${selectPool.value.length} 组`);
    } catch (e) {
      toast('生成失败：' + (e && e.message ? e.message : e));
    }
    selectBusy.value = false;
  }, 30);
}

function parseSelectPool(text) {
  const groups = parsePasted(text, G.value);
  let added = 0;
  const have = new Set(selectPool.value.map(x => x.nums.join(',')));
  groups.forEach(nums => {
    const { main, extra } = splitGroup(nums, G.value);
    if (main.length !== G.main.pick) return;
    const k = main.slice().sort((a, b) => a - b).join(',');
    if (have.has(k)) return;
    have.add(k);
    selectPool.value.push({ nums: main.slice().sort((a, b) => a - b), extra: extra || [], source: 'paste' });
    added++;
  });
  toast(added ? `已粘贴加入 ${added} 组` : '没识别到新的号码组');
}

function runSelect() {
  if (!selectPool.value.length) { toast('候选池是空的'); return; }
  selectBusy.value = true;
  setTimeout(() => {
    try {
      const r = selectBest(selectPool.value, G.value, { count: selectCount.value, maxOverlap: maxOverlap.value });
      selectResult.value = r;
      toast(`精选出 ${r.picked.length} 组`);
    } catch (e) {
      toast('精选失败：' + (e && e.message ? e.message : e));
    }
    selectBusy.value = false;
  }, 30);
}

function selectClear() {
  selectPool.value = [];
  selectResult.value = null;
  toast('候选池已清空');
}

function applySelect() {
  if (!selectResult.value || !selectResult.value.picked.length) { toast('先点「开始精选」'); return; }
  const list = selectResult.value.picked.map(x => {
    const st = structureOf(x.nums, G.value);
    st.extra = x.extra || [];
    const a = analyze(st, G.value);
    return { ...a, extra: x.extra || [], key: x.nums.join(',') + '|' + (x.extra || []).join(',') };
  });
  tickets.value = list;
  selected.value = new Set(list.map((_, i) => i));
  keptN.value = 0;
  tries.value = 0;
  selectOpen.value = false;
  tab.value = 'pick';
  toast(`已用精选的 ${list.length} 组更新列表`);
}

function selectCopy() {
  if (!selectResult.value || !selectResult.value.picked.length) { toast('先点「开始精选」'); return; }
  const lines = selectResult.value.picked.map(x =>
    x.nums.map(pad).join(' ') + (x.extra && x.extra.length ? ' + ' + x.extra.map(pad).join(' ') : ''));
  copyText(lines.join('\n'), `已复制 ${lines.length} 组精选项`);
}

const pasteOpen = ref(false);
const pasteText = ref('');
const pasteResults = ref([]);
/* ---------- 历史回测 ---------- */
const btHTML = ref('<div class="empty"><span class="big">◦</span>点上面按钮开始回测：每期用当前配置生成 10 注，对照真实开奖统计中奖情况</div>');
const PRIZE_NAME = { 1: '一等奖', 2: '二等奖', 3: '三等奖', 4: '四等奖', 5: '五等奖', 6: '六等奖', 7: '七等奖', 8: '八等奖', 9: '九等奖' };
const FIXED_PRIZE = { 3: 10000, 4: 3000, 5: 300, 6: 200, 7: 100, 8: 15, 9: 5 };

function prizeLevel(h, b, gk) {
  if (gk === 'dlt') {
    if (h === 5 && b === 2) return 1; if (h === 5 && b === 1) return 2; if (h === 5) return 3;
    if (h === 4 && b === 2) return 4; if (h === 4 && b === 1) return 5; if (h === 3 && b === 2) return 6;
    if (h === 4) return 7;
    if (h === 3 && b === 1) return 8; if (h === 2 && b === 2) return 8; if (h === 0 && b === 2) return 8;
    if (h === 3) return 9; if (h === 1 && b === 2) return 9; if (h === 2 && b === 1) return 9; if (h === 0 && b === 1) return 9;
    return 0;
  }
  if (gk === 'ssq') {
    if (h === 6 && b === 1) return 1; if (h === 6) return 2;
    if (h === 5 && b === 1) return 3; if (h === 5 || (h === 4 && b === 1)) return 4;
    if (h === 4 || (h === 3 && b === 1)) return 5;
    if (b === 1 || h === 2) return 6;
    return 0;
  }
  if (gk === 'qlc') {
    if (h === 7 && b === 1) return 1; if (h === 7) return 2; if (h === 6 && b === 1) return 3;
    if (h === 6 || (h === 5 && b === 1)) return 4; if (h === 5 || (h === 4 && b === 1)) return 5;
    if (h === 4 || (h === 3 && b === 1)) return 6; if (b === 1) return 7;
    return 0;
  }
  return 0;
}

function runBacktest(periods) {
  const g = G.value;
  if (g.key === 'kl8' || g.key === 'pl3') {
    btHTML.value = `<div class="empty">${g.name} 的奖级规则较特殊，回测只支持双色球 / 大乐透 / 七乐彩</div>`;
    return;
  }
  const K = Math.min(periods || S.DATA.length, S.DATA.length);
  const o = { ...opts.value, count: count.value, fitFloor: fitFloor.value / 100 };
  btHTML.value = `<div class="empty"><span class="big">◦</span>回测中…（${K} 期 × ${o.count} 注）</div>`;
  setTimeout(() => {
    const res = {};
    let cost = 0, fixedWin = 0, notes = 0, hitM = 0, hitE = 0;
    const rows = [];
    for (let k = 0; k < K; k++) {
      const r = S.DATA[S.DATA.length - 1 - k];
      const out = pickNumbers({ ...o, count: o.count, maxOverlap: maxOverlap.value }).out;
      let rowBest = 0, rowWin = 0;
      out.forEach((t) => {
        const h = t.st.nums.filter((v) => r.main.includes(v)).length;
        const b = (t.extra || []).filter((v) => r.extra.includes(v)).length;
        const l = prizeLevel(h, b, g.key);
        res[l] = (res[l] || 0) + 1;
        cost += 2; notes++; hitM += h; hitE += b;
        if (l) { fixedWin += FIXED_PRIZE[l] || 0; rowWin += FIXED_PRIZE[l] || 0; if (!rowBest || l < rowBest) rowBest = l; }
      });
      rows.push({ code: r.code, date: r.date, main: r.main, extra: r.extra, best: rowBest, win: rowWin });
    }
    const rate = cost ? fixedWin / cost * 100 : 0;
    const avgH = notes ? hitM / notes : 0;
    const avgE = notes ? hitE / notes : 0;
    const expH = g.main.pick * g.main.pick / g.main.max;
    const expE = g.extra ? g.extra.pick * g.extra.pick / g.extra.max : 0;
    const lv = Object.keys(res).map(Number).filter((x) => x > 0).sort((a, b) => a - b);
    const hitRows = rows.filter((x) => x.best > 0);
    btHTML.value = `
      <div class="an-card">
        <div class="an-head"><span>回测 ${K} 期 × ${o.count} 注</span><span class="verdict ${rate >= 50 ? 'v-adjust' : 'v-redo'}">固定奖回报 ${rate.toFixed(1)}%</span></div>
        <div class="metrics">
          <div class="metric"><div class="mk"><span>总注数</span></div><div class="mv">${notes}</div></div>
          <div class="metric"><div class="mk"><span>投入</span></div><div class="mv">${cost} 元</div></div>
          <div class="metric"><div class="mk"><span>固定奖回收</span></div><div class="mv">${fixedWin} 元</div></div>
          <div class="metric"><div class="mk"><span>平均命中</span></div><div class="mv">${avgH.toFixed(2)} + ${avgE.toFixed(2)}</div></div>
        </div>
        <ul class="an-notes">
          <li>固定奖回报率 <b>${rate.toFixed(1)}%</b>：彩票本身是负期望设计，长期不可能靠选号盈利</li>
          <li>平均每注命中主号 ${avgH.toFixed(2)} 个（纯随机期望 ${expH.toFixed(2)}）、附加号 ${avgE.toFixed(2)} 个（期望 ${expE.toFixed(2)}）</li>
          <li>一、二等奖为浮动奖金，只单列次数、不计入金额</li>
        </ul>
      </div>
      <div class="an-card">
        <div class="an-head"><span>奖级分布</span><span>${hitRows.length} 期有过中奖</span></div>
        <div class="metrics">
          ${lv.map((l) => `<div class="metric"><div class="mk"><span>${PRIZE_NAME[l]}</span><span>${FIXED_PRIZE[l] ? FIXED_PRIZE[l] + '元' : '浮动'}</span></div><div class="mv">${res[l]} 注</div><div class="mbar"><i style="width:${Math.min(100, res[l] / notes * 100 * 8)}%"></i></div></div>`).join('') || '<div class="metric"><div class="mk"><span>未中奖</span></div><div class="mv">全部未中</div></div>'}
        </div>
        <ul class="an-notes"><li>未中奖 ${res[0] || 0} 注，占 ${(((res[0] || 0) / notes) * 100).toFixed(1)}%</li></ul>
      </div>
      <div class="an-card">
        <div class="an-head"><span>逐期明细（最近 20 条）</span><span>${g.name}</span></div>
        <ul class="an-notes">
          ${rows.slice(0, 20).map((x) => `<li>${x.code} ${x.date} 开奖 ${x.main.join(' ')}${x.extra.length ? ' + ' + x.extra.join(' ') : ''} → <b>${x.best ? PRIZE_NAME[x.best] + ' ' + x.win + '元' : '未中'}</b></li>`).join('')}
        </ul>
      </div>`;
  }, 30);
}



const tabs = [
  { id: 'pick', name: '推荐号码' },
  { id: 'freq', name: '号码频次' },
  { id: 'omit', name: '遗漏分析' },
  { id: 'recent', name: '最近开奖' },
  { id: 'backtest', name: '历史回测' },
];

/* ---------- 计算属性 ---------- */
const numFields = computed(() => {
  const k = G.value.key;
  if (k === 'pl3') return [{ key: 'sum', label: '和值区间' }];
  const f = [{ key: 'sum', label: '和值区间' }, { key: 'odd', label: '奇数个数' }];
  if (k !== 'kl8') f.push({ key: 'big', label: '大号个数' }, { key: 'span', label: '跨度区间' });
  else f.push({ key: 'big', label: '大号个数' });
  return f;
});

const psumItems = computed(() => {
  const o = opts.value, k = G.value.key;
  const arr = [['和值', `${o.sumMin}~${o.sumMax}`], ['奇数', `${o.oddMin}~${o.oddMax}`]];
  if (k !== 'pl3') arr.push(['大号', `${o.bigMin}~${o.bigMax}`]);
  if (k !== 'pl3' && k !== 'kl8') arr.push(['跨度', `${o.spanMin}~${o.spanMax}`]);
  arr.push(['组数', String(count.value)]);
  return arr;
});

const avgBefore = computed(() => {
  if (!pasteResults.value.length) return 0;
  return Math.round(pasteResults.value.reduce((s, r) => s + r.before.score, 0) / pasteResults.value.length);
});
const avgAfter = computed(() => {
  if (!pasteResults.value.length) return 0;
  return Math.round(pasteResults.value.reduce((s, r) => s + r.after.score, 0) / pasteResults.value.length);
});
const totalChanges = computed(() =>
  pasteResults.value.reduce((s, r) => s + r.changed.reduce((a, c) => a + (Array.isArray(c.out) ? c.out.length : 1), 0), 0));

/* ---------- 频次 / 冷热 ---------- */
const hc = computed(() => {
  void dataVersion.value; // S 是普通对象，靠这个 ref 触发重算
  if (!S.STATS || !S.DATA.length) return { list: [], hotTop: [], coldTop: [], N: 0 };
  return hotCold(S.DATA, G.value, 30);
});
const freqList = computed(() => (hc.value.list || []).slice().sort((a, b) => b.all - a.all));
const freqMax = computed(() => Math.max(1, ...freqList.value.map((x) => x.all)));

/* ---------- 工具 ---------- */
function toast(msg) {
  toastMsg.value = msg;
  toastOn.value = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastOn.value = false; }, 1900);
}
function scoreClass(s) { return s >= 72 ? 's-hi' : s >= 55 ? 's-mid' : 's-low'; }
function gainClass(r) { return r.after.score > r.before.score ? 'up' : r.after.score < r.before.score ? 'down' : 'flat'; }
function fmtArr(v) { return (Array.isArray(v) ? v : [v]).map(pad).join(' '); }
function ticketText(a) {
  return a.st.nums.map(pad).join(' ') + (a.extra && a.extra.length ? ' + ' + a.extra.map(pad).join(' ') : '');
}

/* ---------- 近期开奖 ---------- */
const recentN = ref(20);
const recentQ = ref('');
const wdOf = (s) => WD_CN[ymd(s).getDay()];
const prevWd = (s) => WD_CN[(ymd(s).getDay() + 6) % 7];
const recLimit = ref(20);
function setRecent(n) { recentN.value = n; recLimit.value = n === 0 ? 9999 : n; }
const recentList = computed(() => {
  const arr = S.DATA || [];
  const all = arr.map((r, i) => ({ ...r, prevDate: i > 0 ? arr[i - 1].date : '' })).reverse();
  const q = recentQ.value.trim();
  const rows = q ? all.filter(r => String(r.code).includes(q) || String(r.date).includes(q)) : all;
  return rows.slice(0, recLimit.value);
});
function copyRecent() {
  if (!recentList.value.length) { toast('没有可复制的号码'); return; }
  const txt = recentList.value.map(r => `${r.code} ${r.date} ${r.main.map(pad).join(' ')}${r.extra && r.extra.length ? ' + ' + r.extra.map(pad).join(' ') : ''}`).join('\n');
  copyText(txt, `已复制 ${recentList.value.length} 期开奖`);
}
function markManual() { manual.value = true; }

/* ---------- 数据加载 ---------- */
/* ---------- 开奖数据在线抓取（同源 + CORS 双通道） ---------- */
const CWL_NAMES = { ssq: 'ssq', qlc: 'qlc', kl8: 'kl8' };
const SPT_NOS = { dlt: 85, pl3: 35 };
const UA_PROXY = 'https://api.allorigins.win/raw?url=';

async function tryFetchJSON(url, referer) {
  try {
    const res = await fetch(url, {
      headers: referer ? { Referer: referer } : {},
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

/* 福彩：双色球/七乐彩/快乐8 */
async function fetchCwlLatest(key) {
  const name = CWL_NAMES[key];
  if (!name) return null;
  /* 优先走同源代理 /ssq/api/latest/*（Caddy → 本地 Node，无跨域问题） */
  const local = `/ssq/api/latest/cwl/${name}`;
  const api = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=${name}&issueCount=30`;
  let j = await tryFetchJSON(local);
  if (!j || j.state !== 0 || !Array.isArray(j.result)) {
    j = await tryFetchJSON(api, 'https://www.cwl.gov.cn/ygkj/wqkjgg/');
  }
  if (!j || j.state !== 0 || !Array.isArray(j.result)) {
    j = await tryFetchJSON(UA_PROXY + encodeURIComponent(api));
  }
  if (!j || j.state !== 0 || !Array.isArray(j.result)) return null;
  return j.result.map((r) => {
    const date = String(r.date || '').slice(0, 10);
    if (key === 'kl8') return { code: String(r.code), date, red: String(r.red || '') };
    return { code: String(r.code), date, red: String(r.red || ''), blue: String(r.blue || '') };
  });
}

/* 体彩：大乐透/排列3 */
async function fetchSportteryLatest(key) {
  const no = SPT_NOS[key];
  if (!no) return null;
  const local = `/ssq/api/latest/spt/${key}`;
  const api = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=${no}&provinceId=0&pageSize=30&isVerify=1&pageNo=1`;
  let j = await tryFetchJSON(local);
  if (!j || !j.value || !Array.isArray(j.value.list)) {
    j = await tryFetchJSON(api, 'https://static.sporttery.cn/');
  }
  if (!j || !j.value || !Array.isArray(j.value.list)) {
    j = await tryFetchJSON(UA_PROXY + encodeURIComponent(api));
  }
  if (!j || !j.value || !Array.isArray(j.value.list)) return null;
  return j.value.list.map((r) => {
    const nums = String(r.lotteryDrawResult || '').trim().split(/\s+/).filter(Boolean);
    return { code: String(r.lotteryDrawNum), date: String(r.lotteryDrawTime || '').slice(0, 10), nums };
  });
}

/* 把在线数据合并进本地快照（按 code 去重、按数值升序） */
function mergeHistory(local, remote) {
  const num = (c) => Number(String(c).replace(/\D/g, '')) || 0;
  const map = new Map(local.map((r) => [String(r.code), r]));
  let added = 0;
  remote.forEach((r) => {
    if (!r || !r.code || !r.date) return;
    if (r.nums && r.nums.length && !r.red) {
      r = { code: r.code, date: r.date, nums: r.nums };
    }
    if (!map.has(String(r.code))) { map.set(String(r.code), r); added++; }
  });
  return { rows: [...map.values()].sort((a, b) => num(a.code) - num(b.code)), added };
}

/* 带在线更新的载入：先读本地，再尝试合并最新开奖 */
async function loadGame(key) {
  const g = GAMES[key];
  const res = await fetch(`data/${g.file}`);
  let raw = await res.json();
  dataFresh.value = false;
  dataNote.value = '正在检查最新开奖…';
  try {
    const remote = CWL_NAMES[key] ? await fetchCwlLatest(key) : await fetchSportteryLatest(key);
    if (remote && remote.length) {
      const { rows, added } = mergeHistory(raw, remote);
      raw = rows;
      const latest = rows[rows.length - 1];
      dataFresh.value = true;
      dataNote.value = added > 0
        ? `已自动同步最新开奖（新增 ${added} 期，最新 ${latest.code}）`
        : `已检查在线数据，本地已是最新（${latest.code}）`;
    } else {
      dataNote.value = '在线数据源暂不可达，使用本地快照';
    }
  } catch (e) {
    dataNote.value = '在线数据源暂不可达，使用本地快照';
  }
  S.G = g;
  S.game = key;
  S.DATA = norm(raw, key);
  S.STATS = buildStats(S.DATA, S.G);
  statN.value = S.DATA.length.toLocaleString();
  statLast.value = S.DATA.at(-1).code;
  statDate.value = S.DATA.at(-1).date;
  statFirst.value = S.DATA[0].code;
  dataVersion.value++;
}

/* ---------- 预设 ---------- */
function applyPreset(id) {
  presetId.value = id;
  const p = G.value.presets.find(x => x.id === id);
  if (!p) return;
  opts.value = { ...p.p };
  manual.value = false;
  toast('已应用：' + p.name);
}

/* ---------- 生成 ---------- */
function doGenerate() {
  if (generating.value) return;
  generating.value = true;
  setTimeout(() => {
    try {
  const o = {
 ...opts.value,
   count: Math.max(0, count.value - kept.value.length),
    fitFloor: effFitFloor.value / 100,
   maxOverlap: maxOverlap.value,
   maxExtraOverlap: maxOverlap.value,
 };
      // 已保留的号码也参与去重，保证新旧号码之间同样分散
      const { out, tries: t } = o.count > 0 ? pickNumbers(o, kept.value) : { out: [], tries: 0 };
      const keptKeys = new Set(kept.value.map(k => k.key));
      const fresh = out.filter(a => !keptKeys.has(a.key));
      tickets.value = kept.value.concat(fresh).slice(0, count.value);
      selected.value = new Set(tickets.value.map((_, i) => i));
      keptN.value = kept.value.length;
      tries.value = t;
      toast('已生成 ' + tickets.value.length + ' 组');
    } catch (e) {
      toast('生成失败：' + (e && e.message ? e.message : e));
    }
    generating.value = false;
  }, 30);
}

function toggleSelect(i) {
  const s = new Set(selected.value);
  if (s.has(i)) s.delete(i); else s.add(i);
  selected.value = s;
}
function selectAll() {
  if (!tickets.value.length) return;
  selected.value = new Set(tickets.value.map((_, i) => i));
  toast(`已全选 ${tickets.value.length} 组`);
}
function selectNone() {
  if (!selected.value.size) { toast('当前没有勾选'); return; }
  selected.value = new Set();
  toast('已取消全选');
}
function selectInvert() {
  if (!tickets.value.length) return;
  const s = new Set();
  tickets.value.forEach((_, i) => { if (!selected.value.has(i)) s.add(i); });
  selected.value = s;
  toast(`已反选，当前 ${s.size} 组`);
}

function keepSelected() {
  const idxs = [...selected.value].sort((a, b) => a - b);
  if (!idxs.length) { toast('先勾选要保留的号码'); return; }
  kept.value = idxs.map(i => tickets.value[i]);
  keptN.value = idxs.length;
  toast('已保留 ' + idxs.length + ' 组，下次生成会保留它们');
}

/* ---------- 复制 ---------- */
function copyText(txt, ok) {
  if (!txt) { toast('没有可复制的号码'); return; }
  const done = () => toast(ok);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(txt).then(done).catch(() => fb(txt, done));
  } else fb(txt, done);
}
function fb(txt, done) {
  const ta = document.createElement('textarea');
  ta.value = txt;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败'); }
  ta.remove();
}
function copySelected() {
  const idxs = [...selected.value].sort((a, b) => a - b);
  if (!idxs.length) { toast('先勾选需要复制的号码'); return; }
  copyText(idxs.map(i => ticketText(tickets.value[i])).join('\n'), `已复制 ${idxs.length} 组`);
}
function copyAll() {
  if (!tickets.value.length) { toast('还没有号码'); return; }
  copyText(tickets.value.map(ticketText).join('\n'), `已复制 ${tickets.value.length} 组`);
}
function copyModal() {
  const idxs = modalTickets.value;
  copyText(idxs.map(i => ticketText(tickets.value[i])).join('\n'), `已复制 ${idxs.length} 组`);
}

/* ---------- 分析弹窗 ---------- */
function barsHTML(vals, labels) {
  return vals.map((d, i) => `
    <div class="metric">
      <div class="mk"><span>${d[0]}</span><span>${d[2]}</span></div>
      <div class="mbar"><i style="width:${Math.round(Math.min(1, Math.max(0, d[1])) * 100)}%"></i></div>
    </div>`).join('');
}

function analysisCard(a, i) {
  return `
  <div class="an-card">
    <div class="an-head">
      <span class="idx">${i + 1}</span>
      <span class="balls">${a.st.nums.map(v => `<span class="ball ${G.value.main.cls}">${pad(v)}</span>`).join('')}
        ${a.extra && a.extra.length ? `<span class="sep">|</span>` + a.extra.map(v => `<span class="ball ${G.value.extra.cls}">${pad(v)}</span>`).join('') : ''}
      </span>
      <span class="score ${scoreClass(a.score)}" title="结构贴合度，不代表中奖概率">结构贴合 ${a.score}</span>
    </div>
    <div class="metrics">${barsHTML(a.dims)}</div>
    <ul class="an-notes">${a.notes.map(n => `<li class="${n.c || ''}">${n.t}</li>`).join('')}</ul>
    <div class="an-verdict ${a.vclass}">${a.verdict}</div>
  </div>`;
}

function openSingle(i) {
  modalTickets.value = [i];
  modalTitle.value = `第 ${i + 1} 组分析`;
  modalBody.value = analysisCard(tickets.value[i], i);
  modalOpen.value = true;
}

function analyzeSelected() {
  const idxs = [...selected.value].sort((a, b) => a - b);
  if (!idxs.length) { toast('先勾选要分析的号码'); return; }
  if (idxs.length === 1) return openSingle(idxs[0]);
  modalTickets.value = idxs;
  modalTitle.value = `已选 ${idxs.length} 组分析`;
  const avg = Math.round(idxs.reduce((s, i) => s + tickets.value[i].score, 0) / idxs.length);
  const sum = `
    <div class="an-sum">
      <div class="an-sum-item"><span>组数</span><b>${idxs.length}</b></div>
      <div class="an-sum-item"><span>平均结构贴合</span><b>${avg}</b></div>
      <div class="an-sum-item"><span>最高</span><b>${Math.max(...idxs.map(i => tickets.value[i].score))}</b></div>
      <div class="an-sum-item"><span>最低</span><b>${Math.min(...idxs.map(i => tickets.value[i].score))}</b></div>
    </div>`;
  modalBody.value = sum + idxs.map(i => analysisCard(tickets.value[i], i)).join('');
  modalOpen.value = true;
}

/* ---------- 粘贴分析 ---------- */
function openPaste() {
  pasteResults.value = [];
  pasteOpen.value = true;
}

function runPasteAnalyze() {
  const groups = parsePasted(pasteText.value, G.value);
  if (!groups.length) { toast('没识别到号码，请检查格式'); return; }

  const results = [];
  for (const nums of groups) {
    const { main, extra } = splitGroup(nums, G.value);
    if (main.length !== G.value.main.pick) {
      toast(`每行需要 ${G.value.main.pick} 个主号，跳过不完整的一组`);
      continue;
    }
    /* 已优化的组作为 siblings 传入：防止整批优化后收敛到同一批号码 */
    const siblings = results.map((x) => ({ nums: x.after.nums, extra: x.after.extra }));
    const r = optimizeGroup(main, G.value, { extra, siblings, ovLimit: 1 });
    results.push(r);
  }
  if (!results.length) { toast('没有有效的号码组'); return; }
  /* 分散度排名：与同批其他组的平均重号越少越分散（只是相对排序，供挑选参考） */
  results.forEach((r, i) => {
    const others = results.filter((_, j) => j !== i);
    const avgOv = others.length
      ? others.reduce((s, o) => s + o.after.nums.filter((v) => r.after.nums.includes(v)).length, 0) / others.length
      : 0;
    r.avgOv = avgOv;
  });
  const sorted = [...results].sort((a, b) => a.avgOv - b.avgOv);
  sorted.forEach((r, idx) => {
    r.rankLabel = idx === 0 ? '最分散' : `分散度第 ${idx + 1}`;
  });
  pasteResults.value = results;
  toast(`已分析 ${results.length} 组`);
}

function pmCopyResult() {
  if (!pasteResults.value.length) { toast('先点「开始分析」'); return; }
  const lines = pasteResults.value.map(r =>
    r.after.nums.map(pad).join(' ') + (r.after.extra && r.after.extra.length ? ' + ' + r.after.extra.map(pad).join(' ') : '')
  );
  copyText(lines.join('\n'), `已复制 ${lines.length} 组优化号码`);
}

function pmUseOptimized() {
  if (!pasteResults.value.length) { toast('先点「开始分析」'); return; }
  const list = pasteResults.value.map(r => {
    const st = structureOf(r.after.nums, G.value);
    const a = analyze(st, G.value);
    return { ...a, extra: r.after.extra || [], key: r.after.nums.join(',') + '|' + (r.after.extra || []).join(',') };
  });
  tickets.value = list;
  selected.value = new Set(list.map((_, i) => i));
  keptN.value = 0;
  tries.value = 0;
  pasteOpen.value = false;
  tab.value = 'pick';
  toast('已用优化后的号码更新列表');
}

/* ---------- 游戏切换 ---------- */
async function switchGame(key) {
  if (key === gameKey.value) return;
  gameKey.value = key;
  presetId.value = GAMES[key].defaultPreset;
  kept.value = []; keptN.value = 0; selected.value = new Set();
  tickets.value = []; manual.value = false;
  opts.value = { ...GAMES[key].presets.find(p => p.id === presetId.value).p };
  await loadGame(key);
  doGenerate();
}

/* ---------- 初始化 ---------- */
onMounted(async () => {
  const q = new URLSearchParams(location.search).get('game');
  if (q && GAMES[q]) gameKey.value = q;
  presetId.value = G.value.defaultPreset;
  opts.value = { ...G.value.presets.find(p => p.id === presetId.value).p };
  await loadGame(gameKey.value);
  doGenerate();
});
</script>
