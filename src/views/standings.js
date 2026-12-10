import { el, teamCell } from '../ui.js';
import { teamRowClass } from '../teams.js';
import { animateNumber } from '../animate.js';
import { pixelIcon } from '../pixel.js';

const MEDAL_CLASS = { 1: 'rank-medal-gold', 2: 'rank-medal-silver', 3: 'rank-medal-bronze' };
const RESULT_CLASS = { 胜: 'win', 平: 'draw', 负: 'loss' };

function rankCell(team) {
  const medalClass = MEDAL_CLASS[team.rank] ?? '';
  return el('td', { className: medalClass ? 'rank-cell rank-cell-medal' : 'rank-cell' }, [
    el('span', {
      className: `rank-num${medalClass ? ` rank-num-medal ${medalClass}` : ''}`,
      text: String(team.rank),
    }),
  ]);
}

// 榜单空态：沿用 .empty-state 结构，图标换成像素图标。
function pixelEmpty(icon, title, hint = '') {
  return el('div', { className: 'empty-state' }, [
    el('div', { className: 'empty-state-icon' }, [pixelIcon(icon, { size: 26 })]),
    el('div', { className: 'empty-state-title', text: title }),
    hint ? el('div', { className: 'empty-state-hint', text: hint }) : null,
  ]);
}

function numberCell(value, extraClass = '', animate = true) {
  return el('td', {
    className: `num-cell ${extraClass}`.trim(),
    text: String(value),
    onAfterRender: animate ? (node) => animateNumber(node, 0, value, { duration: 500 }) : null,
  });
}

function signedCell(value, animate = true) {
  const sign = value > 0 ? '+' : '';
  return el('td', {
    className: `num-cell gd-cell ${value > 0 ? 'gd-positive' : value < 0 ? 'gd-negative' : 'gd-zero'}`,
    text: `${sign}${value}`,
    onAfterRender: animate ? (node) => animateNumber(node, 0, value, {
      duration: 500,
      formatter: (current) => {
        const rounded = Math.round(current);
        return `${rounded > 0 ? '+' : ''}${rounded}`;
      },
    }) : null,
  });
}

function pointsCell(points, isLeader, animate = true) {
  return el('td', { className: 'points-cell' }, [
    el('span', {
      className: `points-chip${isLeader ? ' points-chip-leader' : ''}`,
      text: String(points),
      onAfterRender: animate ? (node) => animateNumber(node, 0, points, { duration: 500 }) : null,
    }),
  ]);
}

function formStrip(form) {
  if (!form || form.length === 0) {
    return el('td', { className: 'form-cell' }, [el('span', { className: 'muted', text: '—' })]);
  }
  return el('td', { className: 'form-cell' }, [
    el('span', { className: 'form-strip' }, form.map((item) =>
      el('span', {
        className: `form-pill ${RESULT_CLASS[item.result] ?? ''}`,
        title: `第 ${item.matchNumber} 场 ${item.isHome ? '主' : '客'} 对 ${item.opponent} ${item.forGoals}:${item.againstGoals}`,
        text: item.result,
      })
    )),
  ]);
}

// 可点击排序的表头：key 为排序字段，defaultDir 为首次点击的方向。
const SORT_COLUMNS = [
  { key: 'points', label: '积分', className: 'col-points', defaultDir: 'desc' },
  { key: 'wins', label: '胜', defaultDir: 'desc' },
  { key: 'draws', label: '平', defaultDir: 'desc' },
  { key: 'losses', label: '负', defaultDir: 'asc' },
  { key: 'goalsFor', label: '进球', defaultDir: 'desc' },
  { key: 'goalsAgainst', label: '丢球', defaultDir: 'asc' },
  { key: 'goalDifference', label: '净胜', defaultDir: 'desc' },
  { key: 'fairPlayPoints', label: '公平竞赛', defaultDir: 'asc' },
];

const SORT_BY_KEY = new Map(SORT_COLUMNS.map((column) => [column.key, column]));
const CARET = { desc: '▼', asc: '▲', none: '⇅' };

