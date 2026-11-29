function createTeamStats(team) {
  return {
    team,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    fairPlayPoints: 0,
    needsPlayoff: false,
  };
}

function updateStats(stats, forGoals, againstGoals, cards) {
  const next = {
    ...stats,
    played: stats.played + 1,
    goalsFor: stats.goalsFor + forGoals,
    goalsAgainst: stats.goalsAgainst + againstGoals,
    goalDifference: stats.goalDifference + (forGoals - againstGoals),
    fairPlayPoints: stats.fairPlayPoints + (cards.yellow ?? 0) + (cards.red ?? 0) * 3,
  };

  if (forGoals > againstGoals) {
    next.wins += 1;
    next.points += 3;
  } else if (forGoals < againstGoals) {
    next.losses += 1;
  } else {
    next.draws += 1;
    next.points += 1;
  }

  return next;
}

function compareOverall(left, right) {
  return (
    right.points - left.points ||
    right.goalDifference - left.goalDifference ||
    right.goalsFor - left.goalsFor ||
    left.fairPlayPoints - right.fairPlayPoints ||
    left.team.localeCompare(right.team, 'zh-Hans-CN')
  );
}

// 两个球队之间已结算交手的记录（从 teamA 视角）。
function headToHeadRecord(teamA, teamB, matches, playedOnly = true) {
  let played = 0;
  let aWins = 0;
  let draws = 0;
  let bWins = 0;
  let aGoals = 0;
  let bGoals = 0;

  for (const match of matches) {
    if (playedOnly && !match.isPlayed) {
      continue;
    }
    const involved =
      (match.homeTeam === teamA && match.awayTeam === teamB) ||
      (match.homeTeam === teamB && match.awayTeam === teamA);
    if (!involved) {
      continue;
    }

    const aFor = match.homeTeam === teamA ? match.homeGoals : match.awayGoals;
    const bFor = match.homeTeam === teamA ? match.awayGoals : match.homeGoals;
    played += 1;
    aGoals += aFor;
    bGoals += bFor;
    if (aFor > bFor) aWins += 1;
    else if (aFor < bFor) bWins += 1;
    else draws += 1;
  }

  return { played, aWins, draws, bWins, aGoals, bGoals, aDiff: aGoals - bGoals };
}

// 两两比较的「胜负关系」：只看这一对球队。先比相互比赛积分（直接对话里拿到的分），
// 积分相同再比相互净胜球；从没交过手（同一教练的球队之间必然如此）才退回整体数据。
// 返回 -1 表示 left 应排在 right 前面，1 表示相反，0 表示两队各项数据完全持平。
// 注意这里故意不掺入队名：队名只在最终稳定排序时才用，避免把随机的字母顺序当成战绩。
function pairSign(left, right, matches) {
  const h2h = headToHeadRecord(left.team, right.team, matches);
  const leftPoints = h2h.aWins * 3 + h2h.draws;
  const rightPoints = h2h.bWins * 3 + h2h.draws;
  const diff =
    rightPoints - leftPoints ||
    (h2h.played > 0 ? -h2h.aDiff : 0) ||
    right.goalDifference - left.goalDifference ||
    right.goalsFor - left.goalsFor ||
    left.fairPlayPoints - right.fairPlayPoints;
  if (diff < 0) return -1;
  if (diff > 0) return 1;
  return 0;
}

function compareTwoTeamTie(left, right, matches, canRequirePlayoff) {
  const h2h = headToHeadRecord(left.team, right.team, matches);
  // 相互比赛积分：直接对话里两队各自拿到的分（平局对双方一样，差的就是谁赢得多）。
  const leftPoints = h2h.aWins * 3 + h2h.draws;
  const rightPoints = h2h.bWins * 3 + h2h.draws;
  const leftHeadDiff = h2h.aDiff;
  const rightHeadDiff = -h2h.aDiff;

  const cmp =
    rightPoints - leftPoints ||
    rightHeadDiff - leftHeadDiff ||
    right.goalDifference - left.goalDifference ||
    right.goalsFor - left.goalsFor ||
    left.fairPlayPoints - right.fairPlayPoints ||
    left.team.localeCompare(right.team, 'zh-Hans-CN');

  const isTotallyTied =
    leftPoints === rightPoints &&
    leftHeadDiff === rightHeadDiff &&
    left.goalDifference === right.goalDifference &&
    left.goalsFor === right.goalsFor &&
    left.fairPlayPoints === right.fairPlayPoints;

  const ordered = cmp <= 0 ? [left, right] : [right, left];
  if (isTotallyTied && canRequirePlayoff) {
    return ordered.map((item) => ({ ...item, needsPlayoff: true }));
  }

  return ordered.map((item) => ({ ...item, needsPlayoff: false }));
}

