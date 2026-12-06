import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db } from "@/db";
import { account, enseignantMatieres, matieres, profiles, user } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const createTeacherSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Le nom complet doit contenir au moins 2 caractères.")
    .max(120),
  email: z
    .string()
    .trim()
    .email("Veuillez saisir une adresse e-mail valide.")
    .max(255),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  matiere_ids: z.array(z.string().uuid()).optional().default([]),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const rows = await db
    .select({
      id: profiles.id,
      full_name: profiles.fullName,
      email: profiles.email,
      phone: profiles.phone,
      role: profiles.role,
      niveau: profiles.niveau,
      serie: profiles.serie,
      statut: profiles.statut,
    })
    .from(profiles)
    .orderBy(desc(profiles.createdAt));

  return NextResponse.json({ users: rows });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createTeacherSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const { full_name, password, phone, matiere_ids } = parsed.data;
    const normalizedEmail = parsed.data.email.toLowerCase();

    // Vérifier unicité de l'e-mail
    const [existingUserByEmail] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, normalizedEmail))
      .limit(1);

    if (existingUserByEmail) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec cette adresse e-mail." },
        { status: 409 }
      );
    }

    // Vérifier unicité du téléphone si renseigné
    if (phone) {
      const [existingUserByPhone] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.phone, phone))
        .limit(1);

      if (existingUserByPhone) {
        return NextResponse.json(
          { error: "Ce numéro de téléphone est déjà associé à un autre compte." },
          { status: 409 }
        );
      }
    }

    // Filtrer les matières existantes si fournies
    const uniqueMatiereIds = Array.from(new Set(matiere_ids));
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
        email: normalizedEmail,
        emailVerified: true,
        role: "enseignant",
        phone,
        niveau: "Autre",
        serie: "Autre",
      });

      // 2. Profil métier (upsert au cas où le trigger SQL trg_user_create_profile l'a déjà créé)
      await tx
        .insert(profiles)
        .values({
          id: userId,
          role: "enseignant",
          fullName: full_name,
          email: normalizedEmail,
          phone,
          niveau: "Autre",
          serie: "Autre",
          statut: "actif",
        })
        .onConflictDoUpdate({
          target: profiles.id,
          set: {
            role: "enseignant",
            fullName: full_name,
            email: normalizedEmail,
            phone,
            niveau: "Autre",
            serie: "Autre",
            statut: "actif",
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
    });

    return NextResponse.json(
      {
        user: {
          id: userId,
          full_name,
          email: normalizedEmail,
          phone,
          role: "enseignant",
          niveau: "Autre",
          serie: "Autre",
          statut: "actif",
          matiere_ids: validMatiereIds,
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
      { error: "Impossible de créer ce compte enseignant." },
      { status: 500 }
    );
  }
}
