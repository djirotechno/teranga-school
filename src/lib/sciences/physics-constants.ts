export interface PhysicsConstant {
  id: string;
  symbol: string;
  latex: string;
  name: string;
  value: string;
  numericValue: number;
  unit: string;
  category: 'mecanique' | 'electromagnetisme' | 'atomique' | 'thermodynamique';
}

export const PHYSICS_CONSTANTS: PhysicsConstant[] = [
  {
    id: 'g',
    symbol: 'g',
    latex: 'g',
    name: 'Intensité de la pesanteur (Terre)',
    value: '9,81',
    numericValue: 9.81,
    unit: 'm·s⁻²',
    category: 'mecanique',
  },
  {
    id: 'G',
    symbol: 'G',
    latex: 'G',
    name: 'Constante de gravitation universelle',
    value: '6,674 × 10⁻¹¹',
    numericValue: 6.6743e-11,
    unit: 'N·m²·kg⁻²',
    category: 'mecanique',
  },
  {
    id: 'c',
    symbol: 'c',
    latex: 'c',
    name: 'Célérité de la lumière dans le vide',
    value: '3,00 × 10⁸',
    numericValue: 2.99792458e8,
    unit: 'm·s⁻¹',
    category: 'electromagnetisme',
  },
  {
    id: 'e',
    symbol: 'e',
    latex: 'e',
    name: 'Charge élémentaire',
    value: '1,602 × 10⁻¹⁹',
    numericValue: 1.602176634e-19,
    unit: 'C',
    category: 'electromagnetisme',
  },
  {
    id: 'ke',
    symbol: 'kₑ',
    latex: 'k_e',
    name: 'Constante de Coulomb',
    value: '8,988 × 10⁹',
    numericValue: 8.98755179e9,
    unit: 'N·m²·C⁻²',
    category: 'electromagnetisme',
  },
  {
    id: 'eps0',
    symbol: 'ε₀',
    latex: '\\varepsilon_0',
    name: 'Permittivité diélectrique du vide',
    value: '8,854 × 10⁻¹²',
    numericValue: 8.85418781e-12,
    unit: 'F·m⁻¹',
    category: 'electromagnetisme',
  },
  {
    id: 'h',
    symbol: 'h',
    latex: 'h',
    name: 'Constante de Planck',
    value: '6,626 × 10⁻³⁴',
    numericValue: 6.62607015e-34,
    unit: 'J·s',
    category: 'atomique',
  },
  {
    id: 'me',
    symbol: 'mₑ',
    latex: 'm_e',
    name: "Masse de l'électron",
    value: '9,109 × 10⁻³¹',
    numericValue: 9.1093837e-31,
    unit: 'kg',
    category: 'atomique',
  },
  {
    id: 'mp',
    symbol: 'mₚ',
    latex: 'm_p',
    name: 'Masse du proton',
    value: '1,673 × 10⁻²⁷',
    numericValue: 1.67262192e-27,
    unit: 'kg',
    category: 'atomique',
  },
  {
    id: 'u',
    symbol: 'u',
    latex: 'u',
    name: 'Unité de masse atomique',
    value: '1,661 × 10⁻²⁷',
    numericValue: 1.66053907e-27,
    unit: 'kg',
    category: 'atomique',
  },
  {
    id: 'NA',
    symbol: 'Nₐ',
    latex: 'N_A',
    name: "Constante d'Avogadro",
    value: '6,022 × 10²³',
    numericValue: 6.02214076e23,
    unit: 'mol⁻¹',
    category: 'thermodynamique',
  },
  {
    id: 'R',
    symbol: 'R',
    latex: 'R',
    name: 'Constante des gaz parfaits',
    value: '8,314',
    numericValue: 8.31446262,
    unit: 'J·mol⁻¹·K⁻¹',
    category: 'thermodynamique',
  },
  {
    id: 'Vm',
    symbol: 'Vₘ',
    latex: 'V_m',
    name: 'Volume molaire (CNTP, 0 °C, 1 atm)',
    value: '22,4',
    numericValue: 22.414,
    unit: 'L·mol⁻¹',
    category: 'thermodynamique',
  },
  {
    id: 'eV',
    symbol: '1 eV',
    latex: '1\\,\\text{eV}',
    name: 'Électron-volt en joules',
    value: '1,602 × 10⁻¹⁹',
    numericValue: 1.602176634e-19,
    unit: 'J',
    category: 'atomique',
  },
];

