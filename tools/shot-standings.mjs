// 榜单线截图 + 布局探针：不依赖仓库业务代码，只在浏览器里点页面。
// 用法：cd /home/jiakai/dsh-workspace/other && node repo/tools/shot-standings.mjs
import { chromium } from 'file:///home/jiakai/dsh-workspace/other/tools/node_modules/playwright-core/index.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const EXE = '/home/jiakai/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4174/';
const SEED = '/home/jiakai/dsh-workspace/other/seed/progress.json';
const OUT = '/home/jiakai/dsh-workspace/other/shots';
mkdirSync(OUT, { recursive: true });

const seed = JSON.parse(readFileSync(SEED, 'utf8'));
const finishedSeed = JSON.parse(readFileSync('/home/jiakai/dsh-workspace/other/seed/finished.json', 'utf8'));

async function seeded(page, payload = seed) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((payload) => {
    localStorage.clear();
    localStorage.setItem(payload.key, JSON.stringify(payload.value));
  }, payload);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.tile-standings'), null, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(420);
}

const SCENARIOS = [
  {
    name: 'standings',
    setup: async (page) => {
      await seeded(page);
      await page.click('.tile-standings');
      await page.waitForTimeout(320);
    },
  },
  {
    name: 'standings-tie',
    setup: async (page) => {
      await seeded(page, finishedSeed);
      await page.click('.tile-standings');
      await page.waitForTimeout(260);
      await page.evaluate(() => document.querySelector('.tie-toggle')?.click());
      await page.waitForTimeout(420);
    },
  },
  {
    name: 'leaders',
    setup: async (page) => {
      await seeded(page);
      await page.click('.tile-leaders');
      await page.waitForTimeout(320);
    },
  },
  {
    name: 'team-detail',
    setup: async (page) => {
      await seeded(page);
      await page.click('.tile-standings');
      await page.waitForTimeout(260);
      await page.evaluate(() => document.querySelector('.team-link')?.click());
      await page.waitForTimeout(420);
      await page.evaluate(() => {
        document.querySelector('.season-panel > summary')?.click();
        document.querySelector('.share-panel > summary')?.click();
      });
      await page.waitForTimeout(260);
    },
  },
  {
    name: 'player-detail',
    setup: async (page) => {
      await seeded(page);
      await page.click('.tile-leaders');
      await page.waitForTimeout(260);
      await page.evaluate(() => document.querySelector('.player-link')?.click());
      await page.waitForTimeout(360);
    },
  },
];

