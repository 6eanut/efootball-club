import { computeTeamDiscipline, getSuspensionsBeforeMatch } from './discipline.js';
import { createInitialState } from './schedule.js';
import { collectKnownPlayers, computeLeaders, computePlayerDetail, computePlayerStats, computeTeamLeaders } from './leaders.js';
import { clearState, loadState, parseBackup, renamePlayer, saveState, serializeState, updateMatch } from './store.js';
import { clear, el } from './ui.js';
import { fadeIn } from './animate.js';
import { iconText, pixelIcon } from './pixel.js';
import { applyTheme, createThemeToggle, getTheme } from './theme.js';
import { showToast } from './toast.js';
import { renderSetupView } from './views/setup.js';
import { renderDashboard } from './views/dashboard.js';
import { renderNextMatchView } from './views/nextMatch.js';
import { renderScheduleView } from './views/schedule.js';
import { renderStandingsView } from './views/standings.js';
import { renderLeadersView } from './views/leaders.js';
import { renderNewsView } from './views/news.js';
import { renderAwardsView } from './views/awards.js';
import { renderTeamDetailView } from './views/teamDetail.js';
import { renderPlayerDetailView } from './views/playerDetail.js';
import { renderMatchReportView } from './views/matchReport.js';
import { renderArchiveView } from './views/archive.js';
import { openMatchForm } from './views/matchForm.js';
import { addSeason, buildSeasonRecord, loadWorld, makeSeasonId, mergeSeasons, parseWorldBackup, previousCoaches, removeSeason, saveWorld, worldStats } from './coaches.js';
import { computeRankProgression, computeTieGroups, rankTeams } from './standings.js';
import { computeTeamForm, computeTeamFormMap, computeUpcomingFixtures } from './form.js';
import { computeHeadToHead } from './h2h.js';
import { computeNews } from './news.js';
import { computeOdds } from './odds.js';
import { buildAwardSummary, isSeasonFinished } from './awards.js';

const app = document.querySelector('#app');
applyTheme(getTheme());
let activeTab = 'dashboard';
let state = loadState();
let world = loadWorld();
let showArchive = false;

function persist(nextState) {
  state = saveState(nextState);
  render();
  if (!saveState.lastPersisted) {
    showToast(saveState.lastError, 'error');
  }
  return saveState.lastPersisted;
}

function persistWorld(nextWorld) {
  world = saveWorld(nextWorld);
  render();
  if (!saveWorld.lastPersisted) {
    showToast(saveWorld.lastError, 'error');
  }
  return saveWorld.lastPersisted;
}

function startLeague(nextState) {
  persist(nextState);
}

function archiveSeason({ silent = false } = {}) {
  if (!state) {
    return false;
  }
  if (!state.matches.some((match) => match.isPlayed)) {
    if (!silent) {
      showToast('本赛季还没有已结算的比赛，暂时无法归档', 'error');
    }
    return false;
  }
  const record = buildSeasonRecord(state, { id: makeSeasonId() });
  const result = addSeason(world, record);
  if (!result.added) {
    if (!silent) {
      showToast('归档失败：本赛季数据无法生成有效存档', 'error');
    }
    return false;
  }
  persistWorld(result.world);
  if (!silent) {
    showToast(result.replaced ? '已用最新结果更新世界档案' : '已归档到世界档案');
  }
  return true;
}

function removeArchivedSeason(seasonId) {
  const season = world.seasons.find((item) => item.id === seasonId);
  if (!season) {
    return;
  }
  if (!window.confirm(`确定把「${season.label}」移出世界档案吗？移除后教练记录会同步更新。建议先导出。`)) {
    return;
  }
  persistWorld(removeSeason(world, seasonId));
  showToast('已移出世界档案');
}

function resetLeague() {
  if (state && state.matches.some((match) => match.isPlayed)) {
    if (window.confirm('重置前，先把本赛季的成绩归档到「足球世界 · 档案」吗？')) {
      archiveSeason({ silent: true });
    }
  }
  if (!window.confirm('确定重置当前赛季吗？所有赛程、比分和球员数据都会被删除。')) {
    return;
  }
  if (!clearState()) {
    showToast('无法清除浏览器中的联赛数据', 'error');
    return;
  }
  state = null;
  activeTab = 'dashboard';
  render();
}

function getNextMatch(matches) {
  return matches.find((match) => !match.isPlayed) ?? null;
}

