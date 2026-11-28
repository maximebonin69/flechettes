// Contrôleur : écran d'accueil, déroulement de la partie et sauvegarde.
import { applyThrow, createGame, minPlayers, replay, MAX_PLAYERS } from './engine.js';
import { load, save, addToHistory } from './storage.js';
import { MODE_INFO, modeTitle } from './modes.js';
import { renderGame } from './game-view.js';
import { h, $ } from './dom.js';

// Le simple accès à window.localStorage peut lever une exception si les cookies sont bloqués
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const storage = browserStorage();
const data = load(storage);

const setup = {
  mode: 'x01',
  options: Object.fromEntries(Object.entries(MODE_INFO).map(([id, info]) => [
    id, Object.fromEntries(info.options.map((o) => [o.key, o.default])),
  ])),
  players: data.game ? [...data.game.names] : [],
  numbers: new Map(), // numéro Killer par nom de joueur
};

let state = data.game ? replay(data.game.config, data.game.names, data.game.throws) : null;
let multiplier = 1;

function persist() {
  $('storage-warning').hidden = save(storage, data);
}

// ---------- Accueil

function renderModes() {
  $('modes').replaceChildren(...Object.entries(MODE_INFO).map(([id, info]) => h('label', {},
    h('input', {
      type: 'radio', name: 'mode', value: id, checked: id === setup.mode,
      onchange: () => { setup.mode = id; renderOptions(); renderPlayers(); },
    }),
    h('span', {}, info.name))));
}

function renderOptions() {
  const info = MODE_INFO[setup.mode];
  const values = setup.options[setup.mode];
  $('mode-rules').textContent = info.rules;
  $('option-list').replaceChildren(...info.options.map((option) => {
    if (option.choices) {
      return h('label', { className: 'option select' },
        h('span', {}, option.label),
        h('select', { name: option.key, onchange: (e) => { values[option.key] = Number(e.target.value); } },
          option.choices.map(([value, text]) => h('option', { value, selected: value === values[option.key] }, text))));
    }
    return h('label', { className: 'option check' },
      h('input', {
        type: 'checkbox', name: option.key, checked: values[option.key],
        onchange: (e) => { values[option.key] = e.target.checked; },
      }),
      h('span', {}, option.label));
  }));
}

function freeNumber() {
  const taken = new Set(setup.players.map((name) => setup.numbers.get(name)));
  const free = Array.from({ length: 20 }, (_, i) => i + 1).filter((n) => !taken.has(n));
  return free[Math.floor(Math.random() * free.length)];
}

function renderPlayers() {
  const killer = setup.mode === 'killer';
  setup.players.forEach((name) => {
    if (!setup.numbers.has(name)) setup.numbers.set(name, freeNumber());
  });
  $('player-list').replaceChildren(...setup.players.map((name, i) => h('li', {},
    h('span', { className: 'name' }, name),
    killer && h('select', {
      'aria-label': `Numéro de ${name}`,
      onchange: (e) => setNumber(name, Number(e.target.value)),
    }, Array.from({ length: 20 }, (_, n) => h('option', {
      value: n + 1, selected: setup.numbers.get(name) === n + 1,
    }, String(n + 1)))),
    h('button', {
      type: 'button', 'aria-label': `Faire passer ${name} plus tôt`, disabled: i === 0,
      onclick: () => { setup.players.splice(i - 1, 2, name, setup.players[i - 1]); renderPlayers(); },
    }, '↑'),
    h('button', {
      type: 'button', 'aria-label': `Retirer ${name}`,
      onclick: () => { setup.players.splice(i, 1); renderPlayers(); },
    }, '✕'))));

  const available = data.roster.filter((name) => !setup.players.includes(name));
  $('roster').replaceChildren(...available.map((name) => h('button', {
    type: 'button', className: 'chip', onclick: () => addPlayer(name),
  }, `+ ${name}`)));
  $('shuffle').hidden = setup.players.length < 2;
  $('setup-error').textContent = '';
}

