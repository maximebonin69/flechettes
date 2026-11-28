// Moteur de jeu pur, sans DOM. L'état est entièrement reconstruit à partir de la
// liste des fléchettes lancées : annuler = retirer la dernière et rejouer.

export const BULL = 25;
export const CRICKET_TARGETS = [20, 19, 18, 17, 16, 15, BULL];
export const MAX_PLAYERS = 8;
const DARTS_PER_TURN = 3;

const value = ({ n, m }) => n * m;

// Chaque mode définit : l'état initial d'un joueur et l'effet d'une fléchette.
// `hit` modifie l'état et peut renvoyer 'bust' pour terminer le tour.
const MODES = {
  x01: {
    player: (config) => ({ score: config.start, opened: !config.doubleIn }),
    hit(state, player, dart) {
      const { doubleOut } = state.config;
      if (!player.opened) {
        if (dart.m !== 2 || dart.n === 0) return;
        player.opened = true;
      }
      const left = player.score - value(dart);
      const bust = left < 0 || (doubleOut && (left === 1 || (left === 0 && dart.m !== 2)));
      if (bust) {
        Object.assign(player, state.turnStart);
        return 'bust';
      }
      player.score = left;
      if (left === 0) finish(state, [state.current]);
    },
    snapshot: (player) => ({ score: player.score, opened: player.opened }),
    // Seuls les points réellement retirés comptent (double in, bust)
    turnTotal: (state) => state.turnStart.score - state.players[state.current].score,
  },

  cricket: {
    minPlayers: (config) => (config.cutThroat ? 2 : 1),
    player: () => ({ score: 0, marks: Object.fromEntries(CRICKET_TARGETS.map((t) => [t, 0])) }),
    hit(state, player, { n, m }) {
      if (!CRICKET_TARGETS.includes(n)) return;
      const applied = Math.min(3 - player.marks[n], m);
      player.marks[n] += applied;
      const points = (m - applied) * n;
      const open = state.players.filter((p) => p !== player && p.marks[n] < 3);
      if (points && open.length) {
        if (state.config.cutThroat) open.forEach((p) => (p.score += points));
        else player.score += points;
      }
      checkCricketWinner(state);
    },
  },

  clock: {
    // progress : nombre de cibles validées (1 à 20, puis le bull)
    player: () => ({ progress: 0 }),
    hit(state, player, { n, m }) {
      if (n !== clockTarget(player)) return;
      if (n === BULL) {
        player.progress = 21;
        finish(state, [state.current]);
      } else {
        player.progress = Math.min(20, player.progress + (state.config.skip ? m : 1));
      }
    },
  },

  shanghai: {
    player: () => ({ score: 0 }),
    hit(state, player, dart) {
      if (dart.n !== state.round) return;
      player.score += value(dart);
      const hits = new Set([...state.turn, dart].filter((d) => d.n === state.round).map((d) => d.m));
      if (hits.size === 3) {
        state.event = 'shanghai';
        finish(state, [state.current]);
      }
    },
    rounds: (config) => config.rounds,
  },

  countup: {
    player: () => ({ score: 0 }),
    hit(state, player, dart) {
      player.score += value(dart);
    },
    rounds: (config) => config.rounds,
  },

  killer: {
    minPlayers: () => 2,
    player: (config, i) => ({ number: config.numbers[i], hits: 0, killer: false, lives: config.lives, out: false }),
    validate(config, count) {
      const numbers = (config.numbers ?? []).slice(0, count);
      const ok = numbers.length === count
        && new Set(numbers).size === count
        && numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 20);
      if (!ok) throw new Error('Numéros Killer : un numéro différent de 1 à 20 par joueur.');
    },
    hit(state, player, { n, m }) {
      if (!player.killer) {
        if (n === player.number) {
          player.hits = Math.min(3, player.hits + m);
          player.killer = player.hits === 3;
        }
        return;
      }
      const victim = state.players.find((p) => p !== player && !p.out && p.number === n);
      if (!victim) return;
      victim.lives = Math.max(0, victim.lives - m);
      victim.out = victim.lives === 0;
      const alive = state.players.flatMap((p, i) => (p.out ? [] : [i]));
      if (alive.length === 1) finish(state, alive);
    },
  },
};

