import { beforeEach, describe, expect, it } from 'vitest';
import { clearState, loadState, parseBackup, renamePlayer, saveState, serializeState, updateAwards, updateMatch } from '../src/store.js';
import { STATE_KEY } from '../src/schedule.js';

beforeEach(() => {
  const localStorage = {
    data: new Map(),
    getItem(key) {
      return this.data.get(key) ?? null;
    },
    setItem(key, value) {
      this.data.set(key, String(value));
    },
    removeItem(key) {
      this.data.delete(key);
    },
  };
  global.window = { localStorage };
});

describe('store', () => {
  it('saves and loads a valid state', () => {
    const state = {
      version: 1,
      config: {
        playerA: 'A',
        playerB: 'B',
        teamsA: ['皇家马德里'],
        teamsB: ['巴塞罗那'],
        matchesPerPair: 2,
      },
      matches: [],
    };

    saveState(state);
    expect(global.window.localStorage.getItem(STATE_KEY)).toContain('"version":1');
    expect(loadState()).toEqual(state);
  });

  it('returns null for invalid stored state and broken JSON', () => {
    global.window.localStorage.setItem(STATE_KEY, JSON.stringify({ version: 2, matches: [] }));
    expect(loadState()).toBeNull();

    global.window.localStorage.setItem(STATE_KEY, '{broken');
    expect(loadState()).toBeNull();
  });

  it('returns null for invalid stored award settings', () => {
    global.window.localStorage.setItem(STATE_KEY, JSON.stringify({
      version: 1,
      config: {
        playerA: 'A',
        playerB: 'B',
        teamsA: ['皇家马德里'],
        teamsB: ['巴塞罗那'],
        matchesPerPair: 2,
      },
      matches: [],
      awards: {
        firstPlace: -1,
        secondPlace: 200,
        thirdPlace: 100,
        topScorer: 50,
        topAssist: 40,
        fmvp: 80,
        fmvpPlayerName: '张三',
        fmvpTeam: '皇家马德里',
      },
    }));

    expect(loadState()).toBeNull();
  });

  it('accepts stored award amounts before FMVP selection is set', () => {
    global.window.localStorage.setItem(STATE_KEY, JSON.stringify({
      version: 1,
      config: {
        playerA: 'A',
        playerB: 'B',
        teamsA: ['皇家马德里'],
        teamsB: ['巴塞罗那'],
        matchesPerPair: 2,
      },
      matches: [],
      awards: {
        firstPlace: 300,
        secondPlace: 200,
        thirdPlace: 100,
        topScorer: 50,
        topAssist: 40,
        fmvp: 80,
        fmvpPlayerName: '',
        fmvpTeam: '',
      },
    }));

    expect(loadState()).not.toBeNull();
  });

  it('updates a single match immutably', () => {
    const original = {
      version: 1,
      config: {},
      matches: [{ id: 'm-1', homeGoals: 0 }],
    };

    const next = updateMatch(original, 'm-1', (match) => ({ ...match, homeGoals: 3 }));
    expect(next.matches[0].homeGoals).toBe(3);
    expect(original.matches[0].homeGoals).toBe(0);
  });

  it('updates awards immutably', () => {
    const original = {
      version: 1,
      config: {},
      matches: [],
    };

    const next = updateAwards(original, { firstPlace: 300, fmvpPlayerName: '张三' });
    expect(next.awards).toEqual({ firstPlace: 300, fmvpPlayerName: '张三' });
    expect(original.awards).toBeUndefined();
  });

  it('returns a snapshot when save fails', () => {
    global.window.localStorage.setItem = () => { throw new Error('quota'); };
    const state = { version: 1, config: {}, matches: [] };
    expect(saveState(state)).toEqual(state);
  });

  it('clears stored state', () => {
    global.window.localStorage.setItem(STATE_KEY, 'x');
    clearState();
    expect(loadState()).toBeNull();
  });
});