// 三队及以上同分：不再拿整组凑一张迷你榜（那样交手场次多的队天然占便宜），
// 改为两两比较——两支队之间谁在直接对话里占优谁在前，从没打过的才退回整体净胜球。
// 用「康奈尔得分」累计每队在两两比较里赢了几对、输了几对，天然能处理 A>B>C>A 这种成环的情况；
// 得分相同的再用整体数据（净胜球 / 进球 / 公平竞赛 / 队名）兜底，保证结果稳定。
function pairwiseOrder(group, matches) {
  const tally = new Map(group.map((item) => [item.team, 0]));

  for (const left of group) {
    for (const right of group) {
      if (left === right) continue;
      const sign = pairSign(left, right, matches);
      if (sign < 0) tally.set(left.team, tally.get(left.team) + 1);
      else if (sign > 0) tally.set(left.team, tally.get(left.team) - 1);
    }
  }

  return group
    .slice()
    .sort((left, right) => {
      const scoreDiff = tally.get(right.team) - tally.get(left.team);
      if (scoreDiff !== 0) return scoreDiff;
      const sign = pairSign(left, right, matches);
      if (sign !== 0) return sign;
      return compareOverall(left, right);
    });
}

function markIfFullyTied(items, canRequirePlayoff) {
  const first = items[0];
  const same = items.every((item) => {
    return (
      item.points === first.points &&
      item.goalDifference === first.goalDifference &&
      item.goalsFor === first.goalsFor &&
      item.fairPlayPoints === first.fairPlayPoints
    );
  });

  if (same && canRequirePlayoff) {
    return items.map((item) => ({ ...item, needsPlayoff: true }));
  }

  return items.map((item) => ({ ...item, needsPlayoff: false }));
}

// 每队的「最近 count 场」：先按场次排出该队自己的比赛，再取最后 count 场。
function recentTeamMatches(matches, team, count) {
  return matches
    .filter((match) => match?.isPlayed && (match.homeTeam === team || match.awayTeam === team))
    .slice()
    .sort((left, right) => Number(left.matchNumber ?? 0) - Number(right.matchNumber ?? 0))
    .slice(-count);
}

// 积分榜。默认统计全部已结算比赛；options 可指定只看主场 / 客场，或只看每队最近若干场。
export function computeStandings(config, matches, options = {}) {
  const teams = [...config.teamsA, ...config.teamsB];
  const stats = new Map(teams.map((team) => [team, createTeamStats(team)]));
  const side = options.side === 'home' || options.side === 'away' ? options.side : null;
  const recent = Number.isFinite(options.recent) && options.recent > 0 ? Math.floor(options.recent) : null;

  const addToTeam = (team, forGoals, againstGoals, cards) => {
    stats.set(team, updateStats(stats.get(team), forGoals, againstGoals, cards));
  };

  if (recent) {
    for (const team of teams) {
      let teamStats = createTeamStats(team);
      for (const match of recentTeamMatches(matches, team, recent)) {
        const isHome = match.homeTeam === team;
        teamStats = updateStats(
          teamStats,
          isHome ? match.homeGoals : match.awayGoals,
          isHome ? match.awayGoals : match.homeGoals,
          isHome ? match.homeCards : match.awayCards
        );
      }
      stats.set(team, teamStats);
    }
  } else {
    for (const match of matches) {
      if (!match.isPlayed) {
        continue;
      }
      // 主 / 客场榜只把「作为该方出场」的那一侧计入，另一队这一场不计。
      if (!side || side === 'home') {
        addToTeam(match.homeTeam, match.homeGoals, match.awayGoals, match.homeCards);
      }
      if (!side || side === 'away') {
        addToTeam(match.awayTeam, match.awayGoals, match.homeGoals, match.awayCards);
      }
    }
  }

  return [...stats.values()];
}