// 同分球队之间的两两对阵：直接对话占优的排前面，从未交手的才退回净胜球。
function tiePairs(group) {
  const teams = group.teams;
  const rowByTeam = new Map(group.rows.map((row) => [row.team, row]));

  const recordOf = (teamA, teamB) => {
    const row = rowByTeam.get(teamA);
    const versus = row?.versus?.find((item) => item.team === teamB);
    return versus ?? { played: 0, wins: 0, draws: 0, losses: 0, points: 0, goalDifference: 0 };
  };

  // 先比相互比赛积分，积分相同再比相互净胜球；从没交过手的退回整体净胜球。
  const edge = (teamA, teamB, versus) => {
    if (versus.played === 0) return '未交手 · 比净胜球';
    const opponentPoints = versus.losses * 3 + versus.draws;
    if (versus.points > opponentPoints) return `${teamA} 占优`;
    if (versus.points < opponentPoints) return `${teamB} 占优`;
    if (versus.goalDifference > 0) return `${teamA} 占优`;
    if (versus.goalDifference < 0) return `${teamB} 占优`;
    return '相互持平';
  };

  const rows = [];
  for (let i = 0; i < teams.length; i += 1) {
    for (let j = i + 1; j < teams.length; j += 1) {
      const versus = recordOf(teams[i], teams[j]);
      rows.push(el('tr', {}, [
        el('td', { className: 'team-col' }, [teamCell(teams[i])]),
        el('td', { className: 'tie-vs muted', text: '对' }),
        el('td', { className: 'team-col' }, [teamCell(teams[j])]),
        el('td', { className: 'num-cell', text: versus.played === 0 ? '—' : `${versus.played} 场` }),
        el('td', { className: 'num-cell', text: versus.played === 0 ? '—' : `${versus.wins}胜${versus.draws}平${versus.losses}负 · ${versus.points}分` }),
        el('td', {
          className: `num-cell gd-cell ${versus.goalDifference > 0 ? 'gd-positive' : versus.goalDifference < 0 ? 'gd-negative' : 'gd-zero'}`,
          text: versus.played === 0 ? '—' : `${versus.goalDifference > 0 ? '+' : ''}${versus.goalDifference}`,
        }),
        el('td', { className: 'tie-edge-cell', text: edge(teams[i], teams[j], versus) }),
      ]));
    }
  }

  return el('div', { className: 'tie-mini' }, [
    el('div', { className: 'tie-mini-title' }, [
      el('span', { text: `同分球队两两比较 · ${group.points} 分 · ${teams.length} 队` }),
      el('span', { className: 'tie-mini-hint muted', text: '先比相互积分，再看相互净胜球；未交手退回净胜球' }),
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'standings-table tie-pair-table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { className: 'team-th', text: '球队' }),
            el('th', { className: 'tie-vs', text: '' }),
            el('th', { className: 'team-th', text: '对手' }),
            el('th', { text: '交手' }),
            el('th', { text: '战绩' }),
            el('th', { text: '净胜' }),
            el('th', { text: '比较' }),
          ]),
        ]),
        el('tbody', {}, rows),
      ]),
    ]),
  ]);
}