// Choisir un numéro déjà pris échange les deux joueurs
function setNumber(name, number) {
  const other = setup.players.find((p) => p !== name && setup.numbers.get(p) === number);
  if (other) setup.numbers.set(other, setup.numbers.get(name));
  setup.numbers.set(name, number);
  renderPlayers();
}

function addPlayer(raw) {
  const name = raw.trim();
  if (!name) return true;
  let problem = '';
  if (setup.players.some((p) => p.toLowerCase() === name.toLowerCase())) problem = `${name} est déjà dans la partie.`;
  else if (setup.players.length >= MAX_PLAYERS) problem = `${MAX_PLAYERS} joueurs maximum.`;
  if (!problem) {
    setup.numbers.delete(name);
    setup.players.push(name);
    renderPlayers();
    $('player-name').value = '';
  }
  $('setup-error').textContent = problem;
  return !problem;
}

function renderHistory() {
  $('history').hidden = !data.history.length && !data.roster.length;
  $('history-list').replaceChildren(...data.history.map((entry) => h('li', {},
    h('strong', {}, `${entry.winners.join(' et ')} ${entry.winners.length > 1 ? 'à égalité' : 'a gagné'}`),
    h('span', {}, `${entry.title}, ${new Date(entry.date).toLocaleDateString('fr-FR')}, avec ${entry.players.join(', ')}`))));
}

function showHome() {
  $('game').hidden = true;
  $('home').hidden = false;
  releaseScreen();
  $('resume').hidden = !data.game;
  if (data.game) {
    $('resume-text').textContent = `Partie en cours : ${modeTitle(data.game.config)}, ${data.game.names.join(', ')}.`;
  }
  renderModes();
  renderOptions();
  renderPlayers();
  renderHistory();
  window.scrollTo(0, 0);
}

function buildConfig() {
  const config = { mode: setup.mode, ...setup.options[setup.mode] };
  if (setup.mode === 'killer') config.numbers = setup.players.map((name) => setup.numbers.get(name));
  return config;
}

async function submitSetup(event) {
  event.preventDefault();
  // Un nom tapé mais pas encore ajouté compte aussi
  if (!addPlayer($('player-name').value)) return;
  const config = buildConfig();
  const min = minPlayers(config);
  if (setup.players.length < min) {
    $('setup-error').textContent = min > 1
      ? `Ce mode se joue à ${min} au minimum : ajoutez des joueurs.`
      : 'Ajoutez au moins un joueur.';
    $('player-name').focus();
    return;
  }
  if (data.game && !state.finished && !(await confirmAction('Remplacer la partie en cours ?', 'Remplacer'))) return;
  recordIfFinished();
  startGame(config, [...setup.players]);
}

// ---------- Partie

function startGame(config, names) {
  state = createGame(config, names);
  data.game = { config, names, throws: [] };
  data.roster = [...new Set([...names, ...data.roster])].slice(0, 30);
  multiplier = 1;
  persist();
  showGame();
}

function showGame() {
  $('home').hidden = true;
  $('game').hidden = false;
  keepScreenOn();
  render();
}

const actions = {
  get canUndo() { return data.game.throws.length > 0; },
  setMultiplier(m) {
    multiplier = m;
    render();
  },
  hit(dart) {
    state = applyThrow(state, dart);
    data.game.throws.push(dart);
    multiplier = 1;
    navigator.vibrate?.(state.event === 'bust' ? [80, 60, 80] : 15);
    persist();
    render();
  },
  undo() {
    data.game.throws.pop();
    state = replay(data.game.config, data.game.names, data.game.throws);
    multiplier = 1;
    persist();
    render();
  },
  endTurn() {
    // Les fléchettes restantes comptent comme ratées
    // (la volée repart à vide dès que la main change)
    do actions.hit({ n: 0, m: 1 });
    while (!state.finished && state.turn.length);
  },
  rematch() {
    const { config, names } = data.game;
    recordIfFinished();
    // Le premier joueur passe en dernier ; les numéros Killer suivent leurs joueurs
    const rotate = (list) => [...list.slice(1), list[0]];
    const next = config.numbers ? { ...config, numbers: rotate(config.numbers) } : config;
    startGame(next, rotate(names));
  },
  newGame() {
    recordIfFinished();
    data.game = null;
    state = null;
    persist();
    showHome();
  },
};

