const RELIGION_SLUGS = new Set([
  'religion',
  'education-religieuse',
  'education-islamique',
  'islam',
  'ethique-religion',
  'arabe',
]);

const RELIGION_KEYWORDS = [
  'religi',
  'islam',
  'coran',
  'spiritual',
  'arabe',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const RELIGION_PARCOURS_OPTIONS = [
  { value: 'lecture', label: 'Lecture' },
  { value: 'fiqh', label: 'Fiqh' },
  { value: 'coran', label: 'Coran' },
] as const;

export const RELIGION_CATEGORY_VALUES = [
  'lecture',
  'fiqh',
  'coran',
  'islam',
  'ethique',
] as const;

export type ReligionCategorie = (typeof RELIGION_CATEGORY_VALUES)[number];

export function normalizeReligionCategory(raw?: string | null): ReligionCategorie {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'lecture') return 'lecture';
  if (val === 'fiqh') return 'fiqh';
  if (val === 'coran') return 'coran';
  if (val === 'ethique') return 'ethique';
  if (val === 'islam') return 'islam';
  return 'lecture';
}

export function formatReligionCategoryLabel(cat?: string | null): string {
  switch ((cat ?? '').trim().toLowerCase()) {
    case 'lecture':
      return 'Lecture';
    case 'fiqh':
      return 'Fiqh';
    case 'coran':
      return 'Coran';
    case 'ethique':
      return 'Valeurs & Vivre-ensemble';
    case 'islam':
      return 'Éducation islamique';
    default:
      return 'Lecture';
  }
}

export function isReligionMatiere(matiere: { slug?: string | null; nom?: string | null }): boolean {
  const slug = normalizeText(matiere.slug ?? '');
  const nom = normalizeText(matiere.nom ?? '');

  if (RELIGION_SLUGS.has(slug)) {
    return true;
  }

  return RELIGION_KEYWORDS.some((kw) => slug.includes(kw) || nom.includes(kw));
}
