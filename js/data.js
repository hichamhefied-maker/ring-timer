// Univers, formats officiels et contenus (combos, positions, ateliers HYROX).
// Durées en secondes.
const UNIVERSES = [
  {
    id: 'boxe', group: 'combat', name: 'Boxe anglaise', kind: 'rounds', sound: 'bell',
    formats: [
      { id: 'pro', label: 'Pro 12 × 3′', rounds: 12, work: 180, rest: 60 },
      { id: 'am', label: 'Amateur 3 × 3′', rounds: 3, work: 180, rest: 60 },
      { id: 'prof', label: 'Pro F. 10 × 2′', rounds: 10, work: 120, rest: 60 },
      { id: 'sac', label: 'Sac 6 × 3′', rounds: 6, work: 180, rest: 30 }
    ]
  },
  {
    id: 'thai', group: 'combat', name: 'Muay thaï', kind: 'rounds', sound: 'bell',
    formats: [
      { id: 'pro', label: 'Pro 5 × 3′ · 2′', rounds: 5, work: 180, rest: 120 },
      { id: 'uni', label: 'Pro 5 × 3′ · 1′', rounds: 5, work: 180, rest: 60 },
      { id: 'am', label: 'Amateur 3 × 2′', rounds: 3, work: 120, rest: 60 },
      { id: 'pads', label: 'Pao 6 × 3′', rounds: 6, work: 180, rest: 45 }
    ],
    extras: ['waikru']
  },
  {
    id: 'mma', group: 'combat', name: 'MMA', kind: 'rounds', sound: 'bell',
    formats: [
      { id: 'pro', label: 'Pro 3 × 5′', rounds: 3, work: 300, rest: 60 },
      { id: 'titre', label: 'Titre 5 × 5′', rounds: 5, work: 300, rest: 60 },
      { id: 'am', label: 'Amateur 3 × 3′', rounds: 3, work: 180, rest: 60 }
    ],
    extras: ['positions']
  },
  {
    id: 'kick', group: 'combat', name: 'Kickboxing', kind: 'rounds', sound: 'bell',
    formats: [
      { id: 'k1', label: 'K-1 3 × 3′', rounds: 3, work: 180, rest: 60 },
      { id: 'titre', label: 'Titre 5 × 3′', rounds: 5, work: 180, rest: 60 },
      { id: 'am', label: 'Amateur 3 × 2′', rounds: 3, work: 120, rest: 60 }
    ],
    extras: ['combos']
  },
  {
    id: 'grap', group: 'combat', name: 'Judo · JJB · Lutte', kind: 'rounds', sound: 'whistle',
    formats: [
      { id: 'jjb', label: 'JJB', rounds: 6, work: 600, rest: 60 },
      { id: 'judo', label: 'Judo 4′', rounds: 6, work: 240, rest: 60 },
      { id: 'lutte', label: 'Lutte 2 × 3′', rounds: 2, work: 180, rest: 30 }
    ],
    belts: [
      { id: 'blanche', label: 'Blanche', min: 5, color: '#FFFFFF' },
      { id: 'bleue', label: 'Bleue', min: 6, color: '#1D4ED8' },
      { id: 'violette', label: 'Violette', min: 7, color: '#5B2A86' },
      { id: 'marron', label: 'Marron', min: 8, color: '#6B3E26' },
      { id: 'noire', label: 'Noire', min: 10, color: '#111111' }
    ],
    extras: ['golden']
  },
  {
    id: 'fit', group: 'fitness', name: 'Fitness', kind: 'fitness', sound: 'beep',
    formats: [
      { id: 'tabata', label: 'Tabata', rounds: 8, work: 20, rest: 10 },
      { id: 'emom', label: 'EMOM', rounds: 10, work: 60, rest: 0 },
      { id: 'amrap', label: 'AMRAP', rounds: 1, work: 720, rest: 0 },
      { id: 'fortime', label: 'For Time', rounds: 1, work: 1200, rest: 0 }
    ]
  },
  { id: 'hyrox', group: 'fitness', name: 'HYROX', kind: 'race', sound: 'beep', formats: [] },
  {
    id: 'free', group: 'free', name: 'Chrono libre', kind: 'free', sound: 'beep',
    formats: [
      { id: 'int', label: 'Intervalles', rounds: 6, work: 90, rest: 30 },
      { id: 'down', label: 'Rebours', rounds: 1, work: 600, rest: 0 },
      { id: 'up', label: 'Chronomètre', rounds: 1, work: 1200, rest: 0 }
    ]
  }
];

const COMBOS = {
  debutant: ['Jab', 'Jab, cross', 'Jab, cross, crochet', 'Low kick', 'Jab, low kick', 'Cross, middle kick', 'Double jab', 'Jab, cross, low kick'],
  inter: ['Jab, cross, low kick', 'Jab, cross, crochet, low kick', 'Double jab, cross', 'Crochet, uppercut, crochet', 'Jab, middle kick', 'Teep, jab, cross', 'Cross, crochet, high kick', 'Jab, cross, genou'],
  avance: ['Jab, cross, crochet, uppercut, low kick', 'Feinte de jab, cross, high kick', 'Middle kick, cross, crochet, low kick', 'Jab, cross, genou, genou', 'Switch kick, cross, crochet', 'Teep, cross, crochet, middle kick', 'Crochet au corps, crochet, high kick']
};

const POSITIONS = ['Debout', 'Clinch', 'Sol'];

const HYROX_SEGMENTS = (wallBalls) => {
  const st = ['SkiErg 1 000 m', 'Sled push 50 m', 'Sled pull 50 m', 'Burpee broad jumps 80 m', 'Rameur 1 000 m', 'Farmers carry 200 m', 'Sandbag lunges 100 m', 'Wall balls ' + wallBalls];
  const out = [];
  st.forEach((s, i) => { out.push({ code: 'R' + (i + 1), name: 'Run ' + (i + 1) + ' · 1 km' }); out.push({ code: String(i + 1), name: s }); });
  return out;
};
