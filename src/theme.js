// 展示层主题开关：pixel（像素风，默认）/ classic（常规浅色）。
// 只切换样式表与 <html data-ui>，不碰任何联赛数据或 localStorage 存档 key。

import { el } from './ui.js';
import { pixelIcon } from './pixel.js';

export const THEME_KEY = 'efootball-ui:theme';
export const THEMES = ['pixel', 'classic'];
// 给 upstream 提 PR 时如果想默认保持旧版外观，把这里改成 'classic' 即可。
export const DEFAULT_THEME = 'classic';

export function getTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return THEMES.includes(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme) {
  const next = THEMES.includes(theme) ? theme : DEFAULT_THEME;
  document.documentElement.dataset.ui = next;
  document.documentElement.dataset.theme = next;
  for (const link of document.querySelectorAll('link[data-pixel-theme]')) {
    link.disabled = next !== 'pixel';
  }
  const colorScheme = next === 'pixel' ? 'dark' : 'light';
  document.documentElement.style.colorScheme = colorScheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', next === 'pixel' ? '#101820' : '#eaeff8');
  }
  return next;
}

export function setTheme(theme) {
  const next = applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    // 无痕模式等场景下只切换当前页面，不持久化。
  }
  return next;
}

export function toggleTheme() {
  return setTheme(getTheme() === 'pixel' ? 'classic' : 'pixel');
}

// 右上角的风格切换按钮。按钮上的文案表示“点击后会切到的风格”。
export function createThemeToggle(onChange = null) {
  const label = el('span', { className: 'ui-theme-label' });
  const button = el('button', {
    className: 'ui-theme-toggle',
    type: 'button',
  }, [pixelIcon('swap', { size: 14 }), label]);

  const paint = () => {
    const current = getTheme();
    button.dataset.current = current;
    const target = current === 'pixel' ? '常规风格' : '像素风格';
    label.textContent = target;
    button.setAttribute('aria-label', `切换为${target}`);
    button.setAttribute('title', `当前：${current === 'pixel' ? '像素风格' : '常规风格'}，点击切换为${target}`);
  };

  button.addEventListener('click', () => {
    const current = document.activeElement;
    toggleTheme();
    paint();
    // 队徽等按主题选源的节点需要重绘一次；CSS 本身会立即生效。
    onChange?.();
    if (current && current.isConnected) {
      current.focus?.();
    }
  });

  paint();
  return button;
}
