import { el, teamCell } from '../ui.js';
import { animateNumber } from '../animate.js';
import { pixelIcon } from '../pixel.js';

const MEDAL_CLASS = ['row-medal-gold', 'row-medal-silver', 'row-medal-bronze'];
const RANK_CLASS = ['rank-medal-gold', 'rank-medal-silver', 'rank-medal-bronze'];

function numCell(value, item, extra = '') {
  return el('td', {
    className: `num-cell${extra ? ` ${extra}` : ''}`,
    text: String(value ?? 0),
    onAfterRender: (node) => animateNumber(node, 0, Number(value ?? 0), { duration: 500 }),
  });
}

function rankCell(index) {
  const medal = index < 3;
  return el('td', { className: medal ? 'rank-cell rank-cell-medal' : 'rank-cell' }, [
    el('span', {
      className: medal ? `rank-num rank-num-medal ${RANK_CLASS[index]}` : 'rank-num',
      text: String(index + 1),
    }),
  ]);
}

// 榜单空态：保留 .empty-state 结构与文案，图标换成像素图标。
function pixelEmpty(icon, title, hint = '') {
  return el('div', { className: 'empty-state leaderboard-empty' }, [
    el('div', { className: 'empty-state-icon' }, [pixelIcon(icon, { size: 26 })]),
    el('div', { className: 'empty-state-title', text: title }),
    hint ? el('div', { className: 'empty-state-hint', text: hint }) : null,
  ]);
}

export function renderList(title, items, emptyText, columns, emptyHint = '', onPlayerClick, options = {}) {
  const titleNode = el('h2', {}, [
    options.icon ? el('span', { className: 'panel-icon leaderboard-icon' }, [pixelIcon(options.icon, { size: 16 })]) : null,
    el('span', { text: title }),
    el('span', { className: 'px-label leaderboard-tag', text: options.tag ?? 'ARCADE' }),
  ]);

  return el('div', { className: 'panel leaderboard-panel' }, [
    titleNode,
    items.length
      ? el('div', { className: 'table-wrap' }, [
          el('table', { className: 'leaderboard-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                ...columns.map((column) => el('th', { text: column.label })),
              ]),
            ]),
            el('tbody', {}, items.map((item, index) => el('tr', {
              className: MEDAL_CLASS[index] ?? '',
            }, columns.map((column) => {
              if (column.key === 'rank') {
                return rankCell(index);
              }
              if (column.key === 'team') {
                return el('td', {}, [teamCell(item.team)]);
              }
              if (column.key === 'name') {
                return el('td', {}, [
                  onPlayerClick
                    ? el('button', {
                        className: 'player-link',
                        type: 'button',
                        title: '查看球员数据',
                        onClick: () => onPlayerClick(item),
                      }, [el('span', { text: item.name })])
                    : el('span', { text: item.name }),
                ]);
              }
              const value = item[column.key];
              if (column.animate) {
                return numCell(value, item, column.key === options.primary ? 'leader-primary' : '');
              }
              return el('td', { text: column.format ? column.format(value, item) : String(value ?? 0) });
            })))),
          ]),
        ])
      : pixelEmpty(options.emptyIcon ?? 'medal', emptyText, emptyHint),
  ]);
}

export function renderLeadersView(leaders, onPlayerClick, onOpenRename = null) {
  const grid = el('div', { className: 'grid-three leaders-grid' }, [
    renderList('射手榜', leaders.scorerList, '暂无进球记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'goals', label: '进球', animate: true },
      { key: 'assists', label: '助攻', animate: true },
      { key: 'mvpCount', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
    ], '录入比赛比分后，射手榜会在这里出现', onPlayerClick, { icon: 'boot', emptyIcon: 'boot', primary: 'goals', tag: 'BOOT' }),
    renderList('助攻榜', leaders.assistList, '暂无助攻记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'assists', label: '助攻', animate: true },
      { key: 'goals', label: '进球', animate: true },
      { key: 'mvpCount', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
    ], '录入比赛助攻后，助攻榜会在这里出现', onPlayerClick, { icon: 'net', emptyIcon: 'net', primary: 'assists', tag: 'ASSIST' }),
    renderList('MVP榜', leaders.mvpList ?? [], '暂无全场最佳记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'count', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
      { key: 'goals', label: '进球', animate: true },
      { key: 'assists', label: '助攻', animate: true },
    ], '录入比赛时填写全场最佳后会在这里出现', onPlayerClick, { icon: 'star', emptyIcon: 'star', primary: 'count', tag: 'MVP' }),
  ]);

  if (!onOpenRename) {
    return grid;
  }
  // 改名只留一个低调的小入口，点开再按球队分组选人，不在每行名字后面挂按钮。
  return el('div', { className: 'leaders-view' }, [
    el('div', { className: 'leaders-toolbar' }, [
      el('button', {
        className: 'leaders-rename-entry',
        type: 'button',
        title: '按球队选择球员，再输入新名字',
        onClick: () => onOpenRename(),
      }, [
        pixelIcon('edit', { size: 12 }),
        el('span', { text: '球员改名' }),
      ]),
    ]),
    grid,
  ]);
}