// 单张榜（总 / 主 / 客 / 近十场）的表格：自带排序状态与同分展开状态。
function createStandingsTable(rankedTeams, tieGroups, ctx) {
  const hasGames = rankedTeams.some((team) => team.played > 0);
  const sort = { key: 'points', dir: 'desc' };
  const headerRefs = new Map();
  const expandedTies = new Set();
  const tbody = el('tbody', {}, []);

  // 每支同分队指向它所属的集团，方便在行里挂「同分」开关、并挑一处渲染展开内容。
  const groupByTeam = new Map();
  for (const group of tieGroups) {
    const key = `${group.points}#${group.teams.join('|')}`;
    for (const team of group.teams) {
      groupByTeam.set(team, { ...group, key });
    }
  }

  // 默认按积分：直接沿用官方排名（含相互战绩等细则）；其余维度按数值排序，同值退回官方排名。
  function sortedTeams() {
    if (sort.key === 'points' && sort.dir === 'desc') {
      return rankedTeams;
    }
    const factor = sort.dir === 'asc' ? 1 : -1;
    return rankedTeams.slice().sort((left, right) => {
      const diff = (Number(left[sort.key]) - Number(right[sort.key])) * factor;
      return diff || left.rank - right.rank;
    });
  }

  function tieToggle(team) {
    const group = groupByTeam.get(team.team);
    if (!group) {
      return null;
    }
    const open = expandedTies.has(group.key);
    return el('button', {
      className: `tie-toggle${open ? ' is-open' : ''}`,
      type: 'button',
      title: `展开这 ${group.teams.length} 支同分球队的两两比较`,
      onClick: () => {
        if (open) expandedTies.delete(group.key);
        else expandedTies.add(group.key);
        paint(false);
      },
    }, [
      el('span', { text: '同分' }),
      el('span', { className: 'tie-caret', text: '▾' }),
    ]);
  }

  function buildRow(team, animate) {
    const isLeader = team.rank === 1 && hasGames;
    const zoneClass = team.rank <= 3 && hasGames ? `rank-top rank-top-${team.rank}` : '';
    const toggle = tieToggle(team);
    return el('tr', { className: `${teamRowClass(team.team)} ${zoneClass}`.trim() }, [
      rankCell(team),
      el('td', { className: 'team-col' }, [
        ctx.onTeamClick
          ? el('button', {
              className: 'team-link',
              type: 'button',
              title: '点击查看队内数据、近期状态与未来赛程',
              onClick: () => ctx.onTeamClick(team.team),
            }, [teamCell(team.team)])
          : teamCell(team.team),
        ctx.ownerByTeam[team.team]
          ? el('span', { className: 'owner-tag', text: ctx.ownerByTeam[team.team], title: `归属：${ctx.ownerByTeam[team.team]}` })
          : null,
      ]),
      formStrip(ctx.formByTeam.get(team.team)),
      numberCell(team.played, 'muted-cell', animate),
      numberCell(team.wins, '', animate),
      numberCell(team.draws, '', animate),
      numberCell(team.losses, '', animate),
      numberCell(team.goalsFor, 'goals-for', animate),
      numberCell(team.goalsAgainst, 'goals-against', animate),
      signedCell(team.goalDifference, animate),
      pointsCell(team.points, isLeader, animate),
      el('td', { className: 'num-cell fairplay-cell muted', text: String(team.fairPlayPoints) }),
      el('td', { className: 'note-cell' }, [
        toggle,
        team.needsPlayoff
          ? el('span', { className: 'badge badge-warn', text: '需附加赛' })
          : toggle
            ? null
            : el('span', { className: 'muted', text: '—' }),
      ]),
    ]);
  }

  function paint(animate) {
    const rows = sortedTeams();
    // 一个同分集团只在它最后一行之后展开一次。
    const lastIndexOfGroup = new Map();
    rows.forEach((team, index) => {
      const group = groupByTeam.get(team.team);
      if (group) lastIndexOfGroup.set(group.key, index);
    });

    const nodes = [];
    rows.forEach((team, index) => {
      nodes.push(buildRow(team, animate));
      const group = groupByTeam.get(team.team);
      if (group && lastIndexOfGroup.get(group.key) === index && expandedTies.has(group.key)) {
        nodes.push(el('tr', { className: 'tie-detail-row' }, [
          el('td', { className: 'tie-detail-cell', colSpan: 13 }, [tiePairs(group)]),
        ]));
      }
    });
    tbody.replaceChildren(...nodes);

    for (const [key, entry] of headerRefs) {
      const active = key === sort.key;
      entry.th.className = `${entry.className} sortable-th${active ? ' sortable-active' : ''}`.trim();
      entry.caret.textContent = active ? CARET[sort.dir] : CARET.none;
    }
  }

  function onSort(key) {
    const column = SORT_BY_KEY.get(key);
    if (sort.key === key) {
      sort.dir = sort.dir === 'desc' ? 'asc' : 'desc';
    } else {
      sort.key = key;
      sort.dir = column.defaultDir;
    }
    paint(false);
  }

  function sortableHeader(column) {
    const caret = el('span', { className: 'sort-caret', text: CARET.none });
    const th = el('th', { className: `${column.className ?? ''} sortable-th`.trim() }, [
      el('button', {
        className: 'sort-button',
        type: 'button',
        title: `按${column.label}排序（再次点击切换升/降序）`,
        onClick: () => onSort(column.key),
      }, [el('span', { text: column.label }), caret]),
    ]);
    headerRefs.set(column.key, { th, caret, className: column.className ?? '' });
    return th;
  }

  const head = el('thead', {}, [
    el('tr', {}, [
      el('th', { className: 'col-rank', text: '排名' }),
      el('th', { className: 'team-th', text: '球队' }),
      el('th', { text: '近5场' }),
      el('th', { text: '场' }),
      sortableHeader(SORT_COLUMNS[1]),
      sortableHeader(SORT_COLUMNS[2]),
      sortableHeader(SORT_COLUMNS[3]),
      sortableHeader(SORT_COLUMNS[4]),
      sortableHeader(SORT_COLUMNS[5]),
      sortableHeader(SORT_COLUMNS[6]),
      sortableHeader(SORT_COLUMNS[0]),
      sortableHeader(SORT_COLUMNS[7]),
      el('th', { text: '备注' }),
    ]),
  ]);

  if (rankedTeams.length) {
    paint(true);
  }

  return el('div', { className: 'standings-board' }, [
    el('div', { className: 'standings-board-head' }, [
      el('span', { className: 'px-label standings-board-label', text: 'LEAGUE TABLE' }),
      el('span', { className: 'standings-board-meta', text: `${rankedTeams.length} TEAMS` }),
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'standings-table' }, [head, tbody]),
    ]),
  ]);
}

