import { sql } from "drizzle-orm";
import { db } from "@/db";

const globalForCoursLikes = globalThis as unknown as {
  terangaCoursLikesReady?: Promise<boolean>;
};

function isPermissionDeniedError(err: unknown): boolean {
  const anyErr = err as { code?: string; cause?: { code?: string } } | null;
  return anyErr?.code === "42501" || anyErr?.cause?.code === "42501";
}

export async function ensureCoursLikesSchema(): Promise<boolean> {
  if (!globalForCoursLikes.terangaCoursLikesReady) {
    globalForCoursLikes.terangaCoursLikesReady = (async () => {
      const tableCheck = await db.execute(sql`
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'cours_likes'
        LIMIT 1;
      `);

      if (tableCheck.rows.length > 0) {
        return true;
      }

      try {
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS public.cours_likes (
            cours_id UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (cours_id, user_id)
          );
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_cours_likes_user_id
            ON public.cours_likes (user_id);
        `);
        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          console.warn(
            "[ensureCoursLikesSchema] Droits insuffisants pour créer cours_likes. Exécutez db/init/008_cours_likes.sql avec postgres."
          );
          return false;
        }
        throw err;
      }
    })();
  }

  return globalForCoursLikes.terangaCoursLikesReady;
}
