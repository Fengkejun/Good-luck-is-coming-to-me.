<template>
  <div class="toast-wrap">
    <div class="toast" :class="{ on: toastOn }">{{ toastMsg }}</div>
  </div>

  <div class="wrap">
    <!-- 极简顶栏：品牌 + 8 彩种切换 + 倒计时 -->
    <header class="hdr">
      <div class="brand">
        <span class="brand-mark">GL</span>
        <span class="brand-name">{{ G.name }}</span>
        <span class="rng-dot" :title="rngInfo.detail"><i></i>Crypto</span>
      </div>

      <nav class="gameNav">
        <button
          v-for="k in ORDER"
          :key="k"
          type="button"
          class="gnav"
          :class="{ on: k === gameKey }"
          @click="switchGame(k)"
        >
          <i class="cat-dot" :class="GAMES[k].category"></i>
          <span>{{ GAMES[k].name }}</span>
        </button>
      </nav>

      <div class="hdr-right">
        <span v-if="drawCountdown" class="countdown-pill" :class="{ soon: drawSoon }">{{ drawCountdown }}</span>
        <span v-else class="countdown-pill">{{ drawWhen }}</span>
      </div>
    </header>

    <!-- 一体化状态条：最新开奖 + 奖池滚存 + 下一期期号 -->
    <section v-if="latestDraw" class="status-strip">
      <div class="ss-left">
        <span class="ss-tag">第 {{ latestDraw.code }} 期</span>
        <span class="ss-date">{{ latestDraw.date }} {{ wdOf(latestDraw.date) }}</span>
        <div class="balls sm">
          <span v-for="(v, i) in latestDraw.main" :key="'lm' + i" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
          <template v-if="latestDraw.extra && latestDraw.extra.length">
            <span class="sep">|</span>
            <span v-for="(v, i) in latestDraw.extra" :key="'le' + i" class="ball" :class="G.extra ? G.extra.cls : 'blue'">{{ showBall(v, true) }}</span>
          </template>
        </div>
      </div>

      <div class="ss-right">
        <div v-if="latestDetail && latestDetail.pool" class="ss-kpi gold">
          <span>奖池</span>
          <b>{{ formatMoneyCN(latestDetail.pool) }}</b>
        </div>
        <div v-if="latestDetail && latestDetail.sales" class="ss-kpi">
          <span>销量</span>
          <b>{{ formatMoneyCN(latestDetail.sales) }}</b>
        </div>
        <div v-if="nextIssueInfo.code" class="ss-kpi">
          <span>下期</span>
          <b>第 {{ nextIssueInfo.code }} 期</b>
        </div>
        <button
          v-if="latestDetail && latestDetail.prizes && latestDetail.prizes.length"
          type="button"
          class="ghost sm"
          @click="showLatestDetail = !showLatestDetail"
        >
          {{ showLatestDetail ? '收起明细' : '奖级明细' }}
        </button>
      </div>
    </section>

    <!-- 展开的奖级明细表 -->
    <div v-if="showLatestDetail && latestDetail" class="prize-detail-panel">
      <div v-if="latestDetail.content" class="prize-note">{{ latestDetail.content }}</div>
      <div class="prize-table">
        <div class="pt-row pt-head"><span>奖级</span><span>注数</span><span>单注奖金</span></div>
        <div v-for="(p, pi) in latestDetail.prizes" :key="pi" class="pt-row">
          <b>{{ p.level }}</b>
          <span>{{ p.count }} 注</span>
          <span class="pt-money">{{ formatAmountExact(p.amount) }}</span>
        </div>
      </div>
    </div>

    <!-- 主页签导航（精简短标签） -->
    <div class="tabs">
      <button
        v-for="t in tabs"
        :key="t.id"
        type="button"
        class="tab"
        :class="{ on: tab === t.id }"
        @click="tab = t.id"
      >
        {{ t.name }}
        <span v-if="t.id === 'ledger' && pendingLedgerCount > 0" class="tab-badge">{{ pendingLedgerCount }}</span>
      </button>
      <span class="sync-dot" :class="{ fresh: dataFresh }" :title="dataNote"><i></i>{{ dataFresh ? '官方实时' : '本地快照' }}</span>
    </div>

    <!-- ===== 主工作台：智能选号 ===== -->
    <div class="grid" v-show="tab === 'pick'">
      <!-- 左栏：策略 + 投注方案 + 快捷动作 -->
      <aside class="left-col">
        <div class="card">
          <h2><span class="dot"></span>优化策略</h2>
          <div class="strat-grid">
            <button
              v-for="st in STRATEGIES"
              :key="st.id"
              type="button"
              class="strat-btn"
              :class="{ on: strategy === st.id }"
              @click="selectStrategy(st.id)"
            >
              <div class="st-top">
                <b>{{ st.name }}</b>
                <span class="st-tag">{{ st.tag }}</span>
              </div>
              <div class="st-desc">{{ st.desc }}</div>
            </button>
          </div>
        </div>

        <div class="card">
          <h2><span class="dot"></span>投注方案 <span class="hint">¥{{ batchCost }}</span></h2>

          <div class="form-row" v-if="G.playTypes && G.playTypes.length">
            <span>玩法</span>
            <select v-model="playType" @change="onPlayTypeChange">
              <option v-for="pt in G.playTypes" :key="pt.id" :value="pt.id">{{ pt.name }}</option>
            </select>
          </div>

          <div class="form-row">
            <span>注数 <b>{{ count }}</b></span>
            <input type="range" min="1" max="30" v-model.number="count" @change="doGenerate" />
          </div>

          <div class="form-duo">
            <label class="mini-field">
              <span>倍数</span>
              <input type="number" min="1" max="99" v-model.number="multiple" />
            </label>
            <label class="mini-check" v-if="G.supportsAdditional">
              <input type="checkbox" v-model="additional" />
              <span>追加 (¥3)</span>
            </label>
          </div>

          <div class="budget-row">
            <button v-for="b in [10, 20, 50, 100]" :key="b" type="button" class="ghost sm" @click="applyBudget(b)">¥{{ b }}</button>
          </div>

          <div class="cta-stack">
            <button type="button" class="btn-gold" :disabled="generating" @click="doGenerate">
              {{ generating ? '优化计算中…' : `生成 ${count} 注方案` }}
            </button>
            <button type="button" class="btn-emerald" :disabled="!tickets.length" @click="saveToLedger('purchased')">
              绑定第 {{ nextIssueInfo.code || '下' }} 期记账
            </button>
          </div>
        </div>

        <!-- 快捷工具 -->
        <div class="card compact-card">
          <div class="quick-grid">
            <button type="button" class="ghost sm" @click="keepSelected">保留所选</button>
            <button type="button" class="ghost sm" @click="saveToLedger('preview')">仅参考</button>
            <button type="button" class="ghost sm" @click="openSelect">批量精选</button>
            <button type="button" class="ghost sm" @click="openPaste">粘贴优化</button>
            <button type="button" class="ghost sm" @click="analyzeSelected">深度分析</button>
            <button type="button" class="ghost sm" @click="copySelected">复制号码</button>
          </div>
          <button type="button" class="param-toggle-link" @click="showParams = !showParams">
            <span>{{ showParams ? '收起高级参数' : '高级结构参数' }}</span>
            <span>{{ showParams ? '▴' : '▾' }}</span>
          </button>
        </div>

        <!-- 折叠高级参数 -->
        <div v-show="showParams" class="card">
          <h2><span class="dot"></span>结构约束 <span class="hint">{{ manual ? '自定义' : presetName }}</span></h2>
          <div class="preset-chips">
            <button
              v-for="p in G.presets"
              :key="p.id"
              type="button"
              class="ghost sm"
              :class="{ on: p.id === presetId }"
              @click="applyPreset(p.id)"
            >
              {{ shortPresetName(p.name) }}
            </button>
          </div>
          <div class="field" v-for="f in numFields" :key="f.key">
            <div class="lab"><span>{{ f.label }}</span><b>{{ opts[f.key + 'Min'] }} ~ {{ opts[f.key + 'Max'] }}</b></div>
            <div class="duo">
              <input type="number" v-model.number="opts[f.key + 'Min']" @input="markManual" />
              <input type="number" v-model.number="opts[f.key + 'Max']" @input="markManual" />
            </div>
          </div>
          <div class="field" v-if="G.type === 'combo'">
            <div class="lab"><span>最大连号 ≤</span><b>{{ opts.maxConsec }}</b></div>
            <input type="range" min="1" max="8" v-model.number="opts.maxConsec" @input="markManual" />
          </div>
          <div class="field" style="margin-bottom:0">
            <div class="lab"><span>贴合门槛</span><b>{{ fitFloor }}</b></div>
            <input type="range" min="35" max="90" v-model.number="fitFloor" @input="markManual" />
          </div>
        </div>
      </aside>

      <!-- 右栏：优化增益看板 + 号码列表 -->
      <main class="main-col">
        <!-- 4 格优化指标看板 -->
        <div v-if="batchMetrics" class="kpi-strip">
          <div class="kpi-box">
            <span>主号覆盖</span>
            <b>{{ batchMetrics.distinctMain }}/{{ batchMetrics.totalMainPool }} <em>{{ batchMetrics.mainCoverPct }}%</em></b>
          </div>
          <div class="kpi-box accent">
            <span>{{ batchMetrics.hitRateLabel }}</span>
            <b>
              {{ batchMetrics.hitRatePct }}%
              <i v-if="batchMetrics.deltaPct != null && batchMetrics.deltaPct > 0" class="delta-up">+{{ batchMetrics.deltaPct }}%</i>
              <i v-else-if="batchMetrics.deltaPct != null && batchMetrics.deltaPct < 0" class="delta-dn">{{ batchMetrics.deltaPct }}%</i>
            </b>
          </div>
          <div class="kpi-box">
            <span>组间重号</span>
            <b>{{ batchMetrics.avgOverlap }} <em>码</em></b>
          </div>
          <div class="kpi-box">
            <span>防平分指数</span>
            <b>{{ batchMetrics.antiCrowd }} <em>/ 100</em></b>
          </div>
        </div>

        <!-- 旋转矩阵大底提示 -->
        <div v-if="strategy === 'wheel' && wheelPool.length" class="wheel-bar">
          <span class="wb-lab">矩阵核心大底 ({{ wheelPool.length }} 码)</span>
          <div class="balls xs">
            <span v-for="v in wheelPool" :key="'wp' + v" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
          </div>
        </div>

        <div class="card" style="margin-top:0">
          <div class="selbar" v-if="tickets.length">
            <span class="sb-info">已选 <b>{{ selected.size }}</b>/{{ tickets.length }} 注</span>
            <div class="sb-btns">
              <button type="button" class="ghost sm" @click="selectAll">全选</button>
              <button type="button" class="ghost sm" @click="selectInvert">反选</button>
              <button type="button" class="ghost sm" @click="copyAll">全部复制</button>
            </div>
          </div>

          <div class="tickets" v-if="tickets.length">
            <div
              v-for="(a, i) in tickets"
              :key="a.key + i"
              class="ticket"
              :class="{ sel: selected.has(i), locked: i < keptN }"
              :style="{ animationDelay: Math.min(i, 12) * 28 + 'ms' }"
              @click="toggleSelect(i)"
            >
              <div class="pick"></div>
              <span class="idx">{{ String(i + 1).padStart(2, '0') }}</span>
              <div class="balls">
                <span v-for="(v, vi) in a.st.nums" :key="'m' + vi" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
                <template v-if="a.extra && a.extra.length">
                  <span class="sep">|</span>
                  <span v-for="(v, vi) in a.extra" :key="'e' + vi" class="ball" :class="G.extra.cls">{{ showBall(v, true) }}</span>
                </template>
              </div>
              <div class="meta">
                <span v-if="i < keptN" class="badge-keep-inline">已留</span>
                <span class="score" :class="scoreClass(a.score)">{{ a.score }}分</span>
                <button type="button" class="view-btn" @click.stop="openSingle(i)">详情</button>
              </div>
            </div>
          </div>
          <div v-else class="empty">当前约束过严，请切换策略或放宽参数</div>
        </div>
      </main>
    </div>

    <!-- 其余功能页签 -->
    <div v-show="tab === 'check'">
      <TicketChecker
        :game="G"
        :draws="drawsRef"
        :details-map="detailsMap"
        :current-tickets="tickets"
        :default-play-type="playType"
        @toast="toast"
      />
    </div>

    <div v-show="tab === 'ledger'">
      <LedgerPanel
        :tickets="ledgerTickets"
        :schedules="schedules"
        :games="GAMES"
        :order="ORDER"
        @update:tickets="onUpdateLedger"
        @update:schedules="onUpdateSchedules"
        @auto-check="runAutoCheckLedger(true)"
        @toast="toast"
        @copy="onCopyEvent"
      />
    </div>

    <div v-show="tab === 'sports'">
      <SportsOddsPanel />
    </div>

    <div v-show="tab === 'freq'" class="card">
      <h2><span class="dot"></span>号码频次 <span class="hint">全历史 {{ statN }} 期</span></h2>
      <div class="fq-list">
        <div v-for="x in freqList" :key="'f' + x.v" class="fq-row">
          <span class="ball sm" :class="G.main.cls">{{ showBall(x.v) }}</span>
          <div class="fq-bar"><i :style="{ width: (x.all / freqMax * 100) + '%' }"></i></div>
          <span class="fq-num">{{ x.all }} 次</span>
        </div>
      </div>
    </div>

    <div v-show="tab === 'omit'" class="card">
      <h2><span class="dot"></span>冷热遗漏 <span class="hint">近 {{ hc.N }} 期统计</span></h2>
      <div class="hc-grid">
        <div class="hc-col">
          <div class="hc-title">近期较热</div>
          <div v-for="x in hc.hotTop" :key="'h' + x.v" class="hc-row">
            <span class="ball sm" :class="G.main.cls">{{ showBall(x.v) }}</span>
            <span class="hc-txt">近 {{ hc.N }} 期 <b>{{ x.recent }}</b> 次 · 遗漏 {{ x.omit }} 期</span>
          </div>
        </div>
        <div class="hc-col">
          <div class="hc-title">遗漏最久</div>
          <div v-for="x in hc.coldTop" :key="'c' + x.v" class="hc-row">
            <span class="ball sm" :class="G.main.cls">{{ showBall(x.v) }}</span>
            <span class="hc-txt">遗漏 <b>{{ x.omit }}</b> 期 · 累计 {{ x.all }} 次</span>
          </div>
        </div>
      </div>
    </div>

    <div v-show="tab === 'recent'" class="card">
      <div class="rc-head">
        <h2 style="margin:0"><span class="dot"></span>近期开奖</h2>
        <div class="rc-tools">
          <button v-for="n in [20, 30, 50]" :key="n" type="button" class="ghost sm" :class="{ on: recentN === n }" @click="setRecent(n)">近{{ n }}期</button>
          <button type="button" class="ghost sm" :class="{ on: recentN === 0 }" @click="setRecent(0)">全部</button>
          <input class="rc-search" v-model="recentQ" placeholder="搜期号/日期" />
          <button type="button" class="ghost sm" @click="copyRecent">复制</button>
        </div>
      </div>
      <div class="rc-list" v-if="recentList.length">
        <template v-for="(r, i) in recentList" :key="r.code + i">
          <div
            class="rc-row"
            :class="{ latest: i === 0 && !recentQ, clickable: !!detailsMap[r.code] }"
            @click="toggleExpandDraw(r.code)"
          >
            <span class="rc-code">
              {{ r.code }}
              <i v-if="i === 0 && !recentQ && recentN !== 0" class="rc-tag">最新</i>
              <i v-else-if="detailsMap[r.code]" class="rc-meta-tag">明细</i>
            </span>
            <span class="rc-date">{{ r.date }}<em>{{ wdOf(r.date) }}</em></span>
            <span class="rc-balls">
              <span v-for="(v, vi) in r.main" :key="'m' + vi" class="ball sm" :class="G.main.cls">{{ showBall(v) }}</span>
              <template v-if="r.extra && r.extra.length">
                <span class="sep">|</span>
                <span v-for="(v, vi) in r.extra" :key="'e' + vi" class="ball sm" :class="G.extra ? G.extra.cls : 'blue'">{{ showBall(v, true) }}</span>
              </template>
            </span>
          </div>
          <div v-if="expandedDrawCode === r.code && detailsMap[r.code]" class="rc-expand">
            <div class="rc-ex-top">
              <span v-if="detailsMap[r.code].sales">销量 <b>{{ formatMoneyCN(detailsMap[r.code].sales) }}</b></span>
              <span v-if="detailsMap[r.code].pool">奖池 <b style="color:#e8b954">{{ formatMoneyCN(detailsMap[r.code].pool) }}</b></span>
            </div>
            <div v-if="detailsMap[r.code].prizes && detailsMap[r.code].prizes.length" class="prize-table compact">
              <div class="pt-row pt-head"><span>奖级</span><span>注数</span><span>单注奖金</span></div>
              <div v-for="(p, pi) in detailsMap[r.code].prizes" :key="pi" class="pt-row">
                <b>{{ p.level }}</b><span>{{ p.count }} 注</span><span class="pt-money">{{ formatAmountExact(p.amount) }}</span>
              </div>
            </div>
          </div>
        </template>
      </div>
      <div v-else class="empty">无匹配期号</div>
    </div>

    <div v-show="tab === 'backtest'" class="card">
      <div class="rc-head">
        <h2 style="margin:0"><span class="dot"></span>策略对照回测 <span class="hint">{{ strategyName }} vs 纯随机</span></h2>
        <div class="rc-tools">
          <button type="button" class="ghost sm" @click="runBacktest(100)">回测 100 期</button>
          <button type="button" class="ghost sm" @click="runBacktest(300)">回测 300 期</button>
          <button type="button" class="ghost sm" @click="runBacktest(0)">回测全部</button>
        </div>
      </div>
      <div v-html="btHTML"></div>
    </div>

    <!-- 极简单行底栏 -->
    <footer class="foot-note">
      {{ G.name }}一等奖固定概率 {{ G.jackpot }} · 组合优化聚焦提升多注覆盖率与降低平分风险，请理性娱乐
    </footer>
  </div>

  <!-- 单组/多组分析弹窗 -->
  <div class="modal" :class="{ on: modalOpen }" @click.self="modalOpen = false">
    <div class="modal-box">
      <div class="modal-head">
        <span class="ttl">{{ modalTitle }}</span>
        <button type="button" class="x" @click="modalOpen = false">×</button>
      </div>
      <div class="modal-body" v-html="modalBody"></div>
      <div class="modal-foot">
        <button type="button" class="btn-gold sm-btn" @click="copyModal">复制</button>
        <button type="button" class="ghost" @click="modalOpen = false">关闭</button>
      </div>
    </div>
  </div>

  <!-- 批量精选弹窗 -->
  <div class="modal" :class="{ on: selectOpen }" @click.self="selectOpen = false">
    <div class="modal-box wide">
      <div class="modal-head">
        <span class="ttl">批量精选 · {{ G.name }}</span>
        <button type="button" class="x" @click="selectOpen = false">×</button>
      </div>
      <div class="modal-body">
        <div class="sl-bar">
          <span class="sl-cnt">候选池 <b>{{ selectPool.length }}</b> 组</span>
          <div class="sl-btns">
            <button type="button" class="ghost sm" @click="selectAddFromTickets">加入列表</button>
            <button type="button" class="ghost sm" :disabled="selectBusy" @click="selectGenMore(30)">+30 组</button>
            <button type="button" class="ghost sm" :disabled="selectBusy" @click="selectGenMore(60)">+60 组</button>
            <button type="button" class="ghost sm" @click="selectClear">清空</button>
          </div>
        </div>
        <div class="sl-paste">
          <textarea v-model="selectPasteText" placeholder="粘贴号码（每行一组，可带 + 后区）"></textarea>
          <button type="button" class="ghost sm" @click="parseSelectPool(selectPasteText)">加入</button>
        </div>
        <div class="sl-opt">
          <label>精选 <input type="number" v-model.number="selectCount" min="1" :max="selectPool.length || 30" /> 组</label>
          <label>最大重号 <input type="number" v-model.number="maxOverlap" min="0" max="3" /></label>
          <button type="button" class="btn-gold sm-btn" :disabled="selectBusy || !selectPool.length" @click="runSelect">
            {{ selectBusy ? '计算中…' : '开始精选' }}
          </button>
        </div>
        <div v-if="selectResult" class="sl-result">
          <div class="sl-report">
            <div class="sl-rep-item"><span>精选结果</span><b>{{ selectResult.report.total }} → {{ selectResult.report.count }}</b></div>
            <div class="sl-rep-item"><span>平均分</span><b>{{ selectResult.report.avgScore }}</b></div>
            <div class="sl-rep-item"><span>平均重号</span><b>{{ selectResult.report.avgOverlap }}</b></div>
            <div class="sl-rep-item"><span>主号覆盖</span><b>{{ selectResult.report.coverage }}/{{ selectResult.report.coverageMax }}</b></div>
          </div>
          <div class="sl-list">
            <div v-for="(x, xi) in selectResult.picked" :key="'sk' + xi" class="sl-row">
              <span class="sl-idx">{{ xi + 1 }}</span>
              <span class="balls sm">
                <span v-for="(v, vi) in x.nums" :key="'sn' + vi" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
                <template v-if="x.extra && x.extra.length">
                  <span class="sep">|</span>
                  <span v-for="(v, vi) in x.extra" :key="'se' + vi" class="ball" :class="G.extra.cls">{{ showBall(v, true) }}</span>
                </template>
              </span>
              <span class="sl-tag">{{ x.score }}分</span>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn-gold sm-btn" @click="applySelect">应用到列表</button>
        <button type="button" class="ghost" @click="selectCopy">复制</button>
        <button type="button" class="ghost" @click="selectOpen = false">关闭</button>
      </div>
    </div>
  </div>

  <!-- 粘贴分析弹窗 -->
  <div class="modal" :class="{ on: pasteOpen }" @click.self="pasteOpen = false">
    <div class="modal-box">
      <div class="modal-head">
        <span class="ttl">粘贴优化 · {{ G.name }}</span>
        <button type="button" class="x" @click="pasteOpen = false">×</button>
      </div>
      <div class="modal-body">
        <div v-if="!pasteResults.length" class="paste-area">
          <textarea id="pmText" v-model="pasteText" placeholder="每行一组号码，例如：03 08 15 22 27 31 + 09"></textarea>
        </div>
        <div v-else class="paste-result">
          <div class="pm-sum">
            <div class="pm-sum-item"><span>组数</span><b>{{ pasteResults.length }}</b></div>
            <div class="pm-sum-item"><span>均分提升</span><b>{{ avgBefore }} → {{ avgAfter }}</b></div>
            <div class="pm-sum-item"><span>微调</span><b>{{ totalChanges }} 码</b></div>
          </div>
          <div v-for="(r, ri) in pasteResults" :key="ri" class="pm-group">
            <div class="pm-ghead">
              <span>第 {{ ri + 1 }} 组<em class="pm-rank" v-if="r.rankLabel">{{ r.rankLabel }}</em></span>
              <span class="gain" :class="gainClass(r)">{{ r.before.score }} → {{ r.after.score }}</span>
            </div>
            <div class="pm-row">
              <span class="pm-lab">原始</span>
              <span class="balls sm">
                <span v-for="(v, vi) in r.before.nums" :key="'b' + vi" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
                <template v-if="r.before.extra && r.before.extra.length">
                  <span class="sep">|</span>
                  <span v-for="(v, vi) in r.before.extra" :key="'be' + vi" class="ball" :class="G.extra.cls">{{ showBall(v, true) }}</span>
                </template>
              </span>
            </div>
            <div class="pm-row opt">
              <span class="pm-lab">优化</span>
              <span class="balls sm">
                <span v-for="(v, vi) in r.after.nums" :key="'a' + vi" class="ball" :class="G.main.cls">{{ showBall(v) }}</span>
                <template v-if="r.after.extra && r.after.extra.length">
                  <span class="sep">|</span>
                  <span v-for="(v, vi) in r.after.extra" :key="'ae' + vi" class="ball" :class="G.extra.cls">{{ showBall(v, true) }}</span>
                </template>
              </span>
            </div>
            <div class="pm-chg" v-if="r.changed.length">
              <span v-for="(c, ci) in r.changed" :key="ci">{{ fmtArr(c.out) }} → {{ fmtArr(c.in) }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn-gold sm-btn" @click="runPasteAnalyze">开始优化</button>
        <button type="button" class="ghost" @click="pmUseOptimized">应用结果</button>
        <button type="button" class="ghost" @click="pmCopyResult">复制</button>
        <button type="button" class="ghost" @click="pasteOpen = false">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { GAMES, ORDER, DRAW_SCHEDULE, nextDraw, estimateNextIssue, ymd } from './games.js';
import { S, norm, buildStats, analyze, structureOf, pickNumbers, parsePasted, splitGroup, pad, fmtBall, hotCold } from './engine.js';
import { STRATEGIES, smartPickNumbers, evaluateBatchMetrics } from './smartPick.js';
import { optimizeGroup } from './optimize.js';
import { selectBest } from './select.js';
import { randomEngineInfo } from './cryptoRandom.js';
import { evaluateTicket } from './prizes.js';
import { fetchLatestLottery, loadLocalMeta, formatMoneyCN, formatAmountExact } from './api.js';
import { loadTickets, saveTickets, createTicketRecords, autoCheckTickets, loadSchedules, saveSchedules } from './ledger.js';
import TicketChecker from './components/TicketChecker.vue';
import LedgerPanel from './components/LedgerPanel.vue';
import SportsOddsPanel from './components/SportsOddsPanel.vue';

const rngInfo = randomEngineInfo();

/* ---------- 核心状态 ---------- */
const gameKey = ref('ssq');
const G = computed(() => GAMES[gameKey.value]);
const strategy = ref('coverage');
const strategyName = computed(() => (STRATEGIES.find((s) => s.id === strategy.value) || STRATEGIES[0]).name);
const presetId = ref('recommended');
const presetName = computed(() => shortPresetName((G.value.presets.find((p) => p.id === presetId.value) || {}).name || '自定义'));
const manual = ref(false);
const showParams = ref(false);

const opts = ref({});
const fitFloor = ref(45);
const count = ref(10);
const maxOverlap = ref(1);
const playType = ref('');
const multiple = ref(1);
const additional = ref(false);

const tickets = ref([]);
const wheelPool = ref([]);
const selected = ref(new Set());
const kept = ref([]);
const keptN = ref(0);
const tries = ref(0);
const generating = ref(false);
const tab = ref('pick');

/* 历史数据 & 奖池明细 */
const drawsRef = ref([]);
const detailsMap = ref({});
const showLatestDetail = ref(false);
const expandedDrawCode = ref('');

const statN = ref('-');
const dataVersion = ref(0);
const dataNote = ref('');
const dataFresh = ref(false);

/* 台账 & 定时计划 */
const ledgerTickets = ref(loadTickets());
const schedules = ref(loadSchedules());
const pendingLedgerCount = computed(() => ledgerTickets.value.filter((t) => t.status === 'purchased').length);

const latestDraw = computed(() => (drawsRef.value.length ? drawsRef.value[drawsRef.value.length - 1] : null));
const latestDetail = computed(() => (latestDraw.value ? detailsMap.value[String(latestDraw.value.code)] || null : null));
const batchMetrics = computed(() => evaluateBatchMetrics(tickets.value, G.value));

const nowTick = ref(Date.now());
let tickTimer = null;
let lastSchedMinute = '';
const WD_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const nextIssueInfo = computed(() => {
  void dataVersion.value;
  return estimateNextIssue(gameKey.value, latestDraw.value, new Date(nowTick.value));
});

const drawInfo = computed(() => {
  const now = new Date(nowTick.value);
  const key = gameKey.value;
  const sc = DRAW_SCHEDULE[key];
  const nd = nextDraw(key, now);
  if (!nd || !sc) return null;
  const when = nd.inDays === 0 ? '今天' : nd.inDays === 1 ? '明天' : WD_CN[nd.date.getDay()];
  const title = nd.inDays === 0 && nd.passed ? `今天 ${sc.time} 已开` : `${when} ${sc.time}`;
  return { nd, sc, title, passed: nd.inDays === 0 && nd.passed };
});

const drawWhen = computed(() => (drawInfo.value ? drawInfo.value.title : '-'));
const drawCountdown = computed(() => {
  const d = drawInfo.value;
  if (!d || d.passed) return '';
  const ms = d.nd.at.getTime() - nowTick.value;
  if (ms <= 0) return '';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return h > 0 ? `${d.title} · ${h}时${String(m).padStart(2, '0')}分` : `${m}分${String(s).padStart(2, '0')}秒`;
});
const drawSoon = computed(() => {
  const d = drawInfo.value;
  if (!d || d.passed) return false;
  return d.nd.at.getTime() - nowTick.value < 6 * 3600000;
});

const unitPrice = computed(() => (G.value.supportsAdditional && additional.value ? 3 : 2));
const batchCost = computed(() => {
  const n = selected.value.size || tickets.value.length || count.value;
  return n * unitPrice.value * Math.max(1, Number(multiple.value) || 1);
});

const tabs = [
  { id: 'pick', name: '选号' },
  { id: 'check', name: '验票' },
  { id: 'ledger', name: '台账' },
  { id: 'sports', name: '竞彩' },
  { id: 'freq', name: '频次' },
  { id: 'omit', name: '遗漏' },
  { id: 'recent', name: '开奖' },
  { id: 'backtest', name: '回测' },
];

const numFields = computed(() => {
  const k = G.value.key;
  if (k === 'pl3' || k === 'fc3d') return [{ key: 'sum', label: '和值' }, { key: 'span', label: '跨度' }];
  if (k === 'kl8') return [{ key: 'sum', label: '和值' }, { key: 'odd', label: '奇数' }, { key: 'big', label: '大号' }];
  return [
    { key: 'sum', label: '和值' },
    { key: 'odd', label: '奇数' },
    { key: 'big', label: '大号' },
    { key: 'span', label: '跨度' },
  ];
});

function shortPresetName(name) {
  return String(name || '').replace(/（.*?）/g, '').trim();
}

/* ---------- Toast & 工具 ---------- */
const toastMsg = ref('');
const toastOn = ref(false);
let toastTimer = null;
function toast(msg) {
  toastMsg.value = msg;
  toastOn.value = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastOn.value = false; }, 2000);
}
function scoreClass(s) { return s >= 74 ? 's-hi' : s >= 58 ? 's-mid' : 's-low'; }
function gainClass(r) { return r.after.score > r.before.score ? 'up' : r.after.score < r.before.score ? 'down' : 'flat'; }
function showBall(v, isExtra = false) {
  if (G.value.type === 'digit') {
    if (isExtra && G.value.key === 'qxc') return pad(v);
    return String(v);
  }
  return fmtBall(v, G.value);
}
function fmtArr(v) { return (Array.isArray(v) ? v : [v]).map((x) => showBall(x)).join(' '); }
function ticketText(a) {
  return a.st.nums.map((v) => showBall(v)).join(' ')
    + (a.extra && a.extra.length ? ' + ' + a.extra.map((v) => showBall(v, true)).join(' ') : '');
}
function markManual() { manual.value = true; }
function onCopyEvent({ text, ok }) { copyText(text, ok); }

