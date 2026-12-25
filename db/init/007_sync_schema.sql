-- ============================================================================
-- Téranga S'cool — Migration idempotente : Synchronisation complète du schéma
-- ============================================================================

-- 1. Valeurs d'enums manquantes
ALTER TYPE public.exercice_type ADD VALUE IF NOT EXISTS 'epreuve_bac';
ALTER TYPE public.signalement_target_type ADD VALUE IF NOT EXISTS 'message';

-- 2. cours : sous_chapitre_id & published_at
ALTER TABLE public.cours
  ADD COLUMN IF NOT EXISTS sous_chapitre_id UUID REFERENCES public.sous_chapitres(id) ON DELETE SET NULL;
ALTER TABLE public.cours
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_cours_statut_published_at
  ON public.cours (statut, published_at);

-- 3. exercices : correction_texte, correction_fichier_url, quiz_data
ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS correction_texte TEXT;
ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS correction_fichier_url TEXT;
ALTER TABLE public.exercices
  ADD COLUMN IF NOT EXISTS quiz_data JSONB;

-- 4. cours_commentaires : parent_id & video_timestamp_seconds
ALTER TABLE public.cours_commentaires
  ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES public.cours_commentaires(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_cours_commentaires_parent_id
  ON public.cours_commentaires (parent_id)
  WHERE parent_id IS NOT NULL;

ALTER TABLE public.cours_commentaires
  ADD COLUMN IF NOT EXISTS video_timestamp_seconds INTEGER;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cours_commentaires_video_timestamp_non_negative'
  ) THEN
    ALTER TABLE public.cours_commentaires
      ADD CONSTRAINT cours_commentaires_video_timestamp_non_negative
      CHECK (video_timestamp_seconds IS NULL OR video_timestamp_seconds >= 0);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_cours_commentaires_cours_timestamp
  ON public.cours_commentaires (cours_id, video_timestamp_seconds)
  WHERE video_timestamp_seconds IS NOT NULL;

-- 5. cours_commentaires_likes
CREATE TABLE IF NOT EXISTS public.cours_commentaires_likes (
  commentaire_id UUID NOT NULL REFERENCES public.cours_commentaires(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (commentaire_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_cours_commentaires_likes_user_id
  ON public.cours_commentaires_likes (user_id);

-- 6. forum_discussions : espace
ALTER TABLE public.forum_discussions
  ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'scolaire';

-- 7. religion_commentaires & religion_commentaires_likes
CREATE TABLE IF NOT EXISTS public.religion_commentaires (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contenu_id UUID NOT NULL REFERENCES public.religion_documents(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.religion_commentaires(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contenu TEXT,
  audio_url TEXT,
  audio_duration INTEGER,
  video_timestamp_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_religion_commentaires_contenu_id
  ON public.religion_commentaires (contenu_id);
CREATE INDEX IF NOT EXISTS idx_religion_commentaires_parent_id
  ON public.religion_commentaires (parent_id)
  WHERE parent_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.religion_commentaires_likes (
  commentaire_id UUID NOT NULL REFERENCES public.religion_commentaires(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (commentaire_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_religion_commentaires_likes_user_id
  ON public.religion_commentaires_likes (user_id);

-- 8. free_video_unlocks
CREATE TABLE IF NOT EXISTS public.free_video_unlocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  cours_id UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS free_video_unlocks_eleve_matiere_uidx
  ON public.free_video_unlocks (eleve_id, matiere_id);

-- 9. Droits pour l'utilisateur applicatif teranga sur les nouvelles tables
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO teranga;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO teranga;
