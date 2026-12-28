import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";

export const INTERNAL_PHONE_EMAIL_DOMAIN = "phone.terangascool.sn";
export const DEFAULT_PHONE_COUNTRY: CountryCode = "SN";

export interface PhoneCountryOption {
  code: CountryCode;
  name: string;
  dialCode: string;
  region: "Afrique" | "Europe" | "Amérique";
  placeholder: string;
}

export const PHONE_COUNTRIES: PhoneCountryOption[] = [
  // Sénégal en tête (pays par défaut)
  { code: "SN", name: "Sénégal", dialCode: "+221", region: "Afrique", placeholder: "77 123 45 67" },

  // Afrique
  { code: "CI", name: "Côte d'Ivoire", dialCode: "+225", region: "Afrique", placeholder: "07 12 34 56 78" },
  { code: "ML", name: "Mali", dialCode: "+223", region: "Afrique", placeholder: "70 12 34 56" },
  { code: "GN", name: "Guinée", dialCode: "+224", region: "Afrique", placeholder: "620 12 34 56" },
  { code: "GM", name: "Gambie", dialCode: "+220", region: "Afrique", placeholder: "301 2345" },
  { code: "MR", name: "Mauritanie", dialCode: "+222", region: "Afrique", placeholder: "22 12 34 56" },
  { code: "GW", name: "Guinée-Bissau", dialCode: "+245", region: "Afrique", placeholder: "955 123 456" },
  { code: "BF", name: "Burkina Faso", dialCode: "+226", region: "Afrique", placeholder: "70 12 34 56" },
  { code: "NE", name: "Niger", dialCode: "+227", region: "Afrique", placeholder: "90 12 34 56" },
  { code: "TG", name: "Togo", dialCode: "+228", region: "Afrique", placeholder: "90 12 34 56" },
  { code: "BJ", name: "Bénin", dialCode: "+229", region: "Afrique", placeholder: "01 97 12 34 56" },
  { code: "CM", name: "Cameroun", dialCode: "+237", region: "Afrique", placeholder: "6 71 23 45 67" },
  { code: "GA", name: "Gabon", dialCode: "+241", region: "Afrique", placeholder: "06 12 34 56" },
  { code: "CG", name: "Congo", dialCode: "+242", region: "Afrique", placeholder: "06 123 4567" },
  { code: "CD", name: "RD Congo", dialCode: "+243", region: "Afrique", placeholder: "81 123 4567" },
  { code: "MA", name: "Maroc", dialCode: "+212", region: "Afrique", placeholder: "6 12 34 56 78" },
  { code: "DZ", name: "Algérie", dialCode: "+213", region: "Afrique", placeholder: "5 51 23 45 67" },
  { code: "TN", name: "Tunisie", dialCode: "+216", region: "Afrique", placeholder: "20 123 456" },
  { code: "NG", name: "Nigeria", dialCode: "+234", region: "Afrique", placeholder: "802 123 4567" },
  { code: "GH", name: "Ghana", dialCode: "+233", region: "Afrique", placeholder: "24 123 4567" },

  // Europe
  { code: "FR", name: "France", dialCode: "+33", region: "Europe", placeholder: "06 12 34 56 78" },
  { code: "BE", name: "Belgique", dialCode: "+32", region: "Europe", placeholder: "0470 12 34 56" },
  { code: "CH", name: "Suisse", dialCode: "+41", region: "Europe", placeholder: "079 123 45 67" },
  { code: "IT", name: "Italie", dialCode: "+39", region: "Europe", placeholder: "312 345 6789" },
  { code: "ES", name: "Espagne", dialCode: "+34", region: "Europe", placeholder: "612 34 56 78" },
  { code: "GB", name: "Royaume-Uni", dialCode: "+44", region: "Europe", placeholder: "07400 123456" },
  { code: "DE", name: "Allemagne", dialCode: "+49", region: "Europe", placeholder: "0151 23456789" },
  { code: "PT", name: "Portugal", dialCode: "+351", region: "Europe", placeholder: "912 345 678" },
  { code: "LU", name: "Luxembourg", dialCode: "+352", region: "Europe", placeholder: "621 123 456" },
  { code: "NL", name: "Pays-Bas", dialCode: "+31", region: "Europe", placeholder: "06 12345678" },

  // Amérique
  { code: "US", name: "États-Unis", dialCode: "+1", region: "Amérique", placeholder: "(202) 555-0143" },
  { code: "CA", name: "Canada", dialCode: "+1", region: "Amérique", placeholder: "(514) 555-0199" },
  { code: "BR", name: "Brésil", dialCode: "+55", region: "Amérique", placeholder: "11 91234-5678" },
  { code: "MX", name: "Mexique", dialCode: "+52", region: "Amérique", placeholder: "55 1234 5678" },
];

