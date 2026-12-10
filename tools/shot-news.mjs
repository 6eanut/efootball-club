// 新闻线专用截图 + DOM 体检脚本（只读运行，不改任何业务文件）。
// 用法：node tools/shot-news.mjs [suffix]
// 依赖共享工具目录里的 playwright-core；seed 也来自共享工作区。
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';

const require = createRequire('/home/jiakai/dsh-workspace/other/tools/package.json');
const { chromium } = require('playwright-core');

const EXE = '/home/jiakai/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4174/';
const OUT = '/home/jiakai/dsh-workspace/other/shots';
const seed = JSON.parse(readFileSync('/home/jiakai/dsh-workspace/other/seed/progress.json', 'utf8'));
const suffix = process.argv[2] ?? '';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

function rgb(value) {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a = '1'] = match[1].split(',').map((part) => part.trim());
  return { r: +r, g: +g, b: +b, a: +a };
}

async function audit(p, label) {
  const report = await p.evaluate(() => {
    const toRgb = (value) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const [r, g, b, a = '1'] = match[1].split(',').map((part) => part.trim());
      return { r: +r, g: +g, b: +b, a: +a };
    };
    const lum = ({ r, g, b }) => {
      const channel = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const contrast = (fg, bg) => {
      const a = lum(fg);
      const b = lum(bg);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const bgOf = (node) => {
      let current = node;
      while (current && current !== document.documentElement) {
        const cs = getComputedStyle(current);
        const own = toRgb(cs.backgroundColor);
        if (own && own.a > 0.85) return own;
        current = current.parentElement;
      }
      return { r: 16, g: 24, b: 32, a: 1 };
    };
    const box = (node) => {
      const rect = node.getBoundingClientRect();
      const cs = getComputedStyle(node);
      return {
        w: Math.round(rect.width * 10) / 10,
        h: Math.round(rect.height * 10) / 10,
        fs: cs.fontSize,
        color: cs.color,
        bg: cs.backgroundColor,
        font: cs.fontFamily.split(',')[0].replace(/"/g, ''),
      };
    };
    const textSample = (node) => {
      const fg = toRgb(getComputedStyle(node).color);
      const bg = bgOf(node);
      return {
        text: (node.textContent ?? '').trim().slice(0, 40),
        cls: String(node.className).slice(0, 70),
        color: getComputedStyle(node).color,
        bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
        ratio: fg ? +contrast(fg, bg).toFixed(2) : null,
        fs: getComputedStyle(node).fontSize,
        ...box(node),
      };
    };

    const vw = document.documentElement.clientWidth;
    const scroller = (node) => {
      let parent = node.parentElement;
      while (parent && parent !== document.body) {
        const cs = getComputedStyle(parent);
        if (/(auto|scroll|hidden)/.test(cs.overflowX)) return true;
        parent = parent.parentElement;
      }
      return false;
    };
    const overflow = [...document.querySelectorAll('body *')].filter((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      if (rect.right <= vw + 1 && rect.left >= -1) return false;
      return !scroller(node);
    }).slice(0, 15).map((node) => ({
      tag: node.tagName,
      cls: String(node.className).slice(0, 80),
      left: Math.round(node.getBoundingClientRect().left),
      right: Math.round(node.getBoundingClientRect().right),
    }));

    const overlapSelectors = [
      '.news-masthead-title', '.news-masthead-sub', '.news-head h2', '.news-head p',
      '.news-card-title', '.news-card-detail', '.news-difficulty', '.news-cat',
      '.news-row-title', '.news-row-detail', '.news-group-head',
      '.odds-subtitle', '.odds-status', '.odd-value', '.odd-percent',
    ];
    const blockRects = [...document.querySelectorAll(overlapSelectors.join(','))]
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 1 && rect.height > 1;
      })
      .map((node) => ({ node, rect: node.getBoundingClientRect(), cls: String(node.className) }));
    const overlaps = [];
    for (let i = 0; i < blockRects.length; i += 1) {
      for (let j = i + 1; j < blockRects.length; j += 1) {
        const a = blockRects[i];
        const b = blockRects[j];
        if (a.node.contains(b.node) || b.node.contains(a.node)) continue;
        const overlapW = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const overlapH = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (overlapW > 2 && overlapH > 2) {
          overlaps.push({ a: a.cls, b: b.cls, w: Math.round(overlapW), h: Math.round(overlapH) });
        }
      }
    }
    const clipped = [...document.querySelectorAll('.news-view *')]
      .filter((node) => {
        if (node.children.length > 0) return false;
        const cs = getComputedStyle(node);
        const hasText = (node.textContent ?? '').trim().length > 0;
        if (!hasText) return false;
        const clippedX = node.scrollWidth > node.clientWidth + 1 && cs.overflowX === 'visible';
        const clippedY = node.scrollHeight > node.clientHeight + 1 && cs.overflowY === 'visible' && cs.display !== 'inline';
        return clippedX || clippedY;
      })
      .slice(0, 12)
      .map((node) => ({
        tag: node.tagName,
        cls: String(node.className).slice(0, 80),
        text: (node.textContent ?? '').trim().slice(0, 40),
        scrollW: node.scrollWidth,
        clientW: node.clientWidth,
        scrollH: node.scrollHeight,
        clientH: node.clientHeight,
      }));

    const selectors = [
      '.news-view', '.news-hero', '.news-masthead', '.news-masthead-title',
      '.news-head', '.news-card.is-lead', '.news-card:not(.is-lead)',
      '.news-card-title', '.news-card-detail', '.news-cat', '.news-difficulty',
      '.news-more', '.news-group-head', '.news-row-title', '.news-row-detail',
      '.news-row-cat', '.news-odds', '.odds-status', '.odds-subtitle',
      '.odds-table th', '.odd-value', '.odd-percent', '.player-name',
    ];
    const sizes = {};
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      sizes[selector] = node ? box(node) : null;
    }

    const contrastNodes = [
      '.news-masthead-title', '.news-masthead-sub', '.news-masthead-meta',
      '.news-head h2', '.news-head p', '.news-cat', '.news-card-title',
      '.news-card-detail', '.news-row-title', '.news-row-detail', '.news-row-cat',
      '.news-group-head', '.news-group-count', '.news-more .panel-head h3',
      '.odds-table th', '.odd-value', '.odd-percent', '.odds-subtitle',
      '.odds-status', '.player-name', '.player-team', '.news-masthead-kicker',
    ]
      .map((selector) => document.querySelector(selector))
      .filter(Boolean)
      .map(textSample);

    return {
      viewport: { w: vw, h: innerHeight },
      doc: {
        scrollW: document.documentElement.scrollWidth,
        clientW: vw,
        scrollH: document.documentElement.scrollHeight,
        bodyScrollW: document.body.scrollWidth,
      },
      counts: {
        cards: document.querySelectorAll('.news-card').length,
        leads: document.querySelectorAll('.news-card.is-lead').length,
        crests: document.querySelectorAll('.news-crests').length,
        rows: document.querySelectorAll('.news-row').length,
        groups: document.querySelectorAll('.news-group').length,
        oddsTables: document.querySelectorAll('.odds-table').length,
        emojiNodes: [...document.querySelectorAll('.news-view *')].filter((node) => node.nodeType === 3 && /\p{Emoji}/u.test(node.textContent)).length,
        pixelIcons: document.querySelectorAll('.news-view .px-icon').length,
      },
      sizes,
      contrast: contrastNodes,
      overflow,
      overlaps,
      clipped,
      paper: document.querySelector('.news-hero') ? box(document.querySelector('.news-hero')) : null,
      terminal: document.querySelector('.news-odds') ? box(document.querySelector('.news-odds')) : null,
    };
  });
  console.log(`\n=== ${label} ===`);
  console.log(JSON.stringify(report, null, 2));
  return report;
}