describe('renamePlayer', () => {
  const player = '维尼修斯';
  const renamed = '小熊';

  it('rewrites every record of the player on the given team but not the other team', () => {
    const original = {
      version: 1,
      config: {},
      matches: [{
        id: 'm-1',
        round: 1,
        matchNumber: 1,
        homeTeam: '皇家马德里',
        awayTeam: '巴塞罗那',
        homeScorers: [{ name: player, count: 1 }],
        awayScorers: [{ name: player, count: 1 }],
        homeAssists: [{ name: player, count: 1 }],
        awayAssists: [{ name: player, count: 1 }],
        homePlayerCards: [{ name: player, yellow: 1, red: 0 }],
        awayPlayerCards: [{ name: player, yellow: 0, red: 1 }],
        mvp: { name: player, team: '皇家马德里', score: 8.5 },
      }],
    };

    const next = renamePlayer(original, '皇家马德里', player, renamed);
    expect(next).not.toBe(original);
    expect(next.matches[0]).not.toBe(original.matches[0]);

    expect(next.matches[0].homeScorers[0].name).toBe(renamed);
    expect(next.matches[0].homeAssists[0].name).toBe(renamed);
    expect(next.matches[0].homePlayerCards[0].name).toBe(renamed);
    expect(next.matches[0].mvp).toEqual({ name: renamed, team: '皇家马德里', score: 8.5 });

    expect(next.matches[0].awayScorers[0].name).toBe(player);
    expect(next.matches[0].awayAssists[0].name).toBe(player);
    expect(next.matches[0].awayPlayerCards[0].name).toBe(player);

    expect(original.matches[0].homeScorers[0].name).toBe(player);
  });

  it('leaves a same-named player of another team and its MVP untouched', () => {
    const state = {
      version: 1,
      config: {},
      matches: [{
        id: 'm-2',
        homeTeam: '拜仁慕尼黑',
        awayTeam: '皇家马德里',
        homeScorers: [{ name: player, count: 1 }],
        awayScorers: [{ name: player, count: 1 }],
        homeAssists: [{ name: player, count: 1 }],
        awayAssists: [{ name: player, count: 1 }],
        homePlayerCards: [{ name: player, yellow: 1, red: 0 }],
        awayPlayerCards: [{ name: player, yellow: 1, red: 0 }],
        mvp: { name: player, team: '拜仁慕尼黑', score: 8.5 },
      }],
    };

    const next = renamePlayer(state, '皇家马德里', player, renamed);
    expect(next.matches[0].awayScorers[0].name).toBe(renamed);
    expect(next.matches[0].homeScorers[0].name).toBe(player);
    expect(next.matches[0].mvp.name).toBe(player);
  });

  it('returns the same state for no-op renames', () => {
    const state = { version: 1, config: {}, matches: [] };
    expect(renamePlayer(state, '皇家马德里', player, player)).toBe(state);
    expect(renamePlayer(state, '皇家马德里', player, '   ')).toBe(state);
    expect(renamePlayer(state, '', player, renamed)).toBe(state);
    expect(renamePlayer(state, '皇家马德里', '', renamed)).toBe(state);
  });
});

describe('serializeState / parseBackup', () => {
  const validState = {
    version: 1,
    config: {
      playerA: 'A',
      playerB: 'B',
      teamsA: ['皇家马德里'],
      teamsB: ['巴塞罗那'],
      matchesPerPair: 2,
    },
    matches: [],
  };

  it('round-trips a valid state', () => {
    const result = parseBackup(serializeState(validState));
    expect(result.error).toBeNull();
    expect(result.state).toEqual(validState);
  });

  it('rejects invalid JSON', () => {
    expect(parseBackup('{broken').error).toBeTruthy();
  });

  it('rejects a structurally invalid state', () => {
    expect(parseBackup(JSON.stringify({ version: 2, matches: [] })).error).toBeTruthy();
  });
});
