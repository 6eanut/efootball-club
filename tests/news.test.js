import { describe, expect, it } from 'vitest';
import { NEWS_CATEGORIES, TIER_META, TIER_ORDER, computeNews, newsDifficulty, splitNews, teamsOf, tierLabel } from '../src/news.js';

function fixture(matchNumber, round, homeTeam, awayTeam, homeGoals, awayGoals, extra = {}) {
  return {
    id: `m-${matchNumber}`,
    matchNumber,
    round,
    homeTeam,
    awayTeam,
    homeGoals,
    awayGoals,
    isPlayed: true,
    homeCards: { yellow: 0, red: 0 },
    awayCards: { yellow: 0, red: 0 },
    homePlayerCards: [],
    awayPlayerCards: [],
    homeScorers: [],
    awayScorers: [],
    homeAssists: [],
    awayAssists: [],
    ...extra,
  };
}

const config = { teamsA: ['甲队'], teamsB: ['乙队'] };
const leaders = { scorerList: [], assistList: [], mvpList: [] };

function titles(items) {
  return items.map((entry) => entry.title);
}

describe('teamsOf', () => {
  it('merges both sides', () => {
    expect(teamsOf({ teamsA: ['A'], teamsB: ['B'] })).toEqual(['A', 'B']);
    expect(teamsOf({})).toEqual([]);
  });
});

describe('computeNews guard rails', () => {
  it('returns nothing before any match is played', () => {
    expect(computeNews({ config, matches: [], leaders })).toEqual([]);
    expect(computeNews({ config, matches: [fixture(1, 1, '甲队', '乙队', 0, 0, { isPlayed: false })], leaders })).toEqual([]);
  });

  it('every generated item is well formed and free of undefined/NaN', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 3, 0, { homeScorers: [{ name: '张三', count: 3 }] }),
      fixture(2, 2, '甲队', '乙队', 2, 1, { homeScorers: [{ name: '张三', count: 2 }] }),
      fixture(3, 3, '乙队', '甲队', 1, 2, { awayScorers: [{ name: '张三', count: 2 }] }),
    ];
    const items = computeNews({ config, matches, leaders });
    expect(items.length).toBeGreaterThan(0);

    const validTiers = Object.keys(TIER_META);
    for (const entry of items) {
      expect(validTiers).toContain(entry.tier);
      expect(Object.keys(NEWS_CATEGORIES)).toContain(entry.category);
      expect(typeof entry.id).toBe('string');
      expect(entry.id.length).toBeGreaterThan(0);
      expect(typeof entry.icon).toBe('string');
      expect(entry.title).not.toMatch(/undefined|NaN/);
      expect(entry.detail).not.toMatch(/undefined|NaN/);
      expect(Number.isFinite(entry.metric)).toBe(true);
      // 界面上要靠这两个字段挂队徽、排新旧。
      expect(Array.isArray(entry.teams)).toBe(true);
      expect(Number.isFinite(entry.round)).toBe(true);
    }
  });

  it('never emits duplicate ids', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 4, 0, { homeScorers: [{ name: '张三', count: 4 }] }),
      fixture(2, 2, '乙队', '甲队', 0, 4, { awayScorers: [{ name: '张三', count: 4 }] }),
      fixture(3, 3, '甲队', '乙队', 0, 0),
      fixture(4, 4, '乙队', '甲队', 1, 5, { awayScorers: [{ name: '张三', count: 5 }] }),
    ];
    const items = computeNews({ config, matches, leaders });
    const ids = items.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('ranking and tiers', () => {
  it('orders items by tier weight first', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 5, 0, { homeScorers: [{ name: '张三', count: 5 }] }),
    ];
    const items = computeNews({ config, matches, leaders });
    const weights = items.map((entry) => TIER_META[entry.tier].weight);
    const sorted = [...weights].sort((left, right) => right - left);
    expect(weights).toEqual(sorted);
  });

  it('labels every tier', () => {
    expect(TIER_ORDER).toEqual(['legend', 'epic', 'rare', 'common']);
    expect(tierLabel('legend')).toBe('传说');
    expect(tierLabel('nonsense')).toBe('常规');
  });

  it('splits headlines from the rest', () => {
    const items = [1, 2, 3, 4, 5].map((n) => ({ id: `i${n}` }));
    expect(splitNews(items, 3).headlines).toHaveLength(3);
    expect(splitNews(items, 3).more).toHaveLength(2);
    expect(splitNews([], 3)).toEqual({ headlines: [], more: [] });
    expect(splitNews(null).headlines).toEqual([]);
  });

  it('turns tier + metric into a difficulty percentage', () => {
    expect(newsDifficulty({ tier: 'legend', metric: 5 })).toBeGreaterThan(newsDifficulty({ tier: 'rare', metric: 5 }));
    expect(newsDifficulty({ tier: 'common', metric: 0 })).toBeLessThan(newsDifficulty({ tier: 'common', metric: 4 }));
    expect(newsDifficulty({ tier: 'legend', metric: 99 })).toBeLessThanOrEqual(99);
    expect(newsDifficulty({})).toBe(newsDifficulty({ tier: 'common', metric: 0 }));
  });

  it('keeps difficulty inside 0-100 and rising with metric for every tier', () => {
    for (const tier of TIER_ORDER) {
      let previous = -1;
      for (let metric = 0; metric <= 12; metric += 1) {
        const value = newsDifficulty({ tier, metric });
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
        expect(value).toBeGreaterThanOrEqual(previous);
        previous = value;
      }
    }
    // 垃圾输入也不能算崩。
    for (const junk of [{ tier: 'nonsense', metric: -10 }, { tier: null, metric: NaN }, { metric: Infinity }]) {
      const value = newsDifficulty(junk);
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    }
  });
});