function selectStrategy(id) {
  strategy.value = id;
  doGenerate();
}

function applyBudget(yuan) {
  const per = unitPrice.value * Math.max(1, Number(multiple.value) || 1);
  const n = Math.max(1, Math.min(30, Math.floor(yuan / per)));
  count.value = n;
  doGenerate();
  toast(`¥${yuan} 方案：已生成 ${n} 注`);
}

function onPlayTypeChange() {
  kept.value = [];
  keptN.value = 0;
  doGenerate();
}

/* ---------- 频次 / 冷热 ---------- */
const hc = computed(() => {
  void dataVersion.value;
  if (!S.STATS || !S.DATA.length) return { list: [], hotTop: [], coldTop: [], N: 0 };
  return hotCold(S.DATA, G.value, 30);
});
const freqList = computed(() => (hc.value.list || []).slice().sort((a, b) => b.all - a.all));
const freqMax = computed(() => Math.max(1, ...freqList.value.map((x) => x.all)));

/* ---------- 近期开奖 ---------- */
const recentN = ref(20);
const recentQ = ref('');
const wdOf = (s) => (s ? WD_CN[ymd(s).getDay()] : '');
const recLimit = ref(20);
function setRecent(n) { recentN.value = n; recLimit.value = n === 0 ? 9999 : n; }
const recentList = computed(() => {
  const all = drawsRef.value.slice().reverse();
  const q = recentQ.value.trim();
  const rows = q ? all.filter((r) => String(r.code).includes(q) || String(r.date).includes(q)) : all;
  return rows.slice(0, recLimit.value);
});
function toggleExpandDraw(code) {
  if (!detailsMap.value[code]) return;
  expandedDrawCode.value = expandedDrawCode.value === code ? '' : code;
}
function copyRecent() {
  if (!recentList.value.length) return;
  const txt = recentList.value.map((r) => `${r.code} ${r.date} ${r.main.map((v) => showBall(v)).join(' ')}${r.extra && r.extra.length ? ' + ' + r.extra.map((v) => showBall(v, true)).join(' ') : ''}`).join('\n');
  copyText(txt, `已复制 ${recentList.value.length} 期`);
}

