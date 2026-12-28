import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements, profiles, user } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { isFreeTrialPeriodActive } from "@/lib/subscription-access";
import { normalizePhoneNumber } from "@/lib/utils/phone";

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

  const recentAbos = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.eleveId, profile.id))
    .orderBy(desc(abonnements.createdAt))
    .limit(10);

  const now = new Date();
  const mostRecent = recentAbos[0] ?? null;

  // Priorité d'affichage :
  // 1. Paiement tout juste initié en attente de confirmation
  // 2. Abonnement actuellement actif et non expiré (ne pas masquer par une tentative de prolongation avortée)
  // 3. Dernier abonnement connu (expiré / à renouveler)
  let selectedAbo = mostRecent;
  if (mostRecent && mostRecent.statut !== "en_attente") {
    const activeValid = recentAbos
      .filter(
        (a) =>
          a.statut === "actif" &&
          (!a.dateFin || a.dateFin.getTime() > now.getTime())
      )
      .sort(
        (a, b) =>
          (b.dateFin?.getTime() ?? Number.MAX_SAFE_INTEGER) -
          (a.dateFin?.getTime() ?? Number.MAX_SAFE_INTEGER)
      )[0];
    if (activeValid) {
      selectedAbo = activeValid;
    }
  }

  const effectiveStatut =
    selectedAbo &&
    selectedAbo.statut === "actif" &&
    selectedAbo.dateFin &&
    selectedAbo.dateFin.getTime() <= now.getTime()
      ? "expire"
      : selectedAbo?.statut;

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
    abonnement: selectedAbo
      ? {
          id: selectedAbo.id,
          eleve_id: selectedAbo.eleveId,
          plan_nom: selectedAbo.planNom,
          statut: effectiveStatut ?? selectedAbo.statut,
          date_debut: selectedAbo.dateDebut?.toISOString() ?? null,
          date_fin: selectedAbo.dateFin?.toISOString() ?? null,
          montant_xof: selectedAbo.montantXof,
          methode_paiement: selectedAbo.methodePaiement,
          paytech_ref: selectedAbo.paytechRef,
          validated_by: selectedAbo.validatedBy,
          validated_at: selectedAbo.validatedAt?.toISOString() ?? null,
          created_at: selectedAbo.createdAt.toISOString(),
          updated_at: selectedAbo.updatedAt.toISOString(),
        }
      : null,
    free_trial_active: isFreeTrialPeriodActive(),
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
      if (d.phone && d.phone.trim().length > 0) {
        const normalized = normalizePhoneNumber(d.phone);
        if (!normalized) {
          return NextResponse.json(
            {
              error:
                "Numéro de téléphone invalide (ex : +221 77 123 45 67, +33 6 12 34 56 78, +1 514 555 0199).",
            },
            { status: 400 }
          );
        }
        profilePatch.phone = normalized;
        userPatch.phone = normalized;
      } else {
        profilePatch.phone = null;
        userPatch.phone = null;
      }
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
      profilePatch.preferences = {
        ...(profile.preferences ?? {}),
        ...d.preferences,
      };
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

const deleteCompteSchema = z.object({
  confirmation: z.literal("SUPPRIMER", {
    message: 'Veuillez saisir "SUPPRIMER" pour confirmer la suppression.',
  }),
});

/**
 * DELETE /api/compte
 * Suppression définitive du compte par l'utilisateur lui-même
 * (exigence Apple App Store Guideline 5.1.1(v) et Google Play).
 */
export async function DELETE(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  if (profile.role === "admin") {
    return NextResponse.json(
      {
        error:
          "Un compte administrateur ne peut pas être supprimé depuis cet écran.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = deleteCompteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Confirmation invalide." },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      await tx.delete(profiles).where(eq(profiles.id, profile.id));
      await tx.delete(user).where(eq(user.id, profile.id));
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/compte]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer le compte pour le moment." },
      { status: 500 }
    );
  }
}
