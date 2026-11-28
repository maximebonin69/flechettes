// Affichage d'une partie : ardoise des scores, volée en cours et clavier.
import { BULL, CRICKET_TARGETS, clockTarget, roundLimit } from './engine.js';
import { modeTitle, dartLabel } from './modes.js';
import { BOARD_ORDER } from './board.js';
import { dartboard } from './board-view.js';
import { h, $ } from './dom.js';

// Les couleurs alternent d'un secteur de la cible à l'autre
const segmentTone = (n) => (BOARD_ORDER.indexOf(n) % 2 === 0 ? 'dark' : 'light');

const targetName = (n) => (n === BULL ? 'Bull' : String(n));

export function renderGame(state, actions, multiplier, input) {
  const limit = roundLimit(state.config);
  $('game-title').textContent = modeTitle(state.config);
  $('game-round').textContent = limit ? `Manche ${state.round} sur ${limit}` : `Manche ${state.round}`;
  $('board').replaceChildren(state.config.mode === 'cricket' ? cricketBoard(state) : scoreList(state));
  renderTurn(state);
  const entry = () => (input === 'board' ? boardPad(state, actions) : keypad(state, actions, multiplier));
  $('pad').replaceChildren(...(state.finished ? winnerPanel(state, actions) : entry()));
  $('input-toggle').hidden = state.finished;
  for (const button of $('input-toggle').children) {
    button.setAttribute('aria-pressed', String(button.dataset.input === input));
  }
  $('board').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function playerDetail(state, player) {
  switch (state.config.mode) {
    case 'x01': {
      const average = player.darts ? ((state.config.start - player.score) / player.darts) * 3 : 0;
      const waiting = player.opened ? '' : ', attend un double';
      return `Moyenne ${average.toFixed(1).replace('.', ',')}${waiting}`;
    }
    case 'clock':
      return `${Math.min(player.progress, 20)} numéros sur 20`;
    case 'killer':
      if (player.out) return 'Éliminé';
      return `Numéro ${player.number}, ${player.killer ? 'killer' : `${player.hits} sur 3 pour devenir killer`}`;
    default:
      return `${player.darts} fléchettes`;
  }
}

function mainScore(state, player) {
  switch (state.config.mode) {
    case 'clock':
      return player.progress > 20 ? 'Fini' : targetName(clockTarget(player));
    case 'killer':
      return h('span', { className: 'lives', 'aria-label': `${player.lives} vies` },
        player.out ? '✕' : '●'.repeat(player.lives));
    default:
      return String(player.score);
  }
}

function scoreList(state) {
  return h('ul', { className: 'scores' }, state.players.map((player, i) => {
    const active = !state.finished && i === state.current;
    const winner = state.winners.includes(i);
    return h('li', {
      className: ['score-row', active && 'active', winner && 'winner', player.out && 'out'].filter(Boolean).join(' '),
      'aria-current': active ? 'true' : null,
    },
    h('span', { className: 'name' }, player.name),
    h('span', { className: 'detail' }, playerDetail(state, player)),
    h('span', { className: 'value' }, mainScore(state, player)));
  }));
}

const MARKS = ['', '╱', '✕', '⊗'];

function cricketBoard(state) {
  const current = (i) => !state.finished && i === state.current;
  const cellClass = (i) => [current(i) && 'active', state.winners.includes(i) && 'winner'].filter(Boolean).join(' ');
  const head = h('tr', {},
    h('th', { scope: 'col' }, h('span', { className: 'visually-hidden' }, 'Cible')),
    state.players.map((p, i) => h('th', {
      scope: 'col', className: cellClass(i), 'aria-current': current(i) ? 'true' : null,
    }, h('span', { className: 'name' }, p.name), h('span', { className: 'value' }, String(p.score)))));
  const rows = CRICKET_TARGETS.map((t) => {
    const closedByAll = state.players.every((p) => p.marks[t] === 3);
    return h('tr', { className: closedByAll ? 'dead' : '' },
      h('th', { scope: 'row' }, targetName(t)),
      state.players.map((p, i) => h('td', { className: cellClass(i) },
        h('span', { 'aria-hidden': 'true' }, MARKS[p.marks[t]]),
        h('span', { className: 'visually-hidden' }, `${p.marks[t]} marques sur 3`))));
  });
  return h('table', { className: 'cricket', 'data-players': state.players.length },
    h('thead', {}, head), h('tbody', {}, rows));
}

function renderTurn(state) {
  const slots = [0, 1, 2].map((i) => {
    const dart = state.turn[i];
    return h('li', { className: dart ? 'thrown' : '' }, dart ? dartLabel(dart) : '');
  });
  $('turn-darts').replaceChildren(...slots);
  $('status').textContent = statusText(state);
}

function statusText(state) {
  if (state.finished) return '';
  const now = `À ${state.players[state.current].name} de jouer.`;
  const last = state.lastTurn;
  if (state.turn.length || !last) return now;
  const who = state.players[last.player].name;
  if (last.bust) return `Bust pour ${who}, volée annulée. ${now}`;
  const darts = last.darts.map(dartLabel).join(', ');
  const total = ['x01', 'countup'].includes(state.config.mode) ? ` = ${last.total}` : '';
  return `${who} : ${darts}${total}. ${now}`;
}

// Les numéros utiles dans la situation actuelle ; null = clavier complet
function usefulTargets(state) {
  const { mode } = state.config;
  const player = state.players[state.current];
  if (mode === 'cricket') return CRICKET_TARGETS;
  if (mode === 'clock') return [clockTarget(player)];
  if (mode === 'shanghai') return [state.round];
  if (mode === 'killer') {
    if (!player.killer) return [player.number];
    return state.players.filter((p) => p !== player && !p.out).map((p) => p.number);
  }
  return null;
}

function keypad(state, actions, multiplier) {
  const targets = usefulTargets(state);
  const numbers = targets ? targets.filter((n) => n !== BULL) : Array.from({ length: 20 }, (_, i) => i + 1);
  const hasBull = !targets || targets.includes(BULL);
  const ring = ['', 'Simple', 'Double', 'Triple'];

  const multipliers = h('div', { className: 'multipliers', role: 'group', 'aria-label': 'Multiplicateur' },
    [1, 2, 3].map((m) => h('button', {
      type: 'button', 'data-key': `x${m}`, 'aria-pressed': String(m === multiplier),
      onclick: () => actions.setMultiplier(m),
    }, ring[m])));

  const keys = h('div', { className: targets ? 'keys few' : 'keys' }, numbers.map((n) => h('button', {
    type: 'button', 'data-key': `n${n}`, className: `key ${segmentTone(n)} ring-${multiplier}`,
    'aria-label': `${ring[multiplier]} ${n}`,
    onclick: () => actions.hit({ n, m: multiplier }),
  }, `${['', '', 'D', 'T'][multiplier]}${n}`)));

  const extra = h('div', { className: 'extra' },
    hasBull && h('button', {
      type: 'button', 'data-key': 'sb', className: 'key bull-outer',
      onclick: () => actions.hit({ n: BULL, m: 1 }),
    }, 'Bull 25'),
    hasBull && h('button', {
      type: 'button', 'data-key': 'db', className: 'key bull-inner',
      onclick: () => actions.hit({ n: BULL, m: 2 }),
    }, 'Bull 50'),
    h('button', {
      type: 'button', 'data-key': 'miss', className: 'key miss',
      onclick: () => actions.hit({ n: 0, m: 1 }),
    }, targets ? 'Autre / raté' : 'Raté'));

  return [multipliers, keys, extra, turnControls(actions)];
}

function turnControls(actions, ...before) {
  return h('div', { className: 'controls' },
    before,
    h('button', { type: 'button', 'data-key': 'undo', disabled: !actions.canUndo, onclick: actions.undo }, 'Annuler la fléchette'),
    h('button', { type: 'button', 'data-key': 'pass', onclick: actions.endTurn }, 'Finir la volée'));
}

// Sur la cible, l'endroit touché donne à la fois le numéro et le multiplicateur
function boardPad(state, actions) {
  const miss = h('button', { type: 'button', 'data-key': 'miss', onclick: () => actions.hit({ n: 0, m: 1 }) }, 'Raté');
  return [dartboard(usefulTargets(state), actions.hit), turnControls(actions, miss)];
}

function winnerPanel(state, actions) {
  const names = state.winners.map((i) => state.players[i].name);
  const title = names.length > 1 ? `Égalité : ${names.join(' et ')}` : `${names[0]} gagne !`;
  const shanghai = state.event === 'shanghai' ? h('p', {}, 'Shanghai réussi.') : null;
  return [h('div', { className: 'victory' },
    h('h2', {}, title),
    shanghai,
    h('button', { type: 'button', className: 'primary', 'data-key': 'rematch', onclick: actions.rematch }, 'Revanche'),
    h('button', { type: 'button', 'data-key': 'new', onclick: actions.newGame }, 'Nouvelle partie'),
    h('button', { type: 'button', 'data-key': 'undo', className: 'quiet', onclick: actions.undo }, 'Annuler la dernière fléchette'))];
}
