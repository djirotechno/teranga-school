-- ============================================================================
-- Téranga S'cool — Migration idempotente : Réponses en fil (threads) sur les commentaires
-- ============================================================================
ALTER TABLE public.cours_commentaires
  ADD COLUMN IF NOT EXISTS parent_id UUID
  REFERENCES public.cours_commentaires(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_cours_commentaires_parent_id
  ON public.cours_commentaires (parent_id)
  WHERE parent_id IS NOT NULL;
