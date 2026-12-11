-- ============================================================================
-- Téranga S'cool — Schéma PostgreSQL 16 Autonome (Hors Supabase)
-- Inclut les tables Better Auth (user, session, account, verification)
-- et les 17 tables métier Téranga S'cool, index et triggers.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- ----------------------------------------------------------------------------
-- 2. Types ENUM (idempotents)
-- ----------------------------------------------------------------------------
DO $$ BEGIN CREATE TYPE public.user_role AS ENUM ('eleve', 'enseignant', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.account_status AS ENUM ('actif', 'en_attente', 'suspendu'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.niveau_scolaire AS ENUM ('Terminale', 'Première', 'Seconde', 'Troisième', 'Autre'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.serie_scolaire AS ENUM ('L', 'L1', 'L2', 'S', 'S1', 'S2', 'G', 'Autre'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.matiere_status AS ENUM ('disponible', 'bientot_disponible'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.cours_type AS ENUM ('video', 'document'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.publication_status AS ENUM ('brouillon', 'publie', 'archive'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.document_category AS ENUM ('pdf', 'fiche', 'fascicule', 'annales'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.exercice_type AS ENUM ('qcm', 'dissertation', 'entrainement', 'devoir'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.exercice_difficulty AS ENUM ('facile', 'moyen', 'difficile'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.soumission_status AS ENUM ('a_faire', 'envoye', 'corrige'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.abonnement_status AS ENUM ('actif', 'en_attente', 'a_renouveler', 'expire'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.paiement_methode AS ENUM ('wave', 'orange_money', 'manuel'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.signalement_target_type AS ENUM ('forum_discussion', 'forum_reponse', 'bibliotheque', 'commentaire'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.signalement_status AS ENUM ('en_attente', 'traite', 'rejete'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 3. Tables Better Auth (Authentification souveraine)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public."user" (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  email_verified  BOOLEAN NOT NULL DEFAULT false,
  image           TEXT,
  role            public.user_role NOT NULL DEFAULT 'eleve',
  phone           TEXT UNIQUE,
  niveau          public.niveau_scolaire DEFAULT 'Terminale',
  serie           public.serie_scolaire DEFAULT 'L',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.session (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expires_at  TIMESTAMPTZ NOT NULL,
  token       TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address  TEXT,
  user_agent  TEXT,
  user_id     UUID NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.account (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id                TEXT NOT NULL,
  provider_id               TEXT NOT NULL,
  user_id                   UUID NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  access_token              TEXT,
  refresh_token             TEXT,
  id_token                  TEXT,
  access_token_expires_at   TIMESTAMPTZ,
  refresh_token_expires_at  TIMESTAMPTZ,
  scope                     TEXT,
  password                  TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.verification (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier  TEXT NOT NULL,
  value       TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_session_user_id ON public.session (user_id);
CREATE INDEX IF NOT EXISTS idx_account_user_id ON public.account (user_id);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON public.verification (identifier);

-- ----------------------------------------------------------------------------
-- 4. Domaine A : Profils & Préférences (lié 1:1 à public."user")
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id             UUID PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  role           public.user_role NOT NULL DEFAULT 'eleve',
  full_name      TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email          TEXT UNIQUE,
  phone          TEXT UNIQUE,
  ville          TEXT,
  etablissement  TEXT,
  niveau         public.niveau_scolaire DEFAULT 'Terminale',
  serie          public.serie_scolaire DEFAULT 'L',
  avatar_url     TEXT,
  statut         public.account_status NOT NULL DEFAULT 'actif',
  preferences    JSONB NOT NULL DEFAULT '{
    "wolof_support": false,
    "notif_forum": true,
    "notif_cours": true,
    "notif_rappels": true
  }'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT profiles_contact_required CHECK (email IS NOT NULL OR phone IS NOT NULL),
  CONSTRAINT profiles_preferences_is_object CHECK (jsonb_typeof(preferences) = 'object')
);

-- ----------------------------------------------------------------------------
-- 5. Domaine B : Catalogue Pédagogique & Progression
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.matieres (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom             TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT NOT NULL DEFAULT '',
  niveau_cible    TEXT NOT NULL DEFAULT 'Terminale L & S',
  couleur_bg      TEXT NOT NULL DEFAULT '#FBECE2',
  couleur_text    TEXT NOT NULL DEFAULT '#C85A2B',
  couleur_border  TEXT NOT NULL DEFAULT '#F4DACB',
  statut          public.matiere_status NOT NULL DEFAULT 'bientot_disponible',
  ordre           SMALLINT NOT NULL DEFAULT 0 CHECK (ordre >= 0),
  search_vector   TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('french', coalesce(nom, '')), 'A') ||
    setweight(to_tsvector('french', coalesce(description, '')), 'B')
  ) STORED,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enseignant_matieres (
  enseignant_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id     UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (enseignant_id, matiere_id)
);

CREATE TABLE IF NOT EXISTS public.matiere_notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id   UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  notified_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (eleve_id, matiere_id)
);

CREATE TABLE IF NOT EXISTS public.chapitres (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matiere_id  UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
  numero      TEXT NOT NULL DEFAULT 'Chapitre 01',
  titre       TEXT NOT NULL,
  slug        TEXT NOT NULL,
  objectif    TEXT NOT NULL DEFAULT '',
  niveau      public.niveau_scolaire NOT NULL DEFAULT 'Terminale',
  serie       public.serie_scolaire,
  ordre       SMALLINT NOT NULL DEFAULT 1 CHECK (ordre >= 1),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (matiere_id, slug)
);

CREATE TABLE IF NOT EXISTS public.cours (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapitre_id     UUID NOT NULL REFERENCES public.chapitres(id) ON DELETE CASCADE,
  enseignant_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  titre           TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  type            public.cours_type NOT NULL DEFAULT 'video',
  media_url       TEXT,
  thumbnail_url   TEXT,
  duree_secondes  INTEGER NOT NULL DEFAULT 0 CHECK (duree_secondes >= 0),
  vues_count      INTEGER NOT NULL DEFAULT 0 CHECK (vues_count >= 0),
  ordre           SMALLINT NOT NULL DEFAULT 1 CHECK (ordre >= 1),
  statut          public.publication_status NOT NULL DEFAULT 'publie',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bibliotheque_documents (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matiere_id             UUID NOT NULL REFERENCES public.matieres(id) ON DELETE RESTRICT,
  chapitre_id            UUID REFERENCES public.chapitres(id) ON DELETE SET NULL,
  enseignant_id          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  titre                  TEXT NOT NULL,
  slug                   TEXT NOT NULL UNIQUE,
  description            TEXT NOT NULL DEFAULT '',
  categorie              public.document_category NOT NULL DEFAULT 'pdf',
  fichier_url            TEXT NOT NULL,
  taille_octets          BIGINT NOT NULL DEFAULT 0 CHECK (taille_octets >= 0),
  nombre_pages           INTEGER CHECK (nombre_pages IS NULL OR nombre_pages > 0),
  telechargements_count  INTEGER NOT NULL DEFAULT 0 CHECK (telechargements_count >= 0),
  statut                 public.publication_status NOT NULL DEFAULT 'publie',
  search_vector          TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('french', coalesce(titre, '')), 'A') ||
    setweight(to_tsvector('french', coalesce(description, '')), 'B')
  ) STORED,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.progression_cours (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id                    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  cours_id                    UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  pourcentage                 SMALLINT NOT NULL DEFAULT 0 CHECK (pourcentage BETWEEN 0 AND 100),
  derniere_position_secondes  INTEGER NOT NULL DEFAULT 0 CHECK (derniere_position_secondes >= 0),
  temps_passe_secondes        INTEGER NOT NULL DEFAULT 0 CHECK (temps_passe_secondes >= 0),
  is_completed                BOOLEAN GENERATED ALWAYS AS (pourcentage >= 100) STORED,
  last_accessed_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (eleve_id, cours_id)
);

-- ----------------------------------------------------------------------------
-- 6. Domaine C : Exercices & Suivi Pédagogique
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exercices (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matiere_id         UUID NOT NULL REFERENCES public.matieres(id) ON DELETE RESTRICT,
  chapitre_id        UUID REFERENCES public.chapitres(id) ON DELETE SET NULL,
  enseignant_id      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  titre              TEXT NOT NULL,
  consignes          TEXT NOT NULL,
  type               public.exercice_type NOT NULL DEFAULT 'entrainement',
  difficulte         public.exercice_difficulty NOT NULL DEFAULT 'moyen',
  fichier_joint_url  TEXT,
  date_limite        TIMESTAMPTZ,
  statut             public.publication_status NOT NULL DEFAULT 'publie',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.soumissions_exercices (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exercice_id              UUID NOT NULL REFERENCES public.exercices(id) ON DELETE CASCADE,
  eleve_id                 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  corrige_par              UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  fichier_rendu_url        TEXT,
  commentaire_eleve        TEXT,
  statut                   public.soumission_status NOT NULL DEFAULT 'a_faire',
  note                     NUMERIC(4,2) CHECK (note IS NULL OR (note >= 0 AND note <= 20)),
  feedback_texte           TEXT,
  feedback_audio_url       TEXT,
  feedback_audio_duration  INTEGER CHECK (feedback_audio_duration IS NULL OR feedback_audio_duration > 0),
  soumis_at                TIMESTAMPTZ,
  corrige_at               TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (exercice_id, eleve_id),
  CONSTRAINT soumission_corrige_requires_timestamp CHECK (
    statut <> 'corrige' OR corrige_at IS NOT NULL
  )
);

-- ----------------------------------------------------------------------------
-- 7. Domaine D : Communication & Audio-First
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cours_commentaires (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cours_id        UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contenu         TEXT,
  audio_url       TEXT,
  audio_duration  INTEGER CHECK (audio_duration IS NULL OR audio_duration > 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cours_commentaire_content_or_audio CHECK (
    NULLIF(trim(coalesce(contenu, '')), '') IS NOT NULL OR audio_url IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS public.forum_discussions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matiere_id      UUID REFERENCES public.matieres(id) ON DELETE SET NULL,
  chapitre_id     UUID REFERENCES public.chapitres(id) ON DELETE SET NULL,
  author_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  titre           TEXT NOT NULL CHECK (char_length(trim(titre)) >= 5),
  contenu         TEXT,
  audio_url       TEXT,
  audio_duration  INTEGER CHECK (audio_duration IS NULL OR audio_duration > 0),
  is_resolved     BOOLEAN NOT NULL DEFAULT false,
  reponses_count  INTEGER NOT NULL DEFAULT 0 CHECK (reponses_count >= 0),
  search_vector   TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('french', coalesce(titre, '')), 'A') ||
    setweight(to_tsvector('french', coalesce(contenu, '')), 'B')
  ) STORED,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT forum_discussion_content_or_audio CHECK (
    NULLIF(trim(coalesce(contenu, '')), '') IS NOT NULL OR audio_url IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS public.forum_reponses (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id     UUID NOT NULL REFERENCES public.forum_discussions(id) ON DELETE CASCADE,
  author_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contenu           TEXT,
  audio_url         TEXT,
  audio_duration    INTEGER CHECK (audio_duration IS NULL OR audio_duration > 0),
  is_validated      BOOLEAN NOT NULL DEFAULT false,
  is_teacher_reply  BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT forum_reponse_content_or_audio CHECK (
    NULLIF(trim(coalesce(contenu, '')), '') IS NOT NULL OR audio_url IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enseignant_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  matiere_id       UUID REFERENCES public.matieres(id) ON DELETE SET NULL,
  last_message_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (eleve_id, enseignant_id),
  CONSTRAINT conversations_distinct_users CHECK (eleve_id <> enseignant_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id        UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id              UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contenu                TEXT,
  audio_url              TEXT,
  audio_duration         INTEGER CHECK (audio_duration IS NULL OR audio_duration > 0),
  attachment_url         TEXT,
  attachment_name        TEXT,
  attachment_size_bytes  BIGINT CHECK (attachment_size_bytes IS NULL OR attachment_size_bytes >= 0),
  is_read                BOOLEAN NOT NULL DEFAULT false,
  read_at                TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT message_has_payload CHECK (
    NULLIF(trim(coalesce(contenu, '')), '') IS NOT NULL
    OR audio_url IS NOT NULL
    OR attachment_url IS NOT NULL
  )
);

-- ----------------------------------------------------------------------------
-- 8. Domaine E : Abonnements (PayTech) & Modération
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.abonnements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id          UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_nom          TEXT NOT NULL DEFAULT 'Pack Terminale Complet',
  statut            public.abonnement_status NOT NULL DEFAULT 'en_attente',
  date_debut        TIMESTAMPTZ,
  date_fin          TIMESTAMPTZ,
  montant_xof       INTEGER NOT NULL CHECK (montant_xof >= 0),
  methode_paiement  public.paiement_methode NOT NULL,
  paytech_ref       TEXT UNIQUE,
  paytech_token     TEXT,
  validated_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  validated_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT abonnement_dates_coherentes CHECK (
    date_debut IS NULL OR date_fin IS NULL OR date_fin >= date_debut
  )
);

CREATE TABLE IF NOT EXISTS public.signalements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type       public.signalement_target_type NOT NULL,
  target_id         UUID NOT NULL,
  reporter_id       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  motif             TEXT NOT NULL CHECK (char_length(trim(motif)) >= 3),
  extrait           TEXT,
  statut            public.signalement_status NOT NULL DEFAULT 'en_attente',
  treated_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  treated_at        TIMESTAMPTZ,
  notes_moderation  TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. Triggers métier (updated_at, sync profil, forum, messagerie + NOTIFY SSE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user', 'session', 'account', 'verification',
    'profiles', 'matieres', 'chapitres', 'cours', 'bibliotheque_documents',
    'progression_cours', 'exercices', 'soumissions_exercices', 'cours_commentaires',
    'forum_discussions', 'forum_reponses', 'conversations', 'abonnements', 'signalements'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I;', 'trg_' || tbl || '_updated_at', tbl);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      'trg_' || tbl || '_updated_at', tbl
    );
  END LOOP;
END $$;

-- Création automatique du profil lors d'une inscription Better Auth
CREATE OR REPLACE FUNCTION public.handle_new_better_auth_user()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.profiles (
    id, role, full_name, email, phone, niveau, serie, avatar_url, statut
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.role, 'eleve'::public.user_role),
    COALESCE(NULLIF(trim(NEW.name), ''), 'Utilisateur Téranga'),
    CASE
      WHEN NEW.email LIKE '%@phone.terangascool.sn' THEN NULL
      ELSE NEW.email
    END,
    NEW.phone,
    COALESCE(NEW.niveau, 'Terminale'::public.niveau_scolaire),
    COALESCE(NEW.serie, 'L'::public.serie_scolaire),
    NEW.image,
    'actif'::public.account_status
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_create_profile ON public."user";
CREATE TRIGGER trg_user_create_profile
  AFTER INSERT ON public."user"
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_better_auth_user();

-- Synchronisation du compteur de réponses forum + flag enseignant
CREATE OR REPLACE FUNCTION public.handle_forum_reponse_insert()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_author_role public.user_role;
BEGIN
  SELECT role INTO v_author_role FROM public.profiles WHERE id = NEW.author_id;
  NEW.is_teacher_reply := (v_author_role IN ('enseignant'::public.user_role, 'admin'::public.user_role));
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_forum_reponses_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.forum_discussions SET reponses_count = reponses_count + 1 WHERE id = NEW.discussion_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.forum_discussions SET reponses_count = GREATEST(reponses_count - 1, 0) WHERE id = OLD.discussion_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_forum_reponses_before_insert ON public.forum_reponses;
CREATE TRIGGER trg_forum_reponses_before_insert
  BEFORE INSERT ON public.forum_reponses
  FOR EACH ROW EXECUTE FUNCTION public.handle_forum_reponse_insert();

DROP TRIGGER IF EXISTS trg_forum_reponses_sync_count ON public.forum_reponses;
CREATE TRIGGER trg_forum_reponses_sync_count
  AFTER INSERT OR DELETE ON public.forum_reponses
  FOR EACH ROW EXECUTE FUNCTION public.sync_forum_reponses_count();

-- Mise à jour last_message_at + notification temps réel PostgreSQL LISTEN/NOTIFY pour SSE
CREATE OR REPLACE FUNCTION public.handle_new_message()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  PERFORM pg_notify(
    'new_message',
    json_build_object(
      'id', NEW.id,
      'conversation_id', NEW.conversation_id,
      'sender_id', NEW.sender_id,
      'created_at', NEW.created_at
    )::text
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_after_insert ON public.messages;
CREATE TRIGGER trg_messages_after_insert
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_message();

-- ----------------------------------------------------------------------------
-- 10. Index de performance, FTS et clés étrangères
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role_statut ON public.profiles (role, statut);
CREATE INDEX IF NOT EXISTS idx_profiles_niveau_serie ON public.profiles (niveau, serie);
CREATE INDEX IF NOT EXISTS idx_matieres_statut_ordre ON public.matieres (statut, ordre);
CREATE INDEX IF NOT EXISTS idx_matieres_search ON public.matieres USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_matieres_nom_trgm ON public.matieres USING GIN (nom gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_enseignant_matieres_matiere ON public.enseignant_matieres (matiere_id);
CREATE INDEX IF NOT EXISTS idx_matiere_notifications_matiere ON public.matiere_notifications (matiere_id);
CREATE INDEX IF NOT EXISTS idx_chapitres_matiere_ordre ON public.chapitres (matiere_id, ordre);
CREATE INDEX IF NOT EXISTS idx_cours_chapitre_ordre ON public.cours (chapitre_id, ordre);
CREATE INDEX IF NOT EXISTS idx_cours_enseignant ON public.cours (enseignant_id);
CREATE INDEX IF NOT EXISTS idx_cours_statut ON public.cours (statut);
CREATE INDEX IF NOT EXISTS idx_biblio_matiere_statut ON public.bibliotheque_documents (matiere_id, statut);
CREATE INDEX IF NOT EXISTS idx_biblio_chapitre ON public.bibliotheque_documents (chapitre_id);
CREATE INDEX IF NOT EXISTS idx_biblio_enseignant ON public.bibliotheque_documents (enseignant_id);
CREATE INDEX IF NOT EXISTS idx_biblio_search ON public.bibliotheque_documents USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_biblio_titre_trgm ON public.bibliotheque_documents USING GIN (titre gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_progression_eleve_recent ON public.progression_cours (eleve_id, last_accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_progression_cours ON public.progression_cours (cours_id);
CREATE INDEX IF NOT EXISTS idx_exercices_matiere_chapitre ON public.exercices (matiere_id, chapitre_id);
CREATE INDEX IF NOT EXISTS idx_exercices_enseignant ON public.exercices (enseignant_id);
CREATE INDEX IF NOT EXISTS idx_soumissions_eleve_statut ON public.soumissions_exercices (eleve_id, statut);
CREATE INDEX IF NOT EXISTS idx_soumissions_exercice_statut ON public.soumissions_exercices (exercice_id, statut);
CREATE INDEX IF NOT EXISTS idx_soumissions_corrige_par ON public.soumissions_exercices (corrige_par);
CREATE INDEX IF NOT EXISTS idx_cours_commentaires_cours_date ON public.cours_commentaires (cours_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cours_commentaires_author ON public.cours_commentaires (author_id);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_matiere_date ON public.forum_discussions (matiere_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_chapitre ON public.forum_discussions (chapitre_id);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_resolved ON public.forum_discussions (is_resolved, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_author ON public.forum_discussions (author_id);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_search ON public.forum_discussions USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_forum_discussions_titre_trgm ON public.forum_discussions USING GIN (titre gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_forum_reponses_discussion_date ON public.forum_reponses (discussion_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_forum_reponses_author ON public.forum_reponses (author_id);
CREATE INDEX IF NOT EXISTS idx_conversations_eleve_recent ON public.conversations (eleve_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_enseignant_recent ON public.conversations (enseignant_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_matiere ON public.conversations (matiere_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_date ON public.messages (conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON public.messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON public.messages (conversation_id, is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_abonnements_eleve_statut ON public.abonnements (eleve_id, statut);
CREATE INDEX IF NOT EXISTS idx_abonnements_statut_fin ON public.abonnements (statut, date_fin);
CREATE INDEX IF NOT EXISTS idx_abonnements_validated_by ON public.abonnements (validated_by);
CREATE INDEX IF NOT EXISTS idx_signalements_statut_date ON public.signalements (statut, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signalements_target ON public.signalements (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_signalements_reporter ON public.signalements (reporter_id);
CREATE INDEX IF NOT EXISTS idx_signalements_treated_by ON public.signalements (treated_by);
