import { describe, expect, it } from 'vitest';
import { computeRankProgression, computeStandings, computeTieGroups, rankTeams } from '../src/standings.js';

function createMatch(homeTeam, awayTeam, homeGoals, awayGoals, homeCards = { yellow: 0, red: 0 }, awayCards = { yellow: 0, red: 0 }, round = 1) {
  return {
    isPlayed: true,
    homeTeam,
    awayTeam,
    homeGoals,
    awayGoals,
    homeCards,
    awayCards,
    round,
    homeScorers: [],
    awayScorers: [],
    homeAssists: [],
    awayAssists: [],
  };
}

describe('computeStandings', () => {
  it('computes core totals', () => {
    const standings = computeStandings(
      { teamsA: ['巴西'], teamsB: ['巴塞罗那'] },
      [createMatch('巴西', '巴塞罗那', 2, 1, { yellow: 1, red: 0 }, { yellow: 0, red: 1 })]
    );

    expect(standings.find((team) => team.team === '巴西')).toMatchObject({ points: 3, wins: 1, goalsFor: 2, goalsAgainst: 1, fairPlayPoints: 1 });
    expect(standings.find((team) => team.team === '巴塞罗那')).toMatchObject({ points: 0, losses: 1, goalsFor: 1, goalsAgainst: 2, fairPlayPoints: 3 });
  });

  it('counts yellow cards as 1 and red cards as 3', () => {
    const standings = computeStandings(
      { teamsA: ['巴西'], teamsB: ['巴塞罗那'] },
      [createMatch('巴西', '巴塞罗那', 0, 0, { yellow: 2, red: 1 }, { yellow: 0, red: 0 })]
    );

    expect(standings.find((team) => team.team === '巴西').fairPlayPoints).toBe(5);
  });

  it('returns zeroed stats for unplayed teams', () => {
    const standings = computeStandings(
      { teamsA: ['巴西'], teamsB: ['巴塞罗那'] },
      []
    );
    expect(standings).toHaveLength(2);
    expect(standings[0]).toMatchObject({ played: 0, points: 0, goalDifference: 0 });
  });
});

describe('rankTeams', () => {
  it('orders by points and goal difference', () => {
    const ranked = rankTeams(
      { teamsA: ['A', 'B'], teamsB: ['C', 'D'] },
      [
        createMatch('A', 'C', 2, 0),
        createMatch('B', 'D', 0, 1),
      ]
    );

    expect(ranked[0].team).toBe('A');
    expect(ranked[0].rank).toBe(1);
  });

  it('uses head-to-head for tied teams', () => {
    const ranked = rankTeams(
      { teamsA: ['A'], teamsB: ['B'] },
      [
        createMatch('A', 'B', 2, 1),
        createMatch('B', 'A', 3, 1),
      ]
    );

    expect(ranked[0].team).toBe('B');
    expect(ranked[1].team).toBe('A');
  });

  it('ranks by mutual points before mutual goal difference', () => {
    // A、B 同积 6 分：直接对话 A 两胜一负，相互积分 6:3 占优；
    // 但相互净胜球是 A −3 / B +3，单看净胜球会把 B 抬到前面。规则要求先比相互积分，所以 A 排前。
    const ranked = rankTeams(
      { teamsA: ['A', 'C'], teamsB: ['B', 'D'] },
      [
        createMatch('A', 'B', 1, 0),
        createMatch('B', 'A', 0, 1),
        createMatch('A', 'B', 0, 5),
        createMatch('B', 'C', 2, 0),
      ]
    );

    expect(ranked[0].team).toBe('A');
    expect(ranked[1].team).toBe('B');
  });

  it('orders a four-way tie by direct results before overall goal difference', () => {
    // 皇家马德里 / 利物浦 / 曼联 同属一个教练，彼此从没交手；曼城属于另一个教练。
    // 曼城输给皇马、赢过利物浦和曼联。四队同积 6 分，但利物浦净胜球（+4）比曼城（0）还高。
    // 正确顺序是先按直接对话连出的先后关系：皇马 > 曼城 > 利物浦 / 曼联，
    // 利物浦和曼联从没交手才比净胜球，于是皇马、曼城、利物浦、曼联。
    // 只看净胜球或「两两胜负计数」都会把利物浦顶到最前面，这里用来锁住新规则。
    const config = { teamsA: ['皇家马德里', '利物浦', '曼联'], teamsB: ['曼城', '陪跑'] };
    const matches = [
      createMatch('皇家马德里', '曼城', 2, 0),
      createMatch('曼城', '利物浦', 1, 0),
      createMatch('曼城', '曼联', 1, 0),
      createMatch('皇家马德里', '陪跑', 1, 0),
      createMatch('利物浦', '陪跑', 3, 0),
      createMatch('陪跑', '利物浦', 0, 2),
      createMatch('曼联', '陪跑', 1, 0),
      createMatch('陪跑', '曼联', 0, 1),
    ];

    const ranked = rankTeams(config, matches);
    expect(ranked.map((team) => team.team)).toEqual(['皇家马德里', '曼城', '利物浦', '曼联', '陪跑']);

    // 利物浦净胜球更高，却因为输给过曼城而排在曼城后面。
    const liverpool = ranked.find((team) => team.team === '利物浦');
    const city = ranked.find((team) => team.team === '曼城');
    expect(liverpool.goalDifference).toBeGreaterThan(city.goalDifference);
    expect(liverpool.rank).toBeGreaterThan(city.rank);
  });

  it('marks a fully tied two-team group for playoff after the season is complete', () => {
    const ranked = rankTeams(
      { teamsA: ['A'], teamsB: ['B'] },
      [
        createMatch('A', 'B', 1, 1),
        createMatch('B', 'A', 1, 1),
      ]
    );

    expect(ranked[0].needsPlayoff).toBe(true);
    expect(ranked[1].needsPlayoff).toBe(true);
  });

  it('does not mark playoff before all matches are complete', () => {
    const unplayed = {
      ...createMatch('B', 'A', 0, 0),
      isPlayed: false,
    };
    const ranked = rankTeams(
      { teamsA: ['A'], teamsB: ['B'] },
      [createMatch('A', 'B', 1, 1), unplayed]
    );

    expect(ranked[0].needsPlayoff).toBe(false);
    expect(ranked[1].needsPlayoff).toBe(false);
  });

  it('uses mini-table for three-team ties', () => {
    const ranked = rankTeams(
      { teamsA: ['A', 'B'], teamsB: ['C', 'D'] },
      [
        createMatch('A', 'B', 2, 0),
        createMatch('B', 'C', 2, 0),
        createMatch('C', 'A', 1, 0),
        createMatch('D', 'A', 0, 1),
        createMatch('D', 'B', 0, 1),
        createMatch('D', 'C', 0, 1),
      ]
    );

    expect(ranked[0].team).toBe('A');
    expect(ranked[1].team).toBe('B');
    expect(ranked[2].team).toBe('C');
  });

  it('marks a fully tied multi-team group for playoff after the season is complete', () => {
    const ranked = rankTeams(
      { teamsA: ['A', 'B'], teamsB: ['C'] },
      [
        createMatch('A', 'B', 1, 1),
        createMatch('B', 'C', 1, 1),
        createMatch('C', 'A', 1, 1),
      ]
    );

    expect(ranked.every((team) => team.needsPlayoff)).toBe(true);
  });
});