// 某队「每一轮结束后」的排名快照，用于球队详情里的赛季排名折线图。
// 逐轮累积已完成的比赛再排名，避免只打了一半的一轮造成排名抖动。
export function computeRankProgression(config, matches, team) {
  const played = (Array.isArray(matches) ? matches : []).filter((match) => match?.isPlayed);
  const rounds = [...new Set(played.map((match) => match.round))].sort((left, right) => left - right);
  const progression = [];

  for (const round of rounds) {
    const upto = played.filter((match) => match.round <= round);
    const ranked = rankTeams(config, upto);
    const entry = ranked.find((item) => item.team === team);
    if (!entry) {
      continue;
    }
    progression.push({
      round,
      rank: entry.rank,
      points: entry.points,
      played: entry.played,
      isLeader: entry.rank === 1,
    });
  }

  return progression;
}

// 同分集团：积分相同的球队归成一组，并附上它们「两两之间」的直接交手记录，
// 积分榜视图可以展开它，看清同分时到底是靠哪几场直接对话（或净胜球）分出的先后。
export function computeTieGroups(config, matches) {
  const ranked = rankTeams(config, matches);
  const groups = [];

  let index = 0;
  while (index < ranked.length) {
    const start = index;
    const points = ranked[index].points;
    index += 1;
    while (index < ranked.length && ranked[index].points === points) {
      index += 1;
    }

    const members = ranked.slice(start, index);
    if (members.length < 2) {
      continue;
    }
    // 赛季还没开打时所有队都是 0 分，排成一个大集团；这种「空同分」没有可比性，跳过。
    if (members.every((item) => item.played === 0)) {
      continue;
    }

    const rows = members.map((item) => ({
      ...item,
      versus: members
        .filter((other) => other.team !== item.team)
        .map((other) => {
          const h2h = headToHeadRecord(item.team, other.team, matches);
          return {
            team: other.team,
            played: h2h.played,
            wins: h2h.aWins,
            draws: h2h.draws,
            losses: h2h.bWins,
            // 相互比赛积分：这支队在与对手的直接对话里拿到的分。
            points: h2h.aWins * 3 + h2h.draws,
            goalDifference: h2h.aDiff,
          };
        }),
    }));
    groups.push({ points, teams: members.map((item) => item.team), rows });
  }

  return groups;
}

// 排名。默认按积分 → 相互战绩 → 净胜球…；派生榜（主/客/近十场）不套用相互战绩，
// 因为那些榜的比较口径本身就变了，强行拿全场交手来比只会失真，于是退回整体数据。
export function rankTeams(config, matches, options = {}) {
  const standings = computeStandings(config, matches, options);
  const ordered = standings.slice().sort(compareOverall);
  const useHeadToHead = !options.side && !options.recent;
  const result = [];
  const isSeasonComplete = matches.length > 0 && matches.every((match) => match.isPlayed);
  let index = 0;
  let rank = 1;

  while (index < ordered.length) {
    const current = ordered[index];
    const group = [current];
    index += 1;

    while (index < ordered.length && ordered[index].points === current.points) {
      group.push(ordered[index]);
      index += 1;
    }

    if (group.length === 1) {
      result.push({ ...group[0], rank, needsPlayoff: false });
      rank += 1;
      continue;
    }

    if (useHeadToHead && group.length === 2) {
      const resolved = compareTwoTeamTie(group[0], group[1], matches, isSeasonComplete);
      for (const item of resolved) {
        result.push({ ...item, rank });
        rank += 1;
      }
      continue;
    }

    const resolved = useHeadToHead
      ? pairwiseOrder(group, matches)
      : group.slice().sort(compareOverall);
    const flagged = markIfFullyTied(resolved, isSeasonComplete);
    for (const item of flagged) {
      result.push({ ...item, rank });
      rank += 1;
    }
  }

  return result;
}