/* ---------- 数据加载 ---------- */
function mergeHistory(local, remote) {
  const num = (c) => Number(String(c).replace(/\D/g, '')) || 0;
  const map = new Map((local || []).map((r) => [String(r.code), r]));
  let added = 0;
  (remote || []).forEach((r) => {
    if (!r || !r.code || !r.date) return;
    if (!map.has(String(r.code))) { map.set(String(r.code), r); added++; }
  });
  return { rows: [...map.values()].sort((a, b) => num(a.code) - num(b.code)), added };
}

async function loadGame(key) {
  const g = GAMES[key];
  let raw = [];
  try {
    const res = await fetch(`data/${g.file}`);
    if (res.ok) raw = await res.json();
  } catch (e) {
    raw = [];
  }
  const localMeta = await loadLocalMeta(key);
  detailsMap.value = { ...localMeta };
  showLatestDetail.value = false;
  expandedDrawCode.value = '';
  dataFresh.value = false;
  dataNote.value = '同步中…';

  try {
    const remote = await fetchLatestLottery(key);
    if (remote && remote.rows && remote.rows.length) {
      const { rows, added } = mergeHistory(raw, remote.rows);
      raw = rows;
      detailsMap.value = { ...localMeta, ...remote.details };
      dataFresh.value = true;
      dataNote.value = added > 0 ? `已同步新增 ${added} 期` : '官方实时数据';
    } else {
      dataNote.value = '本地快照';
    }
  } catch (e) {
    dataNote.value = '本地快照';
  }

  S.G = g;
  S.game = key;
  S.DATA = norm(raw, key);
  S.STATS = buildStats(S.DATA, S.G);
  drawsRef.value = S.DATA;
  statN.value = S.DATA.length.toLocaleString();
  dataVersion.value++;

  runAutoCheckLedger(false);
}

