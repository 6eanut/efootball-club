import { el, teamCell } from '../ui.js';
import { pixelIcon } from '../pixel.js';
import { cardTotals } from '../discipline.js';
import { validateContributionTotals, validateMvpSelection } from '../leaders.js';
import { renderHeadToHead } from './nextMatch.js';

function createEntryList(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => ({ name: item.name ?? '', count: item.count ?? 0 }));
}

function createCardList(items = []) {
  return (Array.isArray(items) ? items : []).map((item) => ({ name: item.name ?? '', yellow: item.yellow ?? 0, red: item.red ?? 0 }));
}

function panelTitle(icon, text) {
  return el('h3', {}, [
    el('span', { className: 'match-panel-icon' }, [pixelIcon(icon, { size: 16 })]),
    el('span', { text }),
  ]);
}

function sectionHead(icon, title, tag) {
  return el('div', { className: 'match-section-head match-form-events-head' }, [
    el('span', { className: 'match-section-icon' }, [pixelIcon(icon, { size: 14 })]),
    el('span', { className: 'match-section-title', text: title }),
    el('span', { className: 'match-section-tag px-label', text: tag }),
  ]);
}

function addButton(label, onClick) {
  return el('button', { className: 'button match-add-button', type: 'button', onClick }, [
    el('span', { className: 'match-add-icon' }, [pixelIcon('plus', { size: 12 })]),
    el('span', { text: label }),
  ]);
}

