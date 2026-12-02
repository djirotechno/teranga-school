export type MatiereStatus = 'disponible' | 'bientot_disponible';
export type CoursType = 'video' | 'document';
export type PublicationStatus = 'brouillon' | 'publie' | 'archive';
export type DocumentCategory = 'pdf' | 'fiche' | 'fascicule' | 'annales';
export type ExerciceType = 'qcm' | 'dissertation' | 'entrainement' | 'devoir';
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

export interface CoursItem {
  id: string;
  titre: string;
  description: string;
  type: CoursType;
  media_url: string | null;
  thumbnail_url: string | null;
  duree_secondes: number;
  vues_count: number;
  statut: PublicationStatus;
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
