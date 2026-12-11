import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements, profiles } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const validateAbonnementSchema = z.object({
  eleve_id: z.string().uuid("Élève invalide."),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const [aboRows, studentRows] = await Promise.all([
    db
      .select({
        id: abonnements.id,
        eleveId: abonnements.eleveId,
        planNom: abonnements.planNom,
        statut: abonnements.statut,
        dateFin: abonnements.dateFin,
        montantXof: abonnements.montantXof,
        methodePaiement: abonnements.methodePaiement,
        paytechRef: abonnements.paytechRef,
        eleveName: profiles.fullName,
      })
      .from(abonnements)
      .leftJoin(profiles, eq(abonnements.eleveId, profiles.id))
      .orderBy(desc(abonnements.createdAt)),
    db
      .select({
        id: profiles.id,
        full_name: profiles.fullName,
        phone: profiles.phone,
        email: profiles.email,
        niveau: profiles.niveau,
        serie: profiles.serie,
      })
      .from(profiles)
      .where(eq(profiles.role, "eleve"))
      .orderBy(asc(profiles.fullName)),
  ]);

  return NextResponse.json({
    abonnements: aboRows.map((a) => ({
      id: a.id,
      eleve_id: a.eleveId,
      eleveName: a.eleveName ?? "Élève",
      plan_nom: a.planNom,
      statut: a.statut,
      date_fin: a.dateFin?.toISOString() ?? null,
      montant_xof: a.montantXof,
      methode_paiement: a.methodePaiement,
      paytech_ref: a.paytechRef,
    })),
    students: studentRows,
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = validateAbonnementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const { eleve_id } = parsed.data;
    const now = new Date();
    const nextYear = new Date(now);
    nextYear.setFullYear(nextYear.getFullYear() + 1);

    const [existing] = await db
      .select({ id: abonnements.id })
      .from(abonnements)
      .where(eq(abonnements.eleveId, eleve_id))
      .orderBy(desc(abonnements.createdAt))
      .limit(1);

    if (existing) {
      await db
        .update(abonnements)
        .set({
          statut: "actif",
          dateDebut: now,
          dateFin: nextYear,
          validatedBy: profile.id,
          validatedAt: now,
        })
        .where(eq(abonnements.id, existing.id));
    } else {
      await db.insert(abonnements).values({
        eleveId: eleve_id,
        planNom: "Pack Terminale Annuel",
        statut: "actif",
        dateDebut: now,
        dateFin: nextYear,
        montantXof: 15000,
        methodePaiement: "manuel",
        paytechRef: `MAN-${Date.now().toString().slice(-6)}`,
        validatedBy: profile.id,
        validatedAt: now,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/admin/abonnements]", err);
    return NextResponse.json(
      { error: "Impossible de valider l'abonnement." },
      { status: 500 }
    );
  }
}
