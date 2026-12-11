# Manifeste de Tests — Téranga S'cool (Vue Globale & Scénarios E2E)

Ce document est le point d'entrée de la recette fonctionnelle et technique de **Téranga S'cool**.  
Il recense les prérequis d'environnement, les comptes de test, la matrice de sécurité RBAC et les scénarios croisés multi-rôles, et renvoie vers les manifestes détaillés par parcours :

- **Parcours Élève** : [`docs/tests/MANIFESTE_ELEVE.md`](./MANIFESTE_ELEVE.md)
- **Parcours Enseignant** : [`docs/tests/MANIFESTE_ENSEIGNANT.md`](./MANIFESTE_ENSEIGNANT.md)
- **Parcours Administrateur** : [`docs/tests/MANIFESTE_ADMIN.md`](./MANIFESTE_ADMIN.md)

---

## 1. Prérequis & Préparation de l'environnement

Avant de dérouler une campagne de test :

1. **Démarrer les services (PostgreSQL 16 + RustFS S3)** :
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```
2. **Initialiser les buckets S3, les matières et les 3 comptes de test** :
   ```bash
   npm run storage:init
   npm run seed:matieres
   npm run seed:test-users
   ```
3. **Lancer l'application** :
   ```bash
   npm run dev
   ```
4. **Vérifier la santé de l'application** :
   - `GET /api/health` retourne `200 OK`.
   - Aucune erreur bloquante dans la console serveur ni dans la console navigateur.

> **Attention** : ne jamais exécuter `npm run build` en même temps que `npm run dev` (risque de corruption du cache `.next/`).

---

## 2. Comptes de test par défaut (`npm run seed:test-users`)

| Rôle | Nom complet | Portail de connexion | E-mail | Mot de passe par défaut | Accueil cible |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Élève** | Awa Diop (Terminale L) | `/connexion` | `eleve@terangascool.sn` | `TerangaEleve2026!` | `/accueil` |
| **Enseignant** | M. Mamadou Ndiaye | `/connexion` | `enseignant@terangascool.sn` | `TerangaProf2026!` | `/enseignant` |
| **Admin** | Admin Téranga | `/admin/connexion` | `admin@terangascool.sn` | `TerangaAdmin2026!` | `/admin` |

---

## 3. Convention de notation & Critères d'acceptation

Chaque cas de test dispose d'un identifiant unique (`AUTH-xx`, `ELV-xx`, `ENS-xx`, `ADM-xx`, `E2E-xx`, `SEC-xx`) et d'une case à cocher :

- `[ ]` Non exécuté
- `[x]` Passé (résultat attendu vérifié sans erreur console / réseau `5xx`)
- **Bloquant (P0)** : authentification, isolation RBAC, perte de données, erreur `500`.
- **Majeur (P1)** : parcours métier principal cassé (cours, exercices, forum, messagerie, abonnements, modération).
- **Mineur (P2)** : affichage, libellé, responsive secondaire.

---

## 4. Matrice transversale de sécurité & RBAC (`SEC`)

| ID | Priorité | Cas de test | Action | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | P0 | Accès anonyme aux pages privées | Sans session, ouvrir `/accueil`, `/enseignant`, `/mon-suivi` | Redirection vers `/connexion?next=<route>`. | [ ] |
| **SEC-02** | P0 | Accès anonyme à l'espace admin | Sans session, ouvrir `/admin` ou `/admin/utilisateurs` | Redirection vers `/admin/connexion?next=<route>`. | [ ] |
| **SEC-03** | P0 | Isolation Élève → Enseignant / Admin | Connecté en **Élève**, saisir `/enseignant`, `/admin`, `/admin/utilisateurs` | Redirection immédiate vers `/accueil`. | [ ] |
| **SEC-04** | P0 | Isolation Enseignant → Élève / Admin | Connecté en **Enseignant**, saisir `/accueil`, `/mon-suivi`, `/admin` | Redirection immédiate vers `/enseignant`. | [ ] |
| **SEC-05** | P0 | Isolation Admin → Élève / Enseignant | Connecté en **Admin**, saisir `/accueil`, `/enseignant` | Redirection immédiate vers `/admin`. | [ ] |
| **SEC-06** | P0 | Séparation des portails de login | Tenter de connecter `admin@terangascool.sn` sur `/connexion` | Refus explicite + session nettoyée (`signOut`). | [ ] |
| **SEC-07** | P0 | Séparation portail admin | Tenter de connecter `eleve@terangascool.sn` ou `enseignant@terangascool.sn` sur `/admin/connexion` | Refus explicite (*« Accès refusé... »*) + session nettoyée. | [ ] |
| **SEC-08** | P0 | Protection directe des APIs | Sans cookie de session, appeler `GET /api/compte`, `GET /api/admin/dashboard`, `POST /api/cours` | Réponse `401 Unauthorized`. | [ ] |
| **SEC-09** | P0 | Escalade de privilèges API | Connecté en **Élève**, appeler `GET /api/admin/utilisateurs`, `POST /api/cours`, `GET /api/enseignant/dashboard` | Réponse `403 Forbidden`. | [ ] |
| **SEC-10** | P0 | Accès aux fichiers privés (`devoirs-eleves`) | Tenter d'accéder à l'URL `/api/uploads/devoirs-eleves/...` d'un autre élève sans autorisation | Accès refusé (`401` ou `403`). | [ ] |
| **SEC-11** | P1 | Validation des entrées (Zod) | Envoyer un payload invalide ou incomplet sur `POST /api/cours`, `POST /api/forum`, `PATCH /api/compte` | Réponse `400 Bad Request` avec message clair (aucun crash `500`). | [ ] |

---

## 5. Scénarios bout-en-bout multi-rôles (`E2E`)

À exécuter avec deux fenêtres/profils navigateur distincts (ou navigation privée) pour valider la cohérence inter-rôles :

| ID | Priorité | Scénario E2E | Étapes clés | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **E2E-01** | P0 | Cycle complet d'un cours & progression | 1. **Enseignant** publie un cours vidéo (`statut: publie`) dans `/enseignant/cours/publier`.<br>2. **Élève** ouvre la matière/chapitre, lance le cours, avance la lecture et poste un commentaire.<br>3. **Élève** revient sur `/accueil`. | Le cours apparaît dans le catalogue, la carte *« Reprendre mon cours »* se met à jour, et la progression est visible côté **Enseignant** (`/enseignant/eleves/[eleveId]`). | [ ] |
| **E2E-02** | P0 | Cycle complet d'un devoir (création → rendu → correction) | 1. **Enseignant** crée un exercice publié dans `/enseignant/exercices`.<br>2. **Élève** le retrouve dans `/mon-suivi` (onglet *À faire*), dépose une copie PDF/image + commentaire.<br>3. **Enseignant** corrige la copie (note `/20` + feedback) depuis `/enseignant` ou `/enseignant/exercices`.<br>4. **Élève** rafraîchit `/mon-suivi` et ses notifications. | Le statut passe de *À faire* → *Envoyé* → *Corrigé* ; la note `/20` et le feedback s'affichent chez l'élève ; la moyenne et les KPIs se recalculent des deux côtés. | [ ] |
| **E2E-03** | P1 | Messagerie temps réel (SSE) | 1. Ouvrir `/messages` (**Élève**) et `/enseignant/messages` (**Enseignant**) côte à côte.<br>2. **Élève** démarre une conversation avec l'enseignant et envoie un message.<br>3. **Enseignant** répond. | Les messages apparaissent en temps réel via SSE (`/api/messages/stream`) sans rechargement de page, et les compteurs de non-lus se mettent à jour. | [ ] |
| **E2E-04** | P1 | Entraide Forum (question → réponse validée) | 1. **Élève** publie une question dans `/forum`.<br>2. **Enseignant** la voit dans `/enseignant/forum` (*À traiter en priorité*), répond et marque la discussion *Résolue*.<br>3. **Élève** consulte `/forum/[discussionId]`. | La réponse enseignant est affichée et la discussion porte le badge *Résolue*. | [ ] |
| **E2E-05** | P0 | Demande et validation d'abonnement | 1. **Élève** effectue une demande d'activation (Wave / Orange Money) dans `/compte/abonnement`.<br>2. **Admin** ouvre `/admin/abonnements`, voit la demande *En attente* et valide l'accès (1 an).<br>3. **Élève** recharge `/compte/abonnement`. | L'abonnement passe à *Actif* avec une date d'expiration à +1 an chez l'élève et les KPIs admin s'incrémentent. | [ ] |
| **E2E-06** | P0 | Suspension & réactivation de compte | 1. **Admin** passe le statut de l'élève à `suspendu` dans `/admin/utilisateurs`.<br>2. **Élève** recharge `/accueil` ou tente de se reconnecter.<br>3. **Admin** repasse le compte à `actif`. | Tant que `suspendu`, `/api/me` renvoie `403` et l'élève est redirigé vers `/connexion?error=compte_suspendu`. Une fois réactivé, la connexion refonctionne. | [ ] |
| **E2E-07** | P1 | Gestion catalogue Admin → Élève / Enseignant | 1. **Admin** crée une matière ou un chapitre dans `/admin/contenus` (onglet *Matières*), ou archive un cours.<br>2. **Élève** consulte `/matieres` et **Enseignant** consulte `/enseignant/cours/publier`. | La nouvelle structure est visible dans les sélecteurs ; le cours archivé disparaît du catalogue élève. | [ ] |

---

## 6. Vérifications transversales UX & Responsive

- [ ] **Navigation mobile (`< 1024px`)** : ouverture/fermeture de la sidebar avec backdrop flouté sur les 3 espaces, aucun débordement horizontal.
- [ ] **TopBar commune** : recherche globale (`/api/search`), cloche de notifications (`/api/notifications`), menu profil (`ProfileDropdown`) et déconnexion propre sur les 3 rôles.
- [ ] **Toasts de feedback** : confirmation visuelle (succès ou erreur) présente après chaque mutation (création, édition, suppression, envoi).
- [ ] **Tests automatisés (Vitest)** : `npm test` passe sans échec (RBAC middleware, `requireApiAuth`, sécurité stockage, `/api/uploads/presign`, formatters).
- [ ] **Qualité technique** : `npx tsc --noEmit` et `npm run build` passent sans erreur avant mise en production.
