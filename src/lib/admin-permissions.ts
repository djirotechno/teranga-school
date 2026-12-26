import { z } from "zod";
import type {
  AdminModule,
  AdminPermissionLevel,
  AdminPermissions,
  UserRole,
} from "@/types/user";

export const ADMIN_MODULES: readonly AdminModule[] = [
  "utilisateurs",
  "abonnements",
  "contenus",
  "moderation",
] as const;

export const ADMIN_MODULE_LABELS: Record<AdminModule, string> = {
  utilisateurs: "Utilisateurs",
  abonnements: "Abonnements & Parrainage",
  contenus: "Contenus & Matières",
  moderation: "Modération & Avis",
};

export const ADMIN_LEVEL_LABELS: Record<AdminPermissionLevel, string> = {
  none: "Aucun",
  read: "Lecture",
  write: "Modification",
};

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  is_super_admin: true,
  modules: {
    utilisateurs: "write",
    abonnements: "write",
    contenus: "write",
    moderation: "write",
  },
};

export const READ_ONLY_ADMIN_PERMISSIONS: AdminPermissions = {
  is_super_admin: false,
  modules: {
    utilisateurs: "read",
    abonnements: "read",
    contenus: "read",
    moderation: "read",
  },
};

export const adminPermissionLevelSchema = z.enum(["none", "read", "write"]);

export const adminPermissionsSchema = z.object({
  is_super_admin: z.boolean().default(false),
  modules: z.object({
    utilisateurs: adminPermissionLevelSchema.default("none"),
    abonnements: adminPermissionLevelSchema.default("none"),
    contenus: adminPermissionLevelSchema.default("none"),
    moderation: adminPermissionLevelSchema.default("none"),
  }),
});

function isValidLevel(value: unknown): value is AdminPermissionLevel {
  return value === "none" || value === "read" || value === "write";
}

/**
 * Résout les permissions effectives d'un compte.
 * Rétrocompatibilité : un compte admin existant sans `admin_permissions` (null/undefined)
 * est traité comme Super Administrateur afin de ne jamais verrouiller un admin existant.
 */
export function resolveAdminPermissions(
  role?: UserRole | null,
  raw?: Partial<AdminPermissions> | null
): AdminPermissions | null {
  if (role !== "admin") return null;

  if (!raw || typeof raw !== "object") {
    return {
      is_super_admin: true,
      modules: { ...FULL_ADMIN_PERMISSIONS.modules },
    };
  }

  if (raw.is_super_admin === true) {
    return {
      is_super_admin: true,
      modules: { ...FULL_ADMIN_PERMISSIONS.modules },
    };
  }

  const rawModules = (raw.modules ?? {}) as Partial<Record<AdminModule, unknown>>;

  return {
    is_super_admin: false,
    modules: {
      utilisateurs: isValidLevel(rawModules.utilisateurs) ? rawModules.utilisateurs : "none",
      abonnements: isValidLevel(rawModules.abonnements) ? rawModules.abonnements : "none",
      contenus: isValidLevel(rawModules.contenus) ? rawModules.contenus : "none",
      moderation: isValidLevel(rawModules.moderation) ? rawModules.moderation : "none",
    },
  };
}

export function isSuperAdmin(
  role?: UserRole | null,
  raw?: Partial<AdminPermissions> | null
): boolean {
  const resolved = resolveAdminPermissions(role, raw);
  return Boolean(resolved?.is_super_admin);
}

export function hasAdminPermission(
  role: UserRole | null | undefined,
  raw: Partial<AdminPermissions> | null | undefined,
  module: AdminModule,
  required: "read" | "write"
): boolean {
  const resolved = resolveAdminPermissions(role, raw);
  if (!resolved) return false;
  if (resolved.is_super_admin) return true;

  const level = resolved.modules[module];
  if (required === "write") return level === "write";
  return level === "read" || level === "write";
}
