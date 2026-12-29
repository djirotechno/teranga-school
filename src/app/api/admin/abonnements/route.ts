import { NextResponse } from "next/server";
import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements, profiles } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { createNotification } from "@/lib/notifications";
import {
  getDefaultPaymentProvider,
  getPaymentProviderLabel,
  SUBSCRIPTION_PLANS,
} from "@/lib/payments";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

const manualAbonnementSchema = z.object({
  eleve_id: z.string().uuid("Élève invalide."),
  plan: z.enum(["mensuel", "annuel", "bourse", "personnalise"]).optional().default("annuel"),
  methode_paiement: z.enum(["manuel", "wave", "orange_money"]).optional().default("manuel"),
  duration_days: z.number().int().min(1).max(730).optional(),
  date_fin: z.string().trim().optional(),
  montant_xof: z.number().int().min(0).max(1_000_000).optional(),
  reference: z.string().trim().max(120).optional(),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("abonnements", "read");
  if (errorResponse) return errorResponse;

  const [aboRows, studentRows] = await Promise.all([
    db
      .select({
        id: abonnements.id,
        eleveId: abonnements.eleveId,
        planNom: abonnements.planNom,
        statut: abonnements.statut,
        dateDebut: abonnements.dateDebut,
        dateFin: abonnements.dateFin,
        montantXof: abonnements.montantXof,
        methodePaiement: abonnements.methodePaiement,
        paytechRef: abonnements.paytechRef,
        paytechToken: abonnements.paytechToken,
        validatedBy: abonnements.validatedBy,
        validatedAt: abonnements.validatedAt,
        createdAt: abonnements.createdAt,
        eleveName: profiles.fullName,
        elevePreferences: profiles.preferences,
        elevePhone: profiles.phone,
        eleveEmail: profiles.email,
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

  const validatorIds = Array.from(
    new Set(aboRows.map((a) => a.validatedBy).filter((id): id is string => Boolean(id)))
  );
  const validatorMap = new Map<string, string>();
  if (validatorIds.length > 0) {
    const validators = await db
      .select({ id: profiles.id, fullName: profiles.fullName })
      .from(profiles)
      .where(inArray(profiles.id, validatorIds));
    for (const v of validators) {
      validatorMap.set(v.id, v.fullName);
    }
  }

  const defaultProvider = getDefaultPaymentProvider();
  const providerConfigured = defaultProvider.isConfigured();

  return NextResponse.json({
    paymentProvider: defaultProvider.name,
    paymentProviderLabel: getPaymentProviderLabel(defaultProvider.name),
    paymentProviderConfigured: providerConfigured,
    paydunyaConfigured: providerConfigured,
    abonnements: aboRows.map((a) => ({
      id: a.id,
      eleve_id: a.eleveId,
      eleveName: a.eleveName ?? "Élève",
      elevePole: a.elevePreferences
        ? getUserPole(a.elevePreferences)
        : a.planNom.toLowerCase().includes("religion")
        ? "religion"
        : "ecole",
      elevePhone: a.elevePhone ?? null,
      eleveEmail: a.eleveEmail ?? null,
      plan_nom: a.planNom,
      statut: a.statut,
      date_debut: a.dateDebut?.toISOString() ?? null,
      date_fin: a.dateFin?.toISOString() ?? null,
      montant_xof: a.montantXof,
      methode_paiement: a.methodePaiement,
      paytech_ref: a.paytechRef,
      paytech_token: a.paytechToken,
      validated_by: a.validatedBy,
      validated_by_name: a.validatedBy ? validatorMap.get(a.validatedBy) ?? null : null,
      validated_at: a.validatedAt?.toISOString() ?? null,
      created_at: a.createdAt.toISOString(),
    })),
    students: studentRows,
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireAdminPermission("abonnements", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = manualAbonnementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const { eleve_id, plan, methode_paiement, duration_days, date_fin, montant_xof, reference } =
      parsed.data;

    // Vérifier que l'élève existe
    const [student] = await db
      .select({ id: profiles.id, fullName: profiles.fullName })
      .from(profiles)
      .where(eq(profiles.id, eleve_id))
      .limit(1);

    if (!student) {
      return NextResponse.json({ error: "Élève introuvable." }, { status: 404 });
    }

    const now = new Date();

    // Déterminer nom du plan, montant et durée par défaut
    let planNom: string;
    let resolvedMontant: number;
    let resolvedDays: number;

    if (plan === "mensuel") {
      planNom = SUBSCRIPTION_PLANS.mensuel.planNom;
      resolvedMontant = montant_xof ?? SUBSCRIPTION_PLANS.mensuel.montantXof;
      resolvedDays = duration_days ?? SUBSCRIPTION_PLANS.mensuel.durationDays;
    } else if (plan === "annuel") {
      planNom = SUBSCRIPTION_PLANS.annuel.planNom;
      resolvedMontant = montant_xof ?? SUBSCRIPTION_PLANS.annuel.montantXof;
      resolvedDays = duration_days ?? SUBSCRIPTION_PLANS.annuel.durationDays;
    } else if (plan === "bourse") {
      planNom = "Accès Bourse / Offert";
      resolvedMontant = 0;
      resolvedDays = duration_days ?? 365;
    } else {
      planNom = "Accès Personnalisé";
      resolvedMontant = montant_xof ?? 0;
      resolvedDays = duration_days ?? 30;
    }

    // Calculer la date de fin (prolonge à partir de la date de fin active si existante)
    let endDate: Date;
    if (date_fin) {
      const parsedDate = new Date(date_fin);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= now.getTime()) {
        return NextResponse.json(
          { error: "La date de fin personnalisée doit être dans le futur." },
          { status: 400 }
        );
      }
      endDate = parsedDate;
    } else {
      const [currentActive] = await db
        .select({ dateFin: abonnements.dateFin })
        .from(abonnements)
        .where(
          and(
            eq(abonnements.eleveId, eleve_id),
            eq(abonnements.statut, "actif"),
            gt(abonnements.dateFin, now)
          )
        )
        .orderBy(desc(abonnements.dateFin))
        .limit(1);

      const baseDate =
        currentActive?.dateFin && currentActive.dateFin.getTime() > now.getTime()
          ? currentActive.dateFin
          : now;

      endDate = new Date(baseDate.getTime() + resolvedDays * 24 * 60 * 60 * 1000);
    }

    const finalRef =
      reference && reference.length > 0
        ? reference
        : `MAN-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

    const [created] = await db
      .insert(abonnements)
      .values({
        eleveId: eleve_id,
        planNom,
        statut: "actif",
        dateDebut: now,
        dateFin: endDate,
        montantXof: resolvedMontant,
        methodePaiement: methode_paiement,
        paytechRef: finalRef,
        validatedBy: profile.id,
        validatedAt: now,
      })
      .returning({ id: abonnements.id });

    await createNotification({
      userId: eleve_id,
      type: "system",
      title: "Abonnement activé !",
      body: `Votre ${planNom} est actif jusqu'au ${endDate.toLocaleDateString("fr-SN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })}.`,
      linkUrl: "/compte?tab=abonnement",
    });

    return NextResponse.json(
      { ok: true, id: created.id, date_fin: endDate.toISOString() },
      { status: 201 }
    );
  } catch (err) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    const code = pgErr?.code ?? pgErr?.cause?.code;
    if (code === "23505") {
      return NextResponse.json(
        { error: "Cette référence de paiement est déjà utilisée." },
        { status: 409 }
      );
    }

    console.error("[POST /api/admin/abonnements]", err);
    return NextResponse.json(
      { error: "Impossible de créer ou prolonger l'abonnement." },
      { status: 500 }
    );
  }
}
