-- Migration idempotente de mise à niveau (sans perte de données)
-- À exécuter connecté en tant que superutilisateur `postgres` sur la base `teranga_scool`
-- (dans pgAdmin : Query Tool -> Ouvrir ce fichier -> F5)

-- 1. Rendre l'utilisateur `teranga` propriétaire du schéma, des tables, séquences et enums
DO $$
DECLARE r RECORD;
BEGIN
  ALTER SCHEMA public OWNER TO teranga;
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO teranga', r.tablename);
  END LOOP;
  FOR r IN SELECT sequencename FROM pg_sequences WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER SEQUENCE public.%I OWNER TO teranga', r.sequencename);
  END LOOP;
  FOR r IN
    SELECT t.typname FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e'
  LOOP
    EXECUTE format('ALTER TYPE public.%I OWNER TO teranga', r.typname);
  END LOOP;
END $$;

-- 2. Compléter les enums manquants (sans perte)
ALTER TYPE public.exercice_type ADD VALUE IF NOT EXISTS 'epreuve_bac';
ALTER TYPE public.niveau_scolaire ADD VALUE IF NOT EXISTS 'Première';
ALTER TYPE public.niveau_scolaire ADD VALUE IF NOT EXISTS 'Troisième';

-- 3. Ajouter les 3 colonnes manquantes (sans perte)
ALTER TABLE public.cours ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_cours_statut_published_at ON public.cours (statut, published_at);

ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS quiz_data JSONB;
ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS correction_texte TEXT;
ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS correction_fichier_url TEXT;

ALTER TABLE public.forum_discussions ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'scolaire';
CREATE INDEX IF NOT EXISTS idx_forum_discussions_espace ON public.forum_discussions (espace, created_at DESC);

-- 4. Créer la table manquante `free_video_unlocks`
CREATE TABLE IF NOT EXISTS public.free_video_unlocks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id  UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  cours_id    UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS free_video_unlocks_eleve_matiere_uidx
  ON public.free_video_unlocks (eleve_id, matiere_id);
ALTER TABLE public.free_video_unlocks OWNER TO teranga;
