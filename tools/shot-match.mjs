/**
 * match-line 视觉验收脚本（自建，不覆盖共享 tools/shot.mjs）。
 * 打开 1440×1000 / 390×844 四个页面，先做 DOM 溢出/重叠探测，再出图。
 *
 * 运行：node tools/shot-match.mjs
 * 输出：../shots/match-*.png（workspace 的 shots 目录）
 */
import { chromium } from '/home/jiakai/dsh-workspace/other/tools/node_modules/playwright-core/index.mjs';
import { readFileSync, mkdirSync } from 'node:fs';

const EXE = '/home/jiakai/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4174/';
const SEED_DIR = '/home/jiakai/dsh-workspace/other/seed';
const OUT = '/home/jiakai/dsh-workspace/other/shots';
mkdirSync(OUT, { recursive: true });

const seed = JSON.parse(readFileSync(`${SEED_DIR}/progress.json`, 'utf8'));

const browser = await chromium.launch({
  executablePath: EXE,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

function log(...args) {
  console.log(...args);
}

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') log('  CONSOLE-ERROR', message.text());
  });
  page.on('pageerror', (error) => log('  PAGE-ERROR', error.message));
  return { ctx, page };
}

async function seedPage(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((payload) => {
    localStorage.clear();
    localStorage.setItem(payload.key, JSON.stringify(payload.value));
  }, seed);
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

// DOM 探测：整页横向溢出、关键容器越界、按钮横向越界、相邻元素重叠。
async function probe(page, label) {
  return page.evaluate((probeLabel) => {
    const win = { width: window.innerWidth, height: window.innerHeight };
    const root = document.documentElement;
    const body = document.body;
    // 表格与底部导航允许自身横向滚动，不算整页溢出。
    const inScroller = (node) => {
      let cursor = node.parentElement;
      while (cursor && cursor !== body) {
        const style = getComputedStyle(cursor);
        if (style.overflowX === 'auto' || style.overflowX === 'scroll') return true;
        cursor = cursor.parentElement;
      }
      return false;
    };

    const problems = [];
    const scrollWidth = Math.max(root.scrollWidth, body.scrollWidth);
    if (scrollWidth > win.width + 1) {
      problems.push(`PAGE horizontal overflow: scrollWidth=${scrollWidth} > viewport=${win.width}`);
    }

    // 关键容器不能横向越出视口（表格内部滚动除外）。
    document.querySelectorAll('.panel, .round-group, .next-match-card, .match-form-head, .match-form-events, .h2h-panel, .match-report, .report-scoreboard, .report-team-col, .next-toolbar, .match-form-toolbar').forEach((node) => {
      if (inScroller(node)) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0) return;
      if (rect.right > win.width + 1 || rect.left < -1) {
        problems.push(`CONTAINER offscreen: ${String(node.className).split(' ').slice(0, 2).join('.')} left=${Math.round(rect.left)} right=${Math.round(rect.right)}`);
      }
    });

    // 按钮：可见、有尺寸、横向在视口内（表格内部滚动里的按钮豁免）。
    document.querySelectorAll('button').forEach((node) => {
      if (inScroller(node)) return;
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      if (rect.width <= 0 || rect.height <= 0 || style.visibility === 'hidden' || style.display === 'none') {
        problems.push(`BUTTON not visible: ${node.textContent.trim().slice(0, 20)}`);
        return;
      }
      if (rect.right > win.width + 1 || rect.left < -1) {
        problems.push(`BUTTON offscreen-x: "${node.textContent.trim().slice(0, 20)}" left=${Math.round(rect.left)} right=${Math.round(rect.right)}`);
      }
    });

    // 相邻子元素重叠（>3px 双轴），用于抓文字/比分框撞在一起。
    const containers = '.match-form-versus, .next-match-teams, .report-scoreboard, .match-form-toolbar, .match-score-grid, .h2h-head, .round-group > summary, .versus-form-side, .report-mvp, .field-grid, .report-team-col, .match-status, .schedule-action, .next-form-band';
    document.querySelectorAll(containers).forEach((container) => {
      const kids = [...container.children]
        .filter((node) => node.nodeType === 1)
        .map((node) => ({ node, rect: node.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && rect.height > 0);
      for (let i = 0; i < kids.length; i += 1) {
        for (let j = i + 1; j < kids.length; j += 1) {
          const a = kids[i].rect;
          const b = kids[j].rect;
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlapX > 3 && overlapY > 3) {
            const name = (node) => String(node.className || node.tagName).split(' ').slice(0, 2).join('.');
            problems.push(`SIBLING overlap: ${name(kids[i].node)} ∩ ${name(kids[j].node)} (${Math.round(overlapX)}×${Math.round(overlapY)}px)`);
          }
        }
      }
    });

    // 关键文字块是否被压成 0 高 / 横向被裁掉。
    document.querySelectorAll('.round-title, .match-status, .report-team-name, .match-form-side .team-name, .next-match-teams .team-name, .report-score-num, .match-score-grid input').forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        problems.push(`TEXT collapsed: ${String(node.className).split(' ')[0]}`);
      }
      if (!inScroller(node) && node.scrollWidth > Math.ceil(node.clientWidth) + 2 && node.clientWidth > 0) {
        // 允许设计上使用 ellipsis 的长队名（clientWidth 内可读即 OK），只报告完全无宽度的挤压。
        if (node.clientWidth < 8) problems.push(`TEXT squeezed: ${String(node.className).split(' ')[0]}`);
      }
    });

    const modal = document.querySelector('.modal');
    const modalInfo = modal
      ? {
          className: String(modal.className),
          width: Math.round(modal.getBoundingClientRect().width),
          scrollHeight: modal.scrollHeight,
          clientHeight: modal.clientHeight,
        }
      : null;

    return {
      label: probeLabel,
      viewport: win,
      scrollWidth,
      modal: modalInfo,
      problems,
    };
  }, label);
}

