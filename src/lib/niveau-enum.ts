import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { NiveauScolaire } from "@/types/user";

const globalForNiveauEnum = globalThis as unknown as {
  terangaNiveauLabels?: string[];
};

function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

async function loadNiveauEnumLabels(): Promise<string[]> {
  if (globalForNiveauEnum.terangaNiveauLabels) {
    return globalForNiveauEnum.terangaNiveauLabels;
  }

  try {
    const res = await db.execute(sql`
      SELECT e.enumlabel AS label
      FROM pg_enum e
      JOIN pg_type t ON e.enumtypid = t.oid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE t.typname = 'niveau_scolaire'
        AND n.nspname = 'public'
      ORDER BY e.enumsortorder
    `);

    const rows = (res as unknown as { rows?: Array<{ label?: string }> }).rows ?? [];
    const labels = rows
      .map((r) => (typeof r.label === "string" ? r.label : ""))
      .filter(Boolean);

    if (labels.length > 0) {
      globalForNiveauEnum.terangaNiveauLabels = labels;
      return labels;
    }
  } catch {
    // Fallback silencieux sur la liste standard
  }

  return ["Terminale", "Première", "Seconde", "Troisième", "Autre"];
}

/**
 * Résout la valeur exacte acceptée par l'enum PostgreSQL `public.niveau_scolaire`
 * même si la base existante a été initialisée sans accents (ex. 'Premiere')
 * ou avec un encodage différent, sans jamais nécessiter de privilèges ALTER TYPE.
 */
export async function resolveNiveauForDb(
  requested: NiveauScolaire
): Promise<NiveauScolaire> {
  const labels = await loadNiveauEnumLabels();

  // 1. Correspondance exacte
  if (labels.includes(requested)) {
    return requested;
  }

  // 2. Tentative d'ajout si l'utilisateur DB est propriétaire (non bloquant si 42501)
  try {
    await db.execute(
      sql`ALTER TYPE public.niveau_scolaire ADD VALUE IF NOT EXISTS ${sql.raw(`'${requested.replace(/'/g, "''")}'`)}`
    );
    globalForNiveauEnum.terangaNiveauLabels = [...labels, requested];
    return requested;
  } catch {
    // Pas propriétaire du type : on mappe vers la valeur existante équivalente
  }

  // 3. Correspondance sans accents (ex. 'Première' -> 'Premiere', 'Troisième' -> 'Troisieme')
  const normalizedTarget = stripAccents(requested);
  const byNormalized = labels.find((l) => stripAccents(l) === normalizedTarget);
  if (byNormalized) {
    return byNormalized as NiveauScolaire;
  }

  // 4. Correspondance par préfixe (ex. encodage Windows corrompu 'Premi?re' / 'PremiÃ¨re')
  const prefix = normalizedTarget.slice(0, 5);
  const byPrefix = labels.find((l) => stripAccents(l).startsWith(prefix));
  if (byPrefix) {
    return byPrefix as NiveauScolaire;
  }

  return (labels.includes("Autre") ? "Autre" : labels[0] ?? "Terminale") as NiveauScolaire;
}
