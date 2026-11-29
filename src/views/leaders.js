import { el, emptyState, teamCell } from '../ui.js';
import { animateNumber } from '../animate.js';

const MEDALS = ['🥇', '🥈', '🥉'];
const MEDAL_CLASS = ['row-medal-gold', 'row-medal-silver', 'row-medal-bronze'];

function numCell(value, item) {
  return el('td', {
    className: 'num-cell',
    text: String(value ?? 0),
    onAfterRender: (node) => animateNumber(node, 0, Number(value ?? 0), { duration: 500 }),
  });
}

function rankCell(index) {
  const medal = MEDALS[index];
  return el('td', { className: medal ? 'rank-cell rank-cell-medal' : 'rank-cell' }, [
    el('span', { className: medal ? 'rank-num rank-num-medal' : 'rank-num', text: medal ?? String(index + 1) }),
  ]);
}

export function renderList(title, items, emptyText, columns, emptyHint = '', onPlayerClick, options = {}) {
  const titleNode = el('h2', {}, [
    options.icon ? el('span', { className: 'panel-icon', text: options.icon }) : null,
    el('span', { text: title }),
  ]);

  return el('div', { className: 'panel' }, [
    titleNode,
    items.length
      ? el('div', { className: 'table-wrap' }, [
          el('table', {}, [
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
                return numCell(value, item);
              }
              return el('td', { text: column.format ? column.format(value, item) : String(value ?? 0) });
            })))),
          ]),
        ])
      : emptyState(options.emptyIcon ?? '🏅', emptyText, emptyHint),
  ]);
}

export function renderLeadersView(leaders, onPlayerClick, onOpenRename = null) {
  const grid = el('div', { className: 'grid-three' }, [
    renderList('射手榜', leaders.scorerList, '暂无进球记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'goals', label: '进球', animate: true },
      { key: 'assists', label: '助攻', animate: true },
      { key: 'mvpCount', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
    ], '录入比赛比分后，射手榜会在这里出现', onPlayerClick, { icon: '👟', emptyIcon: '👟' }),
    renderList('助攻榜', leaders.assistList, '暂无助攻记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'assists', label: '助攻', animate: true },
      { key: 'goals', label: '进球', animate: true },
      { key: 'mvpCount', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
    ], '录入比赛助攻后，助攻榜会在这里出现', onPlayerClick, { icon: '🎯', emptyIcon: '🎯' }),
    renderList('MVP榜', leaders.mvpList ?? [], '暂无全场最佳记录', [
      { key: 'rank', label: '排名' },
      { key: 'name', label: '球员' },
      { key: 'team', label: '球队' },
      { key: 'count', label: 'MVP 场次', animate: true },
      { key: 'averageScore', label: 'MVP 平均分', format: (value) => (Number.isFinite(value) ? value.toFixed(2) : '0.00') },
      { key: 'goals', label: '进球', animate: true },
      { key: 'assists', label: '助攻', animate: true },
    ], '录入比赛时填写全场最佳后会在这里出现', onPlayerClick, { icon: '⭐', emptyIcon: '⭐' }),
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
        text: '球员改名',
        title: '按球队选择球员，再输入新名字',
        onClick: () => onOpenRename(),
      }),
    ]),
    grid,
  ]);
}