// 队名 → 归属玩家，供赛程表、积分榜低调标注球队归属。
function buildOwnerMap(config) {
  const map = {};
  for (const team of config.teamsA) map[team] = config.playerA;
  for (const team of config.teamsB) map[team] = config.playerB;
  return map;
}

const modalStack = [];

function pushModal({ ariaLabel, content, className = '' }) {
  const trigger = document.activeElement;

  const modal = el('div', {
    className: `modal${className ? ` ${className}` : ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': ariaLabel,
    tabindex: '-1',
  }, [
    el('button', {
      className: 'modal-close',
      type: 'button',
      'aria-label': '关闭',
      onClick: () => closeTop(),
    }, [pixelIcon('close', { size: 12 })]),
  ]);
  modal.append(content());

  const backdrop = el('div', {
    className: 'modal-backdrop',
    onClick: (event) => {
      if (event.target === backdrop) {
        closeTop();
      }
    },
  }, [modal]);

  document.body.classList.add('modal-open');
  document.body.append(backdrop);
  modalStack.push({ backdrop, modal, trigger });

  const firstInput = modal.querySelector('input, select, textarea');
  const focusTarget = firstInput || modal.querySelector('button');
  (focusTarget ?? modal).focus();
}

function closeTop() {
  const top = modalStack.pop();
  if (!top) {
    return;
  }
  top.backdrop.remove();
  if (modalStack.length === 0) {
    document.body.classList.remove('modal-open');
  }
  if (top.trigger && typeof top.trigger.focus === 'function' && top.trigger.isConnected) {
    top.trigger.focus();
  }
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeTop();
  }
});

// 战报入口：赛程、球队近期战绩、历史交锋、录入界面的历史交锋都能点进来。
function openMatchReport(matchId, { allowEdit = true } = {}) {
  const match = state.matches.find((item) => item.id === matchId);
  if (!match) {
    return;
  }
  pushModal({
    ariaLabel: '比赛战报',
    className: 'modal-report',
    content: () => renderMatchReportView(match, {
      ownerByTeam: buildOwnerMap(state.config),
      onEdit: allowEdit
        ? (target) => {
            closeTop();
            openEditor(target);
          }
        : null,
    }),
  });
}

function openEditor(match) {
  pushModal({
    ariaLabel: '录入比分',
    content: () => openMatchForm(match, {
      knownPlayers: collectKnownPlayers(state.matches),
      suspensions: getSuspensionsBeforeMatch(state.matches, match),
      h2h: computeHeadToHead(state.matches, match),
      onMatchClick: (matchId) => openMatchReport(matchId, { allowEdit: false }),
      onSave: (nextMatch) => {
        const nextState = updateMatch(state, match.id, () => nextMatch);
        if (isSeasonFinished(nextState.matches)) {
          activeTab = 'awards';
        }
        closeTop();
        if (persist(nextState)) {
          showToast('已保存比赛');
        }
      },
      onCancel: () => closeTop(),
    }),
  });
}

function openTeamDetail(team) {
  pushModal({
    ariaLabel: `${team} 队内数据`,
    content: () => renderTeamDetailView(team, computeTeamLeaders(state.matches, team), openPlayerDetail, {
      form: computeTeamForm(state.matches, team, 5),
      upcoming: computeUpcomingFixtures(state.matches, team, 5),
      season: computeTeamForm(state.matches, team, 0),
      progression: computeRankProgression(state.config, state.matches, team),
      totalTeams: state.config.teamsA.length + state.config.teamsB.length,
      discipline: computeTeamDiscipline(state.matches, team),
      onMatchClick: (matchId) => openMatchReport(matchId),
    }),
  });
}

// 从所有已记录的比赛里汇总「有数据」的球员，按球队分组，供改名时挑选。
function collectRoster(matches, config) {
  const teamOrder = [...config.teamsA, ...config.teamsB];
  const namesByTeam = new Map(teamOrder.map((team) => [team, new Set()]));
  const seen = new Set();
  const add = (team, name) => {
    const clean = String(name ?? '').trim();
    if (!team || !clean) return;
    const key = `${team}::${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!namesByTeam.has(team)) namesByTeam.set(team, new Set());
    namesByTeam.get(team).add(clean);
  };

  for (const match of matches) {
    if (!match) continue;
    const sides = [
      [match.homeTeam, match.homeScorers], [match.awayTeam, match.awayScorers],
      [match.homeTeam, match.homeAssists], [match.awayTeam, match.awayAssists],
      [match.homeTeam, match.homePlayerCards], [match.awayTeam, match.awayPlayerCards],
    ];
    for (const [team, list] of sides) {
      for (const entry of list ?? []) add(team, entry?.name);
    }
    if (match.mvp?.team && match.mvp?.name) add(match.mvp.team, match.mvp.name);
  }

  const roster = [];
  for (const [team, names] of namesByTeam) {
    for (const name of [...names].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))) {
      roster.push({ team, name });
    }
  }
  return roster;
}

