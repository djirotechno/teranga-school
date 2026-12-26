import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  smallint,
  integer,
  bigint,
  numeric,
  jsonb,
  timestamp,
  primaryKey,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import type { AdminModule, AdminPermissionLevel } from "@/types/user";

// ----------------------------------------------------------------------------
// 1. Enums PostgreSQL
// ----------------------------------------------------------------------------
export const userRoleEnum = pgEnum("user_role", ["eleve", "enseignant", "admin"]);
export const accountStatusEnum = pgEnum("account_status", ["actif", "en_attente", "suspendu"]);
export const niveauScolaireEnum = pgEnum("niveau_scolaire", [
  "Terminale",
  "Première",
  "Seconde",
  "Troisième",
  "Autre",
]);
export const serieScolaireEnum = pgEnum("serie_scolaire", [
  "L",
  "L1",
  "L2",
  "S",
  "S1",
  "S2",
  "G",
  "Autre",
]);
export const matiereStatusEnum = pgEnum("matiere_status", ["disponible", "bientot_disponible"]);
export const coursTypeEnum = pgEnum("cours_type", ["video", "document"]);
export const publicationStatusEnum = pgEnum("publication_status", ["brouillon", "publie", "archive"]);
export const documentCategoryEnum = pgEnum("document_category", ["pdf", "fiche", "fascicule", "annales"]);
export const exerciceTypeEnum = pgEnum("exercice_type", [
  "qcm",
  "dissertation",
  "entrainement",
  "devoir",
  "epreuve_bac",
]);
export const exerciceDifficultyEnum = pgEnum("exercice_difficulty", ["facile", "moyen", "difficile"]);
export const soumissionStatusEnum = pgEnum("soumission_status", ["a_faire", "envoye", "corrige"]);
export const abonnementStatusEnum = pgEnum("abonnement_status", [
  "actif",
  "en_attente",
  "a_renouveler",
  "expire",
]);
export const paiementMethodeEnum = pgEnum("paiement_methode", ["wave", "orange_money", "manuel"]);
export const signalementTargetTypeEnum = pgEnum("signalement_target_type", [
  "forum_discussion",
  "forum_reponse",
  "bibliotheque",
  "commentaire",
  "message",
]);
export const signalementStatusEnum = pgEnum("signalement_status", ["en_attente", "traite", "rejete"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "message",
  "forum_reply",
  "exercice_corrige",
  "nouvelle_matiere",
  "system",
]);

