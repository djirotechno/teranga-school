export type ElementCategory =
  | 'non-metal'
  | 'gaz-noble'
  | 'alcalin'
  | 'alcalino-terreux'
  | 'metalloide'
  | 'halogene'
  | 'post-transition'
  | 'transition'
  | 'lanthanide'
  | 'actinide';

export interface ChemicalElement {
  z: number;
  symbol: string;
  name: string;
  atomicMass: number;
  category: ElementCategory;
  group: number; // 1..18 (3 for lanthanides/actinides)
  period: number; // 1..7 (8/9 display rows for f-block handled in UI)
  electronConfig: string;
  electronegativity: number | null;
}

export const ELEMENT_CATEGORIES: Record<
  ElementCategory,
  { label: string; bg: string; text: string; border: string }
> = {
  'non-metal': { label: 'Non-métal', bg: '#EBF4EE', text: '#236B48', border: '#B9DEC5' },
  'gaz-noble': { label: 'Gaz noble', bg: '#F0EDFA', text: '#6644B8', border: '#D4CCF2' },
  alcalin: { label: 'Métal alcalin', bg: '#FBECE2', text: '#C85A2B', border: '#F4CBB2' },
  'alcalino-terreux': { label: 'Alcalino-terreux', bg: '#FEF3E2', text: '#B86B1D', border: '#F7D7A8' },
  metalloide: { label: 'Métalloïde', bg: '#E6F4F1', text: '#0F6B5B', border: '#AEDBD2' },
  halogene: { label: 'Halogène', bg: '#FCE8F0', text: '#B02A62', border: '#F2BDD2' },
  'post-transition': { label: 'Métal pauvre', bg: '#E6F0FA', text: '#1D63B8', border: '#BBD6F5' },
  transition: { label: 'Métal de transition', bg: '#F5F2EB', text: '#57534E', border: '#DDD6C7' },
  lanthanide: { label: 'Lanthanide', bg: '#FFF1E6', text: '#9A3412', border: '#FDBA74' },
  actinide: { label: 'Actinide', bg: '#FDECEC', text: '#991B1B', border: '#FCA5A5' },
};

// Compact tuple format: [z, symbol, name, atomicMass, category, group, period, electronConfig, electronegativity]
type ElementTuple = [
  number,
  string,
  string,
  number,
  ElementCategory,
  number,
  number,
  string,
  number | null,
];

