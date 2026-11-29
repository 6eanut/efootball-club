import { el, emptyState, formatScore, teamWithOwner } from '../ui.js';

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
      return el('tr', {
        className: match.isPlayed ? 'schedule-row is-played' : 'schedule-row',
        onClick: openRow,
      }, [
        el('td', { text: String(match.matchNumber) }),
        el('td', {}, [teamWithOwner(match.homeTeam, ownerByTeam[match.homeTeam])]),
        el('td', {}, [teamWithOwner(match.awayTeam, ownerByTeam[match.awayTeam])]),
        el('td', { className: match.isPlayed ? 'schedule-score' : 'muted', text: formatScore(match) }),
        el('td', { text: match.isPlayed ? '已完成' : '未进行' }),
        el('td', {}, [
          el('button', {
            className: 'button small',
            type: 'button',
            text: match.isPlayed && onView ? '战报' : match.isPlayed ? '修改' : '录入',
            onClick: (event) => {
              event?.stopPropagation?.();
              if (match.isPlayed && onView) onView(match);
              else onEdit(match);
            },
          }),
        ]),
      ]);
    })),
  ]);
}

export function renderScheduleView(matches, onEdit, ownerByTeam = {}, onView = null) {
  // 即将进行的那一轮：第一场还没打的比赛所在的轮次。
  const nextRound = (matches.find((match) => !match.isPlayed) ?? {}).round;

  return el('div', { className: 'panel' }, [
    el('h2', { text: '总赛程' }),
    matches.length
      ? el('div', { className: 'schedule-rounds' }, groupByRound(matches).map(({ round, matches: roundMatches }) => {
          // 已全部打完的轮次默认收起，点进赛程第一眼就是即将进行的下一轮。
          const finished = roundMatches.every((match) => match.isPlayed);
          const classes = ['round-group'];
          if (round === nextRound) classes.push('is-next');
          return el('details', { className: classes.join(' '), open: finished ? null : true }, [
            el('summary', {}, [
              el('span', { className: 'round-title', text: `第 ${round} 轮` }),
              el('span', { className: 'round-count', text: `${roundMatches.length} 场` }),
            ]),
            el('div', { className: 'table-wrap' }, [renderRoundTable(roundMatches, onEdit, ownerByTeam, onView)]),
          ]);
        }))
      : emptyState('📅', '还没有赛程', '在赛前配置里生成赛程后会显示在这里'),
  ]);
}