// 球员改名：只留一个低调小入口 → 按球队分组选人 → 输入新名字；改名同步刷新该球员每场比赛。
function openRenamePicker() {
  const roster = collectRoster(state.matches, state.config);
  if (roster.length === 0) {
    showToast('还没有可改名的球员，先录入一场比赛吧', 'error');
    return;
  }

  const optionsByTeam = new Map();
  roster.forEach((player, index) => {
    if (!optionsByTeam.has(player.team)) optionsByTeam.set(player.team, []);
    optionsByTeam.get(player.team).push(el('option', { value: String(index), text: player.name }));
  });

  const select = el('select', {}, [...optionsByTeam].map(([team, options]) => (
    el('optgroup', { label: team }, options)
  )));

  let value = roster[0].name;
  const input = el('input', { type: 'text', value });
  const errorBox = el('div', { className: 'error' });
  input.addEventListener('input', (event) => {
    value = event.target.value;
  });

  // 切换球员时把输入框预填成当前名字，方便直接改。
  select.addEventListener('change', () => {
    const picked = roster[Number(select.value)];
    if (picked) {
      value = picked.name;
      input.value = picked.name;
    }
    errorBox.textContent = '';
  });

  const form = el('div', { className: 'panel rename-form' }, [
    el('h3', { text: '球员改名' }),
    el('p', { className: 'muted', text: '先按球队选择球员，再输入新名字；改名会同步更新他在每场比赛里的进球、助攻、牌务和全场最佳。' }),
    el('label', { className: 'field' }, [
      el('span', { text: '球员' }),
      select,
    ]),
    el('label', { className: 'field' }, [
      el('span', { text: '新名字' }),
      input,
    ]),
    errorBox,
    el('div', { className: 'toolbar' }, [
      el('button', {
        className: 'button primary',
        type: 'button',
        text: '确认改名',
        onClick: () => {
          const picked = roster[Number(select.value)];
          const next = value.trim();
          if (!picked) {
            return;
          }
          if (!next) {
            errorBox.textContent = '名字不能为空';
            return;
          }
          if (next === picked.name) {
            closeTop();
            return;
          }
          closeTop();
          if (persist(renamePlayer(state, picked.team, picked.name, next))) {
            showToast(`已把 ${picked.team} 的 ${picked.name} 改名为 ${next}`);
          }
        },
      }),
      el('button', { className: 'button', type: 'button', text: '取消', onClick: () => closeTop() }),
    ]),
  ]);

  pushModal({ ariaLabel: '球员改名', content: () => form });
}

function openPlayerDetail(player) {
  const detail = computePlayerDetail(state.matches, player.name, player.team);
  if (!detail) {
    return;
  }
  const nextTeamMatch = state.matches.find((match) => !match.isPlayed && (match.homeTeam === player.team || match.awayTeam === player.team));
  if (nextTeamMatch) {
    const suspension = getSuspensionsBeforeMatch(state.matches, nextTeamMatch).find((item) => item.name === player.name && item.team === player.team);
    detail.pendingSuspension = suspension?.pendingSuspension ?? 0;
  }
  pushModal({
    ariaLabel: `${player.name} 球员数据`,
    content: () => renderPlayerDetailView(detail),
  });
}

function downloadJson(data, filename) {
  const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function exportBackup() {
  downloadJson(serializeState(state), `efootball-league-备份-${today()}.json`);
  showToast('已导出备份文件');
}

function exportWorld() {
  if (world.seasons.length === 0) {
    showToast('世界档案还是空的，没有可导出的内容', 'error');
    return;
  }
  downloadJson(world, `efootball-足球世界-${today()}.json`);
  showToast('已导出世界档案');
}

function exportSeason(seasonId) {
  const season = world.seasons.find((item) => item.id === seasonId);
  if (!season) {
    return;
  }
  const safeLabel = season.label.replace(/[\\/:*?"<>|\s]+/g, '-');
  downloadJson(season, `efootball-赛季-${safeLabel}-${today()}.json`);
  showToast('已导出该赛季存档');
}

function importBackup() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const result = parseBackup(String(reader.result ?? ''));
      if (result.error) {
        window.alert(result.error);
        return;
      }
      if (!window.confirm('导入将覆盖当前所有数据，确定继续吗？')) {
        return;
      }
      if (persist(result.state)) {
        showToast('已导入备份');
      }
    });
    reader.readAsText(file);
  });
  input.click();
}