export type UnitCategoryId = 'energie' | 'pression' | 'temperature' | 'angle' | 'longueur';

export interface UnitDefinition {
  id: string;
  label: string;
  /** Factor to convert TO base SI unit (not used for temperature). */
  toBase?: number;
}

export interface UnitCategory {
  id: UnitCategoryId;
  label: string;
  units: UnitDefinition[];
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'energie',
    label: 'Énergie',
    units: [
      { id: 'J', label: 'Joule (J)', toBase: 1 },
      { id: 'kJ', label: 'Kilojoule (kJ)', toBase: 1e3 },
      { id: 'eV', label: 'Électron-volt (eV)', toBase: 1.602176634e-19 },
      { id: 'MeV', label: 'Mégaélectron-volt (MeV)', toBase: 1.602176634e-13 },
      { id: 'kWh', label: 'Kilowattheure (kWh)', toBase: 3.6e6 },
      { id: 'cal', label: 'Calorie (cal)', toBase: 4.184 },
    ],
  },
  {
    id: 'pression',
    label: 'Pression',
    units: [
      { id: 'Pa', label: 'Pascal (Pa)', toBase: 1 },
      { id: 'hPa', label: 'Hectopascal (hPa)', toBase: 100 },
      { id: 'kPa', label: 'Kilopascal (kPa)', toBase: 1000 },
      { id: 'bar', label: 'Bar (bar)', toBase: 1e5 },
      { id: 'atm', label: 'Atmosphère (atm)', toBase: 101325 },
      { id: 'mmHg', label: 'mm de mercure (mmHg)', toBase: 133.322368 },
    ],
  },
  {
    id: 'temperature',
    label: 'Température',
    units: [
      { id: 'C', label: 'Degré Celsius (°C)' },
      { id: 'K', label: 'Kelvin (K)' },
      { id: 'F', label: 'Degré Fahrenheit (°F)' },
    ],
  },
  {
    id: 'angle',
    label: 'Angle',
    units: [
      { id: 'deg', label: 'Degré (°)', toBase: Math.PI / 180 },
      { id: 'rad', label: 'Radian (rad)', toBase: 1 },
      { id: 'gon', label: 'Grade (gon)', toBase: Math.PI / 200 },
    ],
  },
  {
    id: 'longueur',
    label: 'Longueur',
    units: [
      { id: 'nm', label: 'Nanomètre (nm)', toBase: 1e-9 },
      { id: 'um', label: 'Micromètre (µm)', toBase: 1e-6 },
      { id: 'mm', label: 'Millimètre (mm)', toBase: 1e-3 },
      { id: 'cm', label: 'Centimètre (cm)', toBase: 1e-2 },
      { id: 'm', label: 'Mètre (m)', toBase: 1 },
      { id: 'km', label: 'Kilomètre (km)', toBase: 1e3 },
      { id: 'A', label: 'Ångström (Å)', toBase: 1e-10 },
    ],
  },
];

export function convertUnit(
  categoryId: UnitCategoryId,
  value: number,
  fromUnitId: string,
  toUnitId: string
): number | null {
  if (!Number.isFinite(value)) return null;
  if (fromUnitId === toUnitId) return value;

  if (categoryId === 'temperature') {
    let celsius: number;
    if (fromUnitId === 'C') celsius = value;
    else if (fromUnitId === 'K') celsius = value - 273.15;
    else if (fromUnitId === 'F') celsius = ((value - 32) * 5) / 9;
    else return null;

    if (toUnitId === 'C') return celsius;
    if (toUnitId === 'K') return celsius + 273.15;
    if (toUnitId === 'F') return (celsius * 9) / 5 + 32;
    return null;
  }

  const category = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return null;

  const from = category.units.find((u) => u.id === fromUnitId);
  const to = category.units.find((u) => u.id === toUnitId);
  if (!from?.toBase || !to?.toBase) return null;

  const inBase = value * from.toBase;
  return inBase / to.toBase;
}

export function formatScienceNumber(val: number): string {
  if (!Number.isFinite(val)) return 'Erreur';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e6 || abs < 1e-4) {
    return val.toExponential(4).replace('.', ',').replace('e+', ' × 10^').replace('e', ' × 10^');
  }
  const rounded = Number(val.toPrecision(6));
  return String(rounded).replace('.', ',');
}
