import { sql } from "drizzle-orm";
import { db } from "@/db";

const globalForSousChapitres = globalThis as unknown as {
  terangaSousChapitresReady?: Promise<void>;
};

export async function ensureSousChapitresSchema(): Promise<void> {
  if (!globalForSousChapitres.terangaSousChapitresReady) {
    globalForSousChapitres.terangaSousChapitresReady = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.sous_chapitres (
          id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          chapitre_id UUID NOT NULL REFERENCES public.chapitres(id) ON DELETE CASCADE,
          numero      TEXT NOT NULL DEFAULT '1.1',
          titre       TEXT NOT NULL,
          slug        TEXT NOT NULL,
          objectif    TEXT NOT NULL DEFAULT '',
          ordre       SMALLINT NOT NULL DEFAULT 1,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      await db.execute(sql`
        CREATE UNIQUE INDEX IF NOT EXISTS sous_chapitres_chapitre_slug_uidx
          ON public.sous_chapitres (chapitre_id, slug);
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_sous_chapitres_chapitre_ordre
          ON public.sous_chapitres (chapitre_id, ordre);
      `);

      const colCheck = await db.execute(sql`
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'cours'
          AND column_name = 'sous_chapitre_id'
        LIMIT 1;
      `);

      if (colCheck.rows.length === 0) {
        await db.execute(sql`
          ALTER TABLE public.cours
            ADD COLUMN IF NOT EXISTS sous_chapitre_id UUID
              REFERENCES public.sous_chapitres(id) ON DELETE SET NULL;
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_cours_sous_chapitre_id
            ON public.cours (sous_chapitre_id);
        `);
      }
    })().catch((err) => {
      globalForSousChapitres.terangaSousChapitresReady = undefined;
      throw err;
    });
  }
  await globalForSousChapitres.terangaSousChapitresReady;
}
