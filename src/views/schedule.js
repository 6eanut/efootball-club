import { el, formatScore, teamWithOwner } from '../ui.js';
import { pixelIcon } from '../pixel.js';

function groupByRound(matches) {
  const groups = [];
  const byRound = new Map();
  for (const match of matches) {
    let list = byRound.get(match.round);
    if (!list) {
      list = [];
      byRound.set(match.round, list);
      groups.push({ round: match.round, matches: list });
    }
    list.push(match);
  }
  return groups;
}

function matchStatus(isPlayed) {
  return el('span', {
    className: isPlayed ? 'match-status is-done' : 'match-status is-pending',
  }, [
    pixelIcon(isPlayed ? 'check' : 'clock', { size: 12 }),
    el('span', { text: isPlayed ? '已完成' : '未进行' }),
  ]);
}

function renderRoundTable(matches, onEdit, ownerByTeam, onView) {
  return el('table', {}, [
    el('thead', {}, [
      el('tr', {}, [
        el('th', { text: '场次' }),
        el('th', { text: '主队' }),
        el('th', { text: '客队' }),
        el('th', { text: '比分' }),
        el('th', { text: '状态' }),
        el('th', { text: '操作' }),
      ]),
    ]),
    el('tbody', {}, matches.map((match) => {
      // 已赛的比赛整行都能点进战报；未赛的整行点进录入。
      const openRow = () => (match.isPlayed && onView ? onView(match) : onEdit(match));
      const buttonLabel = match.isPlayed && onView ? '战报' : match.isPlayed ? '修改' : '录入';
      const buttonIcon = match.isPlayed && onView ? 'book' : 'edit';
      return el('tr', {
        className: match.isPlayed ? 'schedule-row is-played' : 'schedule-row is-pending',
        onClick: openRow,
      }, [
        el('td', { className: 'match-no px-en', text: String(match.matchNumber) }),
        el('td', {}, [teamWithOwner(match.homeTeam, ownerByTeam[match.homeTeam])]),
        el('td', {}, [teamWithOwner(match.awayTeam, ownerByTeam[match.awayTeam])]),
        el('td', { className: match.isPlayed ? 'schedule-score px-en' : 'muted', text: formatScore(match) }),
        el('td', { className: 'schedule-status-cell' }, [matchStatus(match.isPlayed)]),
        el('td', { className: 'schedule-action-cell' }, [
          el('button', {
            className: match.isPlayed ? 'button small ghost schedule-action' : 'button small primary schedule-action',
            type: 'button',
            onClick: (event) => {
              event?.stopPropagation?.();
              if (match.isPlayed && onView) onView(match);
              else onEdit(match);
            },
          }, [
            el('span', { className: 'schedule-action-icon' }, [pixelIcon(buttonIcon, { size: 12 })]),
            el('span', { text: buttonLabel }),
          ]),
        ]),
      ]);
    })),
  ]);
}

function emptyScheduleState() {
  return el('div', { className: 'empty-state' }, [
    el('div', { className: 'empty-state-icon' }, [pixelIcon('calendar', { size: 34 })]),
    el('div', { className: 'empty-state-title', text: '还没有赛程' }),
    el('div', { className: 'empty-state-hint', text: '在赛前配置里生成赛程后会显示在这里' }),
  ]);
}

export function renderScheduleView(matches, onEdit, ownerByTeam = {}, onView = null) {
  // 即将进行的那一轮：第一场还没打的比赛所在的轮次。
  const nextRound = (matches.find((match) => !match.isPlayed) ?? {}).round;

  return el('div', { className: 'panel schedule-panel' }, [
    el('h2', { text: '总赛程' }),
    matches.length
      ? el('div', { className: 'schedule-rounds' }, groupByRound(matches).map(({ round, matches: roundMatches }) => {
          // 已全部打完的轮次默认收起，点进赛程第一眼就是即将进行的下一轮。
          const finished = roundMatches.every((match) => match.isPlayed);
          const classes = ['round-group'];
          if (round === nextRound) classes.push('is-next');
          return el('details', { className: classes.join(' '), open: finished ? null : true }, [
            el('summary', {}, [
              el('span', { className: 'round-index px-en', text: `ROUND ${String(round).padStart(2, '0')}` }),
              el('span', { className: 'round-title', text: `第 ${round} 轮` }),
              el('span', { className: 'round-count', text: `${roundMatches.length} 场` }),
              round === nextRound ? el('span', { className: 'round-next px-label', text: 'NEXT UP' }) : null,
            ]),
            el('div', { className: 'table-wrap' }, [renderRoundTable(roundMatches, onEdit, ownerByTeam, onView)]),
          ]);
        }))
      : emptyScheduleState(),
  ]);
}