export function clockTarget(player) {
  return player.progress < 20 ? player.progress + 1 : BULL;
}

export function roundLimit(config) {
  return MODES[config.mode].rounds?.(config) ?? null;
}

export function minPlayers(config) {
  return MODES[config.mode].minPlayers?.(config) ?? 1;
}

function finish(state, winners) {
  state.finished = true;
  state.winners = winners;
}

function checkCricketWinner(state) {
  const { cutThroat } = state.config;
  const scores = state.players.map((p) => p.score);
  const best = cutThroat ? Math.min(...scores) : Math.max(...scores);
  const wins = (p) => CRICKET_TARGETS.every((t) => p.marks[t] === 3) && p.score === best;
  // En cut-throat, une fléchette peut faire gagner quelqu'un d'autre que le lanceur
  const order = state.players.map((_, i) => (state.current + i) % state.players.length);
  const winner = order.find((i) => wins(state.players[i]));
  if (winner !== undefined) finish(state, [winner]);
}

function snapshot(state) {
  return MODES[state.config.mode].snapshot?.(state.players[state.current]) ?? null;
}

export function createGame(config, names) {
  const mode = MODES[config?.mode];
  if (!mode) throw new Error(`Mode inconnu : ${config?.mode}`);
  const min = minPlayers(config);
  if (names.length < min || names.length > MAX_PLAYERS) {
    throw new Error(`Il faut entre ${min} et ${MAX_PLAYERS} joueurs.`);
  }
  mode.validate?.(config, names.length);
  const state = {
    config: structuredClone(config),
    players: names.map((name, i) => ({ name, darts: 0, ...mode.player(config, i) })),
    current: 0,
    round: 1,
    turn: [],
    turnStart: null,
    lastTurn: null,
    event: null,
    finished: false,
    winners: [],
  };
  state.turnStart = snapshot(state);
  return state;
}

function isValidDart(dart) {
  const { n, m } = dart ?? {};
  if (!Number.isInteger(n) || !Number.isInteger(m) || m < 1 || m > 3) return false;
  if (n === BULL) return m <= 2;
  return n >= 0 && n <= 20;
}

export function applyThrow(previous, dart) {
  if (!isValidDart(dart)) throw new Error(`Fléchette invalide : ${JSON.stringify(dart)}`);
  if (previous.finished) return previous;

  const state = structuredClone(previous);
  const player = state.players[state.current];
  state.event = null;
  player.darts += 1;
  const bust = MODES[state.config.mode].hit(state, player, dart) === 'bust';
  state.turn.push({ n: dart.n, m: dart.m });
  if (bust) state.event = 'bust';

  if (bust || state.finished || state.turn.length === DARTS_PER_TURN) endTurn(state, bust);
  return state;
}

function endTurn(state, bust) {
  state.lastTurn = {
    player: state.current,
    darts: state.turn,
    total: MODES[state.config.mode].turnTotal?.(state) ?? state.turn.reduce((sum, d) => sum + value(d), 0),
    bust,
  };
  // La partie gagnée reste figée sur le vainqueur et sa dernière volée
  if (state.finished) return;
  state.turn = [];

  let next = state.current;
  let wrapped = false;
  do {
    next = (next + 1) % state.players.length;
    if (next === 0) wrapped = true;
  } while (state.players[next].out);

  const limit = roundLimit(state.config);
  if (wrapped && limit && state.round >= limit) {
    const best = Math.max(...state.players.map((p) => p.score));
    finish(state, state.players.flatMap((p, i) => (p.score === best ? [i] : [])));
    return;
  }
  if (wrapped) state.round += 1;
  state.current = next;
  state.turnStart = snapshot(state);
}

export function replay(config, names, throws) {
  return throws.reduce(applyThrow, createGame(config, names));
}
