-- ============================================================================
-- Téranga S'cool — Migration idempotente : Centre de Notifications In-App
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE public.notification_type AS ENUM (
    'message',
    'forum_reply',
    'exercice_corrige',
    'nouvelle_matiere',
    'system'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       public.notification_type NOT NULL DEFAULT 'system',
  title      TEXT NOT NULL,
  body       TEXT,
  link_url   TEXT,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_date
  ON public.notifications (user_id, is_read, created_at DESC);