/* ---------- 台账 & 自动兑奖 ---------- */
function onUpdateLedger(next) {
  ledgerTickets.value = next;
  saveTickets(next);
}
function onUpdateSchedules(next) {
  schedules.value = next;
  saveSchedules(next);
}
function saveToLedger(status = 'purchased') {
  const idxs = selected.value.size
    ? [...selected.value].sort((a, b) => a - b)
    : tickets.value.map((_, i) => i);
  if (!idxs.length) { toast('请先生成号码'); return; }
  const picked = idxs.map((i) => tickets.value[i]);
  const records = createTicketRecords(picked, {
    game: G.value.key,
    gameName: G.value.name,
    playType: playType.value,
    issue: nextIssueInfo.value.code,
    drawDate: nextIssueInfo.value.drawDate,
    multiple: multiple.value,
    additional: additional.value,
    status,
  });
  onUpdateLedger(ledgerTickets.value.concat(records));
  toast(status === 'purchased'
    ? `已绑定第 ${nextIssueInfo.value.code || '下'} 期记账 ${records.length} 注`
    : `已存为仅参考 ${records.length} 注`);
}

function runAutoCheckLedger(verbose = true) {
  if (!drawsRef.value.length) return;
  const res = autoCheckTickets(ledgerTickets.value, gameKey.value, drawsRef.value, detailsMap.value);
  if (res.checked > 0) {
    onUpdateLedger(res.tickets);
    toast(res.wonCount > 0
      ? `自动兑奖：中奖 ${res.wonCount} 注，合计 ¥${res.totalPrize.toLocaleString()}`
      : `自动兑奖：已核对 ${res.checked} 注（未中奖）`);
  } else if (verbose) {
    toast('暂无已开奖待核对票据');
  }
}

