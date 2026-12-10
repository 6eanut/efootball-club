import { el, teamCell } from '../ui.js';
import { teamRowClass } from '../teams.js';
import { pixelIcon } from '../pixel.js';

const RESULT_CLASS = { 胜: 'success', 负: 'error', 平: 'warning' };

function heroStat(value, label, extra = '') {
  return el('div', { className: `hero-stat ${extra}`.trim() }, [
    el('span', { className: 'stat-value px-en', text: String(value) }),
    el('span', { className: 'stat-label', text: label }),
  ]);
}

function metaChip(label, value) {
  return el('span', { className: 'hero-meta-chip' }, [
    el('span', { className: 'hero-meta-label', text: label }),
    el('span', { className: 'hero-meta-value px-en', text: String(value) }),
  ]);
}

// 球员页顶栏：一张干净的个人档案卡，只把四个核心数字放大，其余放在一行小信息里。
function playerHero(detail) {
  const appearances = detail.appearances ?? detail.matches.length;
  const suspensions = detail.suspensions ?? 0;
  const involvements = detail.goalInvolvements ?? detail.goals + detail.assists;
  const average = detail.mvpCount > 0 ? detail.averageScore.toFixed(2) : '—';

  return el('div', { className: 'panel player-hero player-file-card' }, [
    el('div', { className: 'player-hero-top' }, [
      el('div', { className: 'player-hero-id' }, [
        el('h2', {}, [
          el('span', { className: 'player-hero-jersey', 'aria-hidden': 'true' }, [pixelIcon('jersey', { size: 18 })]),
          el('span', { text: detail.name }),
        ]),
        el('div', { className: 'player-hero-team' }, [teamCell(detail.team)]),
      ]),
      el('div', { className: 'player-hero-stats' }, [
        heroStat(appearances, '出场', 'is-apps'),
        heroStat(detail.goals, '进球', 'is-goals'),
        heroStat(detail.assists, '助攻', 'is-assists'),
        heroStat(detail.mvpCount, 'MVP 场次', 'is-mvp'),
      ]),
    ]),
    el('div', { className: 'player-hero-meta' }, [
      metaChip('参与进球', involvements),
      metaChip('MVP 平均分', average),
      metaChip('黄牌', detail.yellowCards ?? 0),
      metaChip('红牌', detail.redCards ?? 0),
      metaChip('停赛', suspensions),
      metaChip('待停赛', detail.pendingSuspension ?? 0),
    ]),
  ]);
}

function matchRow(line) {
  const className = [teamRowClass(line.opponent), line.contributed ? '' : 'row-idle', line.suspended ? 'row-suspended' : ''].filter(Boolean).join(' ');
  return el('tr', { className }, [
    el('td', { className: 'num-cell', text: String(line.matchNumber) }),
    el('td', { className: 'muted', text: `第 ${line.round} 轮` }),
    el('td', { className: 'opp-cell' }, [
      el('span', { className: 'venue-tag', text: line.isHome ? '主' : '客' }),
      teamCell(line.opponent),
    ]),
    el('td', {}, [
      line.suspended
        ? el('span', { className: 'suspension-pill', text: `停赛（球队 ${line.forGoals}:${line.againstGoals}）` })
        : el('span', { className: `result-pill ${RESULT_CLASS[line.result] ?? ''}`, text: `${line.result} ${line.forGoals}:${line.againstGoals}` }),
    ]),
    el('td', { className: `num-cell ${line.goals > 0 ? 'stat-hot' : 'muted'}`, text: String(line.goals) }),
    el('td', { className: `num-cell ${line.assists > 0 ? 'stat-hot' : 'muted'}`, text: String(line.assists) }),
    el('td', { className: `num-cell ${line.yellowCards > 0 ? 'card-yellow' : 'muted'}`, text: line.yellowCards ? String(line.yellowCards) : '—' }),
    el('td', { className: `num-cell ${line.redCards > 0 ? 'card-red' : 'muted'}`, text: line.redCards ? String(line.redCards) : '—' }),
    el('td', { className: line.mvpScore == null ? 'muted' : 'mvp-score', text: line.mvpScore == null ? '—' : String(line.mvpScore) }),
  ]);
}

export function renderPlayerDetailView(detail) {
  return el('div', { className: 'player-detail' }, [
    playerHero(detail),
    el('div', { className: 'panel player-log-panel' }, [
      el('h3', { text: '赛季出场明细' }),
      detail.matches.length
        ? el('div', { className: 'table-wrap' }, [
            el('table', { className: 'match-log' }, [
              el('thead', {}, [
                el('tr', {}, [
                  el('th', { text: '场次' }),
                  el('th', { text: '轮次' }),
                  el('th', { text: '对手' }),
                  el('th', { text: '赛果' }),
                  el('th', { text: '进球' }),
                  el('th', { text: '助攻' }),
                  el('th', { text: '黄牌' }),
                  el('th', { text: '红牌' }),
                  el('th', { text: 'MVP 评分' }),
                ]),
              ]),
              el('tbody', {}, detail.matches.map(matchRow)),
            ]),
          ])
        : el('p', { className: 'muted', text: '该球员所在球队还没有已完成的比赛' }),
    ]),
  ]);
}
