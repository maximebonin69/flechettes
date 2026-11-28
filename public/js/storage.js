// Toute la persistance de l'appli : une seule clé localStorage, aucun serveur.
import { replay } from './engine.js';

export const KEY = 'flechettes.v1';
const HISTORY_SIZE = 20;

const isText = (v) => typeof v === 'string';

function validGame(game) {
  try {
    if (!game.names.every(isText)) return null;
    replay(game.config, game.names, game.throws);
    return game;
  } catch {
    return null;
  }
}

const validEntry = (e) =>
  e !== null && typeof e === 'object' && isText(e.mode) && Array.isArray(e.players) && Array.isArray(e.winners);

export function load(storage) {
  let raw = null;
  try {
    raw = JSON.parse(storage.getItem(KEY));
  } catch {
    // Stockage indisponible ou contenu corrompu : on repart de zéro
  }
  return {
    game: validGame(raw?.game),
    roster: Array.isArray(raw?.roster) ? raw.roster.filter(isText) : [],
    history: Array.isArray(raw?.history) ? raw.history.filter(validEntry) : [],
    input: raw?.input === 'keys' ? 'keys' : 'board',
  };
}

export function save(storage, data) {
  try {
    storage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function addToHistory(history, entry) {
  return [entry, ...history].slice(0, HISTORY_SIZE);
}
