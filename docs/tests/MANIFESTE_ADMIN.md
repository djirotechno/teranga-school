# Manifeste de Tests — Parcours Administrateur

> **Périmètre** : Portail de connexion dédié (`/admin/connexion`) et Espace Administrateur (`(admin)` : `/admin`, `/admin/utilisateurs`, `/admin/contenus`, `/admin/abonnements`, `/admin/moderation`).  
> **Compte de test par défaut** : `admin@terangascool.sn` / `TerangaAdmin2026!` (Admin Téranga).

---

## 1. Authentification dédiée & Tableau de bord (`/admin`) (`ADM-DASH`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADM-DASH-01** | P0 | Connexion via `/admin/connexion` | Ouvrir `/admin/connexion`, saisir `admin@terangascool.sn` + `TerangaAdmin2026!` et valider. | Redirection vers `/admin` ; `SidebarAdmin` et `TopBar` affichent *Admin Téranga*. | [ ] |
| **ADM-DASH-02** | P0 | Blocage des non-admins sur `/admin/connexion` | Tenter de se connecter avec `eleve@terangascool.sn` puis `enseignant@terangascool.sn` sur `/admin/connexion`. | Accès refusé (*« Accès refusé. Cet espace est strictement réservé aux administrateurs. »*) et déconnexion immédiate. | [ ] |
| **ADM-DASH-03** | P0 | Blocage admin sur `/connexion` | Tenter de se connecter avec `admin@terangascool.sn` sur `/connexion`. | Accès refusé avec message invitant à utiliser le portail d'administration dédié. | [ ] |
| **ADM-DASH-04** | P0 | KPIs globaux (`/admin`) | Ouvrir `/admin`. | Les 4 indicateurs (*Élèves inscrits*, *Enseignants*, *Accès actifs*, *Signalements en attente*) sont chargés depuis `/api/admin/dashboard` et reflètent la base. | [ ] |
| **ADM-DASH-05** | P1 | Déconnexion admin | Se déconnecter via `ProfileDropdown`. | Session révoquée ; accès à `/admin` redirige vers `/admin/connexion?next=/admin`. | [ ] |

---

## 2. Gestion des utilisateurs (`/admin/utilisateurs`) (`ADM-USR`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADM-USR-01** | P0 | Liste, recherche & filtre par rôle | Ouvrir `/admin/utilisateurs`, rechercher par nom/e-mail puis filtrer par *Élève*, *Enseignant*, *Admin*. | Filtrage instantané et exact sur les données de `GET /api/admin/utilisateurs`. | [ ] |
| **ADM-USR-02** | P0 | Création d'un compte enseignant | Cliquer sur *Ajouter un utilisateur*, choisir rôle `enseignant`, remplir nom/e-mail, utiliser le générateur de mot de passe sécurisé, assigner au moins une matière, valider. | `POST /api/admin/utilisateurs` crée le compte + les associations `enseignant_matieres` ; le nouvel enseignant peut se connecter sur `/connexion`. | [ ] |
| **ADM-USR-03** | P1 | Création d'un compte élève / admin | Créer un compte élève de test avec niveau/série. | Compte créé et listé immédiatement avec toast de confirmation. | [ ] |
| **ADM-USR-04** | P0 | Modification de rôle / statut / profil | Éditer un utilisateur de test : modifier `full_name`, `niveau`, passer son statut à `suspendu`, puis à `actif`. | `PATCH /api/admin/utilisateurs/[id]` sauvegarde les changements ; le statut `suspendu` bloque immédiatement l'accès de cet utilisateur. | [ ] |
| **ADM-USR-05** | P0 | Protection contre l'auto-suppression | Tenter de supprimer son propre compte administrateur connecté. | Action bloquée (bouton désactivé ou refus API `400`/`403`) ; impossible de se verrouiller hors de la plateforme. | [ ] |
| **ADM-USR-06** | P1 | Suppression d'un utilisateur de test | Supprimer le compte de test créé en `ADM-USR-03` et confirmer. | `DELETE /api/admin/utilisateurs/[id]` retire l'utilisateur de la liste avec toast de confirmation. | [ ] |