/* ---------- 预设 & 智能生成 ---------- */
function applyPreset(id) {
  presetId.value = id;
  const p = G.value.presets.find((x) => x.id === id);
  if (!p) return;
  opts.value = { ...p.p };
  manual.value = false;
  doGenerate();
}

function doGenerate() {
  if (generating.value) return;
  generating.value = true;
  setTimeout(() => {
    try {
      const need = Math.max(0, count.value - kept.value.length);
      const o = {
        ...opts.value,
        playType: playType.value,
        count: need,
        fitFloor: fitFloor.value / 100,
        maxOverlap: maxOverlap.value,
        maxExtraOverlap: 1,
      };
      const res = need > 0 ? smartPickNumbers(o, kept.value, strategy.value) : { out: [], tries: 0 };
      const keptKeys = new Set(kept.value.map((k) => k.key));
      const fresh = res.out.filter((a) => !keptKeys.has(a.key));
      tickets.value = kept.value.concat(fresh).slice(0, count.value);
      wheelPool.value = res.wheelPool || [];
      selected.value = new Set(tickets.value.map((_, i) => i));
      keptN.value = kept.value.length;
      tries.value = res.tries || 0;
    } catch (e) {
      toast('生成失败：' + (e && e.message ? e.message : e));
    }
    generating.value = false;
  }, 20);
}

