# Téranga S'cool — Documentation Projet & Guide IA (`GEMINI.md`)

> Ce document résume l'objectif, les fonctionnalités, l'architecture, la stack technique, les choix de design et les conventions de développement de **Téranga S'cool**, afin de permettre à tout développeur ou futur modèle IA de reprendre le projet immédiatement et de manière cohérente.

---

## 1. Ce que l'application fait

**Téranga S'cool** est une plateforme éducative (e-learning) conçue pour les élèves du secondaire au **Sénégal et en Afrique de l'Ouest** (avec un focus initial sur la classe de **Terminale**, notamment les séries **L** et **S**).

Slogan : *« Bien plus que des cours. Un espace pour comprendre, échanger et réussir. »*

L'application réunit **3 espaces utilisateurs distincts** (plus un parcours d'authentification complet) :
- **Espace Élève** : suivre des cours vidéo structurés par matière et chapitre, consulter et télécharger des fascicules/fiches PDF, poser des questions (texte et **notes vocales**) sur le forum, échanger en direct avec ses enseignants, rendre ses exercices et suivre sa progression.
- **Espace Enseignant** : consulter un tableau de bord des tâches prioritaires, publier/modifier/supprimer des cours (vidéos ou documents PDF), répondre aux questions du forum et aux messages privés, suivre les élèves et corriger/noter (`/20`) leurs devoirs.
- **Espace Administrateur** : superviser les indicateurs clés de la plateforme, gérer les comptes utilisateurs (rôles/statuts), vérifier et valider les abonnements/accès (Wave / Orange Money), et modérer les contenus signalés.

> **État actuel du projet (100 % Fullstack — VPS Autonome, sans Supabase) :**
> - L'application est **100 % autonome** sur la stack VPS : **Next.js 15 App Router** + **Better Auth** + **Drizzle ORM** + **PostgreSQL 16** + **Nodemailer SMTP** + **SSE temps réel** + **Docker / Caddy / RustFS (S3)**.
> - **Supabase a été totalement retiré** (`@supabase/ssr`, `@supabase/supabase-js`, `src/lib/supabase/`, `src/app/auth/callback/`, `src/types/database.ts`). Le dossier `supabase/` est conservé uniquement à titre d'archive historique des migrations initiales.
> - **Sécurité API** : le navigateur ne parle jamais directement à PostgreSQL. Toutes les opérations passent par les **42 Route Handlers sécurisés** (`src/app/api/*`) avec `requireApiAuth(...)`, contrôle strict des rôles/propriétés et validation **Zod v4**.

---

## 2. Fonctionnalités implémentées

### 🔐 Authentification & RBAC (`(auth)`, `/admin/connexion`, `src/middleware.ts`, `/api/auth`, `/api/me`)
- **Authentification réelle (Better Auth + Drizzle)** :
  - **Connexion (`/connexion`)**, **Inscription (`/inscription`)** (normalisation téléphone `+221`), **Mot de passe oublié (`/mot-de-passe-oublie`)** et **Réinitialisation (`/reinitialiser-mot-de-passe`)** branchés sur `src/lib/auth-client.ts` et `src/app/api/auth/[...all]/route.ts`.
  - **Portail Administrateur dédié (`/admin/connexion`)** : séparation stricte des portails (`/connexion` refuse les admins, `/admin/connexion` refuse élèves et enseignants).
  - Envoi d'e-mails transactionnels via **Nodemailer** (`src/lib/email.ts`).
  - **Protection des routes (`src/middleware.ts`)** : valide le cookie de session via `/api/me`, bloque les comptes `suspendu`, redirige les utilisateurs connectés vers leur accueil par rôle (`/accueil`, `/enseignant`, `/admin`) et isole strictement les 3 espaces.
  - **Profil connecté temps réel (`src/hooks/useCurrentProfile.ts`)** : hydrate automatiquement `TopBar` (avec recherche globale `/api/search` et centre de notifications `/api/notifications`), `ProfileDropdown` (déconnexion réelle) et les 3 sidebars (`SidebarEleve`, `SidebarEnseignant`, `SidebarAdmin`).