describe('computeTieGroups', () => {
  it('groups equal-points teams and records their pairwise meetings', () => {
    const groups = computeTieGroups(
      { teamsA: ['A', 'B'], teamsB: ['C', 'D'] },
      [
        createMatch('A', 'B', 2, 0),
        createMatch('B', 'C', 2, 0),
        createMatch('C', 'A', 1, 0),
        createMatch('D', 'A', 0, 1),
        createMatch('D', 'B', 0, 1),
        createMatch('D', 'C', 0, 1),
      ]
    );

    expect(groups).toHaveLength(1);
    const group = groups[0];
    expect(group.points).toBe(6);
    expect(group.teams).toEqual(['A', 'B', 'C']);
    // 两两比较：每组附带每队对其余对手的直接交手记录。
    expect(group.rows.map((row) => row.team)).toEqual(['A', 'B', 'C']);
    expect(group.rows.map((row) => row.rank)).toEqual([1, 2, 3]);
    expect(group.rows.every((row) => row.versus.length === 2 && row.versus.every((item) => item.played === 1))).toBe(true);
    // A 2:0 胜 B、0:1 负 C，直接对话一胜一负。
    const aVsB = group.rows[0].versus.find((item) => item.team === 'B');
    const aVsC = group.rows[0].versus.find((item) => item.team === 'C');
    expect(aVsB).toMatchObject({ played: 1, wins: 1, draws: 0, losses: 0, goalDifference: 2 });
    expect(aVsC).toMatchObject({ played: 1, wins: 0, draws: 0, losses: 1, goalDifference: -1 });
  });

  it('keeps a two-team tiebreak in its official order', () => {
    // 互有胜负 -> 同积 3 分，A 靠相互净胜球（+1 / -1）占先。
    const groups = computeTieGroups(
      { teamsA: ['A'], teamsB: ['B'] },
      [createMatch('A', 'B', 3, 1), createMatch('B', 'A', 2, 1)]
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].teams).toEqual(['A', 'B']);
    expect(groups[0].rows.map((row) => [row.team, row.points, row.goalDifference]))
      .toEqual([['A', 3, 1], ['B', 3, -1]]);
  });

  it('returns nothing when every points tally is distinct', () => {
    const groups = computeTieGroups(
      { teamsA: ['A'], teamsB: ['B'] },
      [createMatch('A', 'B', 2, 0)]
    );

    expect(groups).toEqual([]);
  });

  it('skips the all-zero group before the season kicks off', () => {
    const config = { teamsA: ['A', 'B'], teamsB: ['C', 'D'] };
    const unplayed = [
      { ...createMatch('A', 'B', 0, 0), isPlayed: false },
      { ...createMatch('C', 'D', 0, 0), isPlayed: false },
    ];

    expect(computeTieGroups(config, unplayed)).toEqual([]);
  });
});

describe('computeRankProgression', () => {
  it('tracks a team rank snapshot after each completed round', () => {
    const config = { teamsA: ['A', 'B'], teamsB: ['C', 'D'] };
    const matches = [
      createMatch('A', 'C', 3, 0, undefined, undefined, 1),
      createMatch('B', 'D', 0, 0, undefined, undefined, 1),
      createMatch('A', 'D', 0, 2, undefined, undefined, 2),
      createMatch('C', 'B', 1, 1, undefined, undefined, 2),
    ];

    const progression = computeRankProgression(config, matches, 'A');
    expect(progression.map((point) => point.round)).toEqual([1, 2]);
    expect(progression[0]).toMatchObject({ round: 1, rank: 1, points: 3, isLeader: true });
    // 第 2 轮 A 输球：排名下滑，但积分仍是 3。
    expect(progression[1].rank).toBeGreaterThanOrEqual(2);
    expect(progression[1].points).toBe(3);
    expect(progression[1].isLeader).toBe(false);
  });

  it('returns an empty progression before any match is played', () => {
    const config = { teamsA: ['A'], teamsB: ['B'] };
    const unplayed = { ...createMatch('A', 'B', 0, 0), isPlayed: false, round: 1 };
    expect(computeRankProgression(config, [unplayed], 'A')).toEqual([]);
  });
});
