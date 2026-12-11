# Manifeste de Tests — Parcours Élève

> **Périmètre** : Authentification élève (`/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe`) et Espace Élève (`(eleve)` : `/accueil`, `/matieres`, `/bibliotheque`, `/forum`, `/messages`, `/mon-suivi`, `/compte`).  
> **Compte de test par défaut** : `eleve@terangascool.sn` / `TerangaEleve2026!` (Awa Diop — Terminale L).

---

## 1. Authentification & Inscription (`ELV-AUTH`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-AUTH-01** | P0 | Inscription nominale | Aller sur `/inscription`. Remplir nom, e-mail inédit, téléphone sénégalais (`77 123 45 67`), niveau (`Terminale`), mot de passe (`>= 8` car.), cocher les CGU, soumettre. | Compte créé, téléphone normalisé (`+221 77 123 45 67`), redirection ou écran de confirmation sans erreur. | [ ] |
| **ELV-AUTH-02** | P1 | Validation formulaire inscription | Tester : 1) CGU non cochées ; 2) mot de passe `< 8` car. ; 3) téléphone invalide (`12345`) ; 4) e-mail déjà existant (`eleve@terangascool.sn`). | Messages d'erreur explicites en français affichés pour chaque cas ; aucune création en base. | [ ] |
| **ELV-AUTH-03** | P0 | Connexion élève nominale | Sur `/connexion`, saisir `eleve@terangascool.sn` + `TerangaEleve2026!` et valider. | Redirection vers `/accueil` ; nom *Awa Diop* et initiales affichés dans la `TopBar` et la `SidebarEleve`. | [ ] |
| **ELV-AUTH-04** | P1 | Connexion avec mauvais identifiants | Saisir un mot de passe erroné ou un identifiant sans `@`. | Message d'erreur clair (*« Identifiant ou mot de passe incorrect »* / demande d'adresse e-mail). | [ ] |
| **ELV-AUTH-05** | P1 | Redirection `?next=` | Sans session, ouvrir `/mon-suivi`, puis se connecter en élève. | Après connexion, redirection automatique vers `/mon-suivi`. | [ ] |
| **ELV-AUTH-06** | P1 | Mot de passe oublié / réinitialisation | Aller sur `/mot-de-passe-oublie`, saisir un e-mail, soumettre. Si SMTP configuré, suivre le lien vers `/reinitialiser-mot-de-passe`. | Confirmation d'envoi affichée ; réinitialisation opérationnelle avec le nouveau mot de passe. | [ ] |
| **ELV-AUTH-07** | P0 | Déconnexion | Cliquer sur `ProfileDropdown` → *Déconnexion*. | Session révoquée, redirection vers `/connexion`, retour navigateur sur `/accueil` bloqué. | [ ] |

---

## 2. Tableau de bord (`/accueil`) & Navigation globale (`ELV-DASH`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-DASH-01** | P0 | Chargement de l'accueil | Ouvrir `/accueil`. | Salutation personnalisée, grille des matières principales, section *« Reprendre mon cours »* et raccourcis (*Bibliothèque*, *Forum*, *Messages*, *Mon suivi*) chargés sans erreur. | [ ] |
| **ELV-DASH-02** | P2 | Bascule *Voir tout / Voir moins* | Cliquer sur *Voir tout* puis *Voir moins* sur la liste des matières. | La liste s'étend et se replie correctement. | [ ] |
| **ELV-DASH-03** | P1 | Recherche globale (`TopBar`) | Saisir un mot-clé (ex. nom de matière, titre de cours ou document) dans la barre de recherche centrale. | Résultats retournés par `/api/search` ; clic sur un résultat redirige vers la bonne page. | [ ] |
| **ELV-DASH-04** | P1 | Cloche de notifications (`TopBar`) | Cliquer sur l'icône cloche, consulter les notifications et les marquer comme lues. | Liste chargée via `/api/notifications`, badge non-lu mis à jour après lecture. | [ ] |
| **ELV-DASH-05** | P2 | Sidebar mobile | Réduire la fenêtre `< 1024px`, ouvrir/fermer le menu hamburger. | Sidebar coulissante avec backdrop flouté ; chaque lien navigue et referme le menu. | [ ] |

