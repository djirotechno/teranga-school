-- ============================================================================
-- Téranga S'cool — Migration idempotente : Horodatage vidéo sur les commentaires
-- ============================================================================
ALTER TABLE public.cours_commentaires
  ADD COLUMN IF NOT EXISTS video_timestamp_seconds INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'cours_commentaires_video_timestamp_non_negative'
  ) THEN
    ALTER TABLE public.cours_commentaires
      ADD CONSTRAINT cours_commentaires_video_timestamp_non_negative
      CHECK (video_timestamp_seconds IS NULL OR video_timestamp_seconds >= 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cours_commentaires_cours_timestamp
  ON public.cours_commentaires (cours_id, video_timestamp_seconds)
  WHERE video_timestamp_seconds IS NOT NULL;
