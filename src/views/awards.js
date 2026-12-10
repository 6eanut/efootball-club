import { el, emptyState, teamBadge } from '../ui.js';
import { animateNumber } from '../animate.js';
import { renderRankChart } from '../chart.js';
import { pixelIcon } from '../pixel.js';

const PODIUM_MEDALS = ['🥇', '🥈', '🥉'];
const PODIUM_ICONS = ['trophy', 'medal', 'medal'];
const PODIUM_CLASS = ['gold', 'silver', 'bronze'];
// 领奖台站位：亚军居左、冠军居中（最高一台）、季军居右。
const PODIUM_ORDER = [1, 0, 2];

function renderPrizeValue(value) {
  return `${value} 元`;
}

// Emoji 只作为无障碍语义保留在 sr-only 里，画面上看到的是像素图标。
function srOnly(emoji) {
  return el('span', { className: 'sr-only', text: emoji });
}

// 空状态也要换成像素图标：emptyState 只接受文字图标，所以图标单独补进去。
function emptyAwardState(iconName, title, hint) {
  const node = emptyState('', title, hint);
  node.querySelector('.empty-state-icon')?.append(pixelIcon(iconName, { size: 34 }));
  return node;
}

function awardPanelTitle(iconName, title) {
  return el('h2', { className: 'award-panel-title' }, [
    el('span', { className: 'award-panel-icon' }, [pixelIcon(iconName, { size: 18 })]),
    el('span', { text: title }),
  ]);
}

// 一行赛季战绩：胜平负、进失球、净胜球与积分。
function seasonLine(row) {
  if (!row) return '';
  const gd = Number.isFinite(row.goalDifference)
    ? `${row.goalDifference > 0 ? '+' : ''}${row.goalDifference}`
    : '0';
  return `${row.wins ?? 0} 胜 ${row.draws ?? 0} 平 ${row.losses ?? 0} 负 · 进 ${row.goalsFor ?? 0} 丢 ${row.goalsAgainst ?? 0} · 净 ${gd} · ${row.points ?? 0} 分`;
}

// 队内最佳射手：进球优先，进球相同看助攻。
function teamTopScorer(players, team) {
  return players
    .filter((player) => player.team === team && (player.goals ?? 0) > 0)
    .sort((left, right) =>
      (right.goals ?? 0) - (left.goals ?? 0) ||
      (right.assists ?? 0) - (left.assists ?? 0) ||
      left.name.localeCompare(right.name, 'zh-Hans-CN')
    )[0] ?? null;
}

function renderPodiumCard(item, slot) {
  return el('div', { className: `award-card podium-card ${PODIUM_CLASS[slot] ?? ''}` }, [
    el('div', { className: 'award-card-head' }, [
      el('span', { className: 'award-podium-medal', 'aria-hidden': 'true' }, [
        pixelIcon(PODIUM_ICONS[slot] ?? 'medal', { size: slot === 0 ? 38 : 32 }),
      ]),
      srOnly(PODIUM_MEDALS[slot] ?? ''),
      el('span', { className: 'badge award-rank-badge', text: `第 ${item.rank} 名` }),
    ]),
    teamBadge(item.team),
    el('h3', { text: item.team }),
    el('div', {
      className: 'award-amount',
      text: renderPrizeValue(item.prize),
      onAfterRender: (node) => animateNumber(node, 0, item.prize, {
        duration: 600,
        formatter: (value) => `${Math.round(value)} 元`,
      }),
    }),
    item.needsPlayoff ? el('p', { className: 'muted', text: '待附加赛，暂不结算奖金' }) : null,
  ]);
}

function renderPodium(podium) {
  if (!podium.length) {
    return el('div', { className: 'award-grid' }, [
      emptyAwardState('trophy', '暂无前三名数据', '赛季结束后这里会展示前三名与奖金'),
    ]);
  }
  return el('div', { className: 'podium' }, PODIUM_ORDER.map((slot) => (
    podium[slot]
      ? renderPodiumCard(podium[slot], slot)
      : el('div', { className: 'podium-slot' })
  )));
}

