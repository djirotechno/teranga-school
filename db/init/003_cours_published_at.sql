-- ============================================================================
-- Téranga S'cool — Migration idempotente : Programmation de publication (published_at)
-- ============================================================================
ALTER TABLE public.cours
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_cours_statut_published_at
  ON public.cours (statut, published_at);
