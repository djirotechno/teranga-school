import { NextResponse } from "next/server";
import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db } from "@/db";
import { account, adminPermissions, enseignantMatieres, matieres, profiles, user } from "@/db/schema";
import { ensureAdminPermissionsTable, requireAdminPermission } from "@/lib/auth-guard";
import {
  adminPermissionsSchema,
  READ_ONLY_ADMIN_PERMISSIONS,
  resolveAdminPermissions,
} from "@/lib/admin-permissions";
import { getUserPole } from "@/types/user";
import {
  getPhoneLookupCandidates,
  normalizePhoneNumber,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  role: z.enum(["eleve", "enseignant", "admin"]).optional().default("enseignant"),
  full_name: z
    .string()
    .trim()
    .min(2, "Le nom complet doit contenir au moins 2 caractères.")
    .max(120),
  phone: z
    .string()
    .trim()
    .min(6, "Le numéro de téléphone est obligatoire.")
    .max(30),
  email: z
    .string()
    .trim()
    .max(255)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, {
      message: "Veuillez saisir une adresse e-mail valide (ou laisser le champ vide).",
    }),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128),
  niveau: z
    .enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"])
    .optional(),
  serie: z
    .enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"])
    .optional(),
  pole: z.enum(["ecole", "religion"]).optional().default("ecole"),
  matiere_ids: z.array(z.string().uuid()).optional().default([]),
  admin_permissions: adminPermissionsSchema.optional(),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("utilisateurs", "read");
  if (errorResponse) return errorResponse;

  await ensureAdminPermissionsTable();

  const [rows, permRows] = await Promise.all([
    db
      .select({
        id: profiles.id,
        full_name: profiles.fullName,
        email: profiles.email,
        phone: profiles.phone,
        role: profiles.role,
        niveau: profiles.niveau,
        serie: profiles.serie,
        statut: profiles.statut,
        ville: profiles.ville,
        etablissement: profiles.etablissement,
        preferences: profiles.preferences,
        created_at: profiles.createdAt,
      })
      .from(profiles)
      .orderBy(desc(profiles.createdAt)),
    db
      .select({
        userId: adminPermissions.userId,
        isSuperAdmin: adminPermissions.isSuperAdmin,
        modules: adminPermissions.modules,
      })
      .from(adminPermissions),
  ]);

  const permMap = new Map(
    permRows.map((p) => [
      p.userId,
      { is_super_admin: p.isSuperAdmin, modules: p.modules },
    ])
  );

  return NextResponse.json({
    users: rows.map((r) => ({
      id: r.id,
      full_name: r.full_name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      pole: getUserPole(r.preferences),
      niveau: r.niveau,
      serie: r.serie,
      statut: r.statut,
      ville: r.ville,
      etablissement: r.etablissement,
      admin_permissions:
        r.role === "admin"
          ? resolveAdminPermissions("admin", permMap.get(r.id) ?? null)
          : null,
      created_at: r.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const { permissions: actorPermissions, errorResponse } = await requireAdminPermission(
    "utilisateurs",
    "write"
  );
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const {
      role,
      full_name,
      password,
      email: optionalEmail,
      matiere_ids,
      pole,
      admin_permissions: requestedAdminPerms,
    } = parsed.data;

    if (role === "admin" && !actorPermissions.is_super_admin) {
      return NextResponse.json(
        { error: "Seul un Super Administrateur peut créer un compte administrateur." },
        { status: 403 }
      );
    }

    const resolvedAdminPerms =
      role === "admin"
        ? resolveAdminPermissions("admin", requestedAdminPerms ?? READ_ONLY_ADMIN_PERMISSIONS)
        : null;

    if (role === "admin") {
      await ensureAdminPermissionsTable();
    }
    const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
    const phoneCandidates = getPhoneLookupCandidates(parsed.data.phone);

    if (!normalizedPhone || phoneCandidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "Veuillez saisir un numéro de téléphone valide (ex : +221 77 123 45 67, +33 6 12 34 56 78, +1 514 555 0199).",
        },
        { status: 400 }
      );
    }

    // Vérifier unicité du téléphone
    const [existingUserByPhone] = await db
      .select({ id: user.id })
      .from(user)
      .where(
        or(
          eq(user.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${user.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (existingUserByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un autre compte." },
        { status: 409 }
      );
    }

    const [existingProfileByPhone] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(
        or(
          eq(profiles.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${profiles.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (existingProfileByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un autre compte." },
        { status: 409 }
      );
    }

    // Vérifier unicité de l'e-mail si renseigné
    if (optionalEmail) {
      const [existingUserByEmail] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, optionalEmail))
        .limit(1);

      if (existingUserByEmail) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cette adresse e-mail." },
          { status: 409 }
        );
      }
    }

    const authEmail = optionalEmail ?? phoneToInternalEmail(normalizedPhone);
    const resolvedPole = role === "eleve" ? pole : "ecole";
    const resolvedNiveau =
      role === "eleve" && resolvedPole === "ecole"
        ? parsed.data.niveau ?? "Terminale"
        : "Autre";
    const resolvedSerie =
      role === "eleve" && resolvedPole === "ecole"
        ? parsed.data.serie ?? "L"
        : "Autre";

    // Filtrer les matières existantes si enseignant
    const uniqueMatiereIds = role === "enseignant" ? Array.from(new Set(matiere_ids)) : [];
    let validMatiereIds: string[] = [];
    if (uniqueMatiereIds.length > 0) {
      const existingMatieres = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(inArray(matieres.id, uniqueMatiereIds));
      validMatiereIds = existingMatieres.map((m) => m.id);
    }

    const hashedPassword = await hashPassword(password);
    const userId = crypto.randomUUID();

    await db.transaction(async (tx) => {
      // 1. Compte Better Auth (table "user")
      await tx.insert(user).values({
        id: userId,
        name: full_name,
        email: authEmail,
        emailVerified: true,
        role,
        phone: normalizedPhone,
        niveau: resolvedNiveau,
        serie: resolvedSerie,
      });

      // 2. Profil métier (profiles.email reste null si aucun e-mail réel fourni)
      await tx
        .insert(profiles)
        .values({
          id: userId,
          role,
          fullName: full_name,
          email: optionalEmail,
          phone: normalizedPhone,
          niveau: resolvedNiveau,
          serie: resolvedSerie,
          statut: "actif",
          preferences: {
            wolof_support: false,
            notif_forum: true,
            notif_cours: true,
            notif_rappels: true,
            pole: resolvedPole,
          },
        })
        .onConflictDoUpdate({
          target: profiles.id,
          set: {
            role,
            fullName: full_name,
            email: optionalEmail,
            phone: normalizedPhone,
            niveau: resolvedNiveau,
            serie: resolvedSerie,
            statut: "actif",
            preferences: {
              wolof_support: false,
              notif_forum: true,
              notif_cours: true,
              notif_rappels: true,
              pole: resolvedPole,
            },
          },
        });

      // 3. Identifiants Better Auth (provider "credential")
      await tx.insert(account).values({
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
      });

      // 4. Matières associées à l'enseignant (optionnel)
      if (validMatiereIds.length > 0) {
        await tx
          .insert(enseignantMatieres)
          .values(
            validMatiereIds.map((matiereId) => ({
              enseignantId: userId,
              matiereId,
            }))
          )
          .onConflictDoNothing();
      }

      // 5. Permissions administrateur granulaires (si rôle admin)
      if (role === "admin" && resolvedAdminPerms) {
        await tx
          .insert(adminPermissions)
          .values({
            userId,
            isSuperAdmin: resolvedAdminPerms.is_super_admin,
            modules: resolvedAdminPerms.modules,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: adminPermissions.userId,
            set: {
              isSuperAdmin: resolvedAdminPerms.is_super_admin,
              modules: resolvedAdminPerms.modules,
              updatedAt: new Date(),
            },
          });
      }
    });

    return NextResponse.json(
      {
        user: {
          id: userId,
          full_name,
          email: optionalEmail,
          phone: normalizedPhone,
          role,
          niveau: resolvedNiveau,
          serie: resolvedSerie,
          statut: "actif",
          matiere_ids: validMatiereIds,
          admin_permissions: resolvedAdminPerms,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    const code = pgErr?.code ?? pgErr?.cause?.code;
    if (code === "23505") {
      return NextResponse.json(
        { error: "Cet e-mail ou ce numéro de téléphone est déjà utilisé." },
        { status: 409 }
      );
    }

    console.error("[POST /api/admin/utilisateurs]", err);
    return NextResponse.json(
      { error: "Impossible de créer ce compte utilisateur." },
      { status: 500 }
    );
  }
}
