import { createInitialState, validateSetup } from '../schedule.js';
import { clear, el, inputValue, numberValue } from '../ui.js';
import { iconText, pixelIcon } from '../pixel.js';

function buildTeamInputs(title, teams, onChange) {
  const isHome = title.includes('A');
  return el('div', { className: 'panel roster-panel' }, [
    el('div', { className: 'roster-head' }, [
      el('span', { className: `roster-badge ${isHome ? 'is-home' : 'is-away'}`, text: isHome ? 'P1' : 'P2' }),
      el('span', { className: 'roster-icon', 'aria-hidden': 'true' }, [pixelIcon('jersey')]),
      el('h3', { text: title }),
      el('span', { className: 'roster-count', text: `${teams.length} 支` }),
    ]),
    el('div', {
      className: 'team-list',
      id: `${title}-teams`,
    }, teams.map((team, index) => {
      const input = el('input', {
        type: 'text',
        value: team,
        placeholder: `俱乐部 ${index + 1}`,
        onInput: (event) => onChange(index, event.target.value),
      });
      return el('div', { className: 'field roster-field' }, [
        el('label', { text: `第 ${index + 1} 支俱乐部` }),
        input,
      ]);
    })),
  ]);
}

function buildPrizeInputs(prizes, onChange) {
  const fields = [
    ['冠军奖金', 'firstPlace'],
    ['亚军奖金', 'secondPlace'],
    ['季军奖金', 'thirdPlace'],
    ['射手王奖金', 'topScorer'],
    ['助攻王奖金', 'topAssist'],
    ['金球奖奖金', 'fmvp'],
  ];

  return el('div', { className: 'panel prize-panel' }, [
    el('h3', {}, [el('span', { className: 'panel-icon', 'aria-hidden': 'true' }, [pixelIcon('coin')]), el('span', { text: '赛后奖金设置' })]),
    el('p', { className: 'muted', text: '这里先录入奖金金额，赛季结束后系统自动评出金球奖球员。' }),
    el('div', { className: 'award-input-grid' }, fields.map(([label, key]) =>
      el('label', { className: 'field' }, [
        el('span', { text: label }),
        el('input', {
          type: 'number',
          min: '0',
          step: '1',
          value: String(prizes[key]),
          onInput: (event) => onChange(key, Number(event.target.value || 0)),
        }),
      ])
    )),
  ]);
}

// 「足球世界 · 档案」是独立的一整块入口，不塞在赛前配置里，一进来就能看到。
function worldHero(archiveCount, onOpenArchive) {
  return el('section', { className: 'world-hero' }, [
    el('div', { className: 'world-hero-main' }, [
      el('span', { className: 'world-hero-logo', 'aria-hidden': 'true' }, [pixelIcon('book')]),
      el('div', { className: 'world-hero-text' }, [
        el('h2', { text: '足球世界 · 档案' }),
        el('p', {
          className: 'world-hero-sub',
          text: archiveCount > 0
            ? `已经收进 ${archiveCount} 个赛季，想看跨赛季的教练荣誉与纪录，从这里进。`
            : '把每一档成绩收进同一个世界，跨赛季的教练荣誉与纪录都在里面。',
        }),
      ]),
    ]),
    el('button', { className: 'world-hero-enter', type: 'button', onClick: onOpenArchive }, [
      el('span', { text: '打开档案' }),
      archiveCount > 0 ? el('span', { className: 'world-hero-count', text: String(archiveCount) }) : null,
    ]),
  ]);
}

function setupHero() {
  return el('section', { className: 'setup-hero' }, [
    el('div', { className: 'setup-hero-emblem', 'aria-hidden': 'true' }, [pixelIcon('ball', { size: 48 })]),
    el('div', { className: 'setup-hero-main' }, [
      el('span', { className: 'setup-kicker px-label', text: 'NEW GAME · 16-BIT FOOTBALL MANAGER' }),
      el('h1', { text: '创建新联赛' }),
      el('p', { className: 'setup-hero-sub', text: '选好两位主教练与各自的俱乐部，生成赛程，开始这个像素赛季。' }),
    ]),
    el('div', { className: 'setup-hero-meta' }, [
      el('span', { className: 'setup-tag' }, [pixelIcon('card'), el('span', { text: '本地存档' })]),
      el('span', { className: 'setup-tag' }, [pixelIcon('shield'), el('span', { text: '数据不上传' })]),
    ]),
  ]);
}