### 🎓 Espace Élève (`(eleve)`)
- **Tableau de bord (`/accueil`)** : **fullstack** — salutation personnalisée, matières principales + *« Voir tout / Voir moins »*, carte *« Reprendre mon cours »* branchée sur `/api/progression`, raccourcis vers *Bibliothèque*, *Forum*, *Messages* et *Mon suivi*.
- **Catalogue & Lecteur (`/matieres`, `/matieres/[matiere]`, `/matieres/[matiere]/[chapitre]`, `/matieres/[matiere]/[chapitre]/cours/[videoId]`)** : **100 % fullstack** (`/api/matieres`, `/api/matieres/[id]`, `/api/matieres/[id]/chapitres/[chapitreSlug]`, `/api/matieres/[id]/notify`), filtrage de visibilité des cours programmés (`published_at`), lecteur `VideoPlayer` avec suivi automatique (`src/hooks/useCourseProgress.ts` -> `/api/progression`), lecteur PDF en lecture seule et 4 onglets (*Cours*, *Exercices*, *Ressources*, *Discussions* via `/api/cours/[id]/commentaires`).
- **Bibliothèque (`/bibliotheque` et `/bibliotheque/[documentId]`)** : **fullstack** (`/api/bibliotheque`, `/api/bibliotheque/[id]`, `/api/bibliotheque/[id]/download`), recherche, filtres par matière, visionneuse `PdfViewer` et compteur de téléchargements.
- **Forum d'entraide (`/forum`, `/forum/nouveau`, `/forum/[discussionId]`)** : **fullstack** (`/api/forum`, `/api/forum/[id]`, `/api/forum/[id]/reponses`, `/api/forum/[id]/reponses/[reponseId]`) — chargement des discussions/réponses, création de question (texte + **notes vocales réelles** via `useAudioRecorder.ts`), ajout de réponse et bascule du statut *« Résolue »*.
- **Messagerie directe (`/messages` et `/messages/[conversationId]`)** : **fullstack temps réel (SSE)** (`/api/messages`, `/api/messages/[conversationId]`, `/api/messages/stream`) — messagerie audio-first unifiée avec pièces jointes, démarrage d'une conversation avec un enseignant vérifié, marquage lu et réception temps réel via `EventSource`.
- **Mon suivi (`/mon-suivi` et `/mon-suivi/exercices`)** : **fullstack** (`/api/exercices`, `/api/exercices/[id]/soumissions`, `/api/uploads`) — exercices filtrables (*Tous*, *À faire*, *Envoyés*, *Corrigés*), dépôt de copie sécurisé (`devoirs-eleves`) + commentaire, consultation des notes `/20` et retours enseignants, statistiques et progression par matière calculées en direct.
- **Mon compte (`/compte`, `/compte/parametres`, `/compte/abonnement`)** : **fullstack** (`/api/compte`, `/api/compte/password`, `/api/abonnements`, `/api/uploads`) — édition du profil (`full_name`, téléphone `+221`, ville, établissement, niveau, série), upload d'avatar, préférences JSONB (**support Wolof**, notifications), changement de mot de passe (avec vérification du mot de passe actuel), tarif 1 500 FCFA, statut d'abonnement réel et demande d'activation (Wave / Orange Money).