describe('record generators', () => {
  it('detects a player scoring in consecutive matches', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(2, 2, '乙队', '甲队', 1, 2, { awayScorers: [{ name: '张三', count: 2 }] }),
      fixture(3, 3, '甲队', '乙队', 1, 3, { homeScorers: [{ name: '张三', count: 1 }] }),
    ];
    expect(titles(computeNews({ config, matches, leaders }))).toContain('张三 连续 3 场进球');
  });

  it('breaks a player streak after a blank match', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(2, 2, '甲队', '乙队', 0, 0),
      fixture(3, 3, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
    ];
    expect(titles(computeNews({ config, matches, leaders }))).not.toContain('张三 连续 2 场进球');
  });

  it('detects a team win streak', () => {
    const winning = [
      fixture(1, 1, '甲队', '乙队', 1, 0),
      fixture(2, 2, '甲队', '乙队', 2, 0),
      fixture(3, 3, '甲队', '乙队', 3, 0),
    ];
    const winTitles = titles(computeNews({ config, matches: winning, leaders }));
    expect(winTitles).toContain('甲队 3 连胜');
    expect(winTitles.length).toBeGreaterThan(0);
  });

  it('detects an unbeaten run that is not a win streak', () => {
    // 最后一场打平：没有连胜，但照样是不败。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0),
      fixture(2, 2, '甲队', '乙队', 2, 0),
      fixture(3, 3, '甲队', '乙队', 1, 1),
    ];
    const items = computeNews({ config, matches, leaders });
    expect(titles(items)).toContain('甲队 已 3 场不败');
    expect(titles(items)).not.toContain('甲队 3 连胜');
  });

  it('detects a winless run and a losing streak', () => {
    const winless = [
      fixture(1, 1, '甲队', '乙队', 0, 1),
      fixture(2, 2, '甲队', '乙队', 1, 1),
      fixture(3, 3, '甲队', '乙队', 0, 2),
      fixture(4, 4, '甲队', '乙队', 1, 3),
    ];
    const titles1 = titles(computeNews({ config, matches: winless, leaders }));
    expect(titles1).toContain('甲队 已经 4 场不胜');

    const losing = [
      fixture(1, 1, '甲队', '乙队', 0, 1),
      fixture(2, 2, '甲队', '乙队', 0, 2),
      fixture(3, 3, '甲队', '乙队', 0, 3),
    ];
    expect(titles(computeNews({ config, matches: losing, leaders }))).toContain('甲队 遭遇 3 连败');
  });

  it('counts consecutive clean sheets per team', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 2),
      fixture(2, 2, '甲队', '乙队', 2, 0),
      fixture(3, 3, '甲队', '乙队', 3, 0),
    ];
    expect(titles(computeNews({ config, matches, leaders }))).toContain('甲队 连续 2 场零封');
  });

  it('detects head-to-head dominance and an unbeaten hoodoo', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 0),
      fixture(2, 2, '乙队', '甲队', 1, 2),
      fixture(3, 3, '甲队', '乙队', 3, 0),
    ];
    const list = titles(computeNews({ config, matches, leaders }));
    expect(list).toContain('甲队 已连续 3 场击败 乙队');
    expect(list).toContain('乙队 至今未能战胜 甲队');
  });

  it('reports hard stats: biggest margin, wildest match and a scoring haul', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 6, 0, { homeScorers: [{ name: '张三', count: 4 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 1),
    ];
    const items = computeNews({ config, matches, leaders });
    const statTitles = titles(items.filter((entry) => entry.category === 'stat'));
    expect(statTitles).toContain('本赛季最大分差：甲队 6:0 乙队');
    expect(statTitles).toContain('进球大战：甲队 6:0 乙队');
    expect(statTitles).toContain('张三 单场打进 4 球');
    expect(items.find((entry) => entry.id.startsWith('stat-haul')).tier).toBe('legend');
  });

  it('keeps the quirky stuff in its own bucket', () => {
    // 乙队场场丢球、一球未进，正好凑出不那么正经的条条。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 1),
      fixture(2, 2, '乙队', '甲队', 0, 3),
      fixture(3, 3, '甲队', '乙队', 1, 2),
    ];
    const items = computeNews({ config, matches, leaders });
    const quirks = titles(items.filter((entry) => entry.category === 'quirk'));
    expect(quirks).toContain('防线漏勺：乙队 场场丢球');
    // 正经纪录不会混进趣闻：连胜、最大分差各有各的归类。
    expect(quirks.some((title) => title.includes('连胜') || title.includes('最大分差'))).toBe(false);
  });

  it('calls out a team that only ever loses by a single goal', () => {
    const cfg = { teamsA: ['甲队', '丙队'], teamsB: ['乙队', '丁队'] };
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0),
      fixture(2, 2, '丙队', '乙队', 2, 1),
      fixture(3, 3, '丁队', '乙队', 1, 0),
      fixture(4, 4, '甲队', '丙队', 1, 1),
    ];
    const items = computeNews({ config: cfg, matches, leaders });
    const quirk = items.find((entry) => entry.id === 'quirk-close-losses:乙队');
    expect(quirk).toBeTruthy();
    expect(quirk.title).toContain('全都只输一球');
    // 只踢了两场的球队不该被编排。
    expect(items.some((entry) => entry.category === 'quirk' && entry.teams[0] === '甲队')).toBe(false);
  });

  it('adds silly pieces: a card collector and a one-man show', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 3, 0, { homeScorers: [{ name: '张三', count: 3 }], awayCards: { yellow: 2, red: 0 } }),
      fixture(2, 2, '乙队', '甲队', 0, 2, { awayScorers: [{ name: '张三', count: 2 }], homeCards: { yellow: 2, red: 0 } }),
      fixture(3, 3, '甲队', '乙队', 3, 1, { homeScorers: [{ name: '张三', count: 3 }], awayCards: { yellow: 2, red: 0 } }),
    ];
    const items = computeNews({ config, matches, leaders });
    const ids = items.map((entry) => entry.id);
    expect(ids).toContain('quirk-card-collector:乙队');
    expect(ids).toContain('quirk-one-man-show:甲队');
    expect(items.find((entry) => entry.id === 'quirk-card-collector:乙队').title).toContain('6 张黄牌');
    expect(items.find((entry) => entry.id === 'quirk-one-man-show:甲队').title).toContain('张三');
    // 甲队只吃了 4 张黄牌，不该被算成收藏家。
    expect(ids).not.toContain('quirk-card-collector:甲队');
  });

  it('reports at most one one-man show per league', () => {
    const solo = (homeScorers, awayScorers) => ({ homeScorers, awayScorers });
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 0, solo([{ name: '甲前锋', count: 2 }], [])),
      fixture(2, 2, '乙队', '甲队', 0, 3, solo([], [{ name: '甲前锋', count: 3 }])),
      fixture(3, 3, '甲队', '乙队', 1, 1, solo([], [{ name: '乙前锋', count: 1 }])),
    ];
    const items = computeNews({ config, matches, leaders });
    expect(items.filter((entry) => entry.id.startsWith('quirk-one-man-show'))).toHaveLength(1);
  });

  it('flags the only team without a win', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0),
      fixture(2, 2, '甲队', '乙队', 0, 0),
      fixture(3, 3, '甲队', '乙队', 2, 0),
      fixture(4, 4, '甲队', '乙队', 0, 0),
    ];
    const list = titles(computeNews({ config, matches, leaders }));
    expect(list).toContain('乙队 是唯一还没赢过球的球队');
    expect(list).not.toContain('甲队 是唯一还没赢过球的球队');
  });

  it('adds fresh quirky angles: no draws, away form, draw streaks and droughts', () => {
    const idsOf = (matches) => computeNews({ config, matches, leaders }).map((entry) => entry.id);

    expect(idsOf([
      fixture(1, 1, '甲队', '乙队', 2, 1),
      fixture(2, 2, '甲队', '乙队', 1, 0),
      fixture(3, 3, '乙队', '甲队', 0, 2),
    ])).toContain('quirk-no-draw:甲队');

    expect(idsOf([
      fixture(1, 1, '甲队', '乙队', 0, 1),
      fixture(2, 2, '甲队', '乙队', 0, 2),
      fixture(3, 3, '乙队', '甲队', 0, 3),
      fixture(4, 4, '乙队', '甲队', 1, 4),
    ])).toContain('quirk-road-warrior:甲队');

    expect(idsOf([
      fixture(1, 1, '甲队', '乙队', 1, 1),
      fixture(2, 2, '乙队', '甲队', 2, 2),
      fixture(3, 3, '甲队', '乙队', 0, 0),
    ])).toContain('quirk-draw-streak:甲队');

    expect(idsOf([
      fixture(1, 1, '甲队', '乙队', 1, 1),
      fixture(2, 2, '乙队', '甲队', 0, 1),
      fixture(3, 3, '乙队', '甲队', 0, 2),
      fixture(4, 4, '甲队', '乙队', 1, 0),
    ])).toContain('quirk-goal-drought:乙队');
  });

  it('spots the team spreading its goals around (all hands on deck)', () => {
    const ids = computeNews({
      config,
      matches: [
        fixture(1, 1, '甲队', '乙队', 4, 0, { homeScorers: [{ name: '甲A', count: 2 }, { name: '甲B', count: 2 }] }),
        fixture(2, 2, '乙队', '甲队', 0, 4, { awayScorers: [{ name: '甲C', count: 2 }, { name: '甲D', count: 2 }] }),
      ],
      leaders,
    }).map((entry) => entry.id);
    expect(ids).toContain('quirk-all-hands:甲队');
  });

  it('caps how many stories a single team can own', () => {
    const names = ['甲A', '甲B', '甲C', '甲D', '甲E', '甲F'];
    const matches = [];
    for (let round = 1; round <= 10; round += 1) {
      matches.push(fixture(round, round, '甲队', '乙队', 6, 0, {
        homeScorers: names.map((name) => ({ name, count: 1 })),
      }));
    }
    const items = computeNews({ config, matches, leaders });
    // 同队专属（只挂一支队）的条目最多 8 条；生成器本可以给出十几条。
    const owned = items.filter((entry) => (entry.teams ?? []).filter(Boolean).length === 1 && entry.teams[0] === '甲队');
    expect(owned).toHaveLength(8);
  });

  it('caps the head-to-head section as well', () => {
    const fourTeamConfig = { teamsA: ['T1', 'T2'], teamsB: ['T3', 'T4'] };
    const matches = [];
    let n = 1;
    for (let round = 1; round <= 5; round += 1) {
      matches.push(fixture(n++, round, 'T1', 'T2', 3, 0));
      matches.push(fixture(n++, round, 'T3', 'T4', 2, 0));
      matches.push(fixture(n++, round, 'T1', 'T3', 1, 1));
      matches.push(fixture(n++, round, 'T2', 'T4', 0, 0));
    }
    const items = computeNews({ config: fourTeamConfig, matches, leaders });
    // 交锋类（同时挂两队）合成一组，同样封顶 8 条。
    const cross = items.filter((entry) => (entry.teams ?? []).filter(Boolean).length > 1);
    expect(cross.length).toBeLessThanOrEqual(8);
    expect(cross.length).toBeGreaterThan(0);
  });

  it('grows past the old 28-item ceiling in a deep season', () => {
    const teams = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'];
    const matches = [];
    let n = 1;
    for (let i = 0; i < teams.length; i += 1) {
      for (let j = 1; j <= 3; j += 1) {
        matches.push(fixture(n, 1, teams[i], teams[(i + j) % teams.length], 2, 1, {
          homeCards: { yellow: 3, red: 1 },
          awayCards: { yellow: 3, red: 1 },
        }));
        n += 1;
      }
    }
    const items = computeNews({ config: { teamsA: teams.slice(0, 4), teamsB: teams.slice(4) }, matches, leaders });
    // 总量不再封顶，只按球队分区限制，所以能超过旧上限。
    expect(items.length).toBeGreaterThan(28);
  });

  it('keeps the feed bounded and drops stale news', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 9, 0, { homeScorers: [{ name: '张三', count: 5 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(3, 3, '乙队', '甲队', 0, 2, { awayScorers: [{ name: '张三', count: 2 }] }),
      fixture(4, 4, '甲队', '乙队', 2, 1, { homeScorers: [{ name: '张三', count: 2 }] }),
      fixture(5, 5, '甲队', '乙队', 3, 0, { homeScorers: [{ name: '张三', count: 3 }] }),
      fixture(6, 6, '甲队', '乙队', 1, 1),
    ];
    const items = computeNews({ config, matches, leaders });
    expect(items.length).toBeLessThanOrEqual(20);
    // 最新一轮是第 6 轮，第 1 轮那场 9:0 已经是旧闻，不该再挂在「新闻」里。
    expect(items.every((entry) => entry.round >= 4)).toBe(true);
    expect(titles(items)).not.toContain('本赛季最大分差：甲队 9:0 乙队');
  });

  it('flags a draw specialist once one team clearly leads the drawn games', () => {
    // 四支球队：乙队一路打平（4 场），其他队平局更少。
    const cfg = { teamsA: ['甲队', '丙队'], teamsB: ['乙队', '丁队'] };
    const matches = [
      fixture(1, 1, '甲队', '乙队', 0, 0),
      fixture(2, 1, '丙队', '乙队', 0, 0),
      fixture(3, 2, '丁队', '乙队', 0, 0),
      fixture(4, 3, '甲队', '乙队', 0, 0),
      fixture(5, 4, '丙队', '丁队', 2, 0),
      fixture(6, 5, '丁队', '丙队', 1, 0),
    ];
    const items = computeNews({ config: cfg, matches, leaders });
    const drawItem = items.find((entry) => entry.id === 'quirk-draw-king');
    expect(drawItem).toBeTruthy();
    expect(drawItem.title).toContain('乙队');
    expect(drawItem.detail).toContain('4 场平局');
  });

  it('crowns the current top scorer using the leaders payload', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
    ];
    const items = computeNews({
      config,
      matches,
      leaders: { scorerList: [{ name: '张三', team: '甲队', goals: 7 }, { name: '李四', team: '乙队', goals: 3 }], assistList: [] },
    });
    expect(titles(items)).toContain('张三 以 7 球领跑射手榜');
  });

  it('still produces a story for a plain match with no recorded players', () => {
    const matches = [fixture(1, 1, '甲队', '乙队', 2, 1)];
    expect(() => computeNews({ config, matches, leaders })).not.toThrow();
    const items = computeNews({ config, matches, leaders });
    expect(items.length).toBeGreaterThan(0);
    expect(titles(items)).toContain('最新战报：甲队 2:1 乙队');
  });

  it('flags a playmaker hat-trick and a single-match goal-and-assist double', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 4, 0, {
        homeScorers: [{ name: '张三', count: 2 }, { name: '王五', count: 2 }],
        homeAssists: [{ name: '李四', count: 3 }, { name: '张三', count: 1 }],
      }),
    ];
    const list = titles(computeNews({ config, matches, leaders }));
    expect(list).toContain('李四 单场送出 3 次助攻');
    expect(list).toContain('张三 单场独造 3 球');
  });

  it('notices a player who keeps taking the MVP award', () => {
    const mvp = { name: '张三', team: '甲队', score: 8 };
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 0, { mvp }),
      fixture(2, 2, '乙队', '甲队', 0, 1, { mvp }),
      fixture(3, 3, '甲队', '乙队', 1, 0, { mvp }),
    ];
    expect(titles(computeNews({ config, matches, leaders }))).toContain('张三 已 3 次当选 MVP');
  });

  it('crowns the best attack and the meanest defence in the league', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 5, 0),
      fixture(2, 2, '甲队', '乙队', 4, 0),
      fixture(3, 3, '甲队', '乙队', 3, 1),
    ];
    const list = titles(computeNews({ config, matches, leaders }));
    expect(list).toContain('甲队 是联赛火力最猛的球队');
    expect(list).toContain('甲队 的防线是联赛最稳的');
  });

  it('names the most combustible match of the season', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 1, { homeCards: { yellow: 3, red: 0 }, awayCards: { yellow: 3, red: 0 } }),
      fixture(2, 2, '甲队', '乙队', 0, 0, { homeCards: { yellow: 1, red: 0 } }),
    ];
    const items = computeNews({ config, matches, leaders });
    const cardfest = items.find((entry) => entry.id === 'stat-cardfest');
    expect(cardfest).toBeTruthy();
    expect(cardfest.detail).toContain('6 张黄牌');
  });

  it('reports a match that boiled over into a red-card show', () => {
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 1, { homeCards: { yellow: 1, red: 2 }, awayCards: { yellow: 1, red: 0 } }),
      fixture(2, 2, '甲队', '乙队', 0, 0),
    ];
    const items = computeNews({ config, matches, leaders });
    const brawl = items.find((entry) => entry.id === 'stat-bloodbath');
    expect(brawl).toBeTruthy();
    expect(brawl.title).toContain('2 张红牌');
  });

  it('spies on repeated scorelines and 0:0 specialists', () => {
    const cfg = { teamsA: ['甲队', '丙队'], teamsB: ['乙队', '丁队'] };
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 1),
      fixture(2, 1, '丙队', '丁队', 1, 1),
      fixture(3, 2, '甲队', '丙队', 0, 0),
      fixture(4, 2, '乙队', '丁队', 0, 0),
      fixture(5, 3, '甲队', '丁队', 0, 0),
    ];
    const items = computeNews({ config: cfg, matches, leaders });
    const ids = items.map((entry) => entry.id);
    expect(ids).toContain('quirk-score-repeat:0:0');
    expect(ids).toContain('quirk-goalless:甲队');
  });

  it('spots a card collector and an MVP monopoly inside one squad', () => {
    const mvp = { name: '张三', team: '甲队', score: 8 };
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 1, { homeCards: { yellow: 0, red: 1 }, mvp }),
      fixture(2, 2, '甲队', '乙队', 1, 1, { homeCards: { yellow: 0, red: 1 }, mvp }),
      fixture(3, 3, '甲队', '乙队', 1, 1, { homeCards: { yellow: 0, red: 1 }, mvp }),
    ];
    const items = computeNews({ config, matches, leaders });
    const ids = items.map((entry) => entry.id);
    expect(ids).toContain('quirk-red-collector:甲队');
    expect(ids).toContain('quirk-mvp-monopoly:甲队');
  });
});