function toggleSelect(i) {
  const s = new Set(selected.value);
  if (s.has(i)) s.delete(i); else s.add(i);
  selected.value = s;
}
function selectAll() { selected.value = new Set(tickets.value.map((_, i) => i)); }
function selectInvert() {
  const s = new Set();
  tickets.value.forEach((_, i) => { if (!selected.value.has(i)) s.add(i); });
  selected.value = s;
}
function keepSelected() {
  const idxs = [...selected.value].sort((a, b) => a - b);
  if (!idxs.length) { toast('请先勾选号码'); return; }
  kept.value = idxs.map((i) => tickets.value[i]);
  keptN.value = idxs.length;
  toast(`已保留 ${idxs.length} 注`);
}

/* ---------- 复制 ---------- */
function copyText(txt, ok) {
  if (!txt) return;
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
  if (!idxs.length) { toast('请先勾选号码'); return; }
  copyText(idxs.map((i) => ticketText(tickets.value[i])).join('\n'), `已复制 ${idxs.length} 注`);
}
function copyAll() {
  if (!tickets.value.length) return;
  copyText(tickets.value.map(ticketText).join('\n'), `已复制 ${tickets.value.length} 注`);
}
function copyModal() {
  const idxs = modalTickets.value;
  copyText(idxs.map((i) => ticketText(tickets.value[i])).join('\n'), `已复制 ${idxs.length} 注`);
}

/* ---------- 分析弹窗 ---------- */
const modalOpen = ref(false);
const modalTitle = ref('结构分析');
const modalBody = ref('');
const modalTickets = ref([]);

function barsHTML(vals) {
  return vals.map((d) => `
    <div class="metric">
      <div class="mk"><span>${d[0]}</span><span>${d[2]}</span></div>
      <div class="mbar"><i style="width:${Math.round(Math.min(1, Math.max(0, d[1])) * 100)}%"></i></div>
    </div>`).join('');
}

function analysisCard(a, i) {
  return `
  <div class="an-card">
    <div class="an-head">
      <span class="idx">${String(i + 1).padStart(2, '0')}</span>
      <span class="balls">${a.st.nums.map((v) => `<span class="ball sm ${G.value.main.cls}">${showBall(v)}</span>`).join('')}
        ${a.extra && a.extra.length ? '<span class="sep">|</span>' + a.extra.map((v) => `<span class="ball sm ${G.value.extra.cls}">${showBall(v, true)}</span>`).join('') : ''}
      </span>
      <span class="score ${scoreClass(a.score)}">${a.score}分</span>
    </div>
    <div class="metrics">${barsHTML(a.dims)}</div>
    <ul class="an-notes">${a.notes.map((n) => `<li class="${n.c || ''}">${n.t}</li>`).join('')}</ul>
  </div>`;
}

