import { computePlayerStats } from './leaders.js';

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function normalizeText(value) {
  return String(value ?? '').trim();
}

function sortByScorer(left, right) {
  return right.goals - left.goals || right.assists - left.assists || left.name.localeCompare(right.name, 'zh-Hans-CN');
}

function sortByAssister(left, right) {
  return right.assists - left.assists || right.goals - left.goals || left.name.localeCompare(right.name, 'zh-Hans-CN');
}

function getWinners(items, comparator, primaryField, secondaryField) {
  const sorted = [...items].sort(comparator);
  if (sorted.length === 0) {
    return [];
  }
  const topPrimary = sorted[0][primaryField];
  const topSecondary = sorted[0][secondaryField];
  return sorted.filter((item) => item[primaryField] === topPrimary && item[secondaryField] === topSecondary);
}

export function isSeasonFinished(matches) {
  return matches.length > 0 && matches.every((match) => match.isPlayed);
}

export function validateAwardSettings(settings) {
  const prizeKeys = ['firstPlace', 'secondPlace', 'thirdPlace', 'topScorer', 'topAssist', 'fmvp'];
  for (const key of prizeKeys) {
    if (!isNonNegativeInteger(Number(settings?.[key]))) {
      return `${key} 奖金必须是非负整数元`;
    }
  }
  return null;
}

export function normalizeAwardSettings(settings) {
  return {
    firstPlace: Number(settings?.firstPlace ?? 0),
    secondPlace: Number(settings?.secondPlace ?? 0),
    thirdPlace: Number(settings?.thirdPlace ?? 0),
    topScorer: Number(settings?.topScorer ?? 0),
    topAssist: Number(settings?.topAssist ?? 0),
    fmvp: Number(settings?.fmvp ?? 0),
    fmvpPlayerName: normalizeText(settings?.fmvpPlayerName),
    fmvpTeam: normalizeText(settings?.fmvpTeam),
  };
}

export function buildAwardSummary(awardSettings, { rankedTeams, playerStats }) {
  const prizes = normalizeAwardSettings(awardSettings);
  const eligibleScorers = playerStats.filter((item) => item.goals > 0);
  const eligibleAssisters = playerStats.filter((item) => item.assists > 0);
  const podium = rankedTeams.slice(0, 3).map((team, index) => ({
    rank: team.rank,
    team: team.team,
    prize: [prizes.firstPlace, prizes.secondPlace, prizes.thirdPlace][index] ?? 0,
    needsPlayoff: team.needsPlayoff,
  }));

  const scorerWinners = getWinners(eligibleScorers, sortByScorer, 'goals', 'assists');
  const assistWinners = getWinners(eligibleAssisters, sortByAssister, 'assists', 'goals');

  // 金球奖不再手动评选：直接颁给本赛季当选全场最佳次数最多的球员。
  // 若本赛季没有任何 MVP 记录，才退回存档里旧的手动选择（兼容老备份与测试）。
  const goldenBall = pickGoldenBall(playerStats);
  const fmvp = goldenBall
    ? { name: goldenBall.name, team: goldenBall.team, prize: prizes.fmvp }
    : { name: prizes.fmvpPlayerName, team: prizes.fmvpTeam, prize: prizes.fmvp };

  return {
    podium,
    topScorer: {
      prize: prizes.topScorer,
      winners: scorerWinners,
    },
    topAssist: {
      prize: prizes.topAssist,
      winners: assistWinners,
    },
    fmvp,
  };
}

// 金球奖得主：MVP 次数最多者优先，次数相同再看 MVP 总分、进球、助攻，最后按姓名稳定排序。
function pickGoldenBall(playerStats) {
  const eligible = playerStats.filter((item) => Number(item.mvpCount) > 0);
  if (eligible.length === 0) {
    return null;
  }
  return [...eligible].sort((left, right) =>
    Number(right.mvpCount ?? 0) - Number(left.mvpCount ?? 0) ||
    Number(right.mvpScoreTotal ?? 0) - Number(left.mvpScoreTotal ?? 0) ||
    Number(right.goals ?? 0) - Number(left.goals ?? 0) ||
    Number(right.assists ?? 0) - Number(left.assists ?? 0) ||
    left.name.localeCompare(right.name, 'zh-Hans-CN')
  )[0];
}

export function buildSeasonAwards(state, rankedTeams) {
  return buildAwardSummary(state.awards ?? {}, {
    rankedTeams,
    playerStats: computePlayerStats(state.matches),
  });
}