export function renderSetupView({ onStart, initialConfig = null, sampleConfig = null, error = '', onImport, coaches = [], archiveCount = 0, onOpenArchive }) {
  const root = el('div', { className: 'setup-shell' });
  const leftTeams = initialConfig?.teamsA ?? [''];
  const rightTeams = initialConfig?.teamsB ?? [''];
  const initialAwards = initialConfig?.awards ?? {};
  const state = {
    playerA: initialConfig?.playerA ?? '玩家A',
    playerB: initialConfig?.playerB ?? '玩家B',
    matchesPerPair: initialConfig?.matchesPerPair ?? 2,
    teamsA: [...leftTeams],
    teamsB: [...rightTeams],
    awards: {
      firstPlace: initialAwards.firstPlace ?? 0,
      secondPlace: initialAwards.secondPlace ?? 0,
      thirdPlace: initialAwards.thirdPlace ?? 0,
      topScorer: initialAwards.topScorer ?? 0,
      topAssist: initialAwards.topAssist ?? 0,
      fmvp: initialAwards.fmvp ?? 0,
    },
  };

  const errorBox = el('div', { className: 'error', text: error });

  // 教练名字输入 + 已有的教练胶囊：点一下直接沿用之前的教练，想换人就照常输新名字。
  const coachField = (label, key) => {
    const slot = key === 'playerA' ? 'P1' : 'P2';
    const field = el('div', { className: 'field-stack coach-slot' }, [
      el('div', { className: 'coach-slot-head' }, [
        el('span', { className: 'coach-portrait', 'aria-hidden': 'true' }, [pixelIcon('manager')]),
        el('span', { className: 'coach-slot-tag px-label', text: `PLAYER ${slot.slice(1)}` }),
      ]),
      el('label', { className: 'field' }, [
        el('span', { text: label }),
        el('input', {
          type: 'text',
          value: state[key],
          onInput: (event) => {
            state[key] = event.target.value;
          },
        }),
      ]),
    ]);
    if (coaches.length > 0) {
      field.append(el('div', { className: 'coach-picks' }, [
        el('span', { className: 'coach-picks-label muted', text: '已有教练：' }),
        ...coaches.map((name) => el('button', {
          className: name === state[key].trim() ? 'coach-pick active' : 'coach-pick',
          type: 'button',
          text: name,
          onClick: () => {
            state[key] = name;
            render();
          },
        })),
      ]));
    }
    return field;
  };

  const render = () => {
    clear(root);

    const configPanel = el('div', { className: 'panel' }, [
      el('h2', { text: '赛前配置' }),
      el('div', { className: 'field-grid' }, [
        coachField('玩家 A 名称', 'playerA'),
        coachField('玩家 B 名称', 'playerB'),
      ]),
      el('div', { className: 'field-grid' }, [
        el('label', { className: 'field' }, [
          el('span', { text: '每位玩家选择俱乐部数量 x' }),
          el('input', {
            type: 'number',
            min: '1',
            step: '1',
            value: String(state.teamsA.length),
            onInput: (event) => {
              const next = Math.max(1, Number(event.target.value || 1));
              state.teamsA = Array.from({ length: next }, (_, index) => state.teamsA[index] ?? '');
              state.teamsB = Array.from({ length: next }, (_, index) => state.teamsB[index] ?? '');
              onStart?.preview?.();
              render();
            },
          }),
        ]),
        el('label', { className: 'field' }, [
          el('span', { text: '每组对战场次 y（偶数）' }),
          el('input', {
            type: 'number',
            min: '2',
            step: '2',
            value: String(state.matchesPerPair),
            onInput: (event) => {
              state.matchesPerPair = numberValue(event.target);
            },
          }),
        ]),
      ]),
      el('div', { className: 'grid-two' }, [
        buildTeamInputs('玩家 A', state.teamsA, (index, value) => {
          state.teamsA[index] = value;
        }),
        buildTeamInputs('玩家 B', state.teamsB, (index, value) => {
          state.teamsB[index] = value;
        }),
      ]),
      buildPrizeInputs(state.awards, (key, value) => {
        state.awards[key] = value;
      }),
      el('div', { className: 'setup-summary' }, [
        el('span', { className: 'setup-summary-kicker px-label', text: 'SEASON SETUP' }),
        el('span', { className: 'setup-summary-item' }, [
          pixelIcon('shield'),
          el('strong', { text: String(state.teamsA.length + state.teamsB.length) }),
          el('span', { text: ' 支俱乐部' }),
        ]),
        el('span', { className: 'setup-summary-item' }, [
          pixelIcon('ball'),
          el('strong', { text: String(state.teamsA.length * state.teamsB.length * Number(state.matchesPerPair || 0)) }),
          el('span', { text: ' 场对阵' }),
        ]),
        el('span', { className: 'setup-summary-item' }, [
          pixelIcon('calendar'),
          el('strong', { text: `${state.matchesPerPair} 场` }),
          el('span', { text: ' / 每对' }),
        ]),
      ]),
      errorBox,
      el('div', { className: 'toolbar' }, [
        el('button', { className: 'button primary start-button', type: 'button', onClick: () => {
          const errorText = validateSetup({ teamsA: state.teamsA, teamsB: state.teamsB, matchesPerPair: state.matchesPerPair });
          if (errorText) {
            errorBox.textContent = errorText;
            return;
          }
          const nextState = createInitialState({
            playerA: state.playerA.trim() || '玩家A',
            playerB: state.playerB.trim() || '玩家B',
            teamsA: state.teamsA.map((team) => team.trim()),
            teamsB: state.teamsB.map((team) => team.trim()),
            matchesPerPair: Number(state.matchesPerPair),
            awards: state.awards,
          });
          onStart(nextState);
        }}, [
          el('span', { className: 'start-button-main' }, [pixelIcon('play'), el('span', { text: '生成赛程' })]),
          el('span', { className: 'start-button-sub px-label', text: 'START SEASON' }),
        ]),
        sampleConfig
          ? el('button', { className: 'button', type: 'button', text: '加载示例', onClick: () => {
              state.playerA = sampleConfig.playerA;
              state.playerB = sampleConfig.playerB;
              state.matchesPerPair = sampleConfig.matchesPerPair;
              state.teamsA = [...sampleConfig.teamsA];
              state.teamsB = [...sampleConfig.teamsB];
              render();
            } })
          : null,
        onImport
          ? el('button', { className: 'button', type: 'button', text: '导入备份', onClick: onImport })
          : null,
      ]),
    ]);

    const helpPanel = el('div', { className: 'panel setup-help' }, [
      el('span', { className: 'px-label', text: 'HOW TO PLAY' }),
      el('h2', { text: '开档指南' }),
      el('p', {
        className: 'muted',
        text: '输入双方玩家名称、各自俱乐部和对阵场次后，系统会自动生成完整赛程并保存到浏览器。',
      }),
      el('div', { className: 'setup-tips' }, [
        el('div', { className: 'setup-tip' }, [
          el('span', { className: 'tip-icon', 'aria-hidden': 'true' }, [pixelIcon('shield')]),
          el('span', {}, [el('strong', { text: '俱乐部' }), el('span', { text: ' 输入球队名后，赛程与榜单会自动带上队徽配色。' })]),
        ]),
        el('div', { className: 'setup-tip' }, [
          el('span', { className: 'tip-icon', 'aria-hidden': 'true' }, [pixelIcon('chart')]),
          el('span', {}, [el('strong', { text: '比赛' }), el('span', { text: ' 录完比分即可查看球队榜、球员榜和赛季颁奖。' })]),
        ]),
        el('div', { className: 'setup-tip' }, [
          el('span', { className: 'tip-icon', 'aria-hidden': 'true' }, [pixelIcon('save')]),
          el('span', {}, [el('strong', { text: '存档' }), el('span', { text: ' 数据保存在浏览器本地，也可随时导出备份。' })]),
        ]),
      ]),
      el('div', { className: 'setup-help-foot px-label', text: '16-BIT EDITION · 本地运行 · 无需账号' }),
    ]);

    // 只 append 真正存在的节点：原生 append 会把 null 当成文本 "null" 插进去。
    const children = [
      setupHero(),
      onOpenArchive ? worldHero(archiveCount, onOpenArchive) : null,
      el('div', { className: 'setup-grid' }, [configPanel, helpPanel]),
    ].filter(Boolean);
    root.append(...children);
  };

  render();
  return root;
}