function openSingle(i) {
  modalTickets.value = [i];
  modalTitle.value = `第 ${i + 1} 注结构分析`;
  modalBody.value = analysisCard(tickets.value[i], i);
  modalOpen.value = true;
}

function analyzeSelected() {
  const idxs = [...selected.value].sort((a, b) => a - b);
  if (!idxs.length) { toast('请先勾选号码'); return; }
  if (idxs.length === 1) return openSingle(idxs[0]);
  modalTickets.value = idxs;
  modalTitle.value = `已选 ${idxs.length} 注分析`;
  modalBody.value = idxs.map((i) => analysisCard(tickets.value[i], i)).join('');
  modalOpen.value = true;
}

/* ---------- 批量精选 ---------- */
const selectOpen = ref(false);
const selectPasteText = ref('');
const selectCount = ref(10);
const selectPool = ref([]);
const selectResult = ref(null);
const selectBusy = ref(false);

function openSelect() {
  selectPool.value = tickets.value.map((t) => ({ nums: t.st.nums.slice(), extra: (t.extra || []).slice() }));
  selectCount.value = Math.min(10, Math.max(1, tickets.value.length));
  selectResult.value = null;
  selectOpen.value = true;
}
function selectAddFromTickets() {
  const have = new Set(selectPool.value.map((x) => x.nums.join(',') + '|' + (x.extra || []).join(',')));
  let added = 0;
  tickets.value.forEach((t) => {
    const k = t.st.nums.join(',') + '|' + (t.extra || []).join(',');
    if (have.has(k)) return;
    have.add(k);
    selectPool.value.push({ nums: t.st.nums.slice(), extra: (t.extra || []).slice() });
    added++;
  });
  toast(added ? `已加入 ${added} 组` : '已全部在候选池');
}
function selectGenMore(n) {
  selectBusy.value = true;
  setTimeout(() => {
    const o = { ...opts.value, playType: playType.value, count: n, fitFloor: Math.min(0.45, fitFloor.value / 100), maxOverlap: 0, maxExtraOverlap: -1 };
    const { out } = pickNumbers(o, []);
    const have = new Set(selectPool.value.map((x) => x.nums.join(',')));
    let added = 0;
    out.forEach((t) => {
      const k = t.st.nums.join(',');
      if (have.has(k)) return;
      have.add(k);
      selectPool.value.push({ nums: t.st.nums.slice(), extra: (t.extra || []).slice() });
      added++;
    });
    toast(`新增 ${added} 组`);
    selectBusy.value = false;
  }, 20);
}
function parseSelectPool(text) {
  const groups = parsePasted(text, G.value);
  const expectPick = G.value.key === 'kl8' ? (Number(playType.value) || 10) : G.value.main.pick;
  let added = 0;
  const have = new Set(selectPool.value.map((x) => x.nums.join(',')));
  groups.forEach((nums) => {
    const { main, extra } = splitGroup(nums, G.value, playType.value);
    if (main.length !== expectPick) return;
    const k = main.join(',');
    if (have.has(k)) return;
    have.add(k);
    selectPool.value.push({ nums: main, extra: extra || [] });
    added++;
  });
  toast(added ? `已加入 ${added} 组` : '未识别到新号码');
}
function runSelect() {
  if (!selectPool.value.length) return;
  selectBusy.value = true;
  setTimeout(() => {
    const pickCount = G.value.key === 'kl8' ? (Number(playType.value) || 10) : G.value.main.pick;
    selectResult.value = selectBest(selectPool.value, G.value, { count: selectCount.value, maxOverlap: maxOverlap.value, pickCount });
    selectBusy.value = false;
  }, 20);
}
function selectClear() { selectPool.value = []; selectResult.value = null; }
function applySelect() {
  if (!selectResult.value || !selectResult.value.picked.length) return;
  const list = selectResult.value.picked.map((x) => {
    const st = structureOf(x.nums, G.value);
    st.extra = x.extra || [];
    const a = analyze(st, G.value);
    return { ...a, extra: x.extra || [], key: x.nums.join(',') + '|' + (x.extra || []).join(','), playType: playType.value };
  });
  tickets.value = list;
  selected.value = new Set(list.map((_, i) => i));
  keptN.value = 0;
  selectOpen.value = false;
  tab.value = 'pick';
  toast(`已应用 ${list.length} 组`);
}
function selectCopy() {
  if (!selectResult.value || !selectResult.value.picked.length) return;
  const lines = selectResult.value.picked.map((x) =>
    x.nums.map((v) => showBall(v)).join(' ') + (x.extra && x.extra.length ? ' + ' + x.extra.map((v) => showBall(v, true)).join(' ') : ''));
  copyText(lines.join('\n'), `已复制 ${lines.length} 组`);
}

/* ---------- 粘贴优化 ---------- */
const pasteOpen = ref(false);
const pasteText = ref('');
const pasteResults = ref([]);
const avgBefore = computed(() => (pasteResults.value.length ? Math.round(pasteResults.value.reduce((s, r) => s + r.before.score, 0) / pasteResults.value.length) : 0));
const avgAfter = computed(() => (pasteResults.value.length ? Math.round(pasteResults.value.reduce((s, r) => s + r.after.score, 0) / pasteResults.value.length) : 0));
const totalChanges = computed(() => pasteResults.value.reduce((s, r) => s + r.changed.reduce((a, c) => a + (Array.isArray(c.out) ? c.out.length : 1), 0), 0));

function openPaste() { pasteResults.value = []; pasteOpen.value = true; }
function runPasteAnalyze() {
  const groups = parsePasted(pasteText.value, G.value);
  if (!groups.length) { toast('未识别到号码'); return; }
  const expectPick = G.value.key === 'kl8' ? (Number(playType.value) || 10) : G.value.main.pick;
  const results = [];
  for (const nums of groups) {
    const { main, extra } = splitGroup(nums, G.value, playType.value);
    if (main.length !== expectPick) continue;
    const siblings = results.map((x) => ({ nums: x.after.nums, extra: x.after.extra }));
    results.push(optimizeGroup(main, G.value, { extra, siblings, ovLimit: 1 }));
  }
  if (!results.length) { toast(`每行需要 ${expectPick} 个主号`); return; }
  pasteResults.value = results;
}
function pmCopyResult() {
  if (!pasteResults.value.length) return;
  const lines = pasteResults.value.map((r) =>
    r.after.nums.map((v) => showBall(v)).join(' ') + (r.after.extra && r.after.extra.length ? ' + ' + r.after.extra.map((v) => showBall(v, true)).join(' ') : ''));
  copyText(lines.join('\n'), `已复制 ${lines.length} 组`);
}
function pmUseOptimized() {
  if (!pasteResults.value.length) return;
  const list = pasteResults.value.map((r) => {
    const st = structureOf(r.after.nums, G.value);
    st.extra = r.after.extra || [];
    const a = analyze(st, G.value);
    return { ...a, extra: r.after.extra || [], key: r.after.nums.join(',') + '|' + (r.after.extra || []).join(','), playType: playType.value };
  });
  tickets.value = list;
  selected.value = new Set(list.map((_, i) => i));
  keptN.value = 0;
  pasteOpen.value = false;
  tab.value = 'pick';
  toast('已应用优化结果');
}