describe('球员球荒', () => {
  it('reports a goal drought for a proven scorer who has gone cold', () => {
    // 张三先连续 3 场破门（共 5 球），随后连 4 场哑火。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 0, { homeScorers: [{ name: '张三', count: 2 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(3, 3, '甲队', '乙队', 2, 0, { homeScorers: [{ name: '张三', count: 2 }] }),
      fixture(4, 4, '甲队', '乙队', 0, 1),
      fixture(5, 5, '甲队', '乙队', 0, 1),
      fixture(6, 6, '甲队', '乙队', 0, 1),
      fixture(7, 7, '甲队', '乙队', 0, 1),
    ];
    const items = computeNews({ config, matches, leaders });
    const drought = items.find((entry) => entry.id === 'player-goal-drought:甲队:张三');
    expect(drought).toBeTruthy();
    expect(drought.title).toBe('张三 已 4 场不进球');
    expect(drought.detail).toContain('赛季 5 球在手');
    expect(drought.detail).toContain('此前连续 3 场破门');
    expect(drought.detail).toContain('4 场没开张');
    expect(drought.category).toBe('player');
  });

  it('stays quiet for a bench spark and a non-scoring midfielder', () => {
    // 替补只进了 3 球就哑火、中场整季只送过 1 次助攻：数据不够格，都不该被写成球荒。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '替补', count: 1 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '替补', count: 1 }] }),
      fixture(3, 3, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '替补', count: 1 }] }),
      fixture(4, 4, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }], homeAssists: [{ name: '中场', count: 1 }] }),
      fixture(5, 5, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
      fixture(6, 6, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
      fixture(7, 7, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
    ];
    const ids = computeNews({ config, matches, leaders }).map((entry) => entry.id);
    expect(ids).not.toContain('player-goal-drought:甲队:替补');
    expect(ids).not.toContain('player-goal-drought:甲队:中场');
  });

  it('does not cry drought over a short blip for a genuine scorer', () => {
    // 赛季 6 球的射手，只哑火 3 场——还没到值得写新闻的程度。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 2, 0, { homeScorers: [{ name: '张三', count: 2 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(3, 3, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(4, 4, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(5, 5, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '张三', count: 1 }] }),
      fixture(6, 6, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
      fixture(7, 7, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
      fixture(8, 8, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '其他人', count: 1 }] }),
    ];
    const ids = computeNews({ config, matches, leaders }).map((entry) => entry.id);
    expect(ids).not.toContain('player-goal-drought:甲队:张三');
  });

  it('reports an involvement drought for a real playmaker', () => {
    // 王五前 5 场场场都有助攻（共 8 次），之后 4 场彻底插不上手。
    const g = (n, h, a, sc, as) => fixture(n, n, '甲队', '乙队', h, a, { homeScorers: sc, homeAssists: as });
    const matches = [
      g(1, 2, 1, [{ name: '队友A', count: 1 }, { name: '搭档', count: 1 }], [{ name: '王五', count: 2 }]),
      g(2, 1, 1, [{ name: '队友A', count: 1 }], [{ name: '王五', count: 1 }]),
      g(3, 2, 1, [{ name: '搭档', count: 1 }, { name: '队友B', count: 1 }], [{ name: '王五', count: 2 }]),
      g(4, 1, 2, [{ name: '队友A', count: 1 }], [{ name: '王五', count: 1 }]),
      g(5, 2, 2, [{ name: '搭档', count: 1 }, { name: '队友B', count: 1 }], [{ name: '王五', count: 2 }]),
      g(6, 0, 2, [], []),
      g(7, 1, 0, [{ name: '队友B', count: 1 }], [{ name: '其他人', count: 1 }]),
      g(8, 0, 1, [], []),
      g(9, 1, 1, [{ name: '搭档', count: 1 }], [{ name: '其他人', count: 1 }]),
    ];
    const items = computeNews({ config, matches, leaders });
    const drought = items.find((entry) => entry.id === 'player-involvement-drought:甲队:王五');
    expect(drought).toBeTruthy();
    expect(drought.title).toBe('王五 已 4 场没参与进球');
    expect(drought.detail).toContain('本赛季已 8 次直接制造进球');
    expect(drought.detail).toContain('近 4 场却彻底隐身');
  });

  it('does not report an involvement drought for a light contributor', () => {
    // 一个赛季只参与过 3 球的球员断了，同样不算新闻。
    const matches = [
      fixture(1, 1, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '队友', count: 1 }], homeAssists: [{ name: '王五', count: 1 }] }),
      fixture(2, 2, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '队友', count: 1 }], homeAssists: [{ name: '王五', count: 1 }] }),
      fixture(3, 3, '甲队', '乙队', 1, 0, { homeScorers: [{ name: '队友', count: 1 }], homeAssists: [{ name: '王五', count: 1 }] }),
      fixture(4, 4, '甲队', '乙队', 0, 1),
      fixture(5, 5, '甲队', '乙队', 0, 1),
      fixture(6, 6, '甲队', '乙队', 0, 1),
      fixture(7, 7, '甲队', '乙队', 0, 1),
    ];
    const ids = computeNews({ config, matches, leaders }).map((entry) => entry.id);
    expect(ids).not.toContain('player-involvement-drought:甲队:王五');
  });
});

