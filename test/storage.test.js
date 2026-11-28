import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, save, addToHistory, KEY } from '../public/js/storage.js';

const memory = (initial) => {
  const map = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
const empty = { game: null, roster: [], history: [], input: 'board' };
const game = { config: { mode: 'countup', rounds: 8 }, names: ['Ana'], throws: [{ n: 20, m: 3 }] };

test('Stockage vide : valeurs par défaut', () => {
  assert.deepEqual(load(memory()), empty);
});

test('Une partie sauvegardée est relue à l’identique', () => {
  const store = memory();
  const data = { game, roster: ['Ana'], history: [], input: 'keys' };
  assert.equal(save(store, data), true);
  assert.deepEqual(load(store), data);
});

test('JSON corrompu ou inattendu : valeurs par défaut', () => {
  for (const raw of ['{oups', 'null', '42', '{"roster":"x","history":{}}']) {
    assert.deepEqual(load(memory(raw)), empty);
  }
});

test('Partie irrejouable écartée, le reste est conservé', () => {
  const bad = { ...game, throws: [{ n: 99, m: 1 }] };
  const data = load(memory(JSON.stringify({ game: bad, roster: ['Ana'] })));
  assert.equal(data.game, null);
  assert.deepEqual(data.roster, ['Ana']);
});

test('Entrées d’historique et noms mal formés ignorés', () => {
  const raw = JSON.stringify({ roster: ['Ana', 3, null], history: [null, { mode: 'x01' }] });
  assert.deepEqual(load(memory(raw)), { ...empty, roster: ['Ana'] });
});

test('Stockage indisponible (navigation privée, quota) : aucune exception', () => {
  const broken = { getItem() { throw new Error('non'); }, setItem() { throw new Error('non'); } };
  assert.deepEqual(load(broken), empty);
  assert.equal(save(broken, empty), false);
  assert.deepEqual(load(undefined), empty);
});

test('Mode de saisie : la cible par défaut, valeur inconnue ignorée', () => {
  assert.equal(load(memory('{"roster":[]}')).input, 'board');
  assert.equal(load(memory('{"input":"clavier"}')).input, 'board');
  assert.equal(load(memory('{"input":"keys"}')).input, 'keys');
});

test('Historique : le plus récent en tête, limité à 20', () => {
  let history = [];
  for (let i = 0; i < 25; i++) history = addToHistory(history, { date: i });
  assert.equal(history.length, 20);
  assert.equal(history[0].date, 24);
});