const RAW_ELEMENTS: ElementTuple[] = [
  [1, 'H', 'Hydrogène', 1.008, 'non-metal', 1, 1, '1s¹', 2.2],
  [2, 'He', 'Hélium', 4.0026, 'gaz-noble', 18, 1, '1s²', null],
  [3, 'Li', 'Lithium', 6.94, 'alcalin', 1, 2, '[He] 2s¹', 0.98],
  [4, 'Be', 'Béryllium', 9.0122, 'alcalino-terreux', 2, 2, '[He] 2s²', 1.57],
  [5, 'B', 'Bore', 10.81, 'metalloide', 13, 2, '[He] 2s² 2p¹', 2.04],
  [6, 'C', 'Carbone', 12.011, 'non-metal', 14, 2, '[He] 2s² 2p²', 2.55],
  [7, 'N', 'Azote', 14.007, 'non-metal', 15, 2, '[He] 2s² 2p³', 3.04],
  [8, 'O', 'Oxygène', 15.999, 'non-metal', 16, 2, '[He] 2s² 2p⁴', 3.44],
  [9, 'F', 'Fluor', 18.998, 'halogene', 17, 2, '[He] 2s² 2p⁵', 3.98],
  [10, 'Ne', 'Néon', 20.18, 'gaz-noble', 18, 2, '[He] 2s² 2p⁶', null],
  [11, 'Na', 'Sodium', 22.99, 'alcalin', 1, 3, '[Ne] 3s¹', 0.93],
  [12, 'Mg', 'Magnésium', 24.305, 'alcalino-terreux', 2, 3, '[Ne] 3s²', 1.31],
  [13, 'Al', 'Aluminium', 26.982, 'post-transition', 13, 3, '[Ne] 3s² 3p¹', 1.61],
  [14, 'Si', 'Silicium', 28.085, 'metalloide', 14, 3, '[Ne] 3s² 3p²', 1.9],
  [15, 'P', 'Phosphore', 30.974, 'non-metal', 15, 3, '[Ne] 3s² 3p³', 2.19],
  [16, 'S', 'Soufre', 32.06, 'non-metal', 16, 3, '[Ne] 3s² 3p⁴', 2.58],
  [17, 'Cl', 'Chlore', 35.45, 'halogene', 17, 3, '[Ne] 3s² 3p⁵', 3.16],
  [18, 'Ar', 'Argon', 39.948, 'gaz-noble', 18, 3, '[Ne] 3s² 3p⁶', null],
  [19, 'K', 'Potassium', 39.098, 'alcalin', 1, 4, '[Ar] 4s¹', 0.82],
  [20, 'Ca', 'Calcium', 40.078, 'alcalino-terreux', 2, 4, '[Ar] 4s²', 1.0],
  [21, 'Sc', 'Scandium', 44.956, 'transition', 3, 4, '[Ar] 3d¹ 4s²', 1.36],
  [22, 'Ti', 'Titane', 47.867, 'transition', 4, 4, '[Ar] 3d² 4s²', 1.54],
  [23, 'V', 'Vanadium', 50.942, 'transition', 5, 4, '[Ar] 3d³ 4s²', 1.63],
  [24, 'Cr', 'Chrome', 51.996, 'transition', 6, 4, '[Ar] 3d⁵ 4s¹', 1.66],
  [25, 'Mn', 'Manganèse', 54.938, 'transition', 7, 4, '[Ar] 3d⁵ 4s²', 1.55],
  [26, 'Fe', 'Fer', 55.845, 'transition', 8, 4, '[Ar] 3d⁶ 4s²', 1.83],
  [27, 'Co', 'Cobalt', 58.933, 'transition', 9, 4, '[Ar] 3d⁷ 4s²', 1.88],
  [28, 'Ni', 'Nickel', 58.693, 'transition', 10, 4, '[Ar] 3d⁸ 4s²', 1.91],
  [29, 'Cu', 'Cuivre', 63.546, 'transition', 11, 4, '[Ar] 3d¹⁰ 4s¹', 1.9],
  [30, 'Zn', 'Zinc', 65.38, 'transition', 12, 4, '[Ar] 3d¹⁰ 4s²', 1.65],
  [31, 'Ga', 'Gallium', 69.723, 'post-transition', 13, 4, '[Ar] 3d¹⁰ 4s² 4p¹', 1.81],
  [32, 'Ge', 'Germanium', 72.63, 'metalloide', 14, 4, '[Ar] 3d¹⁰ 4s² 4p²', 2.01],
  [33, 'As', 'Arsenic', 74.922, 'metalloide', 15, 4, '[Ar] 3d¹⁰ 4s² 4p³', 2.18],
  [34, 'Se', 'Sélénium', 78.971, 'non-metal', 16, 4, '[Ar] 3d¹⁰ 4s² 4p⁴', 2.55],
  [35, 'Br', 'Brome', 79.904, 'halogene', 17, 4, '[Ar] 3d¹⁰ 4s² 4p⁵', 2.96],
  [36, 'Kr', 'Krypton', 83.798, 'gaz-noble', 18, 4, '[Ar] 3d¹⁰ 4s² 4p⁶', 3.0],
  [37, 'Rb', 'Rubidium', 85.468, 'alcalin', 1, 5, '[Kr] 5s¹', 0.82],
  [38, 'Sr', 'Strontium', 87.62, 'alcalino-terreux', 2, 5, '[Kr] 5s²', 0.95],
  [39, 'Y', 'Yttrium', 88.906, 'transition', 3, 5, '[Kr] 4d¹ 5s²', 1.22],
  [40, 'Zr', 'Zirconium', 91.224, 'transition', 4, 5, '[Kr] 4d² 5s²', 1.33],
  [41, 'Nb', 'Niobium', 92.906, 'transition', 5, 5, '[Kr] 4d⁴ 5s¹', 1.6],
  [42, 'Mo', 'Molybdène', 95.95, 'transition', 6, 5, '[Kr] 4d⁵ 5s¹', 2.16],
  [43, 'Tc', 'Technétium', 98.0, 'transition', 7, 5, '[Kr] 4d⁵ 5s²', 1.9],
  [44, 'Ru', 'Ruthénium', 101.07, 'transition', 8, 5, '[Kr] 4d⁷ 5s¹', 2.2],
  [45, 'Rh', 'Rhodium', 102.91, 'transition', 9, 5, '[Kr] 4d⁸ 5s¹', 2.28],
  [46, 'Pd', 'Palladium', 106.42, 'transition', 10, 5, '[Kr] 4d¹⁰', 2.2],
  [47, 'Ag', 'Argent', 107.87, 'transition', 11, 5, '[Kr] 4d¹⁰ 5s¹', 1.93],
  [48, 'Cd', 'Cadmium', 112.41, 'transition', 12, 5, '[Kr] 4d¹⁰ 5s²', 1.69],
  [49, 'In', 'Indium', 114.82, 'post-transition', 13, 5, '[Kr] 4d¹⁰ 5s² 5p¹', 1.78],
  [50, 'Sn', 'Étain', 118.71, 'post-transition', 14, 5, '[Kr] 4d¹⁰ 5s² 5p²', 1.96],
  [51, 'Sb', 'Antimoine', 121.76, 'metalloide', 15, 5, '[Kr] 4d¹⁰ 5s² 5p³', 2.05],
  [52, 'Te', 'Tellure', 127.6, 'metalloide', 16, 5, '[Kr] 4d¹⁰ 5s² 5p⁴', 2.1],
  [53, 'I', 'Iode', 126.9, 'halogene', 17, 5, '[Kr] 4d¹⁰ 5s² 5p⁵', 2.66],
  [54, 'Xe', 'Xénon', 131.29, 'gaz-noble', 18, 5, '[Kr] 4d¹⁰ 5s² 5p⁶', 2.6],
  [55, 'Cs', 'Césium', 132.91, 'alcalin', 1, 6, '[Xe] 6s¹', 0.79],
  [56, 'Ba', 'Baryum', 137.33, 'alcalino-terreux', 2, 6, '[Xe] 6s²', 0.89],
  [57, 'La', 'Lanthane', 138.91, 'lanthanide', 3, 6, '[Xe] 5d¹ 6s²', 1.1],
  [58, 'Ce', 'Cérium', 140.12, 'lanthanide', 3, 6, '[Xe] 4f¹ 5d¹ 6s²', 1.12],
  [59, 'Pr', 'Praséodyme', 140.91, 'lanthanide', 3, 6, '[Xe] 4f³ 6s²', 1.13],
  [60, 'Nd', 'Néodyme', 144.24, 'lanthanide', 3, 6, '[Xe] 4f⁴ 6s²', 1.14],
  [61, 'Pm', 'Prométhium', 145.0, 'lanthanide', 3, 6, '[Xe] 4f⁵ 6s²', 1.13],
  [62, 'Sm', 'Samarium', 150.36, 'lanthanide', 3, 6, '[Xe] 4f⁶ 6s²', 1.17],
  [63, 'Eu', 'Europium', 151.96, 'lanthanide', 3, 6, '[Xe] 4f⁷ 6s²', 1.2],
  [64, 'Gd', 'Gadolinium', 157.25, 'lanthanide', 3, 6, '[Xe] 4f⁷ 5d¹ 6s²', 1.2],
  [65, 'Tb', 'Terbium', 158.93, 'lanthanide', 3, 6, '[Xe] 4f⁹ 6s²', 1.1],
  [66, 'Dy', 'Dysprosium', 162.5, 'lanthanide', 3, 6, '[Xe] 4f¹⁰ 6s²', 1.22],
  [67, 'Ho', 'Holmium', 164.93, 'lanthanide', 3, 6, '[Xe] 4f¹¹ 6s²', 1.23],
  [68, 'Er', 'Erbium', 167.26, 'lanthanide', 3, 6, '[Xe] 4f¹² 6s²', 1.24],
  [69, 'Tm', 'Thulium', 168.93, 'lanthanide', 3, 6, '[Xe] 4f¹³ 6s²', 1.25],
  [70, 'Yb', 'Ytterbium', 173.05, 'lanthanide', 3, 6, '[Xe] 4f¹⁴ 6s²', 1.1],
  [71, 'Lu', 'Lutécium', 174.97, 'lanthanide', 3, 6, '[Xe] 4f¹⁴ 5d¹ 6s²', 1.27],
  [72, 'Hf', 'Hafnium', 178.49, 'transition', 4, 6, '[Xe] 4f¹⁴ 5d² 6s²', 1.3],
  [73, 'Ta', 'Tantale', 180.95, 'transition', 5, 6, '[Xe] 4f¹⁴ 5d³ 6s²', 1.5],
  [74, 'W', 'Tungstène', 183.84, 'transition', 6, 6, '[Xe] 4f¹⁴ 5d⁴ 6s²', 2.36],
  [75, 'Re', 'Rhénium', 186.21, 'transition', 7, 6, '[Xe] 4f¹⁴ 5d⁵ 6s²', 1.9],
  [76, 'Os', 'Osmium', 190.23, 'transition', 8, 6, '[Xe] 4f¹⁴ 5d⁶ 6s²', 2.2],
  [77, 'Ir', 'Iridium', 192.22, 'transition', 9, 6, '[Xe] 4f¹⁴ 5d⁷ 6s²', 2.2],
  [78, 'Pt', 'Platine', 195.08, 'transition', 10, 6, '[Xe] 4f¹⁴ 5d⁹ 6s¹', 2.28],
  [79, 'Au', 'Or', 196.97, 'transition', 11, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s¹', 2.54],
  [80, 'Hg', 'Mercure', 200.59, 'transition', 12, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s²', 2.0],
  [81, 'Tl', 'Thallium', 204.38, 'post-transition', 13, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p¹', 1.62],
  [82, 'Pb', 'Plomb', 207.2, 'post-transition', 14, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²', 2.33],
  [83, 'Bi', 'Bismuth', 208.98, 'post-transition', 15, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p³', 2.02],
  [84, 'Po', 'Polonium', 209.0, 'post-transition', 16, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁴', 2.0],
  [85, 'At', 'Astate', 210.0, 'halogene', 17, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁵', 2.2],
  [86, 'Rn', 'Radon', 222.0, 'gaz-noble', 18, 6, '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶', null],
  [87, 'Fr', 'Francium', 223.0, 'alcalin', 1, 7, '[Rn] 7s¹', 0.7],
  [88, 'Ra', 'Radium', 226.0, 'alcalino-terreux', 2, 7, '[Rn] 7s²', 0.9],
  [89, 'Ac', 'Actinium', 227.0, 'actinide', 3, 7, '[Rn] 6d¹ 7s²', 1.1],
  [90, 'Th', 'Thorium', 232.04, 'actinide', 3, 7, '[Rn] 6d² 7s²', 1.3],
  [91, 'Pa', 'Protactinium', 231.04, 'actinide', 3, 7, '[Rn] 5f² 6d¹ 7s²', 1.5],
  [92, 'U', 'Uranium', 238.03, 'actinide', 3, 7, '[Rn] 5f³ 6d¹ 7s²', 1.38],
  [93, 'Np', 'Neptunium', 237.0, 'actinide', 3, 7, '[Rn] 5f⁴ 6d¹ 7s²', 1.36],
  [94, 'Pu', 'Plutonium', 244.0, 'actinide', 3, 7, '[Rn] 5f⁶ 7s²', 1.28],
  [95, 'Am', 'Américium', 243.0, 'actinide', 3, 7, '[Rn] 5f⁷ 7s²', 1.3],
  [96, 'Cm', 'Curium', 247.0, 'actinide', 3, 7, '[Rn] 5f⁷ 6d¹ 7s²', 1.3],
  [97, 'Bk', 'Berkélium', 247.0, 'actinide', 3, 7, '[Rn] 5f⁹ 7s²', 1.3],
  [98, 'Cf', 'Californium', 251.0, 'actinide', 3, 7, '[Rn] 5f¹⁰ 7s²', 1.3],
  [99, 'Es', 'Einsteinium', 252.0, 'actinide', 3, 7, '[Rn] 5f¹¹ 7s²', 1.3],
  [100, 'Fm', 'Fermium', 257.0, 'actinide', 3, 7, '[Rn] 5f¹² 7s²', 1.3],
  [101, 'Md', 'Mendélévium', 258.0, 'actinide', 3, 7, '[Rn] 5f¹³ 7s²', 1.3],
  [102, 'No', 'Nobélium', 259.0, 'actinide', 3, 7, '[Rn] 5f¹⁴ 7s²', 1.3],
  [103, 'Lr', 'Lawrencium', 266.0, 'actinide', 3, 7, '[Rn] 5f¹⁴ 7s² 7p¹', 1.3],
  [104, 'Rf', 'Rutherfordium', 267.0, 'transition', 4, 7, '[Rn] 5f¹⁴ 6d² 7s²', null],
  [105, 'Db', 'Dubnium', 268.0, 'transition', 5, 7, '[Rn] 5f¹⁴ 6d³ 7s²', null],
  [106, 'Sg', 'Seaborgium', 269.0, 'transition', 6, 7, '[Rn] 5f¹⁴ 6d⁴ 7s²', null],
  [107, 'Bh', 'Bohrium', 270.0, 'transition', 7, 7, '[Rn] 5f¹⁴ 6d⁵ 7s²', null],
  [108, 'Hs', 'Hassium', 277.0, 'transition', 8, 7, '[Rn] 5f¹⁴ 6d⁶ 7s²', null],
  [109, 'Mt', 'Meitnérium', 278.0, 'transition', 9, 7, '[Rn] 5f¹⁴ 6d⁷ 7s²', null],
  [110, 'Ds', 'Darmstadtium', 281.0, 'transition', 10, 7, '[Rn] 5f¹⁴ 6d⁸ 7s²', null],
  [111, 'Rg', 'Roentgenium', 282.0, 'transition', 11, 7, '[Rn] 5f¹⁴ 6d⁹ 7s²', null],
  [112, 'Cn', 'Copernicium', 285.0, 'transition', 12, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s²', null],
  [113, 'Nh', 'Nihonium', 286.0, 'post-transition', 13, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p¹', null],
  [114, 'Fl', 'Flérovium', 289.0, 'post-transition', 14, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p²', null],
  [115, 'Mc', 'Moscovium', 290.0, 'post-transition', 15, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p³', null],
  [116, 'Lv', 'Livermorium', 293.0, 'post-transition', 16, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁴', null],
  [117, 'Ts', 'Tennesse', 294.0, 'halogene', 17, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁵', null],
  [118, 'Og', 'Oganesson', 294.0, 'gaz-noble', 18, 7, '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶', null],
];

export const ELEMENTS: ChemicalElement[] = RAW_ELEMENTS.map(
  ([z, symbol, name, atomicMass, category, group, period, electronConfig, electronegativity]) => ({
    z,
    symbol,
    name,
    atomicMass,
    category,
    group,
    period,
    electronConfig,
    electronegativity,
  })
);

export const ELEMENTS_BY_SYMBOL: Record<string, ChemicalElement> = Object.fromEntries(
  ELEMENTS.map((el) => [el.symbol, el])
);
