import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { adminPermissions, profiles } from "@/db/schema";
import {
  hasAdminPermission,
  isSuperAdmin,
  resolveAdminPermissions,
} from "@/lib/admin-permissions";
import type { AdminModule, AdminPermissions, UserRole } from "@/types/user";

export type { UserRole };

const globalForAdminPerms = globalThis as unknown as {
  terangaAdminPermsTableReady?: Promise<void>;
};

/**
 * Garantit la présence de la table `public.admin_permissions` de manière idempotente.
 */
export async function ensureAdminPermissionsTable(): Promise<void> {
  if (!globalForAdminPerms.terangaAdminPermsTableReady) {
    globalForAdminPerms.terangaAdminPermsTableReady = (async () => {
      const existing = await db.execute(sql`
        SELECT to_regclass('public.admin_permissions') AS tbl;
      `);
      const firstRow = existing.rows[0] as { tbl?: string | null } | undefined;
      if (firstRow?.tbl) {
        return;
      }

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.admin_permissions (
          user_id        UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
          is_super_admin BOOLEAN NOT NULL DEFAULT false,
          modules        JSONB NOT NULL,
          updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
    })().catch((err) => {
      globalForAdminPerms.terangaAdminPermsTableReady = undefined;
      throw err;
    });
  }
  await globalForAdminPerms.terangaAdminPermsTableReady;
}

export async function getAdminPermissionsForUser(
  userId: string,
  role: UserRole
): Promise<AdminPermissions | null> {
  if (role !== "admin") return null;

  await ensureAdminPermissionsTable();

  const [row] = await db
    .select({
      isSuperAdmin: adminPermissions.isSuperAdmin,
      modules: adminPermissions.modules,
    })
    .from(adminPermissions)
    .where(eq(adminPermissions.userId, userId))
    .limit(1);

  if (!row) {
    // Rétrocompatibilité : un admin existant sans entrée est Super Admin par défaut
    return resolveAdminPermissions("admin", null);
  }

  return resolveAdminPermissions("admin", {
    is_super_admin: row.isSuperAdmin,
    modules: row.modules,
  });
}

export async function getServerSession() {
  const reqHeaders = await headers();
  return auth.api.getSession({ headers: reqHeaders });
}

export async function getCurrentProfile() {
  const session = await getServerSession();
  if (!session?.user?.id) return null;

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, session.user.id))
    .limit(1);

  return profile ?? null;
}

export async function requireApiAuth(allowedRoles?: UserRole[]) {
  const profile = await getCurrentProfile();

  if (!profile) {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Authentification requise." },
        { status: 401 }
      ),
    };
  }

  if (profile.statut === "suspendu") {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Compte suspendu. Contactez l'administration." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Accès interdit pour votre rôle." },
        { status: 403 }
      ),
    };
  }

  return { profile, errorResponse: null };
}

export async function requireAdminPermission(
  module: AdminModule,
  level: "read" | "write"
): Promise<
  | {
      profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>;
      permissions: AdminPermissions;
      errorResponse: null;
    }
  | {
      profile: null;
      permissions: null;
      errorResponse: NextResponse;
    }
> {
  const { profile, errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse || !profile) {
    return {
      profile: null,
      permissions: null,
      errorResponse:
        errorResponse ??
        NextResponse.json({ error: "Authentification requise." }, { status: 401 }),
    };
  }

  const permissions = await getAdminPermissionsForUser(profile.id, profile.role);
  if (!permissions || !hasAdminPermission(profile.role, permissions, module, level)) {
    return {
      profile: null,
      permissions: null,
      errorResponse: NextResponse.json(
        {
          error:
            level === "write"
              ? "Droit de modification requis pour cette action (votre compte est en lecture seule sur ce module)."
              : "Vous n'avez pas l'autorisation d'accéder à ce module.",
        },
        { status: 403 }
      ),
    };
  }

  return { profile, permissions, errorResponse: null };
}

export async function requireSuperAdmin() {
  const { profile, errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse || !profile) {
    return {
      profile: null,
      errorResponse:
        errorResponse ??
        NextResponse.json({ error: "Authentification requise." }, { status: 401 }),
    };
  }

  const permissions = await getAdminPermissionsForUser(profile.id, profile.role);
  if (!isSuperAdmin(profile.role, permissions)) {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Action réservée au Super Administrateur." },
        { status: 403 }
      ),
    };
  }

  return { profile, errorResponse: null };
}
