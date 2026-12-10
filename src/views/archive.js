// 「档案」页：足球世界的入口。上半部分是本赛季（未归档），下半部分是已归档进世界里的每个赛季，
// 再往下是按教练汇总的记录与世界之最。
//
// 这个界面是贯穿始终的：档越多内容越厚，所以版式走「大留白 + 大数字」，把教练胜平负、
// 赛季归属、世界之最都放大展开，而不是挤成一堆小字。

import { el, emptyState, teamBadge } from '../ui.js';
import { computeCoachRecords } from '../coaches.js';
import { pixelIcon, emojiIcon } from '../pixel.js';

// Emoji 只作为无障碍语义留在 sr-only 里，画面上出现的是像素图标。
function srOnly(emoji) {
  return el('span', { className: 'sr-only', text: emoji });
}

function pxIcon(name, size, className = '') {
  return el('span', { className: className, 'aria-hidden': 'true' }, [
    pixelIcon(name, { size }),
  ]);
}

// 空状态图标同样换成像素画：emptyState 只收文字图标，图标在视图内补进去。
function iconEmpty(iconName, title, hint) {
  const node = emptyState('', title, hint);
  const box = node.querySelector('.empty-state-icon');
  if (box) {
    box.append(pixelIcon(iconName, { size: 34 }));
  }
  return node;
}

function percentOf(rate) {
  return rate > 0 ? `${Math.round(rate * 100)}%` : '0%';
}

function formatDate(iso) {
  const text = String(iso ?? '');
  return text.length >= 10 ? text.slice(0, 10) : text || '未知日期';
}

function signed(value) {
  return value > 0 ? `+${value}` : String(value);
}

function recordLine(profile) {
  if (profile.matches === 0) {
    return '尚未执教过任何已结算比赛';
  }
  return `${profile.matches} 场 · ${profile.wins} 胜 ${profile.draws} 平 ${profile.losses} 负 · 胜率 ${percentOf(profile.winRate)} · 进 ${profile.goalsFor} 失 ${profile.goalsAgainst}`;
}

// 队徽 + 队名：档案里凡是出现球队的地方都用它，比纯文字直观得多。
function teamChip(team) {
  return el('span', { className: 'arc-team' }, [
    teamBadge(team),
    el('span', { className: 'arc-team-name', text: team }),
  ]);
}

function seasonNumber(label) {
  return String(label).replace(/^第\s*/, '').replace(/\s*赛季$/, '');
}

