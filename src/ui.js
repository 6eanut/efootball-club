import { getTeamMark, teamCrestUrl } from './teams.js';
import { emojiIcon } from './pixel.js';

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  const afterRender = [];

  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (key === 'className') {
      node.className = value;
      continue;
    }
    if (key === 'text') {
      node.textContent = value;
      continue;
    }
    if (key === 'onAfterRender' && typeof value === 'function') {
      afterRender.push(value);
      continue;
    }
    if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
      continue;
    }
    if (key in node) {
      node[key] = value;
    } else {
      node.setAttribute(key, value);
    }
  }

  for (const child of children) {
    if (child === null || child === undefined) {
      continue;
    }
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }

  if (afterRender.length > 0) {
    queueMicrotask(() => {
      if (!node.isConnected) {
        return;
      }
      for (const hook of afterRender) {
        hook(node);
      }
    });
  }

  return node;
}

export function clear(node) {
  node.textContent = '';
}

export function formatScore(match) {
  if (!match.isPlayed) {
    return '未进行';
  }
  return `${match.homeGoals} : ${match.awayGoals}`;
}

export function formatCards(cards) {
  return `${cards.yellow}黄 ${cards.red}红`;
}

export function teamLabel(team, player) {
  return player ? `${team}（${player}）` : team;
}

export function inputValue(input) {
  return String(input.value ?? '').trim();
}

export function numberValue(input) {
  return Number(input.value || 0);
}

export function createSection(title, description) {
  return el('section', { className: 'panel' }, [
    el('h2', { text: title }),
    description ? el('p', { className: 'muted', text: description }) : null,
  ]);
}

// 俱乐部徽章：直接显示队徽本体，不再套圆形底色/描边/阴影。
// 队徽图加载失败或离线时，回退为中文缩写文字（同样不外套圈）。
function teamBadge(team) {
  const fallback = el('span', { className: 'team-crest-mark', text: getTeamMark(team) });
  const url = teamCrestUrl(team);
  const inner = url
    ? el('img', {
        className: 'team-crest-img',
        alt: `${team} 队徽`,
        src: url,
        loading: 'lazy',
        onLoad: () => {
          // 队徽多为透明背景 PNG，加载成功后隐藏底层缩写，避免透字。
          fallback.style.display = 'none';
        },
        onError: (event) => {
          event.target.style.display = 'none';
        },
      })
    : null;
  return el('span', { className: 'team-crest' }, [
    inner,
    fallback,
  ]);
}

// 球队单元格：徽章 + 队名，供赛程/榜单/颁奖复用。
export function teamCell(team) {
  return el('span', { className: 'team-name' }, [
    teamBadge(team),
    el('span', { text: team }),
  ]);
}

// 球队单元格 + 归属玩家小标签：低调显示赛程/积分榜上每支球队属于哪位玩家。
export function teamWithOwner(team, owner) {
  return el('span', { className: 'team-owner-wrap' }, [
    teamCell(team),
    owner ? el('span', { className: 'owner-tag', text: owner, title: `归属：${owner}` }) : null,
  ]);
}

export { teamBadge };

// 空状态：图标 + 标题 + 提示，占位高度统一，供各列表空数据时复用。
export function emptyState(icon, title, hint = '') {
  const iconNode = typeof icon === 'string' && icon.length <= 4
    ? el('div', { className: 'empty-state-icon', 'aria-hidden': 'true' }, [emojiIcon(icon, { size: 30 })])
    : el('div', { className: 'empty-state-icon', text: icon });
  return el('div', { className: 'empty-state' }, [
    iconNode,
    el('div', { className: 'empty-state-title', text: title }),
    hint ? el('div', { className: 'empty-state-hint', text: hint }) : null,
  ]);
}

