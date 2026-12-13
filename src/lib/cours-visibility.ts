import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { cours } from "@/db/schema";

const globalForCoursVisibility = globalThis as unknown as {
  terangaPublishedAtReady?: Promise<void>;
};

export async function ensureCoursPublishedAtColumn(): Promise<void> {
  if (!globalForCoursVisibility.terangaPublishedAtReady) {
    globalForCoursVisibility.terangaPublishedAtReady = (async () => {
      const existing = await db.execute(sql`
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'cours'
          AND column_name = 'published_at'
        LIMIT 1;
      `);

      if (existing.rows.length > 0) {
        return;
      }

      await db.execute(sql`
        ALTER TABLE public.cours
          ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_cours_statut_published_at
          ON public.cours (statut, published_at);
      `);
    })().catch((err) => {
      globalForCoursVisibility.terangaPublishedAtReady = undefined;
      throw err;
    });
  }
  await globalForCoursVisibility.terangaPublishedAtReady;
}

/**
 * Un cours est visible pour un élève uniquement s'il est publié
 * ET que sa date de publication programmée (published_at) est nulle ou déjà atteinte.
 */
export function isCoursVisibleToStudent(now = new Date()) {
  return and(
    eq(cours.statut, "publie"),
    or(isNull(cours.publishedAt), lte(cours.publishedAt, now))
  );
}
