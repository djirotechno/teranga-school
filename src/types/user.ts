export type UserRole = 'eleve' | 'enseignant' | 'admin';
export type AdminModule = 'utilisateurs' | 'abonnements' | 'contenus' | 'moderation';
export type AdminPermissionLevel = 'none' | 'read' | 'write';

export interface AdminPermissions {
  is_super_admin: boolean;
  modules: Record<AdminModule, AdminPermissionLevel>;
}
export type UserPole = 'ecole' | 'religion';
export type AccountStatus = 'actif' | 'en_attente' | 'suspendu';
export type NiveauScolaire =
  | 'Terminale'
  | 'Première'
  | 'Seconde'
  | 'Troisième'
  | 'Autre';
export type SerieScolaire = 'L' | 'L1' | 'L2' | 'S' | 'S1' | 'S2' | 'G' | 'Autre';

export type AbonnementStatus = 'actif' | 'en_attente' | 'a_renouveler' | 'expire';
export type PaiementMethode = 'wave' | 'orange_money' | 'manuel';

export interface UserPreferences {
  wolof_support: boolean;
  notif_forum: boolean;
  notif_cours: boolean;
  notif_rappels: boolean;
  pole?: UserPole;
}

export function getUserPole(preferences?: Partial<UserPreferences> | null): UserPole {
  return preferences?.pole === 'religion' ? 'religion' : 'ecole';
}

export interface Profile {
  id: string;
  role: UserRole;
  pole?: UserPole;
  full_name: string;
  email: string | null;
  phone: string | null;
  ville: string | null;
  etablissement: string | null;
  niveau: NiveauScolaire | null;
  serie: SerieScolaire | null;
  avatar_url: string | null;
  statut: AccountStatus;
  preferences: UserPreferences;
  admin_permissions?: AdminPermissions | null;
  created_at: string;
  updated_at: string;
}

export interface Abonnement {
  id: string;
  eleve_id: string;
  plan_nom: string;
  statut: AbonnementStatus;
  date_debut: string | null;
  date_fin: string | null;
  montant_xof: number;
  methode_paiement: PaiementMethode;
  paytech_ref: string | null;
  validated_by: string | null;
  validated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  pole?: UserPole;
  niveau: NiveauScolaire | null;
  serie: SerieScolaire | null;
  statut: AccountStatus;
  ville?: string | null;
  etablissement?: string | null;
  admin_permissions?: AdminPermissions | null;
  created_at?: string;
}

export interface AdminSubscriptionRow {
  id: string;
  eleve_id: string;
  eleveName: string;
  elevePole?: UserPole;
  elevePhone?: string | null;
  eleveEmail?: string | null;
  plan_nom: string;
  statut: AbonnementStatus;
  date_debut?: string | null;
  date_fin: string | null;
  montant_xof: number;
  methode_paiement: PaiementMethode;
  paytech_ref: string | null;
  paytech_token?: string | null;
  validated_by?: string | null;
  validated_by_name?: string | null;
  validated_at?: string | null;
  created_at?: string;
}

export interface StudentOption {
  id: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  niveau?: NiveauScolaire | null;
  serie?: SerieScolaire | null;
}

export function getHomePathForRole(
  role?: UserRole | null,
  pole?: UserPole | null
): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'enseignant':
      return '/enseignant';
    case 'eleve':
    default:
      return pole === 'religion' ? '/religion' : '/accueil';
  }
}
