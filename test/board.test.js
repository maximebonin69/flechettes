import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_ORDER, RADII, dartAt } from '../public/js/board.js';

// Point à `radius` unités du centre, à `degrees` degrés du haut dans le sens horaire
const at = (radius, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return dartAt(radius * Math.sin(a), -radius * Math.cos(a));
};
const middle = (inner, outer) => (inner + outer) / 2;
const dart = (n, m) => ({ n, m });

test('Le centre donne le bull 50, l’anneau autour le bull 25', () => {
  assert.deepEqual(dartAt(0, 0), dart(25, 2));
  assert.deepEqual(at(middle(RADII.bull50, RADII.bull25), 200), dart(25, 1));
});

test('En haut de la cible : simple, triple et double 20', () => {
  assert.deepEqual(at(middle(RADII.bull25, RADII.tripleIn), 0), dart(20, 1));
  assert.deepEqual(at(middle(RADII.tripleIn, RADII.tripleOut), 0), dart(20, 3));
  assert.deepEqual(at(middle(RADII.tripleOut, RADII.doubleIn), 0), dart(20, 1));
  assert.deepEqual(at(middle(RADII.doubleIn, RADII.doubleOut), 0), dart(20, 2));
});

test('Chaque secteur est à sa place, dans le sens horaire', () => {
  BOARD_ORDER.forEach((n, i) => {
    for (const offset of [-8.9, 0, 8.9]) assert.deepEqual(at(60, i * 18 + offset), dart(n, 1));
  });
  assert.deepEqual([at(60, 90).n, at(60, 180).n, at(60, 270).n], [6, 3, 11]);
});

test('Les limites entre le 20 et ses voisins', () => {
  assert.equal(at(60, 9.1).n, 1);
  assert.equal(at(60, -9.1).n, 5);
});

test('Limites des anneaux', () => {
  assert.deepEqual(at(RADII.bull50 + 0.1, 0), dart(25, 1));
  assert.deepEqual(at(RADII.bull25 + 0.1, 0), dart(20, 1));
  assert.deepEqual(at(RADII.tripleIn + 0.1, 0), dart(20, 3));
  assert.deepEqual(at(RADII.tripleOut + 0.1, 0), dart(20, 1));
  assert.deepEqual(at(RADII.doubleIn + 0.1, 0), dart(20, 2));
  assert.deepEqual(at(RADII.doubleOut - 0.1, 0), dart(20, 2));
});

test('Hors de l’anneau des doubles : raté', () => {
  assert.deepEqual(at(RADII.doubleOut + 0.1, 0), dart(0, 1));
  assert.deepEqual(dartAt(300, 300), dart(0, 1));
});

test('Les anneaux triple et double font au moins 10 % du rayon, pour le doigt', () => {
  assert.ok(RADII.tripleOut - RADII.tripleIn >= RADII.doubleOut * 0.1);
  assert.ok(RADII.doubleOut - RADII.doubleIn >= RADII.doubleOut * 0.1);
});
