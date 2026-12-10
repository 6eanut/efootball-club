import { el, teamBadge } from '../ui.js';
import { pixelIcon } from '../pixel.js';

// 战报：只读的一场已结算比赛回顾。比分与进球/助攻/牌务/全场最佳都在这里，
// 点赛程、点近期战绩、点历史交锋都能调出来，方便回忆某一场具体发生了什么。

function ownerTag(owner) {
  return owner ? el('span', { className: 'owner-tag', text: owner, title: `归属：${owner}` }) : null;
}

function sideTeam(team, role, owner) {
  return el('div', { className: 'report-side' }, [
    el('span', { className: 'report-venue', text: role }),
    el('span', { className: 'report-team' }, [teamBadge(team), el('span', { className: 'report-team-name', text: team })]),
    ownerTag(owner),
  ]);
}

function scoreEntry(item, kind) {
  return el('span', { className: `report-event is-${kind}` }, [
    el('span', { className: 'report-event-name', text: item.name }),
    item.count > 1 ? el('span', { className: 'report-event-count', text: `×${item.count}` }) : null,
  ]);
}

function cardEntry(item) {
  const parts = [];
  if (item.yellow > 0) parts.push(`黄 ${item.yellow}`);
  if (item.red > 0) parts.push(`红 ${item.red}`);
  const kind = item.red > 0 ? 'red-card' : 'yellow-card';
  return el('span', { className: `report-event is-card is-${kind}` }, [
    el('span', { className: 'report-event-name', text: item.name }),
    el('span', { className: 'report-event-count', text: parts.join(' · ') }),
  ]);
}

function eventPanel(title, icon, items, render, kind) {
  const list = Array.isArray(items) ? items.filter((item) => item && (item.name || item.count || item.yellow || item.red)) : [];
  return el('div', { className: `report-panel is-${kind}` }, [
    el('div', { className: 'report-panel-head' }, [
      icon ? el('span', { className: 'report-panel-icon' }, [pixelIcon(icon, { size: 13 })]) : null,
      el('span', { text: title }),
    ]),
    list.length
      ? el('div', { className: 'report-events' }, list.map(render))
      : el('span', { className: 'report-empty muted', text: '未记录' }),
  ]);
}

function teamPanels(side, match) {
  const scorers = match[`${side}Scorers`];
  const assists = match[`${side}Assists`];
  const cards = match[`${side}PlayerCards`];
  return el('div', { className: 'report-team-col' }, [
    el('div', { className: 'report-team-col-head' }, [teamBadge(match[`${side}Team`]), el('span', { text: match[`${side}Team`] })]),
    eventPanel('进球', 'ball', scorers, (item) => scoreEntry(item, 'goal'), 'goal'),
    eventPanel('助攻', 'boot', assists, (item) => scoreEntry(item, 'assist'), 'assist'),
    eventPanel('红黄牌', 'card', cards, cardEntry, 'card'),
  ]);
}

function mvpCard(match) {
  const mvp = match?.mvp;
  if (!mvp || !mvp.name) {
    return el('div', { className: 'report-mvp is-empty' }, [
      el('span', { className: 'report-mvp-kicker' }, [
        el('span', { className: 'report-mvp-icon' }, [pixelIcon('trophy', { size: 13 })]),
        el('span', { text: '全场最佳' }),
      ]),
      el('span', { className: 'report-mvp-empty muted', text: '本场没有记录全场最佳' }),
    ]);
  }
  return el('div', { className: 'report-mvp' }, [
    el('span', { className: 'report-mvp-kicker' }, [
      el('span', { className: 'report-mvp-icon' }, [pixelIcon('trophy', { size: 13 })]),
      el('span', { text: '全场最佳' }),
    ]),
    el('span', { className: 'report-mvp-name' }, [
      teamBadge(mvp.team),
      el('span', { text: mvp.name }),
    ]),
    Number.isFinite(Number(mvp.score)) && Number(mvp.score) > 0
      ? el('span', { className: 'report-mvp-score', text: `评分 ${mvp.score}` })
      : null,
  ]);
}

function resultLine(match) {
  const home = Number(match.homeGoals ?? 0);
  const away = Number(match.awayGoals ?? 0);
  if (home === away) return '双方战平';
  const winner = home > away ? match.homeTeam : match.awayTeam;
  return `${winner} 取胜`;
}

export function renderMatchReportView(match, { ownerByTeam = {}, onEdit = null } = {}) {
  if (!match) {
    return el('div', { className: 'panel' }, [el('p', { className: 'muted', text: '找不到这场比赛' })]);
  }

  const head = el('div', { className: 'report-head' }, [
    el('div', { className: 'report-head-meta' }, [
      el('span', { className: 'report-kicker', text: `第 ${match.round} 轮 · 第 ${match.matchNumber} 场` }),
      el('span', { className: match.isPlayed ? 'report-status is-final' : 'report-status is-pending', text: match.isPlayed ? '战报' : '未进行' }),
    ]),
    onEdit
      ? el('button', { className: 'button ghost small', type: 'button', text: '修改这场', onClick: (event) => { event?.stopPropagation?.(); onEdit(match); } })
      : null,
  ]);

  if (!match.isPlayed) {
    return el('div', { className: 'match-report' }, [
      head,
      el('div', { className: 'report-scoreboard' }, [
        sideTeam(match.homeTeam, '主', ownerByTeam[match.homeTeam]),
        el('span', { className: 'report-score is-pending', text: 'VS' }),
        sideTeam(match.awayTeam, '客', ownerByTeam[match.awayTeam]),
      ]),
      el('p', { className: 'muted report-note', text: '这场比赛还没有录入比分。' }),
    ]);
  }

  return el('div', { className: 'match-report' }, [
    head,
    el('div', { className: 'report-scoreboard' }, [
      sideTeam(match.homeTeam, '主', ownerByTeam[match.homeTeam]),
      el('span', { className: 'report-score' }, [
        el('span', { className: 'report-score-num px-en', text: String(match.homeGoals) }),
        el('span', { className: 'report-score-sep', text: ':' }),
        el('span', { className: 'report-score-num px-en', text: String(match.awayGoals) }),
      ]),
      sideTeam(match.awayTeam, '客', ownerByTeam[match.awayTeam]),
    ]),
    el('p', { className: 'report-result', text: resultLine(match) }),
    el('div', { className: 'report-team-grid' }, [
      teamPanels('home', match),
      teamPanels('away', match),
    ]),
    mvpCard(match),
  ]);
}
