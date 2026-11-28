// Textes et réglages de chaque mode, tels qu'affichés à l'écran.
export const MODE_INFO = {
  x01: {
    name: '301 / 501',
    rules: 'Chacun part de 301, 501 ou 701 et descend jusqu’à zéro pile. Une volée qui dépasse (« bust ») est annulée.',
    options: [
      { key: 'start', label: 'Score de départ', choices: [[301, '301'], [501, '501'], [701, '701']], default: 501 },
      { key: 'doubleOut', label: 'Finir sur un double (double out)', default: true },
      { key: 'doubleIn', label: 'Commencer sur un double (double in)', default: false },
    ],
  },
  cricket: {
    name: 'Cricket',
    rules: 'Fermez 15 à 20 et le bull en les touchant 3 fois (double = 2, triple = 3). Un numéro fermé rapporte des points tant qu’un adversaire ne l’a pas fermé. Il faut tout fermer et mener au score.',
    options: [
      { key: 'cutThroat', label: 'Cut-throat : les points vont aux adversaires, le plus petit score gagne', default: false },
    ],
  },
  clock: {
    name: 'Tour de l’horloge',
    rules: 'Touchez 1, 2, 3… jusqu’à 20, puis le bull. Le premier arrivé gagne.',
    options: [
      { key: 'skip', label: 'Un double avance de 2, un triple de 3', default: false },
    ],
  },
  killer: {
    name: 'Killer',
    rules: 'Touchez 3 fois votre numéro (double = 2, triple = 3) pour devenir killer. Touchez ensuite les numéros des autres pour leur retirer des vies. Dernier en vie gagne.',
    options: [
      { key: 'lives', label: 'Vies', choices: [[3, '3'], [5, '5'], [7, '7']], default: 3 },
    ],
  },
  shanghai: {
    name: 'Shanghai',
    rules: 'À la manche 1 seul le 1 compte, à la manche 2 le 2, etc. Simple + double + triple dans la même volée : victoire immédiate. Sinon le meilleur score gagne.',
    options: [
      { key: 'rounds', label: 'Manches', choices: [[7, '7'], [10, '10'], [20, '20']], default: 7 },
    ],
  },
  countup: {
    name: 'Count-Up',
    rules: 'Marquez le plus de points possible. Le meilleur total après la dernière manche gagne.',
    options: [
      { key: 'rounds', label: 'Manches', choices: [[5, '5'], [8, '8'], [10, '10']], default: 8 },
    ],
  },
};

export function modeTitle(config) {
  if (config.mode === 'x01') return `${config.start}${config.doubleOut ? ' double out' : ''}`;
  if (config.mode === 'cricket' && config.cutThroat) return 'Cricket cut-throat';
  return MODE_INFO[config.mode].name;
}

export function dartLabel({ n, m }) {
  if (n === 0) return 'Raté';
  if (n === 25) return m === 2 ? 'Bull 50' : 'Bull 25';
  return `${['', '', 'D', 'T'][m]}${n}`;
}
