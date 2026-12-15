export type SignalementTargetType =
  | 'forum_discussion'
  | 'forum_reponse'
  | 'bibliotheque'
  | 'commentaire'
  | 'message';

export type SignalementStatus = 'en_attente' | 'traite' | 'rejete';

export interface ForumReply {
  id: string;
  authorId?: string;
  authorName: string;
  authorRole: 'Élève' | 'Enseignant';
  avatarInitials: string;
  time: string;
  content: string;
  hasAudio?: boolean;
  audioUrl?: string | null;
  audioDuration?: string;
  audioDurationSeconds?: number | null;
  isValidated?: boolean;
}

export interface ForumTopic {
  id: string;
  authorId?: string;
  title: string;
  author: string;
  authorRole: 'Élève' | 'Enseignant';
  avatarInitials: string;
  time: string;
  tag: string;
  matiereId?: string | null;
  matiereNom?: string | null;
  chapitreId?: string | null;
  chapter?: string;
  content: string;
  answers: number;
  isSolved?: boolean;
  hasAudio?: boolean;
  audioUrl?: string | null;
  audioDuration?: string;
  audioDurationSeconds?: number | null;
  replies: ForumReply[];
}

export interface ChatAttachment {
  title: string;
  format: string;
  size: string;
  url?: string | null;
  sizeBytes?: number | null;
}

export interface ChatMessage {
  id: string;
  senderId?: string;
  sender: 'teacher' | 'student';
  text?: string;
  audioUrl?: string | null;
  audioDuration?: string;
  audioDurationSeconds?: number | null;
  attachment?: ChatAttachment;
  time: string;
}

export interface Conversation {
  id: string;
  teacher: string;
  initials: string;
  role: string;
  subject: string;
  lastMessage: string;
  time: string;
  unread: boolean;
  messages: ChatMessage[];
}

export interface TeacherOption {
  id: string;
  full_name: string;
  matiere_id?: string | null;
  matiere_nom?: string | null;
  matieres?: Array<{ id: string; nom: string }>;
}

export interface StudentOption {
  id: string;
  full_name: string;
  niveau?: string | null;
  serie?: string | null;
}

export interface TeacherConvMessage {
  id: string;
  senderId?: string;
  sender: 'teacher' | 'student';
  text?: string;
  audioUrl?: string | null;
  audioDuration?: string;
  audioDurationSeconds?: number | null;
  attachment?: ChatAttachment;
  time: string;
}

export interface TeacherConv {
  id: string;
  eleveId?: string;
  studentName: string;
  studentClass: string;
  subject?: string;
  initials: string;
  unread: boolean;
  lastMessage: string;
  time: string;
  messages: TeacherConvMessage[];
}

export interface SignalementItem {
  id: string;
  target_id?: string;
  target_type: SignalementTargetType;
  motif: string;
  extrait: string | null;
  statut: SignalementStatus;
  reporterName: string;
  created_at: string;
}