async function seedPage(p) {
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.evaluate((payload) => {
    localStorage.clear();
    localStorage.setItem(payload.key, JSON.stringify(payload.value));
  }, seed);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
}

async function newsPage(p) {
  await seedPage(p);
  await p.click('.tile-news');
  await p.waitForTimeout(500);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
}

async function run(width, height, name, fullPage = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  p.on('pageerror', (error) => errors.push(error.message));
  const http = [];
  p.on('response', (response) => { if (response.status() >= 400) http.push(`${response.status()} ${response.url()}`); });
  try {
    await newsPage(p);
    const auditReport = await audit(p, `${name} ${width}x${height}`);
    await p.screenshot({ path: `${OUT}/news-${name}${suffix}.png`, fullPage });
    console.log(`shot ${OUT}/news-${name}${suffix}.png`);
    if (!fullPage) {
      await p.evaluate(() => document.querySelector('.news-odds')?.scrollIntoView({ block: 'start' }));
      await p.waitForTimeout(250);
      await p.screenshot({ path: `${OUT}/news-${name}-terminal${suffix}.png`, fullPage: false });
      console.log(`shot ${OUT}/news-${name}-terminal${suffix}.png`);
    }
    if (errors.length) console.log('CONSOLE ERRORS', errors);
    if (http.length) console.log('HTTP FAILURES', http);
    return auditReport;
  } finally {
    await ctx.close();
  }
}

await run(1440, 1300, 'desktop');
await run(390, 844, 'mobile');
await run(1440, 1300, 'desktop-full', true);
await run(390, 844, 'mobile-full', true);

await browser.close();