// 荣誉栏：只认冠亚季。冠军逐季单列、金框高亮——每个冠军都是实打实的成绩，
// 不跟亚军季军摆在同一行；亚军季军收成底部一行次要文字，不影响冠军的分量。
function honorBlock(profile) {
  const sweepIds = new Set(profile.sweeps.map((item) => item.seasonId));

  const titleRows = profile.titles.map((item) =>
    el('li', { className: 'honor-title' }, [
      el('span', { className: 'honor-cup', 'aria-hidden': 'true' }, [pixelIcon('trophy', { size: 16 })]),
      srOnly('🏆'),
      el('span', { className: 'honor-title-season', text: item.seasonLabel }),
      teamChip(item.team),
      sweepIds.has(item.seasonId) ? el('span', { className: 'honor-sweep', text: '包揽前三' }) : null,
    ])
  );

  const minorItem = (iconName, emoji, label, items, tone = '') => el('span', { className: 'honor-minor-item' }, [
    el('span', { className: tone ? `honor-minor-icon ${tone}` : 'honor-minor-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 14 })]),
    srOnly(emoji),
    el('span', { text: `${label} ${items.length} 次` }),
    el('span', { className: 'honor-minor-seasons muted', text: items.map((item) => seasonNumber(item.seasonLabel)).join('、') }),
  ]);

  const minor = [];
  if (profile.runnerUps.length > 0) minor.push(minorItem('medal', '🥈', '亚军', profile.runnerUps, 'is-silver'));
  if (profile.thirds.length > 0) minor.push(minorItem('medal', '🥉', '季军', profile.thirds, 'is-bronze'));

  return el('div', { className: 'arc-honors' }, [
    el('div', { className: 'arc-honors-head' }, [
      el('span', { className: 'arc-honors-title', text: '荣誉' }),
      profile.completeSeasons > 0
        ? el('span', { className: 'arc-honors-rate', text: `夺冠率 ${percentOf(profile.titleRate)}` })
        : null,
    ]),
    titleRows.length > 0
      ? el('ul', { className: 'honor-titles' }, titleRows)
      : el('p', { className: 'honor-none muted', text: '尚未夺冠' }),
    minor.length > 0 ? el('div', { className: 'honor-minor' }, minor) : null,
  ]);
}

// 教练名旁的速览徽章：只看冠亚季，冠军用金底加重。
function badgeRow(profile) {
  const badges = [
    ['trophy', '🏆', profile.titlesCount, '冠军'],
    ['medal', '🥈', profile.runnerUpCount, '亚军'],
    ['medal', '🥉', profile.thirdCount, '季军'],
  ].filter(([, , count]) => count > 0);

  if (badges.length === 0) {
    return el('span', { className: 'coach-badges muted', text: '暂无冠亚季军' });
  }

  return el('span', { className: 'coach-badges' }, badges.map(([iconName, emoji, count, label]) =>
    el('span', {
      className: label === '冠军' ? 'coach-badge is-title' : label === '亚军' ? 'coach-badge is-silver' : 'coach-badge is-bronze',
      title: label,
    }, [
      el('span', { className: 'coach-badge-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 14 })]),
      srOnly(emoji),
      el('span', { className: 'coach-badge-count', text: `×${count}` }),
    ])
  ));
}

function listBlock(title, node, emptyText) {
  return el('div', { className: 'coach-block' }, [
    el('h4', { className: 'coach-block-title', text: title }),
    node ?? el('p', { className: 'muted', text: emptyText }),
  ]);
}

function statTile(label, value, hint = '') {
  return el('div', { className: 'arc-tile' }, [
    el('span', { className: 'arc-tile-value', text: value }),
    el('span', { className: 'arc-tile-label', text: label }),
    hint ? el('span', { className: 'arc-tile-hint muted', text: hint }) : null,
  ]);
}

// 胜 / 平 / 负 比例条：三段按场次伸缩，数字直接写在段里。
function recordBar(profile) {
  if (profile.matches === 0) {
    return null;
  }
  const segment = (cls, count, label) => el('span', {
    className: `arc-wdl-seg ${cls}`,
    style: `flex-grow: ${count}`,
    title: `${count} ${label}`,
  }, count > 0 ? [el('span', { className: 'arc-wdl-num', text: String(count) })] : []);

  return el('div', { className: 'arc-wdl' }, [
    segment('win', profile.wins, '胜'),
    segment('draw', profile.draws, '平'),
    segment('loss', profile.losses, '负'),
  ]);
}

function coachStats(profile) {
  if (profile.matches === 0) {
    return null;
  }
  return el('div', { className: 'arc-stat-grid' }, [
    statTile('场均积分', profile.pointsPerGame.toFixed(2)),
    statTile('场均进球', profile.goalsForPerGame.toFixed(2)),
    statTile('场均失球', profile.goalsAgainstPerGame.toFixed(2)),
    statTile('净胜球', signed(profile.goalDifference)),
  ]);
}

// 积分榜里的紧凑奖牌：前三放像素奖杯/奖牌，其余写名次。
function rankMedal(rank) {
  if (rank <= 3) {
    const iconName = rank === 1 ? 'trophy' : 'medal';
    return el('span', { className: `rank-num rank-num-medal arc-rank-medal is-${rank}` }, [
      el('span', { className: 'arc-rank-medal-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 14 })]),
      srOnly(['🏆', '🥈', '🥉'][rank - 1]),
    ]);
  }
  return el('span', { className: 'rank-num', text: String(rank) });
}

// 一支队在本赛季名次上的荣誉：冠军金黄、亚军银灰、季军铜色，其余淡色写名次。
// sr-only 里的 Emoji 文案保持「🏆 冠军」原样，测试与读屏都还能读到它。
function teamHonorTag(row) {
  if (row.champion) {
    return el('span', { className: 'arc-rank is-1' }, [
      el('span', { className: 'arc-rank-icon', 'aria-hidden': 'true' }, [pixelIcon('trophy', { size: 14 })]),
      srOnly('🏆'),
      el('span', { className: 'arc-rank-label', text: ' 冠军' }),
    ]);
  }
  if (row.runnerUp) {
    return el('span', { className: 'arc-rank is-2' }, [
      el('span', { className: 'arc-rank-icon', 'aria-hidden': 'true' }, [pixelIcon('medal', { size: 14 })]),
      srOnly('🥈'),
      el('span', { className: 'arc-rank-label', text: ' 亚军' }),
    ]);
  }
  if (row.third) {
    return el('span', { className: 'arc-rank is-3' }, [
      el('span', { className: 'arc-rank-icon', 'aria-hidden': 'true' }, [pixelIcon('medal', { size: 14 })]),
      srOnly('🥉'),
      el('span', { className: 'arc-rank-label', text: ' 季军' }),
    ]);
  }
  if (Number.isFinite(row.rank)) return el('span', { className: 'arc-rank muted', text: `第 ${row.rank} 名` });
  return null;
}

// 队内球员奖项也是这支队的荣誉：金靴 / 助攻王 / 金球奖，用图标低调挂在队名后面。
function awardMarks(row) {
  const marks = [];
  if (row.goldenBoot) marks.push(['boot', '👟', '金靴']);
  if (row.assistCrown) marks.push(['net', '🎯', '助攻王']);
  if (row.fmvp) marks.push(['star', '⭐', '金球奖']);
  if (marks.length === 0) {
    return null;
  }
  return el('span', { className: 'arc-log-marks' }, marks.map(([iconName, emoji, label]) =>
    el('span', { className: 'arc-log-mark', title: label }, [
      el('span', { className: 'arc-log-mark-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 12 })]),
      srOnly(emoji),
    ])
  ));
}

// 赛季履历：每季列出带过的球队，名次与奖项都挂在对应球队后面，
// 一眼就能看清「哪一季、带的谁、带谁上了台」。
function seasonLogBlock(profile) {
  const entries = [...profile.seasonEntries].sort((left, right) => left.ordinal - right.ordinal);
  if (entries.length === 0) {
    return null;
  }
  return el('ul', { className: 'arc-season-log' }, entries.map((entry) => {
    const rows = Array.isArray(entry.teamRows) && entry.teamRows.length > 0
      ? entry.teamRows
      : (entry.teams ?? []).map((team, index) => ({ team, rank: entry.ranks?.[index] ?? null }));
    const teams = rows.length > 0
      ? rows.flatMap((row, index) => [
          index > 0 ? el('span', { className: 'arc-team-sep', text: '、' }) : null,
          el('span', { className: 'arc-log-team' }, [
            teamChip(row.team),
            entry.complete ? teamHonorTag(row) : null,
            entry.complete ? awardMarks(row) : null,
          ]),
        ]).filter(Boolean)
      : [el('span', { className: 'muted', text: '未带任何球队' })];

    return el('li', { className: entry.champion ? 'arc-log-row champ' : 'arc-log-row' }, [
      el('span', { className: 'arc-log-season', text: `第 ${entry.ordinal} 赛季` }),
      el('span', { className: 'arc-log-teams' }, teams),
      entry.complete ? null : el('span', { className: 'arc-log-pending muted', text: '未完赛' }),
    ]);
  }));
}

// 届号压成一串紧凑文字：连续段写成区间（1–3），断续用顿号连起来（1、3、5、7），
// 整串在格子里自然折行，不像一排胶囊那样把列宽顶爆。
function seasonLabel(ordinals) {
  const sorted = [...(ordinals ?? [])].map(Number).filter(Number.isFinite).sort((left, right) => left - right);
  const parts = [];
  let start = null;
  let prev = null;
  for (const value of sorted) {
    if (start === null) {
      start = value;
      prev = value;
      continue;
    }
    if (value === prev + 1) {
      prev = value;
      continue;
    }
    parts.push(start === prev ? String(start) : `${start}–${prev}`);
    start = value;
    prev = value;
  }
  if (start !== null) parts.push(start === prev ? String(start) : `${start}–${prev}`);
  return parts.length > 0 ? `第 ${parts.join('、')} 赛季` : '';
}

// 一支俱乐部拿过的荣誉：图标 + 次数，鼠标悬停才展开具体是哪几届拿的。
function clubHonors(club) {
  const defs = [
    ['champion', 'trophy', '🏆', '冠军'],
    ['runnerUp', 'medal', '🥈', '亚军'],
    ['third', 'medal', '🥉', '季军'],
    ['goldenBoot', 'boot', '👟', '金靴'],
    ['assistCrown', 'net', '🎯', '助攻王'],
    ['fmvp', 'star', '⭐', '金球奖'],
  ];
  const tags = defs
    .filter(([key]) => (club.honors[key] ?? []).length > 0)
    .map(([key, iconName, emoji, label]) => {
      const seasons = club.honors[key];
      return el('span', { className: `club-honor h-${key}`, title: seasonLabel(seasons) }, [
        el('span', { className: 'club-honor-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 12 })]),
        srOnly(emoji),
        el('span', { text: seasons.length > 1 ? `${label} ×${seasons.length}` : label }),
      ]);
    });
  return tags.length > 0 ? tags : [el('span', { className: 'club-honor-none muted', text: '—' })];
}

// 执教过的球队一览：一支一行，把「带过哪些届、共几届、拿过哪些荣誉」摆进一张表里。
function clubTable(profile) {
  const rows = profile.clubRows ?? [];
  if (rows.length === 0) return null;
  return el('div', { className: 'club-table-wrap' }, [
    el('table', { className: 'club-table' }, [
      el('thead', {}, [el('tr', {}, [
        el('th', { className: 'club-col-team', text: '俱乐部' }),
        el('th', { className: 'club-col-seasons', text: '带过的赛季' }),
        el('th', { className: 'club-col-count', text: '赛季数' }),
        el('th', { className: 'club-col-honors', text: '荣誉' }),
      ])]),
      el('tbody', {}, rows.map((club) =>
        el('tr', { className: (club.honors.champion ?? []).length > 0 ? 'is-champ' : null }, [
          el('td', { className: 'club-col-team' }, [teamChip(club.team)]),
          el('td', { className: 'club-col-seasons' }, [
            el('span', { className: 'club-seasons-text', text: seasonLabel(club.ordinals) || '—' }),
          ]),
          el('td', { className: 'club-col-count', text: `${club.count} 季` }),
          el('td', { className: 'club-col-honors' }, [
            el('div', { className: 'club-honors' }, clubHonors(club)),
          ]),
        ])
      )),
    ]),
  ]);
}

function coachCard(profile) {
  const rivals = profile.rivals.filter((rival) => rival.played > 0);

  const rivalNode = rivals.length > 0 || profile.neverFaced.length > 0
    ? el('div', {}, [
        el('ul', { className: 'coach-rivals' }, rivals.map((rival) =>
          el('li', {}, [
            el('span', { className: 'coach-rival-name', text: `对 ${rival.name}` }),
            el('span', {
              className: 'coach-rival-record',
              text: `${rival.played} 场 ${rival.wins} 胜 ${rival.draws} 平 ${rival.losses} 负 · 进 ${rival.goalsFor} 失 ${rival.goalsAgainst}`,
            }),
          ])
        )),
        profile.neverFaced.length > 0
          ? el('p', { className: 'coach-never muted', text: `从未交手：${profile.neverFaced.join('、')}` })
          : null,
      ])
    : null;

  // 卡片本身就是折叠块：外面只留姓名、冠亚季徽章与战绩，细节点开再看。
  // 左侧的像素教练像 + MANAGER 标签，让整张卡更像一份经理档案。
  return el('details', { className: 'coach-card' }, [
    el('summary', { className: 'coach-head' }, [
      el('div', { className: 'coach-portrait' }, [
        el('span', { className: 'coach-portrait-frame', 'aria-hidden': 'true' }, [pixelIcon('manager', { size: 34 })]),
        srOnly('🧑‍🏫'),
        el('span', { className: 'coach-portrait-label px-label', text: 'MANAGER' }),
      ]),
      el('div', { className: 'coach-summary-main' }, [
        el('div', { className: 'coach-card-head' }, [
          el('h3', { className: 'coach-name', text: profile.name }),
          badgeRow(profile),
        ]),
        el('p', { className: 'coach-record muted', text: recordLine(profile) }),
        recordBar(profile),
      ]),
    ]),
    el('div', { className: 'coach-body' }, [
      honorBlock(profile),
      coachStats(profile),
      el('div', { className: 'coach-meta' }, [
        el('span', { text: `参赛 ${profile.seasons} 个赛季` }),
        profile.completeSeasons !== profile.seasons
          ? el('span', { className: 'muted', text: `（含 ${profile.seasons - profile.completeSeasons} 个未完赛季）` })
          : null,
        profile.bestFinish !== null
          ? el('span', { text: `最好名次 第 ${profile.bestFinish} 名` })
          : null,
        profile.clubCount > 0
          ? el('span', { text: `执教过 ${profile.clubCount} 支俱乐部` })
          : null,
        profile.titlesCount === 0 && profile.seasons >= 2
          ? el('span', { className: 'coach-drought', text: `已 ${profile.seasons} 个赛季无冠` })
          : null,
      ]),
      listBlock('执教过', clubTable(profile), '还没有执教过任何俱乐部'),
      listBlock('赛季履历', seasonLogBlock(profile), '还没有执教记录'),
      listBlock('交手', rivalNode, '还没有与世界里的其他教练交过手'),
    ]),
  ]);
}

// 过往赛季的全部名次：不再只留前三，整张积分榜都摆在卡里，想看随时看。
function standingsBlock(season) {
  if (season.standings.length === 0) {
    return null;
  }
  const head = (label) => el('th', { text: label });
  return el('div', { className: 'season-standings' }, [
    el('div', { className: 'season-standings-head' }, [
      el('h4', { className: 'coach-block-title', text: '全部名次' }),
      el('span', { className: 'muted', text: `${season.standings.length} 支球队` }),
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'season-table' }, [
        el('thead', {}, [el('tr', {}, [
          el('th', { className: 'cell-rank', text: '名次' }),
          el('th', { className: 'cell-team', text: '球队' }),
          el('th', { className: 'cell-coach', text: '教练' }),
          head('场'), head('胜'), head('平'), head('负'), head('进'), head('失'), head('净'),
          el('th', { className: 'cell-points', text: '积分' }),
        ])]),
        el('tbody', {}, season.standings.map((row) =>
          el('tr', { className: row.rank === 1 ? 'is-champ' : null }, [
            el('td', { className: 'cell-rank' }, [rankMedal(row.rank)]),
            el('td', { className: 'cell-team' }, [teamChip(row.team)]),
            el('td', { className: 'cell-coach muted', text: row.coach || '—' }),
            el('td', { text: String(row.played) }),
            el('td', { text: String(row.wins) }),
            el('td', { text: String(row.draws) }),
            el('td', { text: String(row.losses) }),
            el('td', { className: 'goals-for', text: String(row.goalsFor) }),
            el('td', { className: 'goals-against', text: String(row.goalsAgainst) }),
            el('td', { className: 'cell-gd', text: signed(row.goalDifference) }),
            el('td', { className: 'cell-points' }, [el('span', { className: 'points-chip', text: String(row.points) })]),
          ])
        )),
      ]),
    ]),
  ]);
}

// 赛季卡片：折叠块。summary 上只放「第几赛季 + 冠军 + 结算进度」，
// 前三、金靴 / 助攻王 / 金球奖与整张积分榜都收进 body，赛季再多也不用一路往下翻。
function seasonCard(season, handlers) {
  const champion = season.awards.champion;
  const podium = season.awards.podium ?? [];
  const runnerUp = podium.find((entry) => entry.rank === 2);
  const third = podium.find((entry) => entry.rank === 3);
  const boots = season.awards.topScorers[0];
  const assists = season.awards.topAssists[0];
  const fmvp = season.awards.fmvp;

  const totalGoals = season.standings.reduce((sum, row) => sum + row.goalsFor, 0);
  const avgGoals = season.playedMatches > 0 ? totalGoals / season.playedMatches : 0;

  const chip = (iconName, emoji, text, team) => el('span', { className: 'season-chip' }, [
    el('span', { className: 'season-chip-icon', 'aria-hidden': 'true' }, [pixelIcon(iconName, { size: 14 })]),
    srOnly(emoji),
    team ? teamBadge(team) : null,
    el('span', { text }),
  ]);

  const headline = champion
    ? el('span', { className: 'season-champ' }, [
        el('span', { className: 'season-champ-icon', 'aria-hidden': 'true' }, [pixelIcon('trophy', { size: 16 })]),
        srOnly('🏆'),
        teamBadge(champion.team),
        el('span', { className: 'season-champ-text', text: `${champion.team}（${champion.coach}）` }),
      ])
    : el('span', { className: 'season-champ is-pending muted', text: season.complete ? '名次待加赛' : '尚未决出冠军' });

  return el('details', { className: 'season-card' }, [
    el('summary', { className: 'season-summary' }, [
      el('div', { className: 'season-summary-main' }, [
        el('div', { className: 'season-heading' }, [
          el('span', { className: 'season-tape-icon', 'aria-hidden': 'true' }, [pixelIcon('play', { size: 12 })]),
          el('span', { className: 'season-ordinal', text: `第 ${season.ordinal} 赛季` }),
          el('span', { className: 'season-label muted', text: season.label }),
        ]),
        headline,
      ]),
      el('div', { className: 'season-summary-side' }, [
        el('span', {
          className: season.complete ? 'season-badge finished' : 'season-badge ongoing',
          text: season.complete ? '已结束' : '赛季未完',
        }),
        el('span', { className: 'season-progress muted', text: `${season.playedMatches} / ${season.totalMatches} 场 · 归档于 ${formatDate(season.archivedAt)}` }),
      ]),
    ]),
    el('div', { className: 'season-detail' }, [
      el('div', { className: 'season-card-body' }, [
        runnerUp ? chip('medal', '🥈', `亚军 ${runnerUp.team}（${runnerUp.coach}）`, runnerUp.team) : null,
        third ? chip('medal', '🥉', `季军 ${third.team}（${third.coach}）`, third.team) : null,
        boots ? chip('boot', '👟', `${boots.name}（${boots.team}，${boots.goals} 球）`, boots.team) : null,
        assists ? chip('net', '🎯', `${assists.name}（${assists.team}，${assists.assists} 次）`, assists.team) : null,
        fmvp ? chip('star', '⭐', `金球奖 ${fmvp.name}（${fmvp.team}，${fmvp.coach}）`, fmvp.team) : null,
      ]),
      el('div', { className: 'arc-meta-row' }, [
        el('span', { className: 'arc-meta-item' }, [
          el('span', { className: 'arc-meta-k muted', text: '总进球' }),
          el('span', { className: 'arc-meta-v', text: String(totalGoals) }),
        ]),
        el('span', { className: 'arc-meta-item' }, [
          el('span', { className: 'arc-meta-k muted', text: '场均进球' }),
          el('span', { className: 'arc-meta-v', text: avgGoals.toFixed(1) }),
        ]),
      ]),
      standingsBlock(season),
      el('div', { className: 'season-card-actions' }, [
        el('button', { className: 'button small', type: 'button', text: '导出', onClick: () => handlers.onExportSeason(season.id) }),
        el('button', { className: 'button small danger', type: 'button', text: '移除', onClick: () => handlers.onRemoveSeason(season.id) }),
      ]),
    ]),
  ]);
}

function currentPanel(current, onArchive) {
  if (!current) {
    return null;
  }
  const progress = current.total > 0 ? `${current.played} / ${current.total} 场已结算` : '还没有赛程';
  const upToDate = current.archived && current.archivedPlayed === current.played;

  return el('section', { className: 'archive-panel archive-current' }, [
    el('div', { className: 'panel-head' }, [
      el('h2', { text: current.archived ? '本赛季（已归档）' : '本赛季（未归档）' }),
      el('span', {
        className: current.complete ? 'season-badge finished' : 'season-badge ongoing',
        text: current.complete ? '已结束' : '进行中',
      }),
    ]),
    el('p', { className: 'muted', text: `${current.coachA} vs ${current.coachB} · ${progress}` }),
    el('div', { className: 'toolbar' }, [
      el('button', {
        className: 'button primary',
        type: 'button',
        text: upToDate ? '重新归档' : current.archived ? '更新归档' : '归档本赛季',
        onClick: () => onArchive(),
      }),
    ]),
  ]);
}

export function renderArchiveView({ world, current = null, onArchive, onBack, onExportWorld, onImportWorld, onExportSeason, onRemoveSeason }) {
  const records = computeCoachRecords(world);
  const handlers = { onExportSeason, onRemoveSeason };

  return el('div', { className: 'app-shell archive-shell' }, [
    el('div', { className: 'brand-banner' }, [
      el('div', { className: 'brand-main' }, [
        el('span', { className: 'brand-logo', 'aria-hidden': 'true' }, [pixelIcon('book', { size: 22 })]),
        el('div', { className: 'brand' }, [
          el('h1', { text: '足球世界 · 档案' }),
          el('p', {
            className: 'brand-sub',
            text: `世界里已有 ${records.stats.seasons} 个赛季 · ${records.stats.coaches} 位教练 · ${records.stats.matches} 场已结算比赛`,
          }),
        ]),
      ]),
      el('div', { className: 'banner-toolbar' }, [
        el('button', { className: 'button', type: 'button', text: '导出档案', onClick: () => onExportWorld() }),
        el('button', { className: 'button', type: 'button', text: '导入档案', onClick: () => onImportWorld() }),
        el('button', { className: 'button', type: 'button', text: '← 返回', onClick: () => onBack() }),
      ]),
    ]),

    currentPanel(current, onArchive),

    // 板块并列：赛季与教练各占一列，各自折叠，点开才展开细节；世界之最横跨整行。
    el('div', { className: 'archive-columns' }, [
      el('section', { className: 'archive-panel archive-seasons' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { text: '世界里的赛季' }),
          el('span', { className: 'muted', text: `${records.seasons.length} 个档` }),
        ]),
        records.seasons.length > 0
          ? el('div', { className: 'season-list' }, records.seasons.map((season) => seasonCard(season, handlers)))
          : iconEmpty('book', '世界档案还是空的', '打完一个赛季后，点上面的「归档本赛季」把成绩收进世界'),
      ]),

      el('section', { className: 'archive-panel archive-coaches' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { text: '教练记录' }),
          el('span', { className: 'muted', text: `${records.coaches.length} 位教练` }),
        ]),
        records.coaches.length > 0
          ? el('div', { className: 'coach-grid' }, records.coaches.map(coachCard))
          : iconEmpty('manager', '还没有教练', '归档第一个赛季后，这里会开始记录每位教练的荣誉与交手'),
      ]),
    ]),

    records.facts.length > 0
      ? el('section', { className: 'archive-panel archive-facts' }, [
          el('div', { className: 'panel-head' }, [el('h2', { text: '世界之最' })]),
          el('ul', { className: 'fact-list' }, records.facts.map((fact) =>
            el('li', { className: 'fact-row' }, [
              el('span', { className: 'fact-icon', 'aria-hidden': 'true' }, [emojiIcon(fact.icon, { size: 18 })]),
              el('span', { className: 'fact-main' }, [
                el('span', { className: 'fact-title', text: fact.title }),
                el('span', { className: 'fact-detail muted', text: fact.detail }),
              ]),
            ])
          )),
        ])
      : null,
  ]);
}