### 👨‍🏫 Espace Enseignant (`(enseignant)`)
- **Tableau de bord (`/enseignant`)** : **fullstack** (`/api/enseignant/dashboard`) — KPIs temps réel (*Questions à traiter*, *Exercices à corriger*, *Cours publiés*), tâches prioritaires dynamiques et traitement direct depuis la modale (**notation `/20` + feedback**, réponse forum ou message privé).
- **Mes cours (`/enseignant/cours` et `/enseignant/cours/publier`)** : **CRUD complet** (`/api/cours`, `/api/cours/[id]`, `/api/uploads/presign`, `/api/uploads`) — upload S3 présigné (`cours-videos` ou `bibliotheque-pdf`) + streaming Range, programmation de publication (`published_at`), édition (`titre`, `description`, durée, statut `publie`/`brouillon`/`archive`) et suppression (contrôle propriétaire/admin).
- **Mes exercices (`/enseignant/exercices`)** : **CRUD complet + correction** (`/api/exercices`, `/api/exercices/[id]/soumissions`) — onglets *Mes exercices*, *À corriger*, *Corrigés*, création/édition/suppression d'exercices (QCM, dissertation, entraînement, devoir) et notation `/20` + feedback.
- **Suivi des élèves (`/enseignant/eleves` et `/enseignant/eleves/[eleveId]`)** : **fullstack** (`/api/enseignant/eleves`, `/api/enseignant/eleves/[eleveId]`) — liste filtrable + fiche détaillée complète (moyenne, progression moyenne, temps passé, historique des soumissions et copies, progressions par cours).
- **Forum enseignant (`/enseignant/forum`)** : **fullstack** — filtrage (*Toutes* / *À traiter en priorité*), réponse pédagogique validée et marquage *« Résolue »*.
- **Messagerie enseignant (`/enseignant/messages`)** : **fullstack temps réel (SSE)** — premier message enseignant, pièces jointes, notes vocales, marquage lu et réception en direct.

### 🛡️ Espace Administrateur (`(admin)`)
- **Tableau de bord (`/admin`)** : **fullstack** (`/api/admin/dashboard`) — KPIs globaux en direct (*Élèves inscrits*, *Enseignants*, *Accès actifs*, *Signalements en attente*).
- **Gestion des utilisateurs (`/admin/utilisateurs`)** : **fullstack** (`/api/admin/utilisateurs`, `/api/admin/utilisateurs/[id]`) — recherche, filtrage par rôle, création d'utilisateur (générateur de mot de passe sécurisé + affectation de matières pour enseignants), modification (`full_name`, `role`, `statut`, `niveau`) et suppression (protection contre l'auto-suppression).
- **Gestion des contenus & Catalogue (`/admin/contenus`)** : **fullstack** (`/api/admin/contenus`, `/api/admin/matieres`, `/api/admin/chapitres`) — supervision et modération des cours, documents et exercices (statuts, suppression) + gestion des matières et chapitres.
- **Gestion des abonnements (`/admin/abonnements`)** : **fullstack** (`/api/admin/abonnements`) — compteurs réels, consultation de détail et validation/prolongation manuelle d'accès d'un an.
- **Modération (`/admin/moderation`)** : **fullstack** (`/api/admin/moderation`, `/api/admin/moderation/[id]`) — liste des signalements, consultation d'extrait, règles de modération et consignation des décisions (`traite` / `rejete`).

### 🌐 Transversal, PWA & Qualité
- **Recherche globale FTS (`/api/search`)** & **Notifications temps réel (`/api/notifications`)** dans la `TopBar`.
- **Manifeste PWA** (`public/manifest.json`) et **CI/CD VPS** (`.github/workflows/deploy-vps.yml`).
- **Tests automatisés (`Vitest`)** : `npm test` couvre le middleware RBAC, `requireApiAuth`, la sécurité stockage, `/api/uploads/presign` et les formatters ; manifestes de recette manuelle dans `docs/tests/`.