function importWorld() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const result = parseWorldBackup(String(reader.result ?? ''));
      if (result.error) {
        window.alert(result.error);
        return;
      }
      const merged = mergeSeasons(world, result.seasons);
      if (merged.added === 0) {
        showToast('这些赛季都已经在世界里了，无需重复导入', 'error');
        return;
      }
      persistWorld(merged.world);
      showToast(`已把 ${merged.added} 个赛季导入世界档案`);
    });
    reader.readAsText(file);
  });
  input.click();
}

function openArchive() {
  showArchive = true;
  render();
}

function closeArchive() {
  showArchive = false;
  render();
}

function archiveCurrent() {
  if (!state) {
    return null;
  }
  const sourceId = String(state.createdAt ?? '');
  const existing = sourceId ? world.seasons.find((item) => item.sourceId === sourceId) : null;
  return {
    coachA: state.config.playerA,
    coachB: state.config.playerB,
    complete: isSeasonFinished(state.matches),
    played: state.matches.filter((match) => match.isPlayed).length,
    total: state.matches.length,
    archived: Boolean(existing),
    archivedPlayed: existing ? existing.playedMatches : 0,
  };
}

// 联赛页里的「足球世界」入口：一条醒目横幅，替掉原来右上角那个不起眼的小按钮。
function worldStrip() {
  const stats = worldStats(world);
  return el('section', { className: 'world-strip' }, [
    el('div', { className: 'world-strip-main' }, [
      el('span', { className: 'world-strip-logo' }, getTheme() === 'classic'
        ? [el('span', { className: 'world-strip-emoji', text: '📚', 'aria-hidden': 'true' })]
        : [pixelIcon('book')]),
      el('div', {}, [
        el('h2', { className: 'world-strip-title', text: '足球世界 · 档案' }),
        el('p', {
          className: 'world-strip-sub',
          text: stats.seasons > 0
            ? `已收进 ${stats.seasons} 个赛季 · ${stats.coaches} 位教练 · ${stats.matches} 场已结算比赛`
            : '把本赛季归档后，跨赛季的教练荣誉与纪录都会留在这里',
        }),
      ]),
    ]),
    el('button', { className: 'world-strip-enter', type: 'button', text: '进入足球世界', onClick: openArchive }),
  ]);
}

function renderArchive() {
  clear(app);
  const archiveView = renderArchiveView({
    world,
    current: archiveCurrent(),
    onArchive: () => archiveSeason(),
    onBack: closeArchive,
    onExportWorld: exportWorld,
    onImportWorld: importWorld,
    onExportSeason: exportSeason,
    onRemoveSeason: removeArchivedSeason,
  });
  archiveView.prepend(el('div', { className: 'page-topbar' }, [el('span', { className: 'page-topbar-spacer' }), createThemeToggle(() => render())]));
  app.append(archiveView);
}

function renderSetup() {
  clear(app);
  const sampleConfig = {
    playerA: '玩家A',
    playerB: '玩家B',
    matchesPerPair: 2,
    teamsA: ['皇家马德里', '拜仁慕尼黑', '曼城', '阿森纳'],
    teamsB: ['巴塞罗那', '巴黎圣日耳曼', '利物浦', '国际米兰'],
  };
  const setupView = renderSetupView({
    onStart: startLeague,
    sampleConfig,
    onImport: importBackup,
    coaches: previousCoaches(world),
    archiveCount: world.seasons.length,
    onOpenArchive: openArchive,
  });
  setupView.prepend(el('div', { className: 'page-topbar' }, [el('span', { className: 'page-topbar-spacer' }), createThemeToggle(() => render())]));
  app.append(setupView);
}

