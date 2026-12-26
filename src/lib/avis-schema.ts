import { sql } from "drizzle-orm";
import { db } from "@/db";

export const AVIS_CATEGORIES = [
  "cours",
  "professeurs",
  "bug",
  "suggestion",
  "autre",
] as const;

export type AvisCategorie = (typeof AVIS_CATEGORIES)[number];

export const AVIS_STATUTS = ["nouveau", "lu", "archive"] as const;
export type AvisStatut = (typeof AVIS_STATUTS)[number];

const globalForAvis = globalThis as unknown as {
  terangaAvisReady?: Promise<boolean>;
};

function isPermissionDeniedError(err: unknown): boolean {
  const anyErr = err as { code?: string; cause?: { code?: string } } | null;
  return anyErr?.code === "42501" || anyErr?.cause?.code === "42501";
}

export async function ensureAvisSchema(): Promise<boolean> {
  if (!globalForAvis.terangaAvisReady) {
    globalForAvis.terangaAvisReady = (async () => {
      const check = await db.execute(sql`
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'avis_utilisateurs'
        LIMIT 1;
      `);

      if (check.rows.length > 0) {
        return true;
      }

      try {
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS public.avis_utilisateurs (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            eleve_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            note        SMALLINT NOT NULL CHECK (note >= 1 AND note <= 5),
            categorie   TEXT NOT NULL DEFAULT 'cours',
            commentaire TEXT NOT NULL,
            pole        TEXT NOT NULL DEFAULT 'ecole',
            statut      TEXT NOT NULL DEFAULT 'nouveau',
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
          );
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_avis_utilisateurs_statut_created
            ON public.avis_utilisateurs (statut, created_at DESC);
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_avis_utilisateurs_eleve_created
            ON public.avis_utilisateurs (eleve_id, created_at DESC);
        `);
        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          console.warn(
            "[ensureAvisSchema] Droits insuffisants pour créer avis_utilisateurs. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
          return false;
        }
        throw err;
      }
    })().catch((err) => {
      globalForAvis.terangaAvisReady = undefined;
      throw err;
    });
  }
  return globalForAvis.terangaAvisReady;
}
