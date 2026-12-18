const RELIGION_SLUGS = new Set([
  'religion',
  'education-religieuse',
  'education-islamique',
  'islam',
  'ethique-religion',
]);

const RELIGION_KEYWORDS = [
  'religi',
  'islam',
  'coran',
  'spiritual',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isReligionMatiere(matiere: { slug?: string | null; nom?: string | null }): boolean {
  const slug = normalizeText(matiere.slug ?? '');
  const nom = normalizeText(matiere.nom ?? '');

  if (RELIGION_SLUGS.has(slug)) {
    return true;
  }

  return RELIGION_KEYWORDS.some((kw) => slug.includes(kw) || nom.includes(kw));
}