---

## 3. Matières, Chapitres & Lecteur de cours (`ELV-COURS`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-COURS-01** | P0 | Catalogue des matières (`/matieres`) | Ouvrir `/matieres`. | Matières actives affichées avec leur code couleur sémantique et compteur de chapitres/cours. | [ ] |
| **ELV-COURS-02** | P1 | Alerte *« Bientôt disponible »* | Sur une matière marquée *Bientôt disponible* (si présente), cliquer sur le bouton de notification. | Appel `POST /api/matieres/[id]/notify` réussi + toast de confirmation ; état persisté après rechargement. | [ ] |
| **ELV-COURS-03** | P0 | Navigation Matière → Chapitre → Cours | Cliquer sur une matière (`/matieres/[matiere]`), puis un chapitre (`/matieres/[matiere]/[chapitre]`), puis une leçon (`/cours/[videoId]`). | Chaque page charge ses données depuis PostgreSQL (`/api/matieres/[id]`, `/api/matieres/[id]/chapitres/[chapitreSlug]`) sans 404. | [ ] |
| **ELV-COURS-04** | P0 | Lecture vidéo & suivi de progression | Sur la page cours, lancer `VideoPlayer`, avancer la lecture, attendre la synchro, puis revenir sur `/accueil`. | Appel `POST /api/progression` réussi ; la carte *« Reprendre mon cours »* sur `/accueil` reflète la leçon et le pourcentage. | [ ] |
| **ELV-COURS-05** | P1 | Onglets du lecteur (4 onglets) | Basculer entre *Cours*, *Exercices*, *Ressources* et *Discussions*. | Contenu cohérent pour chaque onglet ; ouverture d'une ressource PDF dans `PdfViewer` et téléchargement fonctionnel. | [ ] |
| **ELV-COURS-06** | P1 | Commentaires de cours (texte & vocal) | Dans l'onglet *Discussions*, poster un commentaire texte (et tester une note vocale si micro autorisé). | Appel `POST /api/cours/[id]/commentaires` réussi ; commentaire affiché immédiatement et persisté après rechargement. | [ ] |

---

## 4. Bibliothèque (`/bibliotheque`) (`ELV-BIB`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-BIB-01** | P0 | Liste, recherche & filtres | Ouvrir `/bibliotheque`, filtrer par matière puis saisir un titre dans la recherche. | Liste filtrée dynamiquement ; état vide propre si aucun document ne correspond. | [ ] |
| **ELV-BIB-02** | P1 | Lecture & téléchargement PDF | Ouvrir un document (`/bibliotheque/[documentId]` ou visionneuse) et cliquer sur *Télécharger*. | `PdfViewer` s'affiche ; `POST /api/bibliotheque/[id]/download` incrémente le compteur et déclenche le téléchargement. | [ ] |

---

## 5. Forum d'entraide (`/forum`) (`ELV-FORUM`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-FORUM-01** | P0 | Création d'une question | Sur `/forum` (ou `/forum/nouveau`), créer une question (matière, titre, contenu texte et/ou note vocale). | `POST /api/forum` retourne `201`, la discussion apparaît en tête de liste avec toast de confirmation. | [ ] |
| **ELV-FORUM-02** | P1 | Consultation & ajout de réponse | Ouvrir une discussion (`TopicDetailModal` ou `/forum/[discussionId]`) et publier une réponse. | `POST /api/forum/[id]/reponses` enregistre la réponse ; compteur de réponses mis à jour. | [ ] |
| **ELV-FORUM-03** | P1 | Bascule statut *Résolue* | Sur une question créée par l'élève, cliquer sur *Marquer comme résolue*. | `PATCH /api/forum/[id]` met à jour le badge *Résolue* et persiste après rechargement. | [ ] |
| **ELV-FORUM-04** | P2 | Filtrage & recherche | Filtrer par matière ou statut (*Résolues*, *Non résolues*) et rechercher un mot-clé. | Liste filtrée correctement. | [ ] |