function recordIfFinished() {
  if (!data.game || !state?.finished) return;
  data.history = addToHistory(data.history, {
    date: Date.now(),
    mode: data.game.config.mode,
    title: modeTitle(data.game.config),
    players: data.game.names,
    winners: state.winners.map((i) => state.players[i].name),
  });
  data.game = null;
}

function render() {
  const focused = document.activeElement?.dataset?.key;
  renderGame(state, actions, multiplier, data.input);
  // Le clavier est reconstruit à chaque fléchette : on rend le focus à la même touche
  if (focused) $('pad').querySelector(`[data-key="${focused}"]`)?.focus();
}

function confirmAction(question, yesLabel) {
  const dialog = $('confirm');
  $('confirm-title').textContent = question;
  $('confirm-yes').textContent = yesLabel;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
  });
}

function openMenu() {
  $('menu-rules').textContent = MODE_INFO[data.game.config.mode].rules;
  $('menu').returnValue = '';
  $('menu').showModal();
}

async function onMenuClose() {
  const choice = $('menu').returnValue;
  // Une partie gagnée n'est plus « en cours » : on la range dans l'historique
  if (choice === 'home') state.finished ? actions.newGame() : showHome();
  if (choice === 'restart' && (await confirmAction('Remettre les scores à zéro ?', 'Recommencer'))) {
    const { config, names } = data.game;
    recordIfFinished();
    startGame(config, names);
  }
  if (choice === 'quit' && (await confirmAction('Abandonner cette partie ?', 'Abandonner'))) actions.newGame();
}

// ---------- Écran toujours allumé pendant la partie

let wakeLock = null;

async function keepScreenOn() {
  if (wakeLock || $('game').hidden || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
    wakeLock?.addEventListener('release', () => { wakeLock = null; });
  } catch {
    // Refusé (batterie faible, par exemple) : l'appli fonctionne sans
  }
}

function releaseScreen() {
  wakeLock?.release();
  wakeLock = null;
}

// ---------- Démarrage

$('setup').addEventListener('submit', submitSetup);
$('add-player').addEventListener('click', () => { addPlayer($('player-name').value); $('player-name').focus(); });
$('player-name').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  addPlayer(e.target.value);
});
$('shuffle').addEventListener('click', () => {
  const list = setup.players;
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  renderPlayers();
});
$('clear-data').addEventListener('click', async () => {
  if (!(await confirmAction('Effacer l’historique et les noms enregistrés ?', 'Effacer'))) return;
  data.history = [];
  data.roster = [];
  persist();
  renderPlayers();
  renderHistory();
});
$('input-toggle').addEventListener('click', (e) => {
  const choice = e.target.closest('button')?.dataset.input;
  if (!choice) return;
  data.input = choice;
  multiplier = 1;
  persist();
  render();
});
$('resume-button').addEventListener('click', showGame);
$('open-menu').addEventListener('click', openMenu);
$('menu').addEventListener('close', onMenuClose);
document.addEventListener('visibilitychange', keepScreenOn);

if (data.game) {
  setup.mode = data.game.config.mode;
  const { mode, numbers, ...options } = data.game.config;
  Object.assign(setup.options[mode], options);
  numbers?.forEach((n, i) => setup.numbers.set(data.game.names[i], n));
  showGame();
} else {
  showHome();
}
