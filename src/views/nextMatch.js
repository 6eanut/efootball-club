import { el, teamBadge, teamCell } from '../ui.js';
import { pixelIcon, emojiIcon } from '../pixel.js';

// 业务模块里的看点仍用 Emoji 标记，这里先查像素图标表，缺映射的再退回像素星标。
const HIGHLIGHT_ICON_ALIASES = {
  '🅰️': 'boot',
  '😅': 'info',
  '🧱': 'shield',
};

function highlightIcon(emoji) {
  const alias = HIGHLIGHT_ICON_ALIASES[emoji];
  return alias ? pixelIcon(alias) : emojiIcon(emoji);
}

function formPill(result) {
  return el('span', { className: `form-pill ${result === '胜' ? 'win' : result === '负' ? 'loss' : 'draw'}`, text: result });
}

function miniForm(form = []) {
  if (!form.length) {
    return el('span', { className: 'muted', text: '暂无战绩' });
  }
  return el('span', { className: 'form-strip' }, form.map((item) => formPill(item?.result ?? item)));
}

function renderVersusForm(homeTeam, awayTeam, homeForm = [], awayForm = []) {
  return el('div', { className: 'versus-form' }, [
    el('div', { className: 'versus-form-side' }, [
      el('div', { className: 'versus-form-label' }, [teamCell(homeTeam)]),
      miniForm(homeForm),
    ]),
    el('div', { className: 'versus-form-side' }, [
      el('div', { className: 'versus-form-label' }, [teamCell(awayTeam)]),
      miniForm(awayForm),
    ]),
  ]);
}

function meetingRow(meeting, onMatchClick) {
  const clickable = Boolean(onMatchClick && meeting.id);
  return el('div', {
    className: clickable ? 'h2h-meeting is-clickable' : 'h2h-meeting',
    title: clickable ? '查看这场交锋的战报' : null,
    onClick: clickable ? () => onMatchClick(meeting.id) : null,
  }, [
    el('span', { className: 'h2h-round', text: `第${meeting.round}轮` }),
    el('span', { className: `h2h-team${meeting.winner === 'home' ? ' h2h-win' : ''}`, text: meeting.homeTeam }),
    el('span', { className: 'h2h-score px-en', text: `${meeting.homeGoals} : ${meeting.awayGoals}` }),
    el('span', { className: `h2h-team${meeting.winner === 'away' ? ' h2h-win' : ''}`, text: meeting.awayTeam }),
  ]);
}

function h2hHeading() {
  return el('h3', {}, [
    el('span', { className: 'panel-icon' }, [pixelIcon('shield', { size: 16 })]),
    el('span', { text: '历史交锋' }),
  ]);
}

function sectionHead(icon, title, tag) {
  return el('div', { className: 'match-section-head' }, [
    el('span', { className: 'match-section-icon' }, [pixelIcon(icon, { size: 14 })]),
    el('span', { className: 'match-section-title', text: title }),
    tag ? el('span', { className: 'match-section-tag px-label', text: tag }) : null,
  ]);
}

function emptyNextMatchState() {
  return el('div', { className: 'empty-state' }, [
    el('div', { className: 'empty-state-icon' }, [pixelIcon('trophy', { size: 34 })]),
    el('div', { className: 'empty-state-title', text: '所有比赛都已完成' }),
    el('div', { className: 'empty-state-hint', text: '去「球队榜」和「球员榜」查看最终排名吧' }),
  ]);
}