### 🚧 Chantiers restants (Post-MVP)
- **Paiement automatisé PayTech** (initiation de paiement + webhook IPN Wave / Orange Money — la validation manuelle par l'admin est déjà opérationnelle).
- **Extension des tests automatisés** : ajout de tests E2E navigateur (Playwright) à partir des manifestes `docs/tests/`.

---

## 3. Structure des fichiers

```text
teranga-scool/
├── .env.example                    # Variables d'environnement (PostgreSQL 16, Better Auth, RustFS S3, SMTP, Caddy, PayTech)
├── Dockerfile                      # Build Docker production (Next.js standalone)
├── docker-compose.dev.yml          # Stack dev locale (PostgreSQL 16 + RustFS S3)
├── docker-compose.prod.yml         # Stack production VPS (App, PostgreSQL 16, RustFS S3, Caddy)
├── Caddyfile                       # Reverse proxy, HTTPS auto, SSE sans buffering & proxy RustFS
├── drizzle.config.ts               # Configuration Drizzle Kit
├── GEMINI.md                       # Ce fichier de documentation
├── next.config.ts                  # Configuration Next.js
├── package.json                    # Dépendances et scripts (dev, build, start, lint, test, storage:init, seed:*)
├── tailwind.config.ts              # Palette de couleurs custom `teranga.*`
├── tsconfig.json                   # TypeScript strict + alias `@/*` -> `./src/*`
├── vitest.config.ts                # Configuration des tests automatisés Vitest
├── .github/workflows/deploy-vps.yml # CI/CD déploiement automatique VPS
├── docs/tests/                     # Manifestes de recette manuelle (global, élève, enseignant, admin)
├── db/
│   └── init/
│       └── 001_standalone_schema.sql  # Schéma SQL initial + triggers PostgreSQL 16 autonome
├── scripts/
│   ├── init-rustfs-buckets.ts      # Initialisation idempotente des buckets RustFS S3
│   ├── seed-matieres.ts            # Seed des matières & chapitres
│   ├── seed-test-users.ts          # Seed idempotent des 3 comptes de test (élève, enseignant, admin)
│   └── vps-backup.sh               # Script de sauvegarde quotidienne PostgreSQL (+ rclone optionnel)
├── public/
│   ├── manifest.json               # Manifeste PWA
│   └── images/                     # Logos & miniatures
└── src/
    ├── __tests__/                  # Tests automatisés Vitest (RBAC, auth-guard, storage, presign, formatters)
    ├── middleware.ts               # Protection des routes & RBAC (Better Auth + /api/me)
    ├── db/
    │   ├── index.ts                # Pool PostgreSQL (`pg`) + instance Drizzle
    │   └── schema.ts               # Schéma Drizzle ORM (Better Auth + tables métier)
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx              # Layout racine (lang="fr", fond crème #F8F5EE)
    │   ├── page.tsx                # Redirige vers /connexion
    │   ├── not-found.tsx
    │   ├── admin/connexion/        # Portail de connexion dédié administrateur
    │   ├── (auth)/                 # connexion, inscription, mot-de-passe-oublie, reinitialiser-mot-de-passe
    │   ├── (eleve)/                # accueil, matieres, bibliotheque, forum, messages, mon-suivi, compte
    │   ├── (enseignant)/           # enseignant, cours, exercices, eleves, forum, messages
    │   ├── (admin)/                # admin, utilisateurs, abonnements, contenus, moderation
    │   └── api/
    │       ├── auth/[...all]/route.ts          # Handler Better Auth
    │       ├── me/route.ts                     # Session & profil courant (utilisé par le middleware)
    │       ├── health/route.ts                 # Healthcheck Docker / VPS
    │       ├── search/route.ts                 # Recherche globale FTS
    │       ├── notifications/route.ts          # Centre de notifications in-app
    │       ├── uploads/                        # POST upload, POST /presign (S3) + GET [...path] sécurisé
    │       ├── compte/                         # GET/PATCH profil & préférences + POST /password
    │       ├── abonnements/route.ts            # POST demande d'abonnement élève
    │       ├── matieres/                       # GET catalogue, /[id], /[id]/chapitres/[slug], POST /[id]/notify
    │       ├── bibliotheque/                   # GET documents, /[id] + POST /[id]/download
    │       ├── cours/                          # GET/POST + PATCH/DELETE /[id] + /[id]/commentaires
    │       ├── exercices/                      # GET/POST/PATCH/DELETE + POST/PATCH /[id]/soumissions
    │       ├── progression/route.ts            # GET/POST suivi vidéo
    │       ├── forum/                          # GET/POST + PATCH /[id] + /[id]/reponses(/[reponseId])
    │       ├── messages/                       # GET/POST + GET/POST/PATCH /[conversationId] + GET /stream (SSE)
    │       ├── enseignant/                     # GET /dashboard + GET /eleves + GET /eleves/[eleveId]
    │       └── admin/                          # GET /dashboard + CRUD /utilisateurs, /abonnements, /contenus, /matieres, /chapitres, /moderation
    ├── components/
    │   ├── layout/                 # TopBar, GlobalSearch, NotificationBell, ProfileDropdown, SidebarEleve/Enseignant/Admin
    │   ├── media/                  # VideoPlayer, PdfViewer, AudioPlayer, AudioRecorder
    │   ├── metier/                 # MatiereCard, ChapitreItem, CourseComments, ChatConversationView,
    │   │                           # AdminMatieresTab, NewQuestionModal, TopicDetailModal
    │   └── ui/                     # Avatar, Badge, Button, Card, Logo, ProgressBar, SearchBar
    ├── hooks/                      # useCurrentProfile.ts, useAudioRecorder.ts, useCourseProgress.ts
    ├── lib/
    │   ├── auth.ts                 # Configuration serveur Better Auth + Drizzle + Nodemailer
    │   ├── auth-client.ts          # Client React Better Auth
    │   ├── auth-guard.ts           # Helpers serveur `requireApiAuth` & contrôle RBAC
    │   ├── email.ts                # Envoi d'e-mails SMTP (Nodemailer)
    │   ├── realtime.ts             # Bus d'événements temps réel SSE pour la messagerie
    │   ├── storage.ts              # Client S3 RustFS (`@aws-sdk/client-s3`) + fallback disque local sécurisé
    │   ├── upload-client.ts        # Client d'upload présigné S3 + fallback local avec progression
    │   ├── constants/              # Données de référence
    │   ├── utils/                  # formatters.ts (dates relatives, durées audio, tags matières)
    │   └── validators/
    └── types/                      # user.ts, pedagogie.ts, communication.ts (types centralisés)
```

---

## 4. Technologies utilisées

### Stack installée (`package.json`)
- **Framework** : **Next.js `^15.1.0`** (App Router, Route Groups, dynamic routes).
- **UI Library** : **React `^19.0.0`** & **React DOM `^19.0.0`**.
- **Langage** : **TypeScript `^5.7.2`** (`strict: true`, alias `@/*`), **`tsx`** pour les scripts.
- **Styling & UI** : **Tailwind CSS `^3.4.16`**, **Lucide React `^0.468.0`**, **`clsx`**, **`tailwind-merge`**.
- **Validation** : **Zod `^4.6.7`**.
- **Authentification & Base de données (VPS Autonome)** :
  - **Better Auth `^1.7.29`** (sessions cookies sécurisées, email/mot de passe, changement & reset password).
  - **Drizzle ORM `^0.45.4`** + **Drizzle Kit `^0.31.11`** + **`pg` `^8.23.1`** (PostgreSQL 16).
  - **Nodemailer `^10.6.2`** (SMTP Brevo / Resend).
- **Temps réel** : **Server-Sent Events (SSE)** natif (`/api/messages/stream` + `src/lib/realtime.ts` + `flush_interval -1` dans Caddy).
- **Infrastructure & Déploiement** : **Docker / Docker Compose**, **Caddy** (reverse proxy + SSL auto), **RustFS** (`rustfs/rustfs:latest`, stockage objet compatible S3 Apache 2.0, remplaçant MinIO OSS archivé).
- **Tests** : **Vitest `^3.2.4`** (`npm test` / `npm run test:watch`).
- **Paiements locaux (préparés)** : Wave / Orange Money via **PayTech** (`PAYTECH_API_KEY`, `PAYTECH_API_SECRET`).

---

## 5. Décisions de design

### Identité visuelle & Palette de couleurs (`tailwind.config.ts`)
L'interface adopte une esthétique chaleureuse, académique et rassurante, éloignée du blanc froid standard :
- **Vert Téranga profond (Sidebar, branding, titres enseignants/admin)** :
  - `teranga.dark`: `#0F3833`
  - `teranga.darker`: `#0B2B27`
  - `teranga.cardDark`: `#184540`
- **Orange Terracotta (Actions principales, CTA, accents, progression)** :
  - `teranga.orange`: `#E75A24`
  - `teranga.orangeHover`: `#D04D1B`
- **Crème / Sable (Fonds de pages et surfaces secondaires)** :
  - Fond global : `#F8F5EE` / `teranga.cream` (`#F7F4EE`) / `teranga.creamLight` (`#FAF8F4`)
  - Champs / barres inactives : `teranga.creamInput` (`#ECE5D8`)
- **Textes** : `stone-900` / `#1F2937` (`teranga.charcoal`) et `stone-500` / `#6B7280` (`teranga.muted`).

### Code couleur sémantique par matière
- **Français** : Pêche / Terracotta (`#FBECE2` / `#C85A2B`)
- **Histoire-Géo** : Vert sauge (`#EBF4EE` / `#236B48`)
- **Philosophie** : Lavande (`#F0EDFA` / `#6644B8`)
- **Mathématiques** : Bleu clair (`#E6F0FA` / `#1D63B8`)
- **Sciences Physiques** : Ambre (`#FEF3E2` / `#B86B1D`)

### Ergonomie & UX
- **Architecture par Route Groups** : `(auth)`, `(eleve)`, `(enseignant)` et `(admin)` isolent proprement les layouts et sidebars de chaque rôle sans polluer les URLs.
- **Responsive Mobile-First** : sidebars rétractables avec backdrop flouté sur mobile (`lg:hidden`), grilles adaptatives et zones tactiles confortables.
- **Formes douces** : cartes très arrondies (`rounded-2xl`, `rounded-3xl`), ombres légères (`shadow-xs`, `shadow-[0_2px_10px_rgba(0,0,0,0.03)]`) et bordures subtiles `border-stone-200/70`.
- **Approche « Audio-First » (Notes vocales)** : l'enregistrement et la lecture de vocaux sont intégrés au cœur du Forum, des Messages et des Commentaires de cours, pour lever la barrière de l'écrit et coller aux usages des élèves sénégalais (incluant le support d'explications en Wolof dans les paramètres).
- **Feedback utilisateur immédiat** : notifications *toast* vert foncé (`#0F3833`) en bas à droite pour confirmer chaque action.

---

## 6. Instructions pour un futur modèle IA

Si tu reprends le développement de **Téranga S'cool**, respecte impérativement les directives suivantes :

1. **Respecte strictement le Design System** :
   - Utilise les couleurs de la marque (`#0F3833`, `#E75A24`, `#F8F5EE`, gamme `stone-*`) et les composants UI existants dans `src/components/ui/` avant d'en créer de nouveaux.
   - Conserve les coins arrondis (`rounded-xl`, `rounded-2xl`, `rounded-3xl`) et les animations subtiles.
2. **Langue et contexte culturel** :
   - Toute l'interface utilisateur, les libellés, les messages d'erreur et les données d'exemple doivent être en **français** naturel, cohérent avec le système éducatif sénégalais (Terminale L/S, Baccalauréat, noms locaux, opérateurs Wave/Orange Money, mention du Wolof).
3. **Architecture Next.js App Router & Sécurité API** :
   - Ne mélange pas les rôles : chaque espace possède son propre Route Group (`(auth)`, `(eleve)`, `(enseignant)`, `(admin)`) et sa propre sidebar.
   - **Sécurité côté serveur obligatoire** : tout nouvel endpoint dans `src/app/api/*` doit appeler `requireApiAuth(...)`, valider ses entrées avec **Zod**, et vérifier la propriété/le rôle avant toute lecture ou mutation Drizzle. Ne jamais réintroduire de client base de données côté navigateur.
   - Centralise les types partagés dans `src/types/{user,pedagogie,communication}.ts`.
4. **Chantiers prioritaires restants (Post-MVP)** :
   - Brancher l'initiation et les webhooks IPN de paiement **PayTech** (Wave / Orange Money).
   - Étendre la couverture de tests automatisés (tests d'intégration API supplémentaires et tests E2E Playwright basés sur `docs/tests/MANIFESTE_TESTS.md`).
5. **Sécurité & Hygiène** :
   - Ne jamais commiter ni exposer le contenu de `.env.local` ou `.env.production` ; documenter toute nouvelle variable dans `.env.example` (penser à définir un `BETTER_AUTH_SECRET` de 32+ caractères).
   - Éviter de lancer `npm run build` en même temps que `npm run dev` (conflit de cache `.next/` pouvant provoquer `TypeError: a[d] is not a function` ; supprimer `.next/` si cela arrive).
   - Vérifier que `npm test`, `npx tsc --noEmit` et `npm run build` passent sans erreur après chaque modification majeure.
