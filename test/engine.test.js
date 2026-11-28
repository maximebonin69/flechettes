import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyThrow, replay } from '../public/js/engine.js';

// Notation : 'T20', 'D16', '5', 'SB' (25), 'DB' (50), 'X' (raté)
function dart(code) {
  if (code === 'X') return { n: 0, m: 1 };
  if (code === 'SB') return { n: 25, m: 1 };
  if (code === 'DB') return { n: 25, m: 2 };
  const m = code[0] === 'T' ? 3 : code[0] === 'D' ? 2 : 1;
  return { n: Number(m === 1 ? code : code.slice(1)), m };
}
const play = (state, codes) => codes.split(' ').reduce((s, c) => applyThrow(s, dart(c)), state);
const x01 = (opts = {}, names = ['Ana', 'Bob']) =>
  createGame({ mode: 'x01', start: 301, doubleOut: true, doubleIn: false, ...opts }, names);
// Amène chaque joueur à un score donné pour tester les fins de partie
const withScore = (state, score) => ({ ...state, players: state.players.map((p) => ({ ...p, score })), turnStart: { ...state.turnStart, score } });

test('X01 : soustrait les points et passe la main après 3 fléchettes', () => {
  const s = play(x01(), 'T20 T20 T20');
  assert.equal(s.players[0].score, 121);
  assert.equal(s.current, 1);
  assert.deepEqual(s.turn, []);
  assert.equal(s.lastTurn.total, 180);
});

test('X01 : le tour de table incrémente la manche', () => {
  const s = play(x01(), 'X X X X X X');
  assert.equal(s.current, 0);
  assert.equal(s.round, 2);
});

test('X01 : dépassement = bust, score du début de tour restauré, tour terminé', () => {
  const s = play(withScore(x01(), 50), '20 T20');
  assert.equal(s.players[0].score, 50);
  assert.equal(s.current, 1);
  assert.equal(s.lastTurn.bust, true);
});

test('X01 double-out : rester à 1 est un bust', () => {
  const s = play(withScore(x01(), 21), '20');
  assert.equal(s.players[0].score, 21);
  assert.equal(s.lastTurn.bust, true);
});

test('X01 double-out : finir sur un simple est un bust', () => {
  const s = play(withScore(x01(), 20), '20');
  assert.equal(s.players[0].score, 20);
  assert.equal(s.finished, false);
});

test('X01 double-out : le double et le bull à 50 terminent la partie', () => {
  for (const [score, code] of [[40, 'D20'], [50, 'DB']]) {
    const s = play(withScore(x01(), score), code);
    assert.equal(s.finished, true);
    assert.deepEqual(s.winners, [0]);
    assert.equal(s.players[0].score, 0);
  }
});

test('X01 sans double-out : finir sur un simple gagne, rester à 1 est permis', () => {
  assert.deepEqual(play(withScore(x01({ doubleOut: false }), 20), '20').winners, [0]);
  assert.equal(play(withScore(x01({ doubleOut: false }), 21), '20').players[0].score, 1);
});

test('X01 double-in : rien ne compte avant le premier double', () => {
  const s = play(x01({ doubleIn: true }), 'T20 D10 5');
  assert.equal(s.players[0].score, 276);
});

test('X01 double-in : un bust annule aussi l’ouverture du tour', () => {
  const s = play(withScore(x01({ doubleIn: true }), 61), 'D20 T20');
  assert.equal(s.players[0].score, 61);
  assert.equal(s.players[0].opened, false);
});

test('X01 : compte les fléchettes lancées pour la moyenne', () => {
  assert.equal(play(x01(), 'T20 X 5').players[0].darts, 3);
});

test('Une partie terminée ignore les fléchettes suivantes', () => {
  const s = play(withScore(x01(), 40), 'D20');
  assert.deepEqual(play(s, 'T20'), s);
});

test('applyThrow ne modifie pas l’état reçu', () => {
  const s = x01();
  const copy = structuredClone(s);
  applyThrow(s, dart('T20'));
  assert.deepEqual(s, copy);
});

test('Fléchettes impossibles refusées', () => {
  for (const bad of [{ n: 25, m: 3 }, { n: 21, m: 1 }, { n: 5, m: 4 }, { n: -1, m: 1 }]) {
    assert.throws(() => applyThrow(x01(), bad), /invalide/);
  }
});

test('replay : annuler = rejouer sans la dernière fléchette, même après un bust', () => {
  const config = { mode: 'x01', start: 301, doubleOut: true, doubleIn: false };
  const names = ['Ana', 'Bob'];
  const throws = 'T20 T20 T20 X X X T20 T20'.split(' ').map(dart);
  const before = replay(config, names, throws.slice(0, -1));
  const after = replay(config, names, throws);
  assert.equal(after.lastTurn.bust, true);
  assert.equal(after.players[0].score, 121); // 121 - 60 - 60 = 1 -> bust
  assert.equal(after.current, 1);
  assert.equal(before.current, 0);
  assert.equal(before.players[0].score, 61);
  assert.equal(before.turn.length, 1);
});

test('Nombre de joueurs contrôlé', () => {
  assert.throws(() => x01({}, []), /joueur/);
  assert.throws(() => createGame({ mode: 'killer', lives: 3, numbers: [1] }, ['Ana']), /joueur/);
  assert.throws(() => createGame({ mode: 'cricket', cutThroat: true }, ['Ana']), /joueur/);
  assert.throws(() => createGame({ mode: 'inconnu' }, ['Ana']), /Mode/);
});

// --- Cricket
const cricket = (cutThroat = false, names = ['Ana', 'Bob']) => createGame({ mode: 'cricket', cutThroat }, names);