export function openMatchForm(match, { onSave, onCancel, knownPlayers, suspensions = [], h2h = null, onMatchClick = null }) {
  const state = {
    homeGoals: match.homeGoals,
    awayGoals: match.awayGoals,
    homeScorers: createEntryList(match.homeScorers),
    awayScorers: createEntryList(match.awayScorers),
    homeAssists: createEntryList(match.homeAssists),
    awayAssists: createEntryList(match.awayAssists),
    homePlayerCards: createCardList(match.homePlayerCards),
    awayPlayerCards: createCardList(match.awayPlayerCards),
    mvp: {
      name: match.mvp?.name ?? '',
      team: match.mvp?.team ?? match.homeTeam,
      score: match.mvp?.score ?? 0,
    },
  };

  const error = el('div', { className: 'error' });
  const root = el('div', { className: 'panel match-form' });

  const knownHome = knownPlayers?.[match.homeTeam] ?? [];
  const knownAway = knownPlayers?.[match.awayTeam] ?? [];
  const knownMvp = [...new Set([...knownHome, ...knownAway])];
  const homeListId = `dl-${match.id}-home`;
  const awayListId = `dl-${match.id}-away`;
  const mvpListId = `dl-${match.id}-mvp`;

  function nameInput(value, listId, onInput) {
    const input = el('input', { type: 'text', className: 'match-name-input', value, onInput });
    if (listId) {
      input.setAttribute('list', listId);
    }
    return input;
  }

  function datalist(id, names) {
    return el('datalist', { id }, names.map((name) => el('option', { value: name, text: name })));
  }

  function readTeamEntries(teamEntries) {
    return teamEntries
      .map((item) => ({ name: item.name.trim(), count: Number(item.count) }))
      .filter((item) => item.name);
  }

  function readCardEntries(entries) {
    return entries
      .map((item) => ({ name: item.name.trim(), yellow: Number(item.yellow), red: Number(item.red) }))
      .filter((item) => item.name && (item.yellow > 0 || item.red > 0));
  }

  function validateCards(entries) {
    return entries.every((item) => {
      const name = String(item.name ?? '').trim();
      const yellow = Number(item.yellow);
      const red = Number(item.red);
      const countsValid = Number.isInteger(yellow) && yellow >= 0 && Number.isInteger(red) && red >= 0;
      return countsValid && ((yellow === 0 && red === 0) || Boolean(name));
    });
  }

  function includesSuspendedPlayer(nextMatch) {
    return suspensions.some((suspension) => {
      const items = suspension.team === match.homeTeam
        ? [...nextMatch.homeScorers, ...nextMatch.homeAssists, ...nextMatch.homePlayerCards]
        : [...nextMatch.awayScorers, ...nextMatch.awayAssists, ...nextMatch.awayPlayerCards];
      return items.some((item) => item.name === suspension.name) ||
        (nextMatch.mvp.team === suspension.team && nextMatch.mvp.name === suspension.name);
    });
  }

  function makeEntryRow(list, index, label, listId) {
    const row = list[index];
    return el('div', { className: 'row-card compact match-entry-row' }, [
      el('div', { className: 'field-grid' }, [
        el('label', { className: 'field' }, [
          el('span', { text: `${label} ${index + 1} 球员` }),
          nameInput(row.name, listId, (event) => {
            row.name = event.target.value;
          }),
        ]),
        el('label', { className: 'field' }, [
          el('span', { text: `${label} ${index + 1} 数量` }),
          el('input', {
            type: 'number',
            min: '0',
            step: '1',
            className: 'match-count-input',
            value: String(row.count),
            onInput: (event) => {
              row.count = Number(event.target.value || 0);
            },
          }),
        ]),
      ]),
      el('button', {
        className: 'button ghost match-delete-button',
        type: 'button',
        onClick: () => {
          list.splice(index, 1);
          render();
        },
      }, [
        el('span', { className: 'match-delete-icon' }, [pixelIcon('close', { size: 10 })]),
        el('span', { text: '删除' }),
      ]),
    ]);
  }

  function makeCardRow(list, index, label, listId) {
    const row = list[index];
    return el('div', { className: 'row-card compact match-card-row' }, [
      el('div', { className: 'field-grid is-card' }, [
        el('label', { className: 'field' }, [el('span', { text: `${label} 球员` }), nameInput(row.name, listId, (event) => { row.name = event.target.value; })]),
        el('label', { className: 'field' }, [el('span', { text: '黄牌' }), el('input', { type: 'number', min: '0', step: '1', className: 'match-count-input', value: String(row.yellow), onInput: (event) => { row.yellow = Number(event.target.value || 0); } })]),
        el('label', { className: 'field' }, [el('span', { text: '红牌' }), el('input', { type: 'number', min: '0', step: '1', className: 'match-count-input', value: String(row.red), onInput: (event) => { row.red = Number(event.target.value || 0); } })]),
      ]),
      el('button', {
        className: 'button ghost match-delete-button',
        type: 'button',
        onClick: () => { list.splice(index, 1); render(); },
      }, [
        el('span', { className: 'match-delete-icon' }, [pixelIcon('close', { size: 10 })]),
        el('span', { text: '删除' }),
      ]),
    ]);
  }

  function renderRows(list, label, listId) {
    return el('div', { className: 'match-list' }, list.map((_, index) => makeEntryRow(list, index, label, listId)));
  }

  function renderCardRows(list, label, listId) {
    return el('div', { className: 'match-list' }, list.map((_, index) => makeCardRow(list, index, label, listId)));
  }

  function scoreField(label, value, onInput) {
    return el('label', { className: 'field score-field' }, [
      el('span', { text: label }),
      el('input', {
        type: 'number',
        min: '0',
        step: '1',
        className: 'score-input',
        inputMode: 'numeric',
        value: String(value),
        onInput,
      }),
    ]);
  }

  function render() {
    root.replaceChildren(
      el('div', { className: 'match-form-head' }, [
        el('div', { className: 'match-form-kicker' }, [
          el('span', { className: 'px-label', text: 'MATCHDAY' }),
          el('span', { text: `第 ${match.round} 轮 · 第 ${match.matchNumber} 场` }),
        ]),
        el('div', { className: 'match-form-versus' }, [
          el('div', { className: 'match-form-side' }, [
            el('span', { className: 'match-form-venue', text: '主' }),
            teamCell(match.homeTeam),
          ]),
          el('div', { className: 'match-form-center' }, [
            el('span', { className: 'match-form-vs px-en', text: 'VS' }),
            el('div', { className: 'match-score-grid' }, [
              scoreField('主队比分', state.homeGoals, (event) => {
                state.homeGoals = Number(event.target.value || 0);
              }),
              scoreField('客队比分', state.awayGoals, (event) => {
                state.awayGoals = Number(event.target.value || 0);
              }),
            ]),
          ]),
          el('div', { className: 'match-form-side is-away' }, [
            el('span', { className: 'match-form-venue', text: '客' }),
            teamCell(match.awayTeam),
          ]),
        ]),
      ]),
      suspensions.length
        ? el('div', { className: 'error match-alert' }, [
            el('span', { className: 'match-alert-icon' }, [pixelIcon('warning', { size: 14 })]),
            el('span', { text: `停赛提醒：${suspensions.map((item) => `${item.name}（${item.team}，还需 ${item.pendingSuspension} 场）`).join('、')}` }),
          ])
        : null,
      h2h ? renderHeadToHead(h2h, onMatchClick) : null,
      el('div', { className: 'match-form-events' }, [
        sectionHead('whistle', '比赛事件', 'MATCH EVENTS'),
        el('div', { className: 'panel match-mvp-panel' }, [
          panelTitle('star', '全场 MVP'),
          el('div', { className: 'field-grid' }, [
            el('label', { className: 'field' }, [
              el('span', { text: 'MVP 球员' }),
              nameInput(state.mvp.name, mvpListId, (event) => {
                state.mvp.name = event.target.value;
              }),
            ]),
            el('label', { className: 'field' }, [
              el('span', { text: 'MVP 球队' }),
              el('select', {
                value: state.mvp.team,
                onChange: (event) => {
                  state.mvp.team = event.target.value;
                },
              }, [
                el('option', { value: match.homeTeam, text: match.homeTeam }),
                el('option', { value: match.awayTeam, text: match.awayTeam }),
              ]),
            ]),
            el('label', { className: 'field' }, [
              el('span', { text: 'MVP 评分' }),
              el('input', {
                type: 'number',
                min: '0',
                max: '10',
                step: '0.1',
                className: 'match-count-input',
                value: String(state.mvp.score),
                onInput: (event) => {
                  state.mvp.score = Number(event.target.value || 0);
                },
              }),
            ]),
          ]),
        ]),
        el('div', { className: 'grid-two match-events-grid' }, [
          el('div', { className: 'panel match-entry-panel is-home' }, [
            panelTitle('jersey', '主队进球与助攻'),
            renderRows(state.homeScorers, '进球', homeListId),
            addButton('添加进球球员', () => { state.homeScorers.push({ name: '', count: 0 }); render(); }),
            renderRows(state.homeAssists, '助攻', homeListId),
            addButton('添加助攻球员', () => { state.homeAssists.push({ name: '', count: 0 }); render(); }),
            el('h4', { text: '牌务记录' }),
            renderCardRows(state.homePlayerCards, '牌务', homeListId),
            addButton('添加牌务球员', () => { state.homePlayerCards.push({ name: '', yellow: 0, red: 0 }); render(); }),
          ]),
          el('div', { className: 'panel match-entry-panel is-away' }, [
            panelTitle('jersey', '客队进球与助攻'),
            renderRows(state.awayScorers, '进球', awayListId),
            addButton('添加进球球员', () => { state.awayScorers.push({ name: '', count: 0 }); render(); }),
            renderRows(state.awayAssists, '助攻', awayListId),
            addButton('添加助攻球员', () => { state.awayAssists.push({ name: '', count: 0 }); render(); }),
            el('h4', { text: '牌务记录' }),
            renderCardRows(state.awayPlayerCards, '牌务', awayListId),
            addButton('添加牌务球员', () => { state.awayPlayerCards.push({ name: '', yellow: 0, red: 0 }); render(); }),
          ]),
        ]),
      ]),
      error,
      datalist(homeListId, knownHome),
      datalist(awayListId, knownAway),
      datalist(mvpListId, knownMvp),
      el('div', { className: 'toolbar match-form-toolbar' }, [
        el('button', {
          className: 'button primary match-save-button',
          type: 'button',
          onClick: () => {
            const homePlayerCards = readCardEntries(state.homePlayerCards);
            const awayPlayerCards = readCardEntries(state.awayPlayerCards);
            if (!validateCards(homePlayerCards) || !validateCards(awayPlayerCards)) {
              error.textContent = '红黄牌数量必须是非负整数，并填写对应球员';
              return;
            }
            const nextMatch = {
              ...match,
              homeGoals: state.homeGoals,
              awayGoals: state.awayGoals,
              homeScorers: readTeamEntries(state.homeScorers),
              awayScorers: readTeamEntries(state.awayScorers),
              homeAssists: readTeamEntries(state.homeAssists),
              awayAssists: readTeamEntries(state.awayAssists),
              homePlayerCards,
              awayPlayerCards,
              homeCards: cardTotals(homePlayerCards),
              awayCards: cardTotals(awayPlayerCards),
              mvp: {
                name: state.mvp.name.trim(),
                team: state.mvp.team.trim(),
                score: Number(state.mvp.score),
              },
              isPlayed: true,
            };
            const errorText = validateContributionTotals(nextMatch);
            const mvpErrorText = validateMvpSelection(nextMatch);
            if (includesSuspendedPlayer(nextMatch)) {
              error.textContent = '停赛球员不能参加本场比赛，请修改进球、助攻、牌务或 MVP 记录';
              return;
            }
            if (mvpErrorText) {
              error.textContent = mvpErrorText;
              return;
            }
            if (errorText) {
              error.textContent = errorText;
              return;
            }
            onSave(nextMatch);
          },
        }, [
          el('span', { className: 'match-save-icon' }, [pixelIcon('save', { size: 14 })]),
          el('span', { text: '保存比赛' }),
        ]),
        el('button', { className: 'button match-cancel-button', type: 'button', text: '取消', onClick: onCancel }),
      ])
    );
  }

  root.append(error);
  render();
  return root;
}