// 页面级横向溢出探针：表格内部滚动算允许。
function probeLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const root = document.documentElement;
  const allowed = (node) => {
    let parent = node.parentElement;
    while (parent) {
      if (parent.classList && (parent.classList.contains('table-wrap') || parent.classList.contains('game-nav'))) return true;
      parent = parent.parentElement;
    }
    return false;
  };
  const label = (node) => {
    const cls = String(node.className || '').split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    return `${node.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`;
  };
  const issues = [];
  if (root.scrollWidth > vw + 1) {
    issues.push(`page scrollWidth=${root.scrollWidth} > viewport=${vw}`);
  }
  if (document.body.scrollWidth > vw + 1) {
    issues.push(`body scrollWidth=${document.body.scrollWidth} > viewport=${vw}`);
  }
  for (const node of document.querySelectorAll('body *')) {
    if (allowed(node)) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (rect.right > vw + 1) {
      issues.push(`${label(node)} right=${Math.round(rect.right)} > ${vw}`);
    }
    if (rect.left < -1) {
      issues.push(`${label(node)} left=${Math.round(rect.left)} < 0`);
    }
  }
  // 关键可点控件必须在视口里。
  const controls = [...document.querySelectorAll('.standings-tab, .leaders-rename-entry, .team-link, .player-link, .tie-toggle')];
  const inScrollRegion = (node) => {
    let parent = node.parentElement;
    while (parent) {
      if (parent.classList && (parent.classList.contains('table-wrap') || parent.classList.contains('game-nav'))) return true;
      parent = parent.parentElement;
    }
    return false;
  };
  const hiddenControls = controls.filter((node) => {
    if (inScrollRegion(node)) return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && (rect.right > vw + 1 || rect.bottom > vh + 1 || rect.left < -1);
  }).map(label);
  // 关键标题与切换控件不能重叠。
  const overlaps = [];
  const pairs = [
    ['.standings-head h2', '.standings-modes'],
    ['.team-profile-top h2', '.team-profile-stamp'],
    ['.player-hero-id h2', '.player-hero-stats'],
  ];
  for (const [a, b] of pairs) {
    const left = document.querySelector(a);
    const right = document.querySelector(b);
    if (!left || !right) continue;
    const r1 = left.getBoundingClientRect();
    const r2 = right.getBoundingClientRect();
    const overlapW = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left);
    const overlapH = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
    if (overlapW > 2 && overlapH > 2) overlaps.push(`${a} ∩ ${b} = ${Math.round(overlapW)}×${Math.round(overlapH)}`);
  }
  // 关键容器直接子元素两两重叠检测。
  const containers = ['.standings-head', '.standings-board-head', '.leaders-toolbar', '.team-profile-top', '.form-row', '.upcoming-row', '.player-hero-top', '.player-hero-stats', '.player-hero-meta', '.outcome-legend'];
  const childOverlaps = [];
  for (const selector of containers) {
    for (const box of document.querySelectorAll(selector)) {
      const kids = [...box.children].filter((child) => child.getBoundingClientRect().width > 0);
      for (let i = 0; i < kids.length; i += 1) {
        for (let j = i + 1; j < kids.length; j += 1) {
          const a = kids[i].getBoundingClientRect();
          const b = kids[j].getBoundingClientRect();
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (w > 2 && h > 2) childOverlaps.push(`${selector} 内 ${label(kids[i])} ∩ ${label(kids[j])}`);
        }
      }
    }
  }

  // 大号像素数字 / 标签不能被父容器裁掉。
  const clipped = [];
  for (const node of document.querySelectorAll('.stat-value, .stat-label, .owner-tag, .standings-tab, .leader-primary')) {
    if (node.closest('.table-wrap') || node.closest('.game-nav')) continue;
    const box = node.parentElement;
    if (!box) continue;
    const rect = node.getBoundingClientRect();
    const parentRect = box.getBoundingClientRect();
    if (rect.width > 0 && (rect.right > parentRect.right + 2 || rect.left < parentRect.left - 2)) {
      clipped.push(`${label(node)} 超出 ${label(box)}`);
    }
  }

  // 页面里不该再出现 Emoji（共享弹窗关闭键除外）。
  const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const emoji = [];
  for (const node of document.querySelectorAll('.panel, .team-detail, .player-hero, .season-panel, .leaders-view')) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const text = (current.data || '').trim();
      if (text && !current.parentElement?.closest('.modal-close') && emojiPattern.test(text)) emoji.push(text.slice(0, 24));
      current = walker.nextNode();
    }
  }

  const styleOf = (selector, props) => {
    const node = document.querySelector(selector);
    if (!node) return null;
    const computed = getComputedStyle(node);
    const out = {};
    for (const prop of props) out[prop] = computed[prop];
    return out;
  };
  const styles = {
    tableHead: styleOf('.standings-table thead th', ['backgroundColor', 'color', 'fontFamily']),
    rankGold: styleOf('.standings-table .rank-medal-gold', ['backgroundColor', 'color', 'borderRadius']),
    formPill: styleOf('.standings-table .form-pill, .form-panel .form-pill', ['borderRadius', 'width', 'height']),
    leaderRow: styleOf('.leaderboard-table tr.row-medal-gold', ['boxShadow', 'backgroundColor']),
    leaderPrimary: styleOf('.leaderboard-table .leader-primary', ['fontFamily', 'color']),
    chartLine: styleOf('.chart-line', ['stroke', 'strokeWidth']),
    chartDot: styleOf('.chart-dot', ['fill', 'strokeWidth']),
    donutStrokes: [...document.querySelectorAll('.donut-chart circle')].slice(0, 8).map((c) => c.getAttribute('stroke')),
    statValue: styleOf('.stat-grid .stat-value, .player-hero .stat-value', ['fontFamily', 'fontSize', 'color']),
    seasonSummary: styleOf('.season-panel > summary', ['backgroundColor', 'color']),
    modal: styleOf('.modal', ['backgroundColor', 'borderRadius', 'width', 'height']),
  };

  const texts = {
    standings: document.querySelector('.standings-table') ? 'standings-table present' : 'no standings-table',
    columns: document.querySelector('.standings-table')?.querySelectorAll('thead th').length ?? 0,
    formPills: document.querySelectorAll('.form-pill').length,
    leaderboards: document.querySelectorAll('.leaderboard-table').length,
    leaderColumns: [...document.querySelectorAll('.leaderboard-table')].map((table) => table.querySelectorAll('thead th').length),
    rankMedals: document.querySelectorAll('.rank-num-medal').length,
    tieTables: document.querySelectorAll('.tie-pair-table').length,
    tieTitles: [...document.querySelectorAll('.tie-mini-title')].map((node) => node.textContent.slice(0, 34)),
    chart: document.querySelectorAll('.rank-chart, .donut-chart').length,
    modesOverflow: (() => { const n = document.querySelector('.standings-modes'); return n ? `${n.scrollWidth}/${n.clientWidth}` : null; })(),
    modalOpen: Boolean(document.querySelector('.modal')),
    modalRect: (() => { const n = document.querySelector('.modal'); if (!n) return null; const r = n.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`; })(),
    empty: document.querySelector('.empty-state-title')?.textContent ?? null,
  };

  return {
    viewport: `${vw}×${vh}`,
    pageScrollWidth: root.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    issues: issues.slice(0, 12),
    issueCount: issues.length,
    hiddenControls,
    overlaps,
    childOverlaps: childOverlaps.slice(0, 10),
    clipped: clipped.slice(0, 10),
    emoji: emoji.slice(0, 10),
    styles,
    texts,
  };
}

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const only = process.argv[2] ?? 'all';

for (const scenario of SCENARIOS) {
  if (only !== 'all' && only !== scenario.name) continue;
  for (const [tag, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
    try {
      await scenario.setup(page);
      const layout = await page.evaluate(probeLayout);
      const file = `${OUT}/standings-${scenario.name}-${tag}.png`;
      await page.screenshot({ path: file, fullPage: false });
      if (tag === 'desktop') {
        await page.screenshot({ path: `${OUT}/standings-${scenario.name}-${tag}-full.png`, fullPage: true });
      }
      results.push({ scenario: scenario.name, device: tag, file, layout, consoleErrors });
      const bad = layout.issueCount > 0 || layout.hiddenControls.length > 0 || layout.overlaps.length > 0;
      console.log(`${bad ? 'WARN' : 'OK  '} ${scenario.name}/${tag} → ${file}`);
      if (layout.issues.length) console.log('   issues:', layout.issues.join(' | '));
      if (layout.hiddenControls.length) console.log('   hidden:', layout.hiddenControls.join(' | '));
      if (layout.overlaps.length) console.log('   overlaps:', layout.overlaps.join(' | '));
      if (consoleErrors.length) console.log('   console:', consoleErrors.slice(0, 4).join(' | '));
    } catch (error) {
      results.push({ scenario: scenario.name, device: tag, error: String(error) });
      console.log(`FAIL ${scenario.name}/${tag}: ${error}`);
    } finally {
      await context.close();
    }
  }
}

writeFileSync(`${OUT}/standings-probe.json`, JSON.stringify(results, null, 2));
await browser.close();
console.log('probe written to', `${OUT}/standings-probe.json`);
