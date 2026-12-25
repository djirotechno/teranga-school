import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { enseignantMatieres, matieres } from "@/db/schema";
import { isReligionMatiere } from "@/lib/constants/religion";

const globalForReligion = globalThis as unknown as {
  terangaReligionReady?: Promise<void>;
  terangaReligionHasVuesCount?: boolean;
};

export function hasReligionVuesCountColumn(): boolean {
  return Boolean(globalForReligion.terangaReligionHasVuesCount);
}

function isPermissionDeniedError(err: unknown): boolean {
  const anyErr = err as { code?: string; cause?: { code?: string } } | null;
  return anyErr?.code === "42501" || anyErr?.cause?.code === "42501";
}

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
        try {
          await db.execute(sql`
            ALTER TABLE public.forum_discussions
              ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'scolaire';
          `);
          await db.execute(sql`
            CREATE INDEX IF NOT EXISTS idx_forum_discussions_espace
              ON public.forum_discussions (espace, created_at DESC);
          `);
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          console.warn(
            "[ensureReligionSchema] Droits insuffisants pour modifier forum_discussions. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
        }
      }

      const tableCheck = await db.execute(sql`
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'religion_documents'
        LIMIT 1;
      `);

      if (tableCheck.rows.length === 0) {
        try {
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS public.religion_documents (
              id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              titre          TEXT NOT NULL,
              type           TEXT NOT NULL DEFAULT 'document',
              categorie      TEXT NOT NULL DEFAULT 'islam',
              description    TEXT NOT NULL DEFAULT '',
              fichier_url    TEXT NOT NULL,
              thumbnail_url  TEXT,
              taille_octets  INTEGER NOT NULL DEFAULT 0,
              nombre_pages   INTEGER,
              duree_secondes INTEGER NOT NULL DEFAULT 0,
              vues_count     INTEGER NOT NULL DEFAULT 0,
              auteur_id      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
              statut         public.publication_status NOT NULL DEFAULT 'publie',
              created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
              updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
            );
          `);
          await db.execute(sql`
            CREATE INDEX IF NOT EXISTS idx_religion_documents_statut_created
              ON public.religion_documents (statut, created_at DESC);
          `);
          globalForReligion.terangaReligionHasVuesCount = true;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          console.warn(
            "[ensureReligionSchema] Droits insuffisants pour créer religion_documents. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
        }
      } else {
        const typeCol = await db.execute(sql`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'religion_documents'
            AND column_name IN ('type', 'duree_secondes', 'thumbnail_url', 'vues_count');
        `);
        const existingCols = new Set(
          typeCol.rows.map((r) => String((r as { column_name?: string }).column_name ?? ""))
        );
        globalForReligion.terangaReligionHasVuesCount = existingCols.has("vues_count");

        if (
          !existingCols.has("type") ||
          !existingCols.has("duree_secondes") ||
          !existingCols.has("thumbnail_url") ||
          !existingCols.has("vues_count")
        ) {
          try {
            if (!existingCols.has("type")) {
              await db.execute(sql`
                ALTER TABLE public.religion_documents
                  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'document';
              `);
            }
            if (!existingCols.has("duree_secondes")) {
              await db.execute(sql`
                ALTER TABLE public.religion_documents
                  ADD COLUMN IF NOT EXISTS duree_secondes INTEGER NOT NULL DEFAULT 0;
              `);
            }
            if (!existingCols.has("thumbnail_url")) {
              await db.execute(sql`
                ALTER TABLE public.religion_documents
                  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
              `);
            }
            if (!existingCols.has("vues_count")) {
              await db.execute(sql`
                ALTER TABLE public.religion_documents
                  ADD COLUMN IF NOT EXISTS vues_count INTEGER NOT NULL DEFAULT 0;
              `);
              globalForReligion.terangaReligionHasVuesCount = true;
            }
          } catch (err) {
            if (!isPermissionDeniedError(err)) throw err;
            console.warn(
              "[ensureReligionSchema] Droits insuffisants pour modifier religion_documents. Exécutez db/init/002_schema_updates.sql avec postgres."
            );
          }
        }
      }

      const commTableCheck = await db.execute(sql`
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'religion_commentaires'
        LIMIT 1;
      `);

      if (commTableCheck.rows.length === 0) {
        try {
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS public.religion_commentaires (
              id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              contenu_id              UUID NOT NULL REFERENCES public.religion_documents(id) ON DELETE CASCADE,
              parent_id               UUID REFERENCES public.religion_commentaires(id) ON DELETE CASCADE,
              author_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
              contenu                 TEXT,
              audio_url               TEXT,
              audio_duration          INTEGER,
              video_timestamp_seconds INTEGER,
              created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
              updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
            );
          `);
          await db.execute(sql`
            CREATE INDEX IF NOT EXISTS idx_religion_commentaires_contenu_created
              ON public.religion_commentaires (contenu_id, created_at DESC);
          `);
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS public.religion_commentaires_likes (
              commentaire_id UUID NOT NULL REFERENCES public.religion_commentaires(id) ON DELETE CASCADE,
              user_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
              created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
              PRIMARY KEY (commentaire_id, user_id)
            );
          `);
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          console.warn(
            "[ensureReligionSchema] Droits insuffisants pour créer religion_commentaires. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
        }
      }
    })().catch((err) => {
      globalForReligion.terangaReligionReady = undefined;
      throw err;
    });
  }
  await globalForReligion.terangaReligionReady;
}

export async function ensureReligionMatiere(): Promise<void> {
  const existing = await db
    .select({ id: matieres.id })
    .from(matieres)
    .where(eq(matieres.slug, "religion"))
    .limit(1);

  if (existing.length > 0) return;

  await db
    .insert(matieres)
    .values({
      nom: "Religion",
      slug: "religion",
      description:
        "Éducation islamique, textes fondamentaux, éthique et valeurs du vivre-ensemble.",
      niveauCible: "Tous niveaux",
      couleurBg: "#EBF4EE",
      couleurText: "#236B48",
      couleurBorder: "#D9EADB",
      statut: "disponible",
      ordre: 7,
    })
    .onConflictDoNothing({ target: matieres.slug });
}

export async function isTeacherAssignedToReligion(enseignantId: string): Promise<boolean> {
  const rows = await db
    .select({
      slug: matieres.slug,
      nom: matieres.nom,
    })
    .from(enseignantMatieres)
    .innerJoin(matieres, eq(enseignantMatieres.matiereId, matieres.id))
    .where(eq(enseignantMatieres.enseignantId, enseignantId));

  return rows.some((row) => isReligionMatiere(row));
}

export async function getReligionTeacherIds(): Promise<string[]> {
  const rows = await db
    .select({
      enseignantId: enseignantMatieres.enseignantId,
      slug: matieres.slug,
      nom: matieres.nom,
    })
    .from(enseignantMatieres)
    .innerJoin(matieres, eq(enseignantMatieres.matiereId, matieres.id));

  const ids = new Set<string>();
  for (const row of rows) {
    if (isReligionMatiere(row)) {
      ids.add(row.enseignantId);
    }
  }
  return Array.from(ids);
}