export function renderStandingsView(rankedTeams, onTeamClick, options = {}) {
  const formByTeam = options.formByTeam ?? new Map();
  const ownerByTeam = options.ownerByTeam ?? {};
  const ctx = { formByTeam, ownerByTeam, onTeamClick };

  // 默认只有总榜；main.js 会传入 tables，带上主/客/近十场等维度。
  const tables = options.tables ?? {
    overall: { label: '总积分榜', ranked: rankedTeams, tieGroups: options.tieGroups ?? [] },
  };
  const modes = Object.keys(tables).filter((key) => tables[key]);
  let active = options.defaultMode && tables[options.defaultMode] ? options.defaultMode : modes[0];

  const bodyHost = el('div', { className: 'standings-host' }, []);

  if (rankedTeams.length === 0) {
    return el('div', { className: 'panel standings-panel' }, [
      el('div', { className: 'panel-head standings-head' }, [el('h2', { text: '球队榜' })]),
      pixelEmpty('chart', '还没有球队数据', '开赛并录入比分后，这里会展示积分榜'),
    ]);
  }

  const modeButtons = new Map();

  function switchMode(mode) {
    if (mode === active) {
      return;
    }
    active = mode;
    for (const [key, button] of modeButtons) {
      button.className = key === active ? 'segment standings-tab is-active' : 'segment standings-tab';
      button.setAttribute('aria-selected', key === active ? 'true' : 'false');
    }
    bodyHost.replaceChildren(createStandingsTable(tables[mode].ranked ?? [], tables[mode].tieGroups ?? [], ctx));
  }

  const tabs = modes.length > 1
    ? el('div', { className: 'segmented-control standings-modes', role: 'tablist', 'aria-label': '积分榜维度切换' }, modes.map((mode) => {
        const button = el('button', {
          className: mode === active ? 'segment standings-tab is-active' : 'segment standings-tab',
          type: 'button',
          role: 'tab',
          'aria-selected': mode === active ? 'true' : 'false',
          text: tables[mode].label,
          onClick: () => switchMode(mode),
        });
        modeButtons.set(mode, button);
        return button;
      }))
    : null;

  bodyHost.append(createStandingsTable(tables[active].ranked ?? [], tables[active].tieGroups ?? [], ctx));

  return el('div', { className: 'panel standings-panel' }, [
    el('div', { className: 'panel-head standings-head' }, [
      el('h2', { text: '球队榜' }),
      tabs,
    ]),
    bodyHost,
  ]);
}