// ----------------------------------------------------------------------------
// 2. Tables Better Auth
// ----------------------------------------------------------------------------
export const user = pgTable("user", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRoleEnum("role").notNull().default("eleve"),
  phone: text("phone").unique(),
  niveau: niveauScolaireEnum("niveau").default("Terminale"),
  serie: serieScolaireEnum("serie").default("L"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: uuid("id").defaultRandom().primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: uuid("id").defaultRandom().primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// 3. Domaine A : Profils
// ----------------------------------------------------------------------------
export interface UserPreferences {
  wolof_support: boolean;
  notif_forum: boolean;
  notif_cours: boolean;
  notif_rappels: boolean;
  pole?: "ecole" | "religion";
}

export const profiles = pgTable("profiles", {
  id: uuid("id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  role: userRoleEnum("role").notNull().default("eleve"),
  fullName: text("full_name").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  ville: text("ville"),
  etablissement: text("etablissement"),
  niveau: niveauScolaireEnum("niveau").default("Terminale"),
  serie: serieScolaireEnum("serie").default("L"),
  avatarUrl: text("avatar_url"),
  statut: accountStatusEnum("statut").notNull().default("actif"),
  preferences: jsonb("preferences")
    .$type<UserPreferences>()
    .notNull()
    .default({
      wolof_support: false,
      notif_forum: true,
      notif_cours: true,
      notif_rappels: true,
    }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminPermissions = pgTable("admin_permissions", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  modules: jsonb("modules")
    .$type<Record<AdminModule, AdminPermissionLevel>>()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// 4. Domaine B : Catalogue Pédagogique & Progression
// ----------------------------------------------------------------------------
export const matieres = pgTable("matieres", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  niveauCible: text("niveau_cible").notNull().default("Terminale L & S"),
  couleurBg: text("couleur_bg").notNull().default("#FBECE2"),
  couleurText: text("couleur_text").notNull().default("#C85A2B"),
  couleurBorder: text("couleur_border").notNull().default("#F4DACB"),
  statut: matiereStatusEnum("statut").notNull().default("bientot_disponible"),
  ordre: smallint("ordre").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const enseignantMatieres = pgTable(
  "enseignant_matieres",
  {
    enseignantId: uuid("enseignant_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    matiereId: uuid("matiere_id")
      .notNull()
      .references(() => matieres.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.enseignantId, table.matiereId] })]
);

export const matiereNotifications = pgTable(
  "matiere_notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    matiereId: uuid("matiere_id")
      .notNull()
      .references(() => matieres.id, { onDelete: "cascade" }),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("matiere_notifications_eleve_matiere_uidx").on(table.eleveId, table.matiereId)]
);

export const chapitres = pgTable(
  "chapitres",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matiereId: uuid("matiere_id")
      .notNull()
      .references(() => matieres.id, { onDelete: "cascade" }),
    numero: text("numero").notNull().default("Chapitre 01"),
    titre: text("titre").notNull(),
    slug: text("slug").notNull(),
    objectif: text("objectif").notNull().default(""),
    niveau: niveauScolaireEnum("niveau").notNull().default("Terminale"),
    serie: serieScolaireEnum("serie"),
    ordre: smallint("ordre").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("chapitres_matiere_slug_uidx").on(table.matiereId, table.slug)]
);

export const sousChapitres = pgTable(
  "sous_chapitres",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chapitreId: uuid("chapitre_id")
      .notNull()
      .references(() => chapitres.id, { onDelete: "cascade" }),
    numero: text("numero").notNull().default("1.1"),
    titre: text("titre").notNull(),
    slug: text("slug").notNull(),
    objectif: text("objectif").notNull().default(""),
    ordre: smallint("ordre").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sous_chapitres_chapitre_slug_uidx").on(table.chapitreId, table.slug),
  ]
);

export const cours = pgTable("cours", {
  id: uuid("id").defaultRandom().primaryKey(),
  chapitreId: uuid("chapitre_id")
    .notNull()
    .references(() => chapitres.id, { onDelete: "cascade" }),
  sousChapitreId: uuid("sous_chapitre_id").references(() => sousChapitres.id, {
    onDelete: "set null",
  }),
  enseignantId: uuid("enseignant_id").references(() => profiles.id, { onDelete: "set null" }),
  titre: text("titre").notNull(),
  description: text("description").notNull().default(""),
  type: coursTypeEnum("type").notNull().default("video"),
  mediaUrl: text("media_url"),
  thumbnailUrl: text("thumbnail_url"),
  dureeSecondes: integer("duree_secondes").notNull().default(0),
  vuesCount: integer("vues_count").notNull().default(0),
  ordre: smallint("ordre").notNull().default(1),
  statut: publicationStatusEnum("statut").notNull().default("publie"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coursLikes = pgTable(
  "cours_likes",
  {
    coursId: uuid("cours_id")
      .notNull()
      .references(() => cours.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.coursId, table.userId] })]
);

export const bibliothequeDocuments = pgTable("bibliotheque_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  matiereId: uuid("matiere_id")
    .notNull()
    .references(() => matieres.id, { onDelete: "restrict" }),
  chapitreId: uuid("chapitre_id").references(() => chapitres.id, { onDelete: "set null" }),
  enseignantId: uuid("enseignant_id").references(() => profiles.id, { onDelete: "set null" }),
  titre: text("titre").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  categorie: documentCategoryEnum("categorie").notNull().default("pdf"),
  fichierUrl: text("fichier_url").notNull(),
  tailleOctets: bigint("taille_octets", { mode: "number" }).notNull().default(0),
  nombrePages: integer("nombre_pages"),
  telechargementsCount: integer("telechargements_count").notNull().default(0),
  statut: publicationStatusEnum("statut").notNull().default("publie"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const progressionCours = pgTable(
  "progression_cours",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    coursId: uuid("cours_id")
      .notNull()
      .references(() => cours.id, { onDelete: "cascade" }),
    pourcentage: smallint("pourcentage").notNull().default(0),
    dernierePositionSecondes: integer("derniere_position_secondes").notNull().default(0),
    tempsPasseSecondes: integer("temps_passe_secondes").notNull().default(0),
    lastAccessedAt: timestamp("last_accessed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("progression_cours_eleve_cours_uidx").on(table.eleveId, table.coursId)]
);

// ----------------------------------------------------------------------------
// 5. Domaine C : Exercices & Soumissions
// ----------------------------------------------------------------------------
export const exercices = pgTable("exercices", {
  id: uuid("id").defaultRandom().primaryKey(),
  matiereId: uuid("matiere_id")
    .notNull()
    .references(() => matieres.id, { onDelete: "restrict" }),
  chapitreId: uuid("chapitre_id").references(() => chapitres.id, { onDelete: "set null" }),
  enseignantId: uuid("enseignant_id").references(() => profiles.id, { onDelete: "set null" }),
  titre: text("titre").notNull(),
  consignes: text("consignes").notNull(),
  type: exerciceTypeEnum("type").notNull().default("entrainement"),
  difficulte: exerciceDifficultyEnum("difficulte").notNull().default("moyen"),
  fichierJointUrl: text("fichier_joint_url"),
  correctionTexte: text("correction_texte"),
  correctionFichierUrl: text("correction_fichier_url"),
  quizData: jsonb("quiz_data").$type<{
    questions: Array<{
      id: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation?: string;
    }>;
    source?: "manual" | "ai";
    bacSession?: string;
    bacSerie?: string;
  } | null>(),
  dateLimite: timestamp("date_limite", { withTimezone: true }),
  statut: publicationStatusEnum("statut").notNull().default("publie"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const soumissionsExercices = pgTable(
  "soumissions_exercices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    exerciceId: uuid("exercice_id")
      .notNull()
      .references(() => exercices.id, { onDelete: "cascade" }),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    corrigePar: uuid("corrige_par").references(() => profiles.id, { onDelete: "set null" }),
    fichierRenduUrl: text("fichier_rendu_url"),
    commentaireEleve: text("commentaire_eleve"),
    statut: soumissionStatusEnum("statut").notNull().default("a_faire"),
    note: numeric("note", { precision: 4, scale: 2 }),
    feedbackTexte: text("feedback_texte"),
    feedbackAudioUrl: text("feedback_audio_url"),
    feedbackAudioDuration: integer("feedback_audio_duration"),
    soumisAt: timestamp("soumis_at", { withTimezone: true }),
    corrigeAt: timestamp("corrige_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("soumissions_exercice_eleve_uidx").on(table.exerciceId, table.eleveId)]
);

// ----------------------------------------------------------------------------
// 6. Domaine D : Communication & Audio-First
// ----------------------------------------------------------------------------
export const coursCommentaires = pgTable("cours_commentaires", {
  id: uuid("id").defaultRandom().primaryKey(),
  coursId: uuid("cours_id")
    .notNull()
    .references(() => cours.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => coursCommentaires.id, {
    onDelete: "cascade",
  }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  contenu: text("contenu"),
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  videoTimestampSeconds: integer("video_timestamp_seconds"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coursCommentairesLikes = pgTable(
  "cours_commentaires_likes",
  {
    commentaireId: uuid("commentaire_id")
      .notNull()
      .references(() => coursCommentaires.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.commentaireId, table.userId] })]
);

export const forumDiscussions = pgTable("forum_discussions", {
  id: uuid("id").defaultRandom().primaryKey(),
  matiereId: uuid("matiere_id").references(() => matieres.id, { onDelete: "set null" }),
  chapitreId: uuid("chapitre_id").references(() => chapitres.id, { onDelete: "set null" }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  espace: text("espace").notNull().default("scolaire"),
  titre: text("titre").notNull(),
  contenu: text("contenu"),
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  isResolved: boolean("is_resolved").notNull().default(false),
  reponsesCount: integer("reponses_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const forumReponses = pgTable("forum_reponses", {
  id: uuid("id").defaultRandom().primaryKey(),
  discussionId: uuid("discussion_id")
    .notNull()
    .references(() => forumDiscussions.id, { onDelete: "cascade" }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  contenu: text("contenu"),
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  isValidated: boolean("is_validated").notNull().default(false),
  isTeacherReply: boolean("is_teacher_reply").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    enseignantId: uuid("enseignant_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    matiereId: uuid("matiere_id").references(() => matieres.id, { onDelete: "set null" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("conversations_eleve_enseignant_uidx").on(table.eleveId, table.enseignantId)]
);

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  contenu: text("contenu"),
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  attachmentUrl: text("attachment_url"),
  attachmentName: text("attachment_name"),
  attachmentSizeBytes: bigint("attachment_size_bytes", { mode: "number" }),
  isRead: boolean("is_read").notNull().default(false),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// 7. Domaine E : Abonnements & Modération
// ----------------------------------------------------------------------------
export const abonnements = pgTable("abonnements", {
  id: uuid("id").defaultRandom().primaryKey(),
  eleveId: uuid("eleve_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  planNom: text("plan_nom").notNull().default("Pack Terminale Complet"),
  statut: abonnementStatusEnum("statut").notNull().default("en_attente"),
  dateDebut: timestamp("date_debut", { withTimezone: true }),
  dateFin: timestamp("date_fin", { withTimezone: true }),
  montantXof: integer("montant_xof").notNull(),
  methodePaiement: paiementMethodeEnum("methode_paiement").notNull(),
  paytechRef: text("paytech_ref").unique(),
  paytechToken: text("paytech_token"),
  validatedBy: uuid("validated_by").references(() => profiles.id, { onDelete: "set null" }),
  validatedAt: timestamp("validated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const signalements = pgTable("signalements", {
  id: uuid("id").defaultRandom().primaryKey(),
  targetType: signalementTargetTypeEnum("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  reporterId: uuid("reporter_id").references(() => profiles.id, { onDelete: "set null" }),
  motif: text("motif").notNull(),
  extrait: text("extrait"),
  statut: signalementStatusEnum("statut").notNull().default("en_attente"),
  treatedBy: uuid("treated_by").references(() => profiles.id, { onDelete: "set null" }),
  treatedAt: timestamp("treated_at", { withTimezone: true }),
  notesModeration: text("notes_moderation"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ----------------------------------------------------------------------------
// 8. Domaine F : Centre de Notifications In-App
// ----------------------------------------------------------------------------
export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull().default("system"),
  title: text("title").notNull(),
  body: text("body"),
  linkUrl: text("link_url"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const religionDocuments = pgTable("religion_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  titre: text("titre").notNull(),
  type: text("type").notNull().default("document"),
  categorie: text("categorie").notNull().default("islam"),
  description: text("description").notNull().default(""),
  fichierUrl: text("fichier_url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  tailleOctets: integer("taille_octets").notNull().default(0),
  nombrePages: integer("nombre_pages"),
  dureeSecondes: integer("duree_secondes").notNull().default(0),
  vuesCount: integer("vues_count").notNull().default(0),
  auteurId: uuid("auteur_id").references(() => profiles.id, { onDelete: "set null" }),
  statut: publicationStatusEnum("statut").notNull().default("publie"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const religionCommentaires = pgTable("religion_commentaires", {
  id: uuid("id").defaultRandom().primaryKey(),
  contenuId: uuid("contenu_id")
    .notNull()
    .references(() => religionDocuments.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => religionCommentaires.id, {
    onDelete: "cascade",
  }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  contenu: text("contenu"),
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  videoTimestampSeconds: integer("video_timestamp_seconds"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const religionCommentairesLikes = pgTable(
  "religion_commentaires_likes",
  {
    commentaireId: uuid("commentaire_id")
      .notNull()
      .references(() => religionCommentaires.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.commentaireId, table.userId] })]
);

// ----------------------------------------------------------------------------
// 9. Accès Découverte (1 vidéo gratuite par matière pour élèves non abonnés)
// ----------------------------------------------------------------------------
export const freeVideoUnlocks = pgTable(
  "free_video_unlocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    matiereId: uuid("matiere_id")
      .notNull()
      .references(() => matieres.id, { onDelete: "cascade" }),
    coursId: uuid("cours_id")
      .notNull()
      .references(() => cours.id, { onDelete: "cascade" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("free_video_unlocks_eleve_matiere_uidx").on(
      table.eleveId,
      table.matiereId
    ),
  ]
);

// ----------------------------------------------------------------------------
// 10. Codes de Parrainage (créés par l'admin, utilisables à l'inscription)
// ----------------------------------------------------------------------------
export const codesParrainage = pgTable("codes_parrainage", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  label: text("label").notNull().default(""),
  description: text("description").notNull().default(""),
  maxUtilisations: integer("max_utilisations"),
  utilisationsCount: integer("utilisations_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const parrainageUtilisations = pgTable(
  "parrainage_utilisations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    codeId: uuid("code_id")
      .notNull()
      .references(() => codesParrainage.id, { onDelete: "cascade" }),
    eleveId: uuid("eleve_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("parrainage_utilisations_eleve_uidx").on(table.eleveId)]
);

// ----------------------------------------------------------------------------
// 11. Avis Utilisateurs (soumis par les élèves, consultés en interne par l'admin)
// ----------------------------------------------------------------------------
export const avisUtilisateurs = pgTable("avis_utilisateurs", {
  id: uuid("id").defaultRandom().primaryKey(),
  eleveId: uuid("eleve_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  note: smallint("note").notNull(),
  categorie: text("categorie").notNull().default("cours"),
  commentaire: text("commentaire").notNull(),
  pole: text("pole").notNull().default("ecole"),
  statut: text("statut").notNull().default("nouveau"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