---

## 6. Messagerie directe (`/messages`) (`ELV-MSG`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-MSG-01** | P0 | Démarrer une conversation | Sur `/messages`, cliquer sur *Nouveau message*, sélectionner un enseignant vérifié et envoyer un message. | `POST /api/messages` crée (ou rouvre) la conversation et affiche le message envoyé. | [ ] |
| **ELV-MSG-02** | P0 | Envoi & réception temps réel (SSE) | Envoyer un message texte (et vocal si micro disponible) ; faire répondre l'enseignant depuis un autre navigateur. | Réception instantanée via `/api/messages/stream` sans rafraîchissement manuel. | [ ] |
| **ELV-MSG-03** | P1 | Marquage lu | Ouvrir une conversation contenant des messages non lus. | `PATCH /api/messages/[conversationId]` remet le badge non-lu à zéro. | [ ] |

---

## 7. Mon suivi & Exercices (`/mon-suivi`, `/mon-suivi/exercices`) (`ELV-SUIVI`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-SUIVI-01** | P0 | Vue d'ensemble & progression | Ouvrir `/mon-suivi`. | Statistiques globales, progression par matière et liste des exercices chargées depuis `/api/exercices`. | [ ] |
| **ELV-SUIVI-02** | P1 | Filtrage des exercices | Sur `/mon-suivi/exercices`, basculer entre *Tous*, *À faire*, *Envoyés*, *Corrigés*, filtrer par matière et rechercher. | Affichage exact correspondant à chaque filtre. | [ ] |
| **ELV-SUIVI-03** | P0 | Dépôt d'une copie d'exercice | Ouvrir un exercice *À faire*, joindre un fichier (PDF/image) + saisir un commentaire, puis envoyer. | Upload vers `devoirs-eleves` (`/api/uploads`) + `POST /api/exercices/[id]/soumissions` réussis ; statut passe à *Envoyé*. | [ ] |
| **ELV-SUIVI-04** | P1 | Validation fichier invalide | Tenter d'envoyer un fichier de type non autorisé ou trop volumineux. | Message d'erreur clair côté UI/API ; aucune soumission corrompue créée. | [ ] |
| **ELV-SUIVI-05** | P0 | Consultation note & correction | Ouvrir un exercice *Corrigé*. | Note `/20`, feedback texte de l'enseignant et lien vers la copie rendue affichés correctement. | [ ] |

---

## 8. Mon compte, Paramètres & Abonnement (`/compte`) (`ELV-CPT`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ELV-CPT-01** | P1 | Édition du profil (`/compte`) | Modifier ville, établissement, niveau ou série et enregistrer. | `PATCH /api/compte` réussi ; modifications conservées après rechargement. | [ ] |
| **ELV-CPT-02** | P1 | Upload d'avatar | Téléverser une image (JPG/PNG) comme photo de profil. | Upload réussi via `/api/uploads`, avatar affiché sur le profil et dans la `TopBar`. | [ ] |
| **ELV-CPT-03** | P1 | Préférences (`/compte/parametres`) | Activer/désactiver le support **Wolof** et les préférences de notifications, puis sauvegarder. | Préférences JSONB persistées via `PATCH /api/compte`. | [ ] |
| **ELV-CPT-04** | P0 | Changement de mot de passe | 1) Tester avec un mot de passe actuel erroné.<br>2) Tester avec le bon mot de passe actuel + nouveau mot de passe (`>= 8` car.).<br>3) Se déconnecter et se reconnecter. | Cas 1 refusé ; Cas 2 accepté (`POST /api/compte/password`) ; connexion valide avec le nouveau mot de passe (pensez à rétablir `TerangaEleve2026!` après test). | [ ] |
| **ELV-CPT-05** | P0 | Demande d'abonnement (`/compte/abonnement`) | Consulter le statut d'abonnement actuel, choisir Wave ou Orange Money et soumettre une demande d'activation. | `POST /api/abonnements` enregistre la demande en statut *En attente* et affiche un toast de confirmation. | [ ] |
