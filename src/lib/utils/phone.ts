export const INTERNAL_PHONE_EMAIL_DOMAIN = "phone.terangascool.sn";

/**
 * Normalise un numéro de téléphone sénégalais au format "+221 XX XXX XX XX".
 * Accepte les saisies avec ou sans indicatif (+221, 221, 00221), espaces, tirets ou points.
 * Retourne null si le numéro ne contient pas exactement 9 chiffres locaux.
 */
export function normalizeSenegalPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("00221")) {
    local = local.slice(5);
  } else if (local.startsWith("221") && local.length === 12) {
    local = local.slice(3);
  }
  if (!/^\d{9}$/.test(local)) return null;
  return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
}

/**
 * Extrait les 9 chiffres locaux d'un numéro sénégalais (ex: "771234567").
 */
export function extractSenegalLocalDigits(raw: string): string | null {
  const normalized = normalizeSenegalPhone(raw);
  if (!normalized) return null;
  return normalized.replace(/\D/g, "").slice(3);
}

/**
 * Génère l'identifiant e-mail interne unique utilisé par Better Auth
 * lorsqu'un utilisateur s'inscrit uniquement avec son numéro de téléphone.
 * Exemple : "+221 77 123 45 67" -> "221771234567@phone.terangascool.sn"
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