---

## 3. Gestion des contenus & Catalogue (`/admin/contenus`) (`ADM-CNT`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADM-CNT-01** | P0 | Vue globale & compteurs | Ouvrir `/admin/contenus`. | Statistiques chargées via `GET /api/admin/contenus` (*Total cours*, *Documents*, *Exercices*, *Publiés*, *Brouillons*, *Archivés*). | [ ] |
| **ADM-CNT-02** | P1 | Navigation entre les 4 onglets | Basculer entre *Cours*, *Documents*, *Exercices* et *Matières*, utiliser la recherche et les filtres de statut. | Données cohérentes pour chaque onglet, filtrage réactif. | [ ] |
| **ADM-CNT-03** | P0 | Changement de statut d'un contenu | Changer le statut d'un cours, document ou exercice (`publie` ↔ `brouillon` ↔ `archive`). | Mise à jour persistée en base ; un élément passé en `archive` ou `brouillon` n'est plus visible côté élève. | [ ] |
| **ADM-CNT-04** | P1 | Suppression d'un contenu | Supprimer un contenu de test (cours, document ou exercice) et confirmer. | Suppression persistée et compteurs mis à jour. | [ ] |
| **ADM-CNT-05** | P0 | Gestion des matières & chapitres (onglet *Matières*) | Créer une nouvelle matière (via `/api/admin/matieres`), lui ajouter un chapitre (via `/api/admin/chapitres`), puis modifier ou supprimer l'entrée de test. | Création/édition/suppression réussies ; structure synchronisée dans `/matieres` (élève) et `/enseignant/cours/publier` (enseignant). | [ ] |

---

## 4. Gestion des abonnements (`/admin/abonnements`) (`ADM-ABO`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADM-ABO-01** | P0 | Liste & compteurs d'abonnements | Ouvrir `/admin/abonnements`. | Liste chargée via `GET /api/admin/abonnements` avec statuts (*Actif*, *En attente*, *À renouveler*, *Expiré*) et sélecteur d'élèves. | [ ] |
| **ADM-ABO-02** | P1 | Consultation du détail | Cliquer sur une ligne d'abonnement pour ouvrir la modale de détail. | Infos élève, opérateur (Wave / Orange Money), date d'expiration et statut affichés correctement. | [ ] |
| **ADM-ABO-03** | P0 | Validation / prolongation manuelle (1 an) | Sélectionner un élève (idéalement avec demande *En attente*) et valider/prolonger son accès d'un an. | `POST /api/admin/abonnements` passe l'abonnement à *Actif* avec date d'expiration à +1 an ; toast de confirmation ; mise à jour visible côté élève (`/compte/abonnement`). | [ ] |

---

## 5. Modération des contenus (`/admin/moderation`) (`ADM-MOD`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADM-MOD-01** | P0 | Liste des signalements | Ouvrir `/admin/moderation`. | Signalements chargés via `GET /api/admin/moderation` avec type de cible (*Forum Discussion*, *Forum Réponse*, *Bibliothèque*, *Commentaire de cours*) et statut (*En attente*, *Traité*, *Rejeté*). | [ ] |
| **ADM-MOD-02** | P1 | Consultation d'un signalement & règles | Ouvrir le détail d'un signalement (extrait du contenu signalé) et ouvrir la modale *Règles de modération*. | Détails complets affichés sans erreur ; fermeture modale fluide. | [ ] |
| **ADM-MOD-03** | P0 | Consignation d'une décision (`traite` / `rejete`) | Sur un signalement *En attente*, appliquer l'action *Traiter* (ou *Rejeter*). | `PATCH /api/admin/moderation/[id]` met à jour le statut, décrémente le KPI *Signalements en attente* sur `/admin` et affiche un toast de confirmation. | [ ] |