function navItem(key, tab, label, icon) {
  return el('button', {
    className: `game-nav-item${activeTab === tab ? ' is-active' : ''}`,
    type: 'button',
    'aria-current': activeTab === tab ? 'page' : null,
    onClick: () => {
      activeTab = key;
      render();
    },
  }, [pixelIcon(icon), el('span', { text: label })]);
}

function themeActions() {
  return el('div', { className: 'banner-toolbar' }, [
    el('button', { className: 'button', type: 'button', text: '导出', onClick: exportBackup }),
    el('button', { className: 'button', type: 'button', text: '导入', onClick: importBackup }),
    el('button', { className: 'button ghost', type: 'button', text: '重置', onClick: resetLeague }),
    createThemeToggle(() => render()),
  ]);
}

// 常规模式的顶栏：沿用原版 styles.css 的浅色 brand-banner，不出现像素 HUD/菜单。
function classicHeader() {
  return el('div', { className: 'brand-banner classic-header' }, [
    el('div', { className: 'brand-main' }, [
      el('span', { className: 'brand-logo', text: '⚽' }),
      el('div', { className: 'brand' }, [
        el('h1', { text: 'eFootball League' }),
        el('p', { className: 'brand-sub', text: `${state.config.playerA} 对 ${state.config.playerB} 的俱乐部联赛` }),
      ]),
    ]),
    themeActions(),
  ]);
}

function gameHud(seasonFinished) {
  return el('header', { className: 'game-hud' }, [
    el('div', { className: 'hud-brand' }, [
      el('div', { className: 'hud-emblem', 'aria-hidden': 'true' }, [pixelIcon('ball', { size: 32 })]),
      el('div', { className: 'hud-wordmark' }, [
        el('span', { className: 'hud-title', text: 'eFOOTBALL CLUB' }),
        el('span', { className: 'hud-sub', text: `${state.config.playerA} vs ${state.config.playerB} · PIXEL LEAGUE` }),
      ]),
    ]),
    el('div', { className: 'hud-status' }, [
      el('span', { className: 'status-dot', 'aria-hidden': 'true' }),
      el('span', { className: 'status-text', text: seasonFinished ? 'SEASON COMPLETE' : 'MATCHDAY LIVE' }),
    ]),
    el('div', { className: 'hud-actions' }, [
      el('button', { className: 'button', type: 'button', onClick: exportBackup }, [
        iconText('export', '导出'),
      ]),
      el('button', { className: 'button', type: 'button', onClick: importBackup }, [
        iconText('import', '导入'),
      ]),
      el('button', { className: 'button ghost', type: 'button', onClick: resetLeague }, [
        iconText('reset', '重置'),
      ]),
      createThemeToggle(() => render()),
    ]),
    el('nav', { className: 'game-nav', 'aria-label': '联赛菜单' }, [
      navItem('dashboard', 'dashboard', '总览', 'menu'),
      navItem('schedule', 'schedule', '赛程', 'calendar'),
      navItem('standings', 'standings', '球队榜', 'chart'),
      navItem('leaders', 'leaders', '球员榜', 'boot'),
      navItem('news', 'news', '新闻', 'newspaper'),
      seasonFinished ? navItem('awards', 'awards', '颁奖', 'trophy') : null,
      el('button', {
        className: 'game-nav-item' + (showArchive ? ' is-active' : ''),
        type: 'button',
        onClick: openArchive,
      }, [pixelIcon('book'), el('span', { text: '足球世界' })]),
    ]),
  ]);
}

