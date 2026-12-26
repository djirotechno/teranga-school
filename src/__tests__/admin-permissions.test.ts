import { describe, it, expect } from "vitest";
import {
  FULL_ADMIN_PERMISSIONS,
  READ_ONLY_ADMIN_PERMISSIONS,
  hasAdminPermission,
  isSuperAdmin,
  resolveAdminPermissions,
} from "@/lib/admin-permissions";

describe("admin-permissions", () => {
  it("retourne null pour les rôles non-admin", () => {
    expect(resolveAdminPermissions("eleve", FULL_ADMIN_PERMISSIONS)).toBeNull();
    expect(resolveAdminPermissions("enseignant", FULL_ADMIN_PERMISSIONS)).toBeNull();
    expect(hasAdminPermission("eleve", FULL_ADMIN_PERMISSIONS, "utilisateurs", "read")).toBe(false);
    expect(isSuperAdmin("enseignant", FULL_ADMIN_PERMISSIONS)).toBe(false);
  });

  it("traite un admin existant sans entrée (null/undefined) comme Super Admin par rétrocompatibilité", () => {
    const resolved = resolveAdminPermissions("admin", null);
    expect(resolved?.is_super_admin).toBe(true);
    expect(isSuperAdmin("admin", null)).toBe(true);
    expect(hasAdminPermission("admin", null, "utilisateurs", "write")).toBe(true);
    expect(hasAdminPermission("admin", null, "abonnements", "write")).toBe(true);
    expect(hasAdminPermission("admin", null, "contenus", "write")).toBe(true);
    expect(hasAdminPermission("admin", null, "moderation", "write")).toBe(true);
  });

  it("applique strictement les droits lecture seule vs modification par module", () => {
    const delegated = {
      is_super_admin: false,
      modules: {
        utilisateurs: "read" as const,
        abonnements: "write" as const,
        contenus: "none" as const,
        moderation: "read" as const,
      },
    };

    expect(isSuperAdmin("admin", delegated)).toBe(false);

    // utilisateurs: read only
    expect(hasAdminPermission("admin", delegated, "utilisateurs", "read")).toBe(true);
    expect(hasAdminPermission("admin", delegated, "utilisateurs", "write")).toBe(false);

    // abonnements: write (inclut read)
    expect(hasAdminPermission("admin", delegated, "abonnements", "read")).toBe(true);
    expect(hasAdminPermission("admin", delegated, "abonnements", "write")).toBe(true);

    // contenus: none
    expect(hasAdminPermission("admin", delegated, "contenus", "read")).toBe(false);
    expect(hasAdminPermission("admin", delegated, "contenus", "write")).toBe(false);

    // moderation: read only
    expect(hasAdminPermission("admin", delegated, "moderation", "read")).toBe(true);
    expect(hasAdminPermission("admin", delegated, "moderation", "write")).toBe(false);
  });

  it("force tous les modules à write lorsqu'is_super_admin est true", () => {
    const resolved = resolveAdminPermissions("admin", {
      is_super_admin: true,
      modules: {
        utilisateurs: "none",
        abonnements: "none",
        contenus: "none",
        moderation: "none",
      },
    });
    expect(resolved?.is_super_admin).toBe(true);
    expect(resolved?.modules).toEqual(FULL_ADMIN_PERMISSIONS.modules);
  });

  it("READ_ONLY_ADMIN_PERMISSIONS donne uniquement read partout", () => {
    expect(isSuperAdmin("admin", READ_ONLY_ADMIN_PERMISSIONS)).toBe(false);
    expect(hasAdminPermission("admin", READ_ONLY_ADMIN_PERMISSIONS, "utilisateurs", "read")).toBe(true);
    expect(hasAdminPermission("admin", READ_ONLY_ADMIN_PERMISSIONS, "utilisateurs", "write")).toBe(false);
    expect(hasAdminPermission("admin", READ_ONLY_ADMIN_PERMISSIONS, "abonnements", "write")).toBe(false);
  });
});