async function saveShot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  log('  shot ->', `${OUT}/${name}.png`);
}

async function openSchedule(page) {
  await seedPage(page);
  await page.click('.tile-schedule');
  await page.waitForTimeout(300);
}

async function openNext(page) {
  await seedPage(page);
  await page.click('.tile-next');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

async function openForm(page) {
  await seedPage(page);
  await page.click('.tile-next');
  await page.waitForTimeout(250);
  await page.locator('button', { hasText: '录入比分' }).first().click();
  await page.waitForSelector('.modal .match-form');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

async function openReport(page) {
  await openSchedule(page);
  // 已赛轮次默认收起，先展开第一轮再点已赛行。
  await page.locator('.round-group > summary').first().click();
  await page.waitForTimeout(200);
  await page.locator('.schedule-row.is-played').first().click();
  await page.waitForSelector('.modal.modal-report');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

const scenarios = [
  {
    name: 'schedule',
    prepare: async (page) => {
      await openSchedule(page);
      await page.evaluate(() => {
        const next = document.querySelector('.round-group.is-next');
        if (next) next.scrollIntoView({ block: 'center' });
      });
      await page.waitForTimeout(250);
    },
  },
  { name: 'next', prepare: openNext },
  { name: 'form', prepare: openForm },
  { name: 'report', prepare: openReport },
];

const results = [];
for (const scenario of scenarios) {
  for (const [kind, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const { ctx, page } = await newPage(width, height);
    try {
      log(`\n=== ${scenario.name} / ${kind} (${width}×${height}) ===`);
      await scenario.prepare(page);
      const report = await probe(page, `${scenario.name}-${kind}`);
      results.push(report);
      if (report.problems.length) {
        report.problems.forEach((problem) => log('  !', problem));
      } else {
        log('  OK: no horizontal overflow / offscreen button / sibling overlap');
      }
      if (report.modal) log('  modal:', JSON.stringify(report.modal));

      // 弹窗底部操作按钮能否滚入可视区。
      if (report.modal) {
        const visible = await page.evaluate(() => {
          const modal = document.querySelector('.modal');
          const targets = ['.match-save-button', '.report-head button', '.match-form-toolbar button'];
          const target = targets.map((selector) => modal.querySelector(selector)).find(Boolean);
          if (!target) return null;
          target.scrollIntoView({ block: 'nearest' });
          const rect = target.getBoundingClientRect();
          const modalRect = modal.getBoundingClientRect();
          return {
            text: target.textContent.trim().slice(0, 20),
            insideModal: rect.top >= modalRect.top - 1 && rect.bottom <= modalRect.bottom + 1,
            insideViewport: rect.left >= -1 && rect.right <= window.innerWidth + 1,
          };
        });
        log('  action button after scroll:', JSON.stringify(visible));
        // 截图回到弹窗顶部（比分记分牌是第一眼要看的）。
        await page.evaluate(() => {
          const modal = document.querySelector('.modal');
          if (modal) modal.scrollTop = 0;
        });
      }

      // 赛程截图保留「下一轮」的滚动位置，其余页面保持顶部。
      const scrollPosition = await page.evaluate(() => window.scrollY);
      log('  screenshot scrollY:', scrollPosition, '| modal scrollTop:', await page.evaluate(() => document.querySelector('.modal')?.scrollTop ?? 0).catch(() => 0));
      await page.waitForTimeout(150);
      await saveShot(page, `match-${scenario.name}-${kind}`);
    } finally {
      await ctx.close();
    }
  }
}

const failed = results.filter((report) => report.problems.length > 0);
log(`\nSUMMARY: ${results.length} scenarios, ${failed.length} with problems.`);
await browser.close();
process.exitCode = failed.length ? 1 : 0;