export function renderHeadToHead(h2h, onMatchClick = null) {
  if (!h2h) {
    return el('div', { className: 'h2h-panel' }, [
      h2hHeading(),
      el('p', { className: 'muted', text: '暂无交锋数据' }),
    ]);
  }

  const { homeTeam, awayTeam, summary, meetings, highlights, meetingNumber, playedCount } = h2h;

  const header = el('div', { className: 'h2h-head' }, [
    h2hHeading(),
    el('span', { className: 'h2h-ordinal', text: playedCount > 0 ? `本赛季第 ${meetingNumber} 次交手` : '本赛季首次交手' }),
  ]);

  if (playedCount === 0) {
    return el('div', { className: 'h2h-panel' }, [
      header,
      el('p', { className: 'muted', text: `${homeTeam} 与 ${awayTeam} 本赛季此前没有交手记录，这将是双方首次碰面。` }),
    ]);
  }

  const summaryBar = el('div', { className: 'h2h-summary' }, [
    el('span', { className: 'h2h-sum-side h2h-sum-home' }, [
      el('strong', { className: 'px-en', text: String(summary.homeWins) }),
      el('span', { text: ' 胜' }),
    ]),
    el('span', { className: 'h2h-sum-draw' }, [
      el('strong', { className: 'px-en', text: String(summary.draws) }),
      el('span', { text: ' 平' }),
    ]),
    el('span', { className: 'h2h-sum-side h2h-sum-away' }, [
      el('strong', { className: 'px-en', text: String(summary.awayWins) }),
      el('span', { text: ' 胜' }),
    ]),
    el('span', { className: 'h2h-sum-goals', text: `总比分 ${summary.homeGoals} : ${summary.awayGoals}` }),
    el('span', { className: 'h2h-sum-label', text: `${homeTeam} / ${awayTeam}` }),
  ]);

  return el('div', { className: 'h2h-panel' }, [
    header,
    summaryBar,
    el('div', { className: 'h2h-meetings' }, meetings.map((meeting) => meetingRow(meeting, onMatchClick))),
    highlights.length
      ? el('div', { className: 'h2h-highlights' }, [
          el('div', { className: 'h2h-highlights-title' }, [
            pixelIcon('star', { size: 12 }),
            el('span', { text: '交锋看点' }),
          ]),
          el('div', { className: 'h2h-chips' }, highlights.map((item) =>
            el('span', { className: 'h2h-chip' }, [
              el('span', { className: 'h2h-chip-icon' }, [highlightIcon(item.icon)]),
              // 跟新闻页一样，看点里提到谁就挂谁的队徽。
              (item.teams ?? []).length > 0
                ? el('span', { className: 'h2h-chip-crests' }, item.teams.map((team) => teamBadge(team)))
                : null,
              el('span', { text: item.text }),
            ])
          )),
        ])
      : null,
  ]);
}

export function renderNextMatchView(match, onEdit, suspensions = [], extras = {}) {
  return el('div', { className: 'panel next-panel' }, [
    el('h2', { text: '下一场比赛' }),
    match
      ? el('div', { className: 'row-card next-match-card' }, [
          el('div', { className: 'next-match-teams' }, [
            el('div', { className: 'next-team-side is-home' }, [
              el('span', { className: 'next-team-tag px-label', text: 'HOME' }),
              teamCell(match.homeTeam),
            ]),
            el('span', { className: 'vs-sep px-en', text: 'VS' }),
            el('div', { className: 'next-team-side is-away' }, [
              el('span', { className: 'next-team-tag px-label', text: 'AWAY' }),
              teamCell(match.awayTeam),
            ]),
          ]),
          el('div', { className: 'next-match-meta muted', text: `第 ${match.round} 轮 · 第 ${match.matchNumber} 场` }),
          suspensions.length
            ? el('div', { className: 'alert-suspension' }, [
                el('span', { className: 'alert-suspension-icon' }, [pixelIcon('warning', { size: 14 })]),
                el('span', { text: `停赛提醒：${suspensions.map((item) => `${item.name}（${item.team}，还需停赛 ${item.pendingSuspension} 场）`).join('、')}` }),
              ])
            : null,
          el('div', { className: 'next-form-band' }, [
            sectionHead('chart', '近期战绩', 'FORM · LAST 5'),
            renderVersusForm(match.homeTeam, match.awayTeam, extras.homeForm, extras.awayForm),
          ]),
          renderHeadToHead(extras.h2h, extras.onMatchClick ?? null),
          el('div', { className: 'toolbar next-toolbar' }, [
            el('button', {
              className: 'button primary next-cta',
              type: 'button',
              onClick: () => onEdit(match),
            }, [
              el('span', { className: 'next-cta-icon' }, [pixelIcon('play', { size: 14 })]),
              el('span', { text: match.isPlayed ? '修改比分' : '录入比分' }),
            ]),
          ]),
        ])
      : emptyNextMatchState(),
  ]);
}