// 冠军横幅：把冠军单独抬出来做仪式感焦点，并带上赛季战绩与队内最佳射手。
function renderChampionBanner(champion, championRow, players) {
  if (!champion || champion.needsPlayoff) {
    return null;
  }
  const topScorer = teamTopScorer(players, champion.team);
  return el('section', { className: 'awards-hero' }, [
    el('span', { className: 'awards-hero-trophy' }, [
      pixelIcon('trophy', { size: 72 }),
      srOnly('🏆'),
    ]),
    el('div', { className: 'awards-hero-main' }, [
      el('span', { className: 'awards-hero-kicker', text: '赛季冠军' }),
      el('span', { className: 'awards-hero-team' }, [
        teamBadge(champion.team),
        el('span', { className: 'awards-hero-name', text: champion.team }),
      ]),
      championRow ? el('span', { className: 'awards-hero-line', text: seasonLine(championRow) }) : null,
      topScorer
        ? el('span', { className: 'awards-hero-scorer' }, [
            el('span', { className: 'awards-hero-scorer-icon', 'aria-hidden': 'true' }, [
              pixelIcon('boot', { size: 14 }),
            ]),
            el('span', { className: 'awards-hero-scorer-label', text: '队内最佳射手' }),
            el('span', { className: 'awards-hero-scorer-name', text: `${topScorer.name} · ${topScorer.goals} 球` }),
          ])
        : null,
    ]),
    el('span', { className: 'awards-hero-medal', 'aria-hidden': 'true' }, [
      pixelIcon('medal', { size: 46 }),
      srOnly('🥇'),
    ]),
  ]);
}

// 冠军整季排名走向：折叠在冠军横幅下方，需要时展开。
function renderChampionJourney(champion, championProgression, totalTeams) {
  if (!champion || champion.needsPlayoff || championProgression.length === 0) {
    return null;
  }
  return el('details', { className: 'award-expand champion-journey' }, [
    el('summary', {}, [
      el('span', { className: 'award-expand-icon', 'aria-hidden': 'true' }, [pixelIcon('chart', { size: 14 })]),
      el('span', { className: 'award-expand-title', text: '冠军的赛季排名走向' }),
      el('span', { className: 'tie-caret', text: '▾' }),
    ]),
    el('div', { className: 'award-expand-body' }, [
      renderRankChart(championProgression, { totalTeams }),
    ]),
  ]);
}

// 亚军 / 季军：折叠卡片，展开后是整季战绩、与榜首的差距和队内最佳射手。
function renderRunnerCard(row, slot, championPoints, secondPoints, players) {
  if (!row) {
    return el('div', { className: 'podium-slot' });
  }
  const topScorer = teamTopScorer(players, row.team);
  const gap = championPoints - (row.points ?? 0);
  let blurb;
  if (slot === 1) {
    blurb = gap <= 0 ? '与冠军同分，最终名次由赛季细则分出。' : `落后冠军 ${gap} 分，全季稳住了第二的位置。`;
  } else {
    const toSecond = secondPoints - (row.points ?? 0);
    blurb = `以 ${row.points ?? 0} 分结束赛季，落后亚军 ${Math.max(0, toSecond)} 分，拿到季军。`;
  }
  return el('details', { className: `award-expand runner-card ${PODIUM_CLASS[slot] ?? ''}` }, [
    el('summary', {}, [
      el('span', { className: 'runner-medal', 'aria-hidden': 'true' }, [
        pixelIcon('medal', { size: 20 }),
      ]),
      srOnly(PODIUM_MEDALS[slot] ?? ''),
      el('span', { className: 'runner-team-name', text: row.team }),
      el('span', { className: 'runner-rank-tag', text: slot === 1 ? '亚军' : '季军' }),
      el('span', { className: 'runner-points', text: `${row.points ?? 0} 分` }),
      el('span', { className: 'tie-caret', text: '▾' }),
    ]),
    el('div', { className: 'award-expand-body' }, [
      el('p', { className: 'runner-line', text: seasonLine(row) }),
      el('p', { className: 'runner-blurb', text: blurb }),
      topScorer
        ? el('p', { className: 'runner-scorer' }, [
            el('span', { className: 'muted', text: '队内最佳射手：' }),
            el('span', { text: `${topScorer.name} ${topScorer.goals} 球` }),
          ])
        : null,
    ]),
  ]);
}

function renderWinners(icon, title, award, emptyText, label) {
  const prizeLabel = award.winners.length > 1 ? `${label} ${renderPrizeValue(award.prize)} / 人` : `奖金 ${renderPrizeValue(award.prize)}`;

  return el('div', { className: 'panel award-panel' }, [
    awardPanelTitle(icon, title),
    award.winners.length
      ? el('div', { className: 'award-winners' }, [
          el('div', { className: 'award-prize-chip' }, [
            el('span', { className: 'award-prize-icon', 'aria-hidden': 'true' }, [pixelIcon('coin', { size: 13 })]),
            el('span', { text: prizeLabel }),
          ]),
          ...award.winners.map((winner, index) =>
            el('div', { className: 'row-card award-winner' }, [
              el('span', { className: 'award-winner-index px-en', text: String(index + 1) }),
              el('div', { className: 'award-winner-main' }, [
                el('div', { className: 'award-winner-name', text: winner.name }),
                el('div', { className: 'muted', text: `${winner.team} · ${winner.goals} 球 / ${winner.assists} 助` }),
              ]),
            ])
          ),
        ])
      : el('p', { className: 'muted award-empty-note', text: emptyText }),
  ]);
}