function renderLeague() {
  const nextMatch = getNextMatch(state.matches);
  const rankedTeams = rankTeams(state.config, state.matches);
  const formByTeam = computeTeamFormMap(state.matches, [...state.config.teamsA, ...state.config.teamsB], 5);
  const leaders = computeLeaders(state.matches);
  const seasonFinished = isSeasonFinished(state.matches);
  if (!seasonFinished && activeTab === 'awards') {
    activeTab = 'dashboard';
  }
  const playerStats = computePlayerStats(state.matches);
  const summary = buildAwardSummary(state.awards ?? {}, {
    rankedTeams,
    playerStats,
  });
  const ownerByTeam = buildOwnerMap(state.config);
  const news = computeNews({ config: state.config, matches: state.matches, leaders });
  const odds = computeOdds({ config: state.config, matches: state.matches });
  const playedCount = state.matches.filter((match) => match.isPlayed).length;

  clear(app);

  // 详情视图按需渲染：内容与既有视图完全一致，只在前面加一条“返回总览”。
  const detailViews = {
    next: () => renderNextMatchView(nextMatch, openEditor, nextMatch ? getSuspensionsBeforeMatch(state.matches, nextMatch) : [], nextMatch
      ? {
          h2h: computeHeadToHead(state.matches, nextMatch),
          homeForm: computeTeamForm(state.matches, nextMatch.homeTeam, 5),
          awayForm: computeTeamForm(state.matches, nextMatch.awayTeam, 5),
          onMatchClick: (matchId) => openMatchReport(matchId),
        }
      : {}),
    schedule: () => renderScheduleView(state.matches, openEditor, ownerByTeam, (match) => openMatchReport(match.id)),
    standings: () => renderStandingsView(rankedTeams, openTeamDetail, {
      formByTeam,
      ownerByTeam,
      tables: {
        overall: { label: '总积分榜', ranked: rankedTeams, tieGroups: computeTieGroups(state.config, state.matches) },
        home: { label: '主场积分榜', ranked: rankTeams(state.config, state.matches, { side: 'home' }) },
        away: { label: '客场积分榜', ranked: rankTeams(state.config, state.matches, { side: 'away' }) },
        recent: { label: '近十场积分榜', ranked: rankTeams(state.config, state.matches, { recent: 10 }) },
      },
    }),
    leaders: () => renderLeadersView(leaders, openPlayerDetail, openRenamePicker),
    news: () => renderNewsView({ news, odds, playedCount }),
    awards: () => {
      const championTeam = rankedTeams[0]?.team;
      const championProgression = championTeam
        ? computeRankProgression(state.config, state.matches, championTeam)
        : [];
      return renderAwardsView({
        seasonFinished,
        summary,
        players: playerStats,
        rankedTeams,
        championProgression,
        totalTeams: state.config.teamsA.length + state.config.teamsB.length,
      });
    },
  };

  const content = activeTab === 'dashboard'
    ? renderDashboard({
        nextMatch,
        matches: state.matches,
        rankedTeams,
        leaders,
        news,
        seasonFinished,
        onOpen: (key) => {
          activeTab = key;
          render();
        },
      })
    : el('div', { className: 'detail-view' }, [
        el('div', { className: 'detail-bar' }, [
          el('button', {
            className: 'back-button',
            type: 'button',
            text: '← 返回总览',
            onClick: () => {
              activeTab = 'dashboard';
              render();
            },
          }),
        ]),
        detailViews[activeTab](),
      ]);

  const total = state.matches.length;
  const played = state.matches.filter((match) => match.isPlayed).length;
  const percent = total > 0 ? Math.round((played / total) * 100) : 0;

  const maxRound = state.matches.reduce((max, match) => Math.max(max, match.round), 0);
  const upcomingRounds = state.matches.filter((match) => !match.isPlayed).map((match) => match.round);
  const currentRound = upcomingRounds.length > 0 ? Math.min(...upcomingRounds) : maxRound;
  const progressCard = el('div', { className: 'progress-card' }, [
    el('div', { className: 'progress-info' }, [
      el('span', { className: 'progress-kicker', text: 'SEASON PROGRESS' }),
      el('span', { className: 'progress-nums' }, [
        el('span', { className: 'done', text: String(played) }),
        el('span', { className: 'total', text: ` / ${total} 场 · 第 ${currentRound} 轮` }),
      ]),
    ]),
    el('div', {
      className: 'progress-track',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': String(total),
      'aria-valuenow': String(played),
      'aria-label': `赛季进度 ${percent}%`,
    }, [
      el('div', {
        className: seasonFinished ? 'progress-fill done' : 'progress-fill',
        style: `width: ${percent}%`,
      }),
    ]),
    seasonFinished
      ? el('span', { className: 'progress-badge finished', text: '赛季完成 · SEASON CLEAR' })
      : null,
  ]);

  fadeIn(content);

  const shellHeader = getTheme() === 'classic'
    ? classicHeader(seasonFinished)
    : gameHud(seasonFinished);

  app.append(
    el('div', { className: 'app-shell' }, getTheme() === 'classic'
      ? [shellHeader, progressCard, worldStrip(), content]
      : [shellHeader, el('div', { className: 'hud-progress-row' }, [progressCard, worldStrip()]), content])
  );
}

function render() {
  if (showArchive) {
    renderArchive();
    return;
  }
  if (!state) {
    renderSetup();
    return;
  }
  renderLeague();
}

render();
