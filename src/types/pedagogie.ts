export type MatiereStatus = 'disponible' | 'bientot_disponible';
export type CoursType = 'video' | 'document';
export type PublicationStatus = 'brouillon' | 'publie' | 'archive';
export type DocumentCategory = 'pdf' | 'fiche' | 'fascicule' | 'annales';
export type ExerciceType = 'qcm' | 'dissertation' | 'entrainement' | 'devoir' | 'epreuve_bac';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizData {
  questions: QuizQuestion[];
  source?: 'manual' | 'ai';
  bacSession?: string;
  bacSerie?: string;
}
export type ExerciceDifficulty = 'facile' | 'moyen' | 'difficile';
export type SoumissionStatus = 'a_faire' | 'envoye' | 'corrige';

export interface MatiereOption {
  id: string;
  nom: string;
  slug: string;
}

export interface MatiereCatalogItem {
  id: string;
  nom: string;
  slug: string;
  description: string;
  niveau_cible: string;
  couleur_bg: string;
  couleur_text: string;
  couleur_border: string;
  statut: MatiereStatus;
  ordre: number;
  chaptersCount: number;
  videosCount: number;
  previewChapters: string[];
  isNotified: boolean;
}

export interface ChapitreOption {
  id: string;
  matiere_id: string;
  numero: string;
  titre: string;
  slug: string;
}

export interface SousChapitreOption {
  id: string;
  chapitre_id: string;
  numero: string;
  titre: string;
  slug: string;
  objectif: string;
  ordre: number;
}

export interface CoursItem {
  id: string;
  chapitre_id?: string;
  sous_chapitre_id?: string | null;
  sous_chapitre?: {
    id: string;
    numero: string;
    titre: string;
  } | null;
  titre: string;
  description: string;
  type: CoursType;
  media_url: string | null;
  thumbnail_url: string | null;
  duree_secondes: number;
  vues_count: number;
  likes_count?: number;
  is_liked?: boolean;
  commentaires_count?: number;
  statut: PublicationStatus;
  published_at: string | null;
  created_at: string;
  chapitres: {
    titre: string;
    niveau: string;
    serie: string | null;
    matieres: {
      nom: string;
      couleur_bg: string;
      couleur_text: string;
    } | null;
  } | null;
}

export interface BibliothequeApiDoc {
  id: string;
  titre: string;
  slug: string;
  description: string;
  categorie: DocumentCategory;
  fichier_url: string;
  taille_octets: number;
  nombre_pages: number | null;
  telechargements_count: number;
  matiere_nom: string;
  matiere_slug: string;
  created_at: string;
}

export interface ExerciseItem {
  exerciceId: string;
  soumissionId?: string;
  title: string;
  subject: string;
  subtitle: string;
  status: 'todo' | 'submitted' | 'corrected';
  statusLabel: string;
  deadline?: string;
  iconBg: string;
  iconColor: string;
  iconType: 'file' | 'check';
  teacher?: string;
  instructions?: string;
  grade?: string;
  teacherFeedback?: string;
  submittedFile?: string;
}

export interface SubjectProgress {
  name: string;
  progress: number;
  hours: string;
  gradient: string;
  dotColor: string;
}

export interface ProgressionResumeItem {
  cours_id: string;
  cours_titre: string;
  chapitre_slug: string;
  matiere_nom: string;
  matiere_slug: string;
  thumbnail_url: string | null;
  duree_secondes: number;
  pourcentage: number;
  derniere_position_secondes: number;
  last_accessed_at: string;
}

export interface EleveSuiviItem {
  id: string;
  name: string;
  initials: string;
  classe: string;
  statut: string;
  devoir: string;
  noteMoyenne: string;
  progression: string;
  urgent: boolean;
}

export interface MatiereChapitreSummary {
  id: string;
  numero: string;
  titre: string;
  slug: string;
  objectif: string;
  niveau: string;
  serie: string | null;
  ordre: number;
  videosCount: number;
  documentsCount: number;
  totalDurationSeconds: number;
  averageProgress: number;
}

export interface MatiereDetailApiResponse {
  matiere: {
    id: string;
    nom: string;
    slug: string;
    description: string;
    niveau_cible: string;
    couleur_bg: string;
    couleur_text: string;
    couleur_border: string;
    statut: MatiereStatus;
    ordre: number;
    isNotified: boolean;
  };
  chapitres: MatiereChapitreSummary[];
}

export interface ChapitreCoursApiItem {
  id: string;
  sous_chapitre_id?: string | null;
  titre: string;
  description: string;
  type: CoursType;
  media_url: string | null;
  thumbnail_url: string | null;
  duree_secondes: number;
  vues_count: number;
  likes_count?: number;
  is_liked?: boolean;
  commentaires_count?: number;
  ordre: number;
  enseignant_nom: string | null;
  pourcentage: number;
  derniere_position_secondes: number;
  is_locked?: boolean;
  is_free_preview?: boolean;
}

export interface ChapitreExerciceApiItem {
  id: string;
  titre: string;
  consignes: string;
  type: ExerciceType;
  difficulte: ExerciceDifficulty;
  fichier_joint_url: string | null;
  has_correction?: boolean;
  correction_texte?: string | null;
  correction_fichier_url?: string | null;
  date_limite: string | null;
  soumission: {
    id: string;
    statut: SoumissionStatus;
    note: string | null;
    soumis_at: string | null;
    corrige_at: string | null;
  } | null;
}

export interface ChapitreRessourceApiItem {
  id: string;
  titre: string;
  slug: string;
  description: string;
  categorie: DocumentCategory;
  fichier_url: string;
  taille_octets: number;
  nombre_pages: number | null;
  telechargements_count: number;
}

export interface ChapitreDetailApiResponse {
  matiere: {
    id: string;
    nom: string;
    slug: string;
    description: string;
    niveau_cible: string;
    couleur_bg: string;
    couleur_text: string;
    couleur_border: string;
    statut: MatiereStatus;
  };
  chapitre: {
    id: string;
    numero: string;
    titre: string;
    slug: string;
    objectif: string;
    niveau: string;
    serie: string | null;
    ordre: number;
  };
  sous_chapitres?: SousChapitreOption[];
  cours: ChapitreCoursApiItem[];
  exercices: ChapitreExerciceApiItem[];
  ressources: ChapitreRessourceApiItem[];
  discussionsCount: number;
  has_active_subscription?: boolean;
}

export interface CoursCommentaireApiItem {
  id: string;
  cours_id: string;
  parent_id?: string | null;
  author_id: string;
  author_name: string;
  author_role: 'eleve' | 'enseignant' | 'admin';
  contenu: string | null;
  audio_url: string | null;
  audio_duration: number | null;
  video_timestamp_seconds?: number | null;
  helpful_count?: number;
  is_helpful?: boolean;
  created_at: string;
  updated_at?: string | null;
}

export interface BibliothequeDetailApiDoc extends BibliothequeApiDoc {
  couleur_bg: string;
  couleur_text: string;
  chapitre_titre: string | null;
  chapitre_slug: string | null;
  enseignant_nom: string | null;
}