/* ---------- 双引擎对照回测（优化策略 vs 纯随机基准） ---------- */
const btHTML = ref('<div class="empty">点击上方按钮，使用当前策略与纯随机基准同场回测历史真实开奖</div>');

function runBacktest(periods) {
  const g = G.value;
  if (!S.DATA.length) return;
  const K = Math.min(periods || S.DATA.length, S.DATA.length);
  const o = { ...opts.value, playType: playType.value, count: count.value, fitFloor: fitFloor.value / 100 };
  btHTML.value = `<div class="empty">正在回测 ${K} 期 × ${o.count} 注…</div>`;
  setTimeout(() => {
    const runOne = (stratId) => {
      const resMap = {};
      let cost = 0;
      let winAmt = 0;
      let winNotes = 0;
      let hitPeriods = 0;
      const rows = [];
      for (let k = 0; k < K; k++) {
        const draw = S.DATA[S.DATA.length - 1 - k];
        const out = smartPickNumbers({ ...o }, [], stratId).out;
        let bestLabel = '';
        let bestLv = 99;
        let rowWin = 0;
        out.forEach((t) => {
          const ev = evaluateTicket(g.key, {
            nums: t.st.nums, extra: t.extra, playType: playType.value, multiple: 1, additional: additional.value,
          }, draw, detailsMap.value[String(draw.code)] || null);
          cost += ev.cost;
          if (ev.won) {
            winNotes++;
            resMap[ev.levelName] = (resMap[ev.levelName] || 0) + 1;
            winAmt += ev.totalAmount;
            rowWin += ev.totalAmount;
            if (ev.level > 0 && ev.level < bestLv) { bestLv = ev.level; bestLabel = ev.levelName; }
          }
        });
        if (bestLabel) hitPeriods++;
        rows.push({ code: draw.code, date: draw.date, main: draw.main, extra: draw.extra, bestLabel, win: rowWin });
      }
      return { resMap, cost, winAmt, winNotes, hitPeriods, hitRate: (hitPeriods / Math.max(1, K)) * 100, roi: cost ? (winAmt / cost) * 100 : 0, rows };
    };

    const optRes = runOne(strategy.value);
    const baseRes = strategy.value === 'pure' ? null : runOne('pure');
    const deltaHit = baseRes ? +(optRes.hitRate - baseRes.hitRate).toFixed(1) : null;
    const entries = Object.entries(optRes.resMap).sort((a, b) => b[1] - a[1]);

    btHTML.value = `
      <div class="an-card">
        <div class="an-head">
          <span>${strategyName.value} · ${K} 期 × ${o.count} 注</span>
          <span class="verdict ${deltaHit > 0 ? 'v-keep' : 'v-adjust'}">
            命中期率 ${optRes.hitRate.toFixed(1)}%${deltaHit != null ? (deltaHit >= 0 ? ` (较机选 +${deltaHit}%)` : ` (${deltaHit}%)`) : ''}
          </span>
        </div>
        <div class="metrics">
          <div class="metric"><div class="mk"><span>有奖期数</span></div><div class="mv">${optRes.hitPeriods}/${K} 期${baseRes ? ` (机选 ${baseRes.hitPeriods})` : ''}</div></div>
          <div class="metric"><div class="mk"><span>模拟投入</span></div><div class="mv">¥${optRes.cost.toLocaleString()}</div></div>
          <div class="metric"><div class="mk"><span>累计奖金</span></div><div class="mv">¥${Math.round(optRes.winAmt).toLocaleString()}</div></div>
          <div class="metric"><div class="mk"><span>回报率</span></div><div class="mv">${optRes.roi.toFixed(1)}%${baseRes ? ` (机选 ${baseRes.roi.toFixed(1)}%)` : ''}</div></div>
        </div>
      </div>
      <div class="an-card">
        <div class="an-head"><span>奖级命中明细</span><span>共 ${optRes.winNotes} 注</span></div>
        <div class="metrics">
          ${entries.map(([lv, cnt]) => `<div class="metric"><div class="mk"><span>${lv}</span></div><div class="mv">${cnt} 注</div></div>`).join('') || '<div class="metric"><div class="mk"><span>未中奖</span></div><div class="mv">0 注</div></div>'}
        </div>
      </div>
      <div class="an-card">
        <div class="an-head"><span>最近 15 期明细</span><span>${g.name}</span></div>
        <ul class="an-notes">
          ${optRes.rows.slice(0, 15).map((x) => `<li>${x.code} ${x.date} · ${x.main.map((v) => showBall(v)).join(' ')}${x.extra && x.extra.length ? ' + ' + x.extra.map((v) => showBall(v, true)).join(' ') : ''} → <b>${x.bestLabel ? x.bestLabel + ' ¥' + Math.round(x.win).toLocaleString() : '未中'}</b></li>`).join('')}
        </ul>
      </div>`;
  }, 25);
}

/* ---------- 定时计划 ---------- */
function checkLocalSchedules() {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm === lastSchedMinute) return;
  lastSchedMinute = hhmm;
  schedules.value.forEach((s) => {
    if (!s.enabled || s.time !== hhmm) return;
    if (s.action === 'check_prize') {
      loadGame(gameKey.value).then(() => runAutoCheckLedger(true));
    } else if (s.action === 'generate' && (s.game === 'all' || s.game === gameKey.value)) {
      if (s.count) count.value = s.count;
      doGenerate();
      toast(`定时计划触发：已生成 ${G.value.name} ${count.value} 注`);
    }
  });
}

/* ---------- 切换彩种 ---------- */
async function switchGame(key) {
  if (key === gameKey.value) return;
  gameKey.value = key;
  presetId.value = GAMES[key].defaultPreset;
  playType.value = GAMES[key].defaultPlayType || '';
  additional.value = false;
  kept.value = [];
  keptN.value = 0;
  selected.value = new Set();
  tickets.value = [];
  wheelPool.value = [];
  manual.value = false;
  opts.value = { ...GAMES[key].presets.find((p) => p.id === presetId.value).p };
  await loadGame(key);
  doGenerate();
}

onMounted(async () => {
  tickTimer = setInterval(() => {
    nowTick.value = Date.now();
    checkLocalSchedules();
  }, 1000);
  const q = new URLSearchParams(location.search).get('game');
  if (q && GAMES[q]) gameKey.value = q;
  presetId.value = G.value.defaultPreset;
  playType.value = G.value.defaultPlayType || '';
  opts.value = { ...G.value.presets.find((p) => p.id === presetId.value).p };
  await loadGame(gameKey.value);
  doGenerate();
});

onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer);
});
</script>
