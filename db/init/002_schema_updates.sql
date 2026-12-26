-- ============================================================================
-- Migration 002 : Colonnes & tables récentes + droits pour le rôle applicatif
-- À exécuter une seule fois avec le compte propriétaire (ex: postgres) :
--   psql -U postgres -d teranga_scool -f db/init/002_schema_updates.sql
-- ============================================================================

-- 1. Publication programmée des cours
ALTER TABLE public.cours
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_cours_statut_published_at
  ON public.cours (statut, published_at);

-- 2. Quiz QCM & Épreuves Bac sur les exercices
ALTER TYPE public.exercice_type ADD VALUE IF NOT EXISTS 'epreuve_bac';

ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS quiz_data JSONB;

ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS correction_texte TEXT;

ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS correction_fichier_url TEXT;

-- 3. Accès découverte (1 vidéo gratuite par matière pour élèves non abonnés)
CREATE TABLE IF NOT EXISTS public.free_video_unlocks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id  UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  cours_id    UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS free_video_unlocks_eleve_matiere_uidx
  ON public.free_video_unlocks (eleve_id, matiere_id);

-- 3b. Signalement des messages privés
ALTER TYPE public.signalement_target_type ADD VALUE IF NOT EXISTS 'message';

-- 3c. Sous-chapitres pour les cours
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

CREATE UNIQUE INDEX IF NOT EXISTS sous_chapitres_chapitre_slug_uidx
  ON public.sous_chapitres (chapitre_id, slug);

CREATE INDEX IF NOT EXISTS idx_sous_chapitres_chapitre_ordre
  ON public.sous_chapitres (chapitre_id, ordre);

ALTER TABLE public.cours
  ADD COLUMN IF NOT EXISTS sous_chapitre_id UUID
    REFERENCES public.sous_chapitres(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_cours_sous_chapitre_id
  ON public.cours (sous_chapitre_id);

-- 3d. Forum et bibliothèque dédiés à l'espace Religion
ALTER TABLE public.forum_discussions
  ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'scolaire';

CREATE INDEX IF NOT EXISTS idx_forum_discussions_espace
  ON public.forum_discussions (espace, created_at DESC);

CREATE TABLE IF NOT EXISTS public.religion_documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titre          TEXT NOT NULL,
  type           TEXT NOT NULL DEFAULT 'document',
  categorie      TEXT NOT NULL DEFAULT 'islam',
  description    TEXT NOT NULL DEFAULT '',
  fichier_url    TEXT NOT NULL,
  taille_octets  INTEGER NOT NULL DEFAULT 0,
  nombre_pages   INTEGER,
  duree_secondes INTEGER NOT NULL DEFAULT 0,
  auteur_id      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  statut         public.publication_status NOT NULL DEFAULT 'publie',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.religion_documents
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'document';

ALTER TABLE public.religion_documents
  ADD COLUMN IF NOT EXISTS duree_secondes INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.religion_documents
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;

ALTER TABLE public.religion_documents
  ADD COLUMN IF NOT EXISTS vues_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_religion_documents_statut_created
  ON public.religion_documents (statut, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_religion_commentaires_contenu_created
  ON public.religion_commentaires (contenu_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.religion_commentaires_likes (
  commentaire_id UUID NOT NULL REFERENCES public.religion_commentaires(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (commentaire_id, user_id)
);

-- 3e. Codes de parrainage (créés uniquement par l'admin, utilisables à l'inscription)
CREATE TABLE IF NOT EXISTS public.codes_parrainage (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                TEXT NOT NULL UNIQUE,
  label               TEXT NOT NULL DEFAULT '',
  description         TEXT NOT NULL DEFAULT '',
  max_utilisations    INTEGER,
  utilisations_count  INTEGER NOT NULL DEFAULT 0,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at          TIMESTAMPTZ,
  created_by          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_codes_parrainage_active_created
  ON public.codes_parrainage (is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS public.parrainage_utilisations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id    UUID NOT NULL REFERENCES public.codes_parrainage(id) ON DELETE CASCADE,
  eleve_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS parrainage_utilisations_eleve_uidx
  ON public.parrainage_utilisations (eleve_id);

CREATE INDEX IF NOT EXISTS idx_parrainage_utilisations_code_created
  ON public.parrainage_utilisations (code_id, created_at DESC);

-- 3f. Avis utilisateurs (soumis par les élèves, consultés en interne par l'admin)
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

CREATE INDEX IF NOT EXISTS idx_avis_utilisateurs_statut_created
  ON public.avis_utilisateurs (statut, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_avis_utilisateurs_eleve_created
  ON public.avis_utilisateurs (eleve_id, created_at DESC);

-- 4. Donner les droits au rôle applicatif `teranga` (si présent et non propriétaire)
DO $$
DECLARE
  r RECORD;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'teranga') THEN
    EXECUTE 'GRANT USAGE, CREATE ON SCHEMA public TO teranga';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO teranga';
    EXECUTE 'GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO teranga';

    FOR r IN
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner <> 'teranga'
    LOOP
      EXECUTE format('ALTER TABLE public.%I OWNER TO teranga', r.tablename);
    END LOOP;

    FOR r IN
      SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      JOIN pg_roles rol ON rol.oid = t.typowner
      WHERE n.nspname = 'public' AND t.typtype = 'e' AND rol.rolname <> 'teranga'
    LOOP
      EXECUTE format('ALTER TYPE public.%I OWNER TO teranga', r.typname);
    END LOOP;
  END IF;
END $$;