export function getPhoneCountryByCode(code: CountryCode): PhoneCountryOption {
  return PHONE_COUNTRIES.find((c) => c.code === code) ?? PHONE_COUNTRIES[0];
}

/**
 * Prépare une saisie brute pour le parsing international :
 * - convertit "00..." en "+..."
 * - gère les numéros sénégalais tapés "221XXXXXXXXX" sans "+"
 */
function prepareRawPhone(raw: string, defaultCountry: CountryCode): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("+")) {
    return trimmed;
  }

  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("00") && digits.length >= 9) {
    return `+${digits.slice(2)}`;
  }

  if (defaultCountry === "SN" && digits.startsWith("221") && digits.length === 12) {
    return `+${digits}`;
  }

  return trimmed;
}

/**
 * Normalise et valide un numéro de téléphone international (Afrique, Europe, Amérique, etc.)
 * au format international lisible (ex: "+221 77 123 45 67", "+33 6 12 34 56 78", "+1 514 555 0199").
 *
 * Par défaut, une saisie sans indicatif est interprétée selon `defaultCountry` (Sénégal "SN").
 * Retourne null si le numéro est invalide.
 */
export function normalizePhoneNumber(
  raw: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY
): string | null {
  const prepared = prepareRawPhone(raw, defaultCountry);
  if (!prepared) return null;

  const parsed = parsePhoneNumberFromString(prepared, defaultCountry);
  if (!parsed || !parsed.isValid()) return null;

  return parsed.formatInternational();
}

/**
 * Alias rétrocompatible conservé pour les appels existants.
 * Valide désormais les numéros internationaux avec le Sénégal (+221) comme pays par défaut.
 */
export function normalizeSenegalPhone(
  raw: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY
): string | null {
  return normalizePhoneNumber(raw, defaultCountry);
}

/**
 * Retourne tous les chiffres E.164 d'un numéro normalisé (sans "+", ex: "221771234567", "33612345678").
 */
export function extractPhoneDigits(
  raw: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY
): string | null {
  const normalized = normalizePhoneNumber(raw, defaultCountry);
  if (!normalized) return null;
  return normalized.replace(/\D/g, "");
}

/**
 * Retourne la liste des variantes numériques à comparer en base pour l'unicité et la connexion.
 * Inclut toujours les chiffres E.164 complets (ex: "221771234567", "33612345678")
 * et, pour les numéros sénégalais, les 9 chiffres locaux ("771234567") par rétrocompatibilité.
 */
export function getPhoneLookupCandidates(
  raw: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY
): string[] {
  const fullDigits = extractPhoneDigits(raw, defaultCountry);
  if (!fullDigits) return [];

  const candidates = [fullDigits];
  if (fullDigits.startsWith("221") && fullDigits.length === 12) {
    candidates.push(fullDigits.slice(3));
  }
  return candidates;
}

/**
 * Extrait les 9 chiffres locaux d'un numéro sénégalais (ex: "771234567").
 * Retourne null pour les numéros non sénégalais ou invalides.
 */
export function extractSenegalLocalDigits(raw: string): string | null {
  const fullDigits = extractPhoneDigits(raw, "SN");
  if (!fullDigits || !fullDigits.startsWith("221") || fullDigits.length !== 12) {
    return null;
  }
  return fullDigits.slice(3);
}

/**
 * Génère l'identifiant e-mail interne unique utilisé par Better Auth
 * lorsqu'un utilisateur s'inscrit uniquement avec son numéro de téléphone.
 * Exemple : "+221 77 123 45 67" -> "221771234567@phone.terangascool.sn"
 *           "+33 6 12 34 56 78" -> "33612345678@phone.terangascool.sn"
 */
export function phoneToInternalEmail(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, "");
  return `${digits}@${INTERNAL_PHONE_EMAIL_DOMAIN}`;
}

/**
 * Indique si une adresse e-mail correspond à un identifiant interne généré depuis un téléphone.
 */
export function isInternalPhoneEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${INTERNAL_PHONE_EMAIL_DOMAIN}`);
}
