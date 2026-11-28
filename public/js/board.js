// Géométrie de la cible, sans DOM : le dessin et la détection du toucher partagent ces mesures.
import { BULL } from './engine.js';

// Ordre des secteurs dans le sens horaire, à partir du haut
export const BOARD_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const SECTOR_DEGREES = 360 / BOARD_ORDER.length;

// Rayons extérieurs de chaque zone. Les bulls et les anneaux double et triple
// sont bien plus larges que sur une vraie cible, pour être touchés au doigt.
export const RADII = {
  bull50: 22,
  bull25: 44,
  tripleIn: 84,
  tripleOut: 120,
  doubleIn: 144,
  doubleOut: 180,
  rim: 200, // couronne des numéros : fléchette hors zone
};

// x vers la droite, y vers le bas, origine au centre de la cible
export function dartAt(x, y) {
  const radius = Math.hypot(x, y);
  if (radius <= RADII.bull50) return { n: BULL, m: 2 };
  if (radius <= RADII.bull25) return { n: BULL, m: 1 };
  if (radius > RADII.doubleOut) return { n: 0, m: 1 };

  const degrees = (Math.atan2(x, -y) * 180) / Math.PI; // 0 en haut, sens horaire
  const index = Math.floor((degrees + 360 + SECTOR_DEGREES / 2) / SECTOR_DEGREES) % BOARD_ORDER.length;
  let m = 1;
  if (radius > RADII.doubleIn) m = 2;
  else if (radius > RADII.tripleIn && radius <= RADII.tripleOut) m = 3;
  return { n: BOARD_ORDER[index], m };
}
