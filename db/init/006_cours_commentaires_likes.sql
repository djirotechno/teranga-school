-- ============================================================================
-- Téranga S'cool — Migration idempotente : Votes « Utile » sur les commentaires
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cours_commentaires_likes (
  commentaire_id UUID NOT NULL REFERENCES public.cours_commentaires(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (commentaire_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_cours_commentaires_likes_user_id
  ON public.cours_commentaires_likes (user_id);
