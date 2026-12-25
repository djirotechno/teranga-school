-- ============================================================================
-- Téranga S'cool — Migration idempotente : Likes sur les vidéos de cours
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cours_likes (
  cours_id UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cours_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_cours_likes_user_id
  ON public.cours_likes (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cours_likes TO teranga;
