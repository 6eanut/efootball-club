import { el, teamBadge, teamCell } from '../ui.js';
import { emojiIcon, pixelIcon } from '../pixel.js';

// 教练工作台：五个格子 = 新闻、下一场、赛程、球队榜、球员榜。
// 格子仍是 <button>，内部只用 span/img 行内元素，避免非法嵌套。
// 视觉上，新闻是横贯全屏的「联赛快报」，下一场是主舞台的对战卡。

const MORE_LABEL = '查看全部 →';

function tileHead(icon, title) {
  return el('span', { className: 'tile-head' }, [
    el('span', { className: 'tile-icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
    el('span', { className: 'tile-title', text: title }),
    el('span', { className: 'tile-more', text: MORE_LABEL }),
  ]);
}

function tile(key, icon, title, body, onOpen, extraClass = '') {
  const classes = ['tile', `tile-${key}`];
  if (extraClass) classes.push(extraClass);
  return el('button', {
    className: classes.join(' '),
    type: 'button',
    'aria-label': `展开${title}`,
    onClick: () => onOpen(key),
  }, [
    tileHead(icon, title),
    el('span', { className: 'tile-body' }, body),
  ]);
}

function tileTeam(team) {
  return el('span', { className: 'tile-team' }, [
    teamBadge(team),
    el('span', { className: 'tile-team-name', text: team }),
  ]);
}

function nextBody(match) {
  if (!match) {
    return [el('span', { className: 'muted', text: '所有比赛都已完成' })];
  }
  return [
    el('span', { className: 'next-kickoff px-label', text: `MATCHDAY · 第 ${match.round} 轮` }),
    el('span', { className: 'mini-versus next-versus' }, [
      tileTeam(match.homeTeam),
      el('span', { className: 'mini-vs', text: 'VS' }),
      tileTeam(match.awayTeam),
    ]),
    el('span', { className: 'next-venue-line' }, [
      el('span', { className: 'next-venue', text: '主场' }),
      el('span', { className: 'mini-meta', text: `第 ${match.matchNumber} 场 · 未进行` }),
      el('span', { className: 'next-venue is-away', text: '客场' }),
    ]),
    el('span', { className: 'next-cta', text: '进入比赛日 →' }),
  ];
}

function awardBody(rankedTeams) {
  const champion = rankedTeams[0];
  if (!champion) {
    return [el('span', { className: 'muted', text: '暂无球队数据' })];
  }
  return [
    el('span', { className: 'award-champ' }, [
      teamBadge(champion.team),
      el('span', { className: 'award-champ-name', text: champion.team }),
      el('span', { className: 'award-champ-tag', text: '冠军' }),
    ]),
    el('span', { className: 'mini-meta', text: '赛季已结束 · 点击查看颁奖设置' }),
  ];
}

function scheduleBody(matches) {
  const upcoming = matches.filter((match) => !match.isPlayed).slice(0, 3);
  if (!upcoming.length) {
    return [el('span', { className: 'muted', text: matches.length ? '赛程已全部完成' : '还没有赛程' })];
  }
  return upcoming.map((match) => el('span', { className: 'mini-fix' }, [
    el('span', { className: 'mini-fix-round', text: `R${match.round}` }),
    el('span', { className: 'mini-fix-side' }, [teamCell(match.homeTeam)]),
    el('span', { className: 'mini-fix-vs', text: 'vs' }),
    el('span', { className: 'mini-fix-side away' }, [teamCell(match.awayTeam)]),
  ]));
}

function standingsBody(rankedTeams) {
  const top = rankedTeams.slice(0, 5);
  if (!top.length) {
    return [el('span', { className: 'muted', text: '还没有球队数据' })];
  }
  return top.map((team, index) => el('span', { className: 'mini-row' }, [
    el('span', { className: index === 0 ? 'mini-idx is-leader' : 'mini-idx', text: String(index + 1) }),
    el('span', { className: 'mini-main' }, [teamCell(team.team)]),
    el('span', { className: 'mini-val' }, [
      String(team.points),
      el('span', { className: 'mini-unit', text: ' 分' }),
    ]),
  ]));
}

function leadersBody(leaders) {
  const top = (leaders?.scorerList ?? []).slice(0, 5);
  if (!top.length) {
    return [el('span', { className: 'muted', text: '暂无进球记录' })];
  }
  return top.map((player, index) => el('span', { className: 'mini-row' }, [
    el('span', { className: index === 0 ? 'mini-idx is-leader' : 'mini-idx', text: String(index + 1) }),
    el('span', { className: 'mini-main' }, [
      el('span', { className: 'mini-player', text: player.name }),
      el('span', { className: 'mini-team', text: `· ${player.team}` }),
    ]),
    el('span', { className: 'mini-val' }, [
      String(player.goals ?? 0),
      el('span', { className: 'mini-unit', text: ' 球' }),
    ]),
  ]));
}

// 新闻格子横跨整行、摆在最上面：里面塞几条头条摘要，一眼能扫到。
// 层级只用颜色区分（tier-*），再配上相关球队的队徽，不写「传说」这类字。
function newsBody(news) {
  const top = (news ?? []).slice(0, 4);
  if (!top.length) {
    return [el('span', { className: 'muted', text: '录入比分后这里会出现看点与赔率' })];
  }
  return top.map((entry, index) => {
    const crests = (entry.teams ?? []).filter(Boolean);
    return el('span', { className: index === 0 ? `mini-news lead tier-${entry.tier}` : `mini-news tier-${entry.tier}` }, [
      el('span', { className: 'mini-news-icon', 'aria-hidden': 'true' }, [emojiIcon(entry.icon ?? 'newspaper')]),
      crests.length > 0
        ? el('span', { className: 'mini-news-crests' }, crests.map((team) => teamBadge(team)))
        : null,
      el('span', { className: 'mini-news-title', text: entry.title }),
    ]);
  });
}

// 快报的报头：让它更像游戏里的联赛电讯，而不是一格普通数据卡。
function wireMasthead() {
  return el('span', { className: 'wire-masthead' }, [
    el('span', { className: 'wire-name px-label', text: 'PIXEL SPORTS WIRE' }),
    el('span', { className: 'wire-rule' }),
    el('span', { className: 'wire-edition', text: '联赛快报 · 实时更新' }),
  ]);
}

export function renderDashboard({ nextMatch, matches, rankedTeams, leaders, news = [], seasonFinished, onOpen }) {
  const leadTile = seasonFinished
    ? tile('awards', 'trophy', '赛季颁奖', awardBody(rankedTeams), onOpen)
    : tile('next', 'ball', '下一场', nextBody(nextMatch), onOpen);

  // 新闻是重头戏，摆第一行、横跨整行。
  return el('div', { className: 'dashboard' }, [
    tile('news', 'newspaper', '新闻', [wireMasthead(), ...newsBody(news)], onOpen, 'tile-wide tile-lead'),
    leadTile,
    tile('schedule', 'calendar', '赛程', scheduleBody(matches), onOpen),
    tile('standings', 'chart', '球队榜', standingsBody(rankedTeams), onOpen),
    tile('leaders', 'boot', '球员榜', leadersBody(leaders), onOpen),
  ]);
}
