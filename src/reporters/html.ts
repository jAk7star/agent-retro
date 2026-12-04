import type { RetroReport } from '../types.js';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a self-contained, zero-CDN, interactive HTML dashboard.
 * Uses a flat, cardless Linear/Vercel Hairline Grid aesthetic:
 * single continuous dark canvas (#09090b) partitioned by 1px hairline rules,
 * tabular monospace metrics, zero decorative gradients, and zero pill clutter.
 */
export function renderHtmlDashboard(report: RetroReport): string {
  const safeJson = JSON.stringify(report).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>agent-retro — AI Coding Agent Retrospective</title>
  <style>
    :root {
      --bg: #09090b;
      --surface-hover: #111114;
      --surface-subtle: #0d0d10;
      --line: rgba(255, 255, 255, 0.08);
      --line-strong: rgba(255, 255, 255, 0.14);
      --text: #fafafa;
      --text-secondary: #a1a1aa;
      --text-muted: #71717a;
      --accent: #e4e4e7;
      --dot-high: #f43f5e;
      --dot-medium: #f59e0b;
      --dot-positive: #10b981;
      --font-sans: -apple-system, BlinkMacSystemFont, "Inter", "Geist", "Segoe UI", Roboto, sans-serif;
      --font-mono: ui-monospace, "Geist Mono", "JetBrains Mono", SFMono-Regular, Menlo, Consolas, monospace;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: var(--font-sans);
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }

    .frame {
      max-width: 1320px;
      margin: 0 auto;
      border-left: 1px solid var(--line);
      border-right: 1px solid var(--line);
      min-height: 100vh;
    }

    /* Top Command / Metadata Bar */
    header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px 24px;
      padding: 16px 24px;
      border-bottom: 1px solid var(--line);
    }

    .brand {
      display: flex;
      align-items: baseline;
      gap: 12px;
    }

    h1 {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--text);
    }

    .meta-inline {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--text-muted);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .meta-inline .sep { color: rgba(255, 255, 255, 0.18); }
    .meta-inline .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--text-secondary);
    }

    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      display: inline-block;
      flex-shrink: 0;
    }
    .dot.high { background: var(--dot-high); }
    .dot.medium { background: var(--dot-medium); }
    .dot.positive { background: var(--dot-positive); }

    /* Continuous KPI Strip (Zero Cards) */
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-bottom: 1px solid var(--line);
    }

    .kpi-cell {
      padding: 20px 24px;
      border-right: 1px solid var(--line);
    }
    .kpi-cell:last-child { border-right: none; }

    .eyebrow {
      font-family: var(--font-mono);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      font-weight: 500;
    }

    .kpi-value {
      font-family: var(--font-mono);
      font-size: 26px;
      font-weight: 600;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      color: var(--text);
      margin: 6px 0 4px;
    }

    .kpi-sub {
      font-size: 12px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
    }

    /* Hairline Grid Splits */
    .split-primary {
      display: grid;
      grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
      border-bottom: 1px solid var(--line);
    }

    .split-even {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      border-bottom: 1px solid var(--line);
    }

    .pane {
      padding: 24px;
      min-width: 0;
    }
    .pane + .pane {
      border-left: 1px solid var(--line);
    }

    .pane-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      margin-bottom: 16px;
    }

    .pane-note {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
    }

    /* Daily Activity Flat SVG Chart */
    svg.chart {
      width: 100%;
      height: 164px;
      display: block;
    }
    .chart-bar {
      fill: #3f3f46;
      transition: fill 120ms ease;
    }
    .chart-bar:hover {
      fill: #fafafa;
    }

    /* Scorecard Sub-band inside Left Pane */
    .score-band {
      margin-top: 22px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
      display: flex;
      align-items: center;
      gap: 24px;
      flex-wrap: wrap;
    }

    .score-rows {
      flex: 1;
      min-width: 220px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .meter-row {
      display: grid;
      grid-template-columns: 150px 1fr 44px;
      align-items: center;
      gap: 12px;
      font-size: 12px;
    }
    .meter-label { color: var(--text-secondary); }
    .meter-val {
      font-family: var(--font-mono);
      text-align: right;
      color: var(--text);
      font-variant-numeric: tabular-nums;
    }
    .meter-track {
      height: 3px;
      background: rgba(255, 255, 255, 0.08);
      position: relative;
    }
    .meter-fill {
      height: 100%;
      background: var(--accent);
    }

    /* Editorial Coaching List (Zero Cards) */
    .coaching-list {
      display: flex;
      flex-direction: column;
    }
    .coaching-item {
      padding: 14px 0;
      border-top: 1px solid var(--line);
    }
    .coaching-item:first-child {
      padding-top: 0;
      border-top: none;
    }
    .coaching-item:last-child {
      padding-bottom: 0;
    }
    .coaching-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 4px;
    }
    .coaching-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text);
    }
    .coaching-level {
      font-family: var(--font-mono);
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
    }
    .coaching-text {
      font-size: 12.5px;
      color: var(--text-secondary);
      margin-top: 3px;
    }
    .coaching-impact {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
      margin-top: 5px;
    }

    /* Intent Taxonomy List */
    .intent-list {
      display: flex;
      flex-direction: column;
      gap: 11px;
    }
    .intent-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .intent-meta {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      color: var(--text-secondary);
    }
    .intent-meta strong {
      font-family: var(--font-mono);
      font-weight: 500;
      color: var(--text);
      font-variant-numeric: tabular-nums;
    }

    /* Vocabulary Typographic Columns (Zero Pill Soup) */
    .vocab-summary {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--text-secondary);
      padding-bottom: 14px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--line);
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
    }
    .vocab-summary strong { color: var(--text); font-weight: 600; }

    .vocab-cols {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
    }

    .term-list {
      list-style: none;
      margin-top: 8px;
    }
    .term-list li {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: 5px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
      font-size: 12.5px;
    }
    .term-list li:last-child { border-bottom: none; }
    .term-name {
      font-family: var(--font-mono);
      color: var(--text);
    }
    .term-name.vague { color: #d4d4d8; }
    .term-count {
      font-family: var(--font-mono);
      font-size: 11.5px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
    }

    /* Full-Width Data Tables on Canvas */
    .table-band {
      padding: 24px;
      border-bottom: 1px solid var(--line);
    }

    .table-head-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }

    .controls {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    input, select {
      background: var(--surface-subtle);
      border: 1px solid var(--line-strong);
      color: var(--text);
      padding: 6px 10px;
      border-radius: 4px;
      font-family: var(--font-mono);
      font-size: 12px;
      outline: none;
    }
    input[type="search"] { min-width: 220px; }
    input::placeholder { color: var(--text-muted); }
    input:focus, select:focus { border-color: var(--text-secondary); }

    .table-wrap { overflow-x: auto; }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    th, td {
      text-align: left;
      padding: 9px 10px;
      border-bottom: 1px solid var(--line);
    }
    th {
      font-family: var(--font-mono);
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      font-weight: 500;
      border-bottom-color: var(--line-strong);
    }
    td { color: var(--text-secondary); }
    td.primary { color: var(--text); }
    td.num, th.num {
      text-align: right;
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }
    tbody tr:hover td {
      background: var(--surface-hover);
      color: var(--text);
    }
    .mono {
      font-family: var(--font-mono);
      font-size: 12px;
      white-space: nowrap;
    }

    footer {
      padding: 18px 24px;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
    }

    @media (max-width: 960px) {
      .kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .kpi-cell:nth-child(2) { border-right: none; }
      .kpi-cell:nth-child(1), .kpi-cell:nth-child(2) { border-bottom: 1px solid var(--line); }
      .split-primary, .split-even { grid-template-columns: 1fr; }
      .pane + .pane { border-left: none; border-top: 1px solid var(--line); }
    }

    @media (max-width: 600px) {
      .kpi-strip { grid-template-columns: 1fr; }
      .kpi-cell { border-right: none; border-bottom: 1px solid var(--line); }
      .kpi-cell:last-child { border-bottom: none; }
      .vocab-cols { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="frame">
    <header>
      <div class="brand">
        <h1>agent-retro</h1>
        <div class="meta-inline" id="meta-sub">Loading...</div>
      </div>
      <div class="meta-inline" id="meta-status"></div>
    </header>

    <section class="kpi-strip" id="kpi-grid"></section>

    <section class="split-primary">
      <div class="pane">
        <div class="pane-head">
          <div class="eyebrow">Daily Token Activity</div>
          <div class="pane-note" id="activity-range"></div>
        </div>
        <div id="activity-chart"></div>

        <div class="score-band" id="score-panel"></div>
      </div>

      <div class="pane">
        <div class="pane-head">
          <div class="eyebrow">Constructive Coaching</div>
          <div class="pane-note" id="coaching-count"></div>
        </div>
        <div class="coaching-list" id="coaching-grid"></div>
      </div>
    </section>

    <section class="split-even">
      <div class="pane">
        <div class="pane-head">
          <div class="eyebrow">Request &amp; Intent Taxonomy</div>
          <div class="pane-note" id="intent-total"></div>
        </div>
        <div class="intent-list" id="intent-bars"></div>
      </div>

      <div class="pane">
        <div class="pane-head">
          <div class="eyebrow">Vocabulary &amp; Language Profile</div>
          <div class="pane-note" id="vocab-note"></div>
        </div>
        <div id="vocab-panel"></div>
      </div>
    </section>

    <section class="table-band">
      <div class="table-head-row">
        <div class="eyebrow">Model Token Economics</div>
        <div class="pane-note" id="model-count"></div>
      </div>
      <div class="table-wrap">
        <table id="model-table">
          <thead>
            <tr>
              <th>Model</th>
              <th class="num">Steps</th>
              <th class="num">Fresh Input</th>
              <th class="num">Cache Read</th>
              <th class="num">Output</th>
              <th class="num">Cache Hit</th>
              <th class="num">Est. Cost</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </section>

    <section class="table-band">
      <div class="table-head-row">
        <div class="eyebrow">Heaviest Sessions (Token Outliers)</div>
        <div class="controls">
          <input id="session-search" type="search" placeholder="Filter prompt or intent..." />
          <select id="agent-filter"><option value="all">All Agents</option></select>
        </div>
      </div>
      <div class="table-wrap">
        <table id="session-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Agent</th>
              <th>Intent</th>
              <th>First Prompt Preview</th>
              <th class="num">Prompts</th>
              <th class="num">Total Tokens</th>
              <th class="num">Est. Cost</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </section>

    <footer>
      <span>agent-retro v${esc(report.meta.version)}</span>
      <span>100% local-first · zero telemetry</span>
    </footer>
  </div>

  <script>
    const REPORT = ${safeJson};

    const fmtTok = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
    const fmtPct = (n) => (n * 100).toFixed(1) + '%';
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    // Header Metadata (Inline, Zero Pill Clutter)
    document.getElementById('meta-sub').innerHTML =
      '<span>' + esc(REPORT.meta.dateRange.from) + ' &rarr; ' + esc(REPORT.meta.dateRange.to) + '</span>' +
      '<span class="sep">/</span>' +
      '<span>' + REPORT.meta.totalSessions + ' sessions</span>' +
      '<span class="sep">/</span>' +
      '<span>' + REPORT.meta.agentsDetected.map(esc).join(', ') + '</span>';

    document.getElementById('meta-status').innerHTML =
      '<span class="status"><span class="dot positive"></span>' + esc(REPORT.meta.mode) + '</span>' +
      '<span class="sep">&middot;</span>' +
      '<span>' + (REPORT.meta.redacted ? 'pii redacted' : 'raw local') + '</span>';

    // Continuous KPI Strip
    const kpis = [
      {
        label: 'Total Tokens',
        value: fmtTok(REPORT.tokens.totalTokens),
        sub: 'In ' + fmtTok(REPORT.tokens.totalInputTokens) + ' · Cache ' + fmtTok(REPORT.tokens.totalCacheReadTokens) + ' · Out ' + fmtTok(REPORT.tokens.totalOutputTokens)
      },
      {
        label: 'Est. API Cost',
        value: '$' + REPORT.tokens.estimatedCostUsd.toFixed(2),
        sub: 'Cache saved ~$' + REPORT.tokens.estimatedCacheSavingsUsd.toFixed(2) + ' (' + fmtPct(REPORT.tokens.cacheHitRatio) + ' hit)'
      },
      {
        label: 'Prompt Specificity',
        value: REPORT.vocabulary.specificityScore + '/100',
        sub: 'Median ' + REPORT.vocabulary.medianWordsPerPrompt + 'w · ' + REPORT.vocabulary.uniqueWords + ' unique terms'
      },
      {
        label: 'Rework Rate',
        value: fmtPct(REPORT.requests.reworkRate),
        sub: REPORT.requests.reworkPromptCount + ' corrections · ' + REPORT.requests.longSessionCount + ' marathon sessions'
      }
    ];
    document.getElementById('kpi-grid').innerHTML = kpis.map(k =>
      '<div class="kpi-cell"><div class="eyebrow">' + k.label + '</div><div class="kpi-value">' + k.value + '</div><div class="kpi-sub">' + k.sub + '</div></div>'
    ).join('');

    // Daily Activity Flat SVG Chart
    const days = REPORT.tokens.dailyActivity.slice(-30);
    const maxTok = Math.max(1, ...days.map(d => d.totalTokens));
    document.getElementById('activity-range').textContent = days.length
      ? days.length + ' active days · peak ' + fmtTok(maxTok)
      : 'no dated activity';

    const barW = days.length > 0 ? Math.max(7, Math.floor(620 / days.length) - 4) : 10;
    const svgW = Math.max(320, 16 + days.length * (barW + 4));
    const gridLines = [35, 85, 135].map(y =>
      '<line x1="8" y1="' + y + '" x2="' + (svgW - 8) + '" y2="' + y + '" stroke="rgba(255,255,255,0.06)" stroke-dasharray="2 3" />'
    ).join('');
    const svgBars = days.map((d, i) => {
      const h = Math.max(3, Math.round((d.totalTokens / maxTok) * 116));
      const x = 8 + i * (barW + 4);
      const y = 135 - h;
      return '<g><title>' + d.date + ': ' + fmtTok(d.totalTokens) + ' tokens (' + d.sessions + ' sessions)</title>' +
        '<rect class="chart-bar" x="' + x + '" y="' + y + '" width="' + barW + '" height="' + h + '" rx="1" /></g>';
    }).join('');
    document.getElementById('activity-chart').innerHTML = days.length
      ? '<svg class="chart" viewBox="0 0 ' + svgW + ' 158" preserveAspectRatio="none">' +
          gridLines + svgBars +
          '<text x="8" y="153" fill="#71717a" font-family="ui-monospace,monospace" font-size="10">' + days[0].date + '</text>' +
          '<text x="' + (svgW - 8) + '" y="153" text-anchor="end" fill="#71717a" font-family="ui-monospace,monospace" font-size="10">' + days[days.length - 1].date + '</text>' +
        '</svg>'
      : '<p class="kpi-sub">No dated activity found.</p>';

    // Composite Score Ring (Monochrome Hairline Ring + Flat Progress Rows)
    const s = REPORT.overallScore;
    const dash = Math.round((s.composite / 100) * 238.76);
    document.getElementById('score-panel').innerHTML =
      '<svg width="88" height="88" viewBox="0 0 92 92" aria-label="Composite score ' + s.composite + '">' +
        '<circle cx="46" cy="46" r="38" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="4" />' +
        '<circle cx="46" cy="46" r="38" fill="none" stroke="#fafafa" stroke-width="4" stroke-linecap="butt" stroke-dasharray="' + dash + ' 238.76" transform="rotate(-90 46 46)" />' +
        '<text x="46" y="49" text-anchor="middle" fill="#fafafa" font-family="ui-monospace,monospace" font-size="20" font-weight="600">' + s.composite + '</text>' +
        '<text x="46" y="62" text-anchor="middle" fill="#71717a" font-family="ui-monospace,monospace" font-size="8">SCORE</text>' +
      '</svg>' +
      '<div class="score-rows">' +
        [['Token Efficiency', s.tokenEfficiency], ['Prompt Clarity', s.promptClarity], ['Workflow Discipline', s.workflowDiscipline]]
          .map(([label, val]) =>
            '<div class="meter-row">' +
              '<span class="meter-label">' + label + '</span>' +
              '<div class="meter-track"><div class="meter-fill" style="width:' + val + '%"></div></div>' +
              '<span class="meter-val">' + val + '</span>' +
            '</div>'
          ).join('') +
      '</div>';

    // Editorial Coaching List
    document.getElementById('coaching-count').textContent = REPORT.coaching.length + ' findings';
    document.getElementById('coaching-grid').innerHTML = REPORT.coaching.map(c =>
      '<div class="coaching-item">' +
        '<div class="coaching-title-row">' +
          '<div class="coaching-title"><span class="dot ' + c.severity + '"></span>' + esc(c.title) + '</div>' +
          '<span class="coaching-level">' + esc(c.severity) + '</span>' +
        '</div>' +
        '<div class="coaching-text">' + esc(c.evidence) + '</div>' +
        '<div class="coaching-text" style="color:#d4d4d8">' + esc(c.recommendation) + '</div>' +
        '<div class="coaching-impact">Impact: ' + esc(c.potentialImpact) + '</div>' +
      '</div>'
    ).join('');

    // Intent Taxonomy
    document.getElementById('intent-total').textContent = REPORT.vocabulary.totalPrompts + ' prompts';
    document.getElementById('intent-bars').innerHTML = REPORT.requests.intentDistribution.map(i =>
      '<div class="intent-row">' +
        '<div class="intent-meta"><span>' + esc(i.label) + '</span><strong>' + i.count + ' · ' + fmtPct(i.share) + '</strong></div>' +
        '<div class="meter-track"><div class="meter-fill" style="width:' + Math.max(1.5, i.share * 100) + '%"></div></div>' +
      '</div>'
    ).join('');

    // Vocabulary Panel (Clean Typographic Columns, Zero Pill Soup)
    const v = REPORT.vocabulary;
    document.getElementById('vocab-note').textContent = 'Root-TTR ' + v.rootTtr;
    const renderTerms = (items, cls) => items.length
      ? '<ul class="term-list">' + items.map(t =>
          '<li><span class="term-name ' + cls + '">' + esc(t.term) + '</span><span class="term-count">' + t.count + '</span></li>'
        ).join('') + '</ul>'
      : '<p class="kpi-sub" style="margin-top:8px">None detected</p>';

    document.getElementById('vocab-panel').innerHTML =
      '<div class="vocab-summary">' +
        '<span>PT-BR <strong>' + fmtPct(v.languageMix.portugueseRatio) + '</strong></span>' +
        '<span>EN <strong>' + fmtPct(v.languageMix.englishRatio) + '</strong></span>' +
        '<span>Mixed <strong>' + fmtPct(v.languageMix.mixedPromptRatio) + '</strong></span>' +
      '</div>' +
      '<div class="vocab-cols">' +
        '<div><div class="eyebrow">Top Technical Terms</div>' + renderTerms(v.topTechnicalTerms.slice(0, 8), '') + '</div>' +
        '<div><div class="eyebrow">Vague / Filler Terms</div>' + renderTerms(v.topVagueTerms.slice(0, 8), 'vague') + '</div>' +
      '</div>';

    // Model Table
    document.getElementById('model-count').textContent = REPORT.tokens.byModel.length + ' models';
    document.querySelector('#model-table tbody').innerHTML = REPORT.tokens.byModel.map(m =>
      '<tr><td class="mono primary">' + esc(m.model) + '</td><td class="num">' + m.turns + '</td><td class="num">' + fmtTok(m.inputTokens) + '</td><td class="num">' + fmtTok(m.cacheReadTokens) + '</td><td class="num">' + fmtTok(m.outputTokens) + '</td><td class="num">' + fmtPct(m.cacheHitRatio) + '</td><td class="num primary">$' + m.estimatedCostUsd.toFixed(2) + '</td></tr>'
    ).join('');

    // Session Table + Filters
    const agentSelect = document.getElementById('agent-filter');
    for (const a of REPORT.meta.agentsDetected) {
      const opt = document.createElement('option');
      opt.value = a;
      opt.textContent = a;
      agentSelect.appendChild(opt);
    }

    function renderSessions() {
      const q = document.getElementById('session-search').value.toLowerCase();
      const agent = agentSelect.value;
      const rows = REPORT.tokens.topExpensiveSessions.filter(s =>
        (agent === 'all' || s.agent === agent) &&
        (!q || s.firstPromptPreview.toLowerCase().includes(q) || s.primaryIntent.toLowerCase().includes(q))
      );
      document.querySelector('#session-table tbody').innerHTML = rows.map(s =>
        '<tr><td class="mono">' + esc((s.startedAt || '').slice(0, 10)) + '</td><td class="mono">' + esc(s.agent) + '</td><td>' + esc(s.primaryIntent) + '</td><td class="primary">' + esc(s.firstPromptPreview) + '</td><td class="num">' + s.userPrompts + '</td><td class="num">' + fmtTok(s.totalTokens) + '</td><td class="num primary">$' + s.estimatedCostUsd.toFixed(2) + '</td></tr>'
      ).join('');
    }
    document.getElementById('session-search').addEventListener('input', renderSessions);
    agentSelect.addEventListener('change', renderSessions);
    renderSessions();
  </script>
</body>
</html>`;
}