describe('球员火热状态的说法', () => {
  it('prefers 「独造」 when a scoring streak also comes with plenty of assists', () => {
    // 哈兰德式：连续 3 场破门（共 4 球），同时每场都有助攻——「独造」比「连续进球」更有含金量。
    const matches = [1, 2, 3].map((n) => fixture(n, n, '甲队', '乙队', 2, 0, {
      homeScorers: [{ name: '哈兰德', count: 1 }, { name: '搭档', count: 1 }],
      homeAssists: [{ name: '哈兰德', count: 1 }],
    }));
    const items = computeNews({ config, matches, leaders });
    const streak = items.find((entry) => entry.id === 'player-scoring-streak:甲队:哈兰德');
    expect(streak).toBeTruthy();
    expect(streak.title).toContain('连续 3 场参与进球，独造');
    expect(streak.detail).toContain('助攻');
  });

  it('sticks to plain 连续进球 when there are no assists to boast about', () => {
    const matches = [1, 2, 3].map((n) => fixture(n, n, '甲队', '乙队', 1, 0, {
      homeScorers: [{ name: '纯前锋', count: 1 }],
    }));
    const items = computeNews({ config, matches, leaders });
    const streak = items.find((entry) => entry.id === 'player-scoring-streak:甲队:纯前锋');
    expect(streak).toBeTruthy();
    expect(streak.title).toBe('纯前锋 连续 3 场进球');
  });
});
