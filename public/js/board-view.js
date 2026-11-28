// Dessin SVG de la cible et saisie au toucher.
import { BULL } from './engine.js';
import { BOARD_ORDER, SECTOR_DEGREES, RADII, dartAt } from './board.js';
import { s } from './dom.js';

const point = (radius, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(a)).toFixed(2)} ${(-radius * Math.cos(a)).toFixed(2)}`;
};

// Portion d'anneau entre deux rayons et deux angles
const wedge = (inner, outer, from, to) =>
  `M${point(outer, from)}A${outer} ${outer} 0 0 1 ${point(outer, to)}`
  + `L${point(inner, to)}A${inner} ${inner} 0 0 0 ${point(inner, from)}Z`;

// targets : les numéros utiles dans la situation actuelle (les autres sont estompés), ou null
export function dartboard(targets, onDart) {
  const dim = (n) => (targets && !targets.includes(n) ? ' dim' : '');

  const sectors = BOARD_ORDER.map((n, i) => {
    const from = i * SECTOR_DEGREES - SECTOR_DEGREES / 2;
    const to = from + SECTOR_DEGREES;
    const tone = i % 2 === 0 ? 'dark' : 'light';
    const zone = (inner, outer, kind) => s('path', { d: wedge(inner, outer, from, to), class: `${kind} ${tone}` });
    return s('g', { class: `sector${dim(n)}` },
      zone(RADII.bull25, RADII.tripleIn, 'single'),
      zone(RADII.tripleIn, RADII.tripleOut, 'ring'),
      zone(RADII.tripleOut, RADII.doubleIn, 'single'),
      zone(RADII.doubleIn, RADII.doubleOut, 'ring'));
  });

  const numbers = BOARD_ORDER.map((n, i) => {
    const [x, y] = point((RADII.doubleOut + RADII.rim) / 2, i * SECTOR_DEGREES).split(' ');
    return s('text', { x, y, class: `number${dim(n)}` }, String(n));
  });

  const svg = s('svg', {
    class: 'dartboard',
    viewBox: `${-RADII.rim} ${-RADII.rim} ${RADII.rim * 2} ${RADII.rim * 2}`,
    role: 'img',
    'aria-label': 'Cible : touchez la zone atteinte. Au clavier ou avec un lecteur d’écran, choisissez la saisie par touches.',
  },
  s('circle', { r: RADII.rim, class: 'surround' }),
  sectors,
  s('circle', { r: RADII.bull25, class: `bull-outer${dim(BULL)}` }),
  s('circle', { r: RADII.bull50, class: `bull-inner${dim(BULL)}` }),
  numbers);

  svg.addEventListener('click', (event) => {
    const box = svg.getBoundingClientRect();
    const scale = (RADII.rim * 2) / Math.min(box.width, box.height);
    const x = (event.clientX - box.left - box.width / 2) * scale;
    const y = (event.clientY - box.top - box.height / 2) * scale;
    // Les coins du carré, hors du disque, ne comptent pas
    if (Math.hypot(x, y) <= RADII.rim) onDart(dartAt(x, y));
  });
  return svg;
}
