import { sql } from "drizzle-orm";
import { db } from "@/db";

const globalForReligion = globalThis as unknown as {
  terangaReligionReady?: Promise<void>;
};

export async function ensureReligionSchema(): Promise<void> {
  if (!globalForReligion.terangaReligionReady) {
    globalForReligion.terangaReligionReady = (async () => {
      const colCheck = await db.execute(sql`
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'forum_discussions'
          AND column_name = 'espace'
        LIMIT 1;
      `);

      if (colCheck.rows.length === 0) {
        await db.execute(sql`
          ALTER TABLE public.forum_discussions
            ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'scolaire';
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_forum_discussions_espace
            ON public.forum_discussions (espace, created_at DESC);
        `);
      }

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.religion_documents (
          id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          titre         TEXT NOT NULL,
          categorie     TEXT NOT NULL DEFAULT 'islam',
          description   TEXT NOT NULL DEFAULT '',
          fichier_url   TEXT NOT NULL,
          taille_octets INTEGER NOT NULL DEFAULT 0,
          nombre_pages  INTEGER,
          auteur_id     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
          statut        public.publication_status NOT NULL DEFAULT 'publie',
          created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_religion_documents_statut_created
          ON public.religion_documents (statut, created_at DESC);
      `);
    })().catch((err) => {
      globalForReligion.terangaReligionReady = undefined;
      throw err;
    });
  }
  await globalForReligion.terangaReligionReady;
}
