import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminPermissions, profiles, user } from "@/db/schema";
import {
  ensureAdminPermissionsTable,
  requireAdminPermission,
} from "@/lib/auth-guard";
import {
  adminPermissionsSchema,
  READ_ONLY_ADMIN_PERMISSIONS,
  resolveAdminPermissions,
} from "@/lib/admin-permissions";

export const dynamic = "force-dynamic";

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2, "Le nom complet est requis.").max(120),
  role: z.enum(["eleve", "enseignant", "admin"]),
  statut: z.enum(["actif", "en_attente", "suspendu"]),
  niveau: z.enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"]),
  pole: z.enum(["ecole", "religion"]).optional(),
  admin_permissions: adminPermissionsSchema.optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const {
    profile: actorProfile,
    permissions: actorPermissions,
    errorResponse,
  } = await requireAdminPermission("utilisateurs", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const [existingProf] = await db
      .select({
        id: profiles.id,
        role: profiles.role,
        preferences: profiles.preferences,
      })
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1);

    if (!existingProf) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    const touchesAdminPrivileges =
      existingProf.role === "admin" ||
      d.role === "admin" ||
      d.admin_permissions !== undefined;

    if (touchesAdminPrivileges && !actorPermissions.is_super_admin) {
      return NextResponse.json(
        {
          error:
            "Seul un Super Administrateur peut modifier un compte administrateur ou ses droits.",
        },
        { status: 403 }
      );
    }

    // Protection anti-auto-verrouillage du Super Admin
    if (id === actorProfile.id) {
      if (d.role !== "admin" || d.statut !== "actif") {
        return NextResponse.json(
          { error: "Vous ne pouvez pas retirer votre propre rôle admin ni suspendre votre compte." },
          { status: 400 }
        );
      }
      if (d.admin_permissions && !d.admin_permissions.is_super_admin) {
        return NextResponse.json(
          { error: "Vous ne pouvez pas retirer votre propre statut de Super Administrateur." },
          { status: 400 }
        );
      }
    }

    let nextPreferences: typeof profiles.$inferInsert.preferences | undefined;
    if (d.pole) {
      nextPreferences = {
        wolof_support: existingProf.preferences?.wolof_support ?? false,
        notif_forum: existingProf.preferences?.notif_forum ?? true,
        notif_cours: existingProf.preferences?.notif_cours ?? true,
        notif_rappels: existingProf.preferences?.notif_rappels ?? true,
        pole: d.pole,
      };
    }

    await ensureAdminPermissionsTable();

    await db
      .update(profiles)
      .set({
        fullName: d.full_name,
        role: d.role,
        statut: d.statut,
        niveau: d.niveau,
        ...(nextPreferences ? { preferences: nextPreferences } : {}),
      })
      .where(eq(profiles.id, id));

    await db
      .update(user)
      .set({
        name: d.full_name,
        role: d.role,
        niveau: d.niveau,
      })
      .where(eq(user.id, id));

    if (d.role === "admin") {
      if (d.admin_permissions) {
        const normalized = resolveAdminPermissions("admin", d.admin_permissions)!;
        await db
          .insert(adminPermissions)
          .values({
            userId: id,
            isSuperAdmin: normalized.is_super_admin,
            modules: normalized.modules,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: adminPermissions.userId,
            set: {
              isSuperAdmin: normalized.is_super_admin,
              modules: normalized.modules,
              updatedAt: new Date(),
            },
          });
      } else if (existingProf.role !== "admin") {
        // Promotion vers admin sans matrice explicite : lecture seule par défaut
        await db
          .insert(adminPermissions)
          .values({
            userId: id,
            isSuperAdmin: false,
            modules: READ_ONLY_ADMIN_PERMISSIONS.modules,
            updatedAt: new Date(),
          })
          .onConflictDoNothing();
      }
    } else if (existingProf.role === "admin") {
      // Rétrogradation hors admin : nettoyage des permissions admin
      await db.delete(adminPermissions).where(eq(adminPermissions.userId, id));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/admin/utilisateurs/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour cet utilisateur." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const {
    profile,
    permissions: actorPermissions,
    errorResponse,
  } = await requireAdminPermission("utilisateurs", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant utilisateur invalide." }, { status: 400 });
  }

  if (id === profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas supprimer votre propre compte administrateur." },
      { status: 400 }
    );
  }

  const [target] = await db
    .select({ id: profiles.id, role: profiles.role })
    .from(profiles)
    .where(eq(profiles.id, id))
    .limit(1);

  if (target?.role === "admin" && !actorPermissions.is_super_admin) {
    return NextResponse.json(
      { error: "Seul un Super Administrateur peut supprimer un compte administrateur." },
      { status: 403 }
    );
  }

  // Supprimer dans "user" (cascade sur profiles, session, account, admin_permissions)
  const deleted = await db
    .delete(user)
    .where(eq(user.id, id))
    .returning({ id: user.id });

  if (deleted.length === 0) {
    await db.delete(profiles).where(eq(profiles.id, id));
  }

  return NextResponse.json({ ok: true });
}