test('Cricket : trois marques ferment, le surplus marque des points', () => {
  const s = play(cricket(), 'T20 D20');
  assert.equal(s.players[0].marks[20], 3);
  assert.equal(s.players[0].score, 40);
});

test('Cricket : plus de points quand tous les adversaires ont fermé', () => {
  const s = play(cricket(), 'T20 X X T20 T20');
  assert.equal(s.players[0].score, 0);
  assert.equal(s.players[1].score, 0);
});

test('Cricket : bull simple = 1 marque, double = 2, surplus à 25', () => {
  const s = play(cricket(), 'DB DB SB');
  assert.equal(s.players[0].marks[25], 3);
  assert.equal(s.players[0].score, 50);
});

test('Cricket : les numéros hors cible sont ignorés', () => {
  const s = play(cricket(), 'T14 T1 X');
  assert.equal(s.players[0].score, 0);
});

test('Cricket cut-throat : les points vont aux adversaires qui n’ont pas fermé', () => {
  const s = play(cricket(true, ['Ana', 'Bob', 'Cleo']), 'T20 T20 X');
  assert.deepEqual(s.players.map((p) => p.score), [0, 60, 60]);
});

const closeAll = 'T20 T19 T18 X X X T17 T16 T15 X X X DB SB';

test('Cricket : tout fermer avec le meilleur score gagne', () => {
  const s = play(cricket(), closeAll);
  assert.equal(s.finished, true);
  assert.deepEqual(s.winners, [0]);
});

test('Cricket : tout fermer en étant derrière ne gagne pas', () => {
  // Bob ferme le 20 et marque 60 avant qu’Ana ne ferme tout
  const s = play(cricket(), 'X X X T20 T20 X T19 T18 T17 X X X T16 T15 DB X X X SB T20');
  assert.equal(s.players[0].score, 0);
  assert.equal(s.finished, false);
});

test('Cricket cut-throat : le score le plus bas gagne en fermant tout', () => {
  const s = play(cricket(true), closeAll);
  assert.deepEqual(s.winners, [0]);
});

// --- Tour de l’horloge
const clock = (skip = false) => createGame({ mode: 'clock', skip }, ['Ana', 'Bob']);

test('Horloge : seul le numéro visé fait avancer', () => {
  const s = play(clock(), '1 3 2');
  assert.equal(s.players[0].progress, 2);
});

test('Horloge avec sauts : double +2, triple +3, sans sauter le bull', () => {
  assert.equal(play(clock(true), 'T1 D4 X').players[0].progress, 5);
  const near = clock(true);
  near.players[0].progress = 18;
  assert.equal(play(near, 'T19').players[0].progress, 20);
});

test('Horloge : toucher le bull après le 20 gagne', () => {
  const s = clock();
  s.players[0].progress = 19;
  const end = play(s, '20 SB');
  assert.deepEqual(end.winners, [0]);
});

// --- Shanghai
const shanghai = (rounds = 7) => createGame({ mode: 'shanghai', rounds }, ['Ana', 'Bob']);

test('Shanghai : seul le numéro de la manche compte', () => {
  const s = play(shanghai(), '1 T20 D1 X X X 2');
  assert.equal(s.players[0].score, 5);
});

test('Shanghai : simple + double + triple dans le tour gagne aussitôt', () => {
  const s = play(shanghai(), 'T1 1 D1');
  assert.equal(s.finished, true);
  assert.deepEqual(s.winners, [0]);
  assert.equal(s.event, 'shanghai');
});

test('Shanghai : meilleur score après la dernière manche', () => {
  const s = play(shanghai(1), '1 X X T1 X X');
  assert.equal(s.finished, true);
  assert.deepEqual(s.winners, [1]);
});

// --- Count-Up
test('Count-Up : additionne tout, ex æquo après la dernière manche', () => {
  const s = play(createGame({ mode: 'countup', rounds: 1 }, ['Ana', 'Bob']), 'T20 DB X T20 DB X');
  assert.deepEqual(s.players.map((p) => p.score), [110, 110]);
  assert.deepEqual(s.winners, [0, 1]);
});

// --- Killer
const killer = (names = ['Ana', 'Bob', 'Cleo']) =>
  createGame({ mode: 'killer', lives: 3, numbers: [7, 11, 16].slice(0, names.length) }, names);

test('Killer : il faut 3 marques sur son numéro pour devenir killer', () => {
  const s = play(killer(), 'D7 11 7');
  assert.equal(s.players[0].killer, true);
  assert.equal(s.players[1].lives, 3);
});

test('Killer : avant d’être killer on ne retire aucune vie', () => {
  assert.equal(play(killer(), 'T11 X X').players[1].lives, 3);
});

test('Killer : un killer retire des vies, les éliminés sont sautés', () => {
  const s = play(killer(), 'T7 T11 X');
  assert.equal(s.players[1].lives, 0);
  assert.equal(s.players[1].out, true);
  assert.equal(s.current, 2);
});

test('Killer : le dernier survivant gagne', () => {
  const s = play(killer(['Ana', 'Bob']), 'T7 T11');
  assert.deepEqual(s.winners, [0]);
});

test('Killer : numéros distincts obligatoires', () => {
  assert.throws(() => createGame({ mode: 'killer', lives: 3, numbers: [4, 4] }, ['Ana', 'Bob']), /Numéros/);
});

test('X01 double-in : le total de la volée ignore les fléchettes d’avant l’ouverture', () => {
  assert.equal(play(x01({ doubleIn: true }), 'T20 D10 5').lastTurn.total, 25);
});

test('X01 : le total d’une volée gagnante correspond aux points retirés', () => {
  assert.equal(play(withScore(x01(), 40), '20 D10').lastTurn.total, 40);
});