// 金球奖：赛季结束自动授予 MVP 次数最多的球员，不需要再手动评选。
function renderGoldenBall(award, players) {
  const stats = award.name
    ? players.find((player) => player.name === award.name && player.team === award.team) ?? null
    : null;
  const average = stats && stats.mvpCount > 0
    ? (Number(stats.mvpScoreTotal ?? 0) / stats.mvpCount).toFixed(2)
    : null;
  const detailParts = [];
  if (stats) {
    detailParts.push(stats.team);
    detailParts.push(`${stats.mvpCount} 次全场最佳`);
    if (average) detailParts.push(`平均 ${average} 分`);
  } else if (award.team) {
    detailParts.push(award.team);
  }

  return el('div', { className: 'panel award-panel award-golden' }, [
    awardPanelTitle('star', '金球奖'),
    el('div', { className: 'award-winners' }, [
      el('div', { className: 'award-prize-chip' }, [
        el('span', { className: 'award-prize-icon', 'aria-hidden': 'true' }, [pixelIcon('coin', { size: 13 })]),
        el('span', { text: `奖金 ${renderPrizeValue(award.prize)}` }),
      ]),
      award.name
        ? el('div', { className: 'row-card award-winner' }, [
            el('span', { className: 'award-winner-index award-winner-index-star', 'aria-hidden': 'true' }, [
              pixelIcon('star', { size: 16 }),
            ]),
            el('div', { className: 'award-winner-main' }, [
              el('div', { className: 'award-winner-name', text: award.name }),
              el('div', { className: 'muted', text: detailParts.join(' · ') }),
            ]),
          ])
        : el('p', { className: 'muted', text: '本赛季没有全场最佳记录，暂无金球奖人选' }),
    ]),
  ]);
}

export function renderAwardsView({ seasonFinished, summary, players = [], rankedTeams = [], championProgression = [], totalTeams = 0 }) {
  if (!seasonFinished) {
    return el('div', { className: 'panel awards-locked' }, [
      el('h2', { text: '赛季颁奖' }),
      emptyAwardState('trophy', '赛季还未结束', '完成所有比赛后，这里会展示奖金与获奖名单'),
    ]);
  }

  const champion = summary.podium[0] ?? null;
  const championRow = champion ? rankedTeams.find((row) => row.team === champion.team) ?? null : null;
  const championPoints = championRow?.points ?? 0;
  const secondPoints = rankedTeams.find((row) => row.rank === 2)?.points ?? 0;

  // 亚军 / 季军要用积分榜行（有胜平负、进失球、积分），不能直接拿领奖台对象——
  // 领奖台对象只有名次和奖金，拿它去拼战绩会算出「0 胜 0 平 0 负」这种胡话。
  const runnerRows = [2, 3]
    .map((rank) => rankedTeams.find((row) => row.rank === rank) ?? null)
    .filter(Boolean);

  return el('div', { className: 'awards-stage' }, [
    renderChampionBanner(champion, championRow, players),
    renderChampionJourney(champion, championProgression, totalTeams),
    el('div', { className: 'panel award-panel award-podium-panel' }, [
      awardPanelTitle('trophy', '前三名奖金'),
      renderPodium(summary.podium),
    ]),
    runnerRows.length
      ? el('div', { className: 'panel award-panel' }, [
          awardPanelTitle('medal', '亚军与季军'),
          el('div', { className: 'runner-grid' }, [
            renderRunnerCard(runnerRows[0], 1, championPoints, secondPoints, players),
            renderRunnerCard(runnerRows[1], 2, championPoints, secondPoints, players),
          ]),
        ])
      : null,
    el('div', { className: 'award-columns' }, [
      renderWinners('boot', '射手王', summary.topScorer, '暂无射手王数据', '并列射手王奖金'),
      renderWinners('net', '助攻王', summary.topAssist, '暂无助攻王数据', '并列助攻王奖金'),
      renderGoldenBall(summary.fmvp, players),
    ]),
  ]);
}
