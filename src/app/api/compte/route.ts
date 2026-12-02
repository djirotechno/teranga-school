import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements, profiles, user } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const updateCompteSchema = z.object({
  full_name: z.string().trim().min(2, "Nom complet trop court.").max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  ville: z.string().trim().max(80).nullable().optional(),
  etablissement: z.string().trim().max(120).nullable().optional(),
  niveau: z.enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"]).optional(),
  serie: z.enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"]).optional(),
  avatar_url: z.string().trim().max(500).nullable().optional(),
  preferences: z
    .object({
      wolof_support: z.boolean(),
      notif_forum: z.boolean(),
      notif_cours: z.boolean(),
      notif_rappels: z.boolean(),
    })
    .optional(),
});

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [latestAbo] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.eleveId, profile.id))
    .orderBy(desc(abonnements.createdAt))
    .limit(1);

  return NextResponse.json({
    profile: {
      id: profile.id,
      role: profile.role,
      full_name: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      ville: profile.ville,
      etablissement: profile.etablissement,
      niveau: profile.niveau,
      serie: profile.serie,
      avatar_url: profile.avatarUrl,
      statut: profile.statut,
      preferences: profile.preferences,
      created_at: profile.createdAt.toISOString(),
      updated_at: profile.updatedAt.toISOString(),
    },
    abonnement: latestAbo
      ? {
          id: latestAbo.id,
          eleve_id: latestAbo.eleveId,
          plan_nom: latestAbo.planNom,
          statut: latestAbo.statut,
          date_debut: latestAbo.dateDebut?.toISOString() ?? null,
          date_fin: latestAbo.dateFin?.toISOString() ?? null,
          montant_xof: latestAbo.montantXof,
          methode_paiement: latestAbo.methodePaiement,
          paytech_ref: latestAbo.paytechRef,
          validated_by: latestAbo.validatedBy,
          validated_at: latestAbo.validatedAt?.toISOString() ?? null,
          created_at: latestAbo.createdAt.toISOString(),
          updated_at: latestAbo.updatedAt.toISOString(),
        }
      : null,
  });
}

export async function PATCH(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateCompteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const profilePatch: Partial<typeof profiles.$inferInsert> = {};
    const userPatch: Partial<typeof user.$inferInsert> = {};

    if (d.full_name !== undefined) {
      profilePatch.fullName = d.full_name;
      userPatch.name = d.full_name;
    }
    if (d.phone !== undefined) {
      profilePatch.phone = d.phone || null;
      userPatch.phone = d.phone || null;
    }
    if (d.ville !== undefined) profilePatch.ville = d.ville || null;
    if (d.etablissement !== undefined) profilePatch.etablissement = d.etablissement || null;
    if (d.niveau !== undefined) {
      profilePatch.niveau = d.niveau;
      userPatch.niveau = d.niveau;
    }
    if (d.serie !== undefined) {
      profilePatch.serie = d.serie;
      userPatch.serie = d.serie;
    }
    if (d.avatar_url !== undefined) {
      profilePatch.avatarUrl = d.avatar_url || null;
      userPatch.image = d.avatar_url || null;
    }
    if (d.preferences !== undefined) {
      profilePatch.preferences = d.preferences;
    }

    if (Object.keys(profilePatch).length > 0) {
      await db.update(profiles).set(profilePatch).where(eq(profiles.id, profile.id));
    }
    if (Object.keys(userPatch).length > 0) {
      await db.update(user).set(userPatch).where(eq(user.id, profile.id));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/compte]", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du profil." },
      { status: 500 }
    );
  }
}
