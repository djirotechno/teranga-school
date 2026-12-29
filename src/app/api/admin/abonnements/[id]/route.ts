import { NextResponse } from "next/server";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { createNotification } from "@/lib/notifications";
import {
  getDefaultPaymentProvider,
  getPaymentProviderLabel,
  processVerifiedPayment,
  SUBSCRIPTION_PLANS,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

const patchActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync_provider") }),
  z.object({ action: z.literal("sync_paydunya") }),
  z.object({
    action: z.literal("activate"),
    duration_days: z.number().int().min(1).max(730).optional(),
  }),
  z.object({
    action: z.literal("revoke"),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("remind"),
  }),
]);

function inferDurationDays(planNom: string, montantXof: number): number {
  const lower = planNom.toLowerCase();
  if (lower.includes("annuel") || montantXof >= SUBSCRIPTION_PLANS.annuel.montantXof) {
    return SUBSCRIPTION_PLANS.annuel.durationDays;
  }
  return SUBSCRIPTION_PLANS.mensuel.durationDays;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireAdminPermission("abonnements", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant d'abonnement invalide." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = patchActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Action invalide." },
        { status: 400 }
      );
    }

    const [abo] = await db
      .select()
      .from(abonnements)
      .where(eq(abonnements.id, id))
      .limit(1);

    if (!abo) {
      return NextResponse.json({ error: "Abonnement introuvable." }, { status: 404 });
    }

    const data = parsed.data;

    // 1. Resynchronisation active avec le prestataire (en cas de webhook IPN manqué)
    if (data.action === "sync_provider" || data.action === "sync_paydunya") {
      const provider = getDefaultPaymentProvider();
      const providerLabel = getPaymentProviderLabel(provider.name);

      if (abo.statut === "actif") {
        return NextResponse.json({
          ok: true,
          status: "already_active",
          message: "Cet abonnement est déjà actif.",
        });
      }

      if (!abo.paytechToken) {
        return NextResponse.json(
          {
            error: `Aucun token ${providerLabel} associé à cet abonnement (paiement manuel ou facture non initialisée).`,
          },
          { status: 400 }
        );
      }

      if (!provider.isConfigured() || !provider.confirmTransaction) {
        return NextResponse.json(
          { error: `${providerLabel} n'est pas configuré sur cet environnement.` },
          { status: 503 }
        );
      }

      const verification = await provider.confirmTransaction(abo.paytechToken);
      if (!verification.valid) {
        return NextResponse.json(
          {
            ok: false,
            status: "pending",
            message:
              verification.reason ?? `Impossible de vérifier la transaction ${providerLabel}.`,
          },
          { status: 200 }
        );
      }

      const outcome = await processVerifiedPayment({
        ...verification,
        abonnementId: verification.abonnementId ?? abo.id,
        reference: verification.reference ?? abo.paytechRef,
        token: verification.token ?? abo.paytechToken,
      });

      const statusMessages: Record<string, string> = {
        activated: `Paiement confirmé par ${providerLabel} : abonnement activé automatiquement !`,
        cancelled: `Transaction annulée ou échouée sur ${providerLabel} : demande marquée comme expirée.`,
        amount_mismatch: "Montant reçu inférieur au montant attendu — vérification manuelle requise.",
        ignored: `Paiement toujours en attente sur ${providerLabel}.`,
      };

      return NextResponse.json({
        ok: true,
        status: outcome.status ?? verification.status,
        message: statusMessages[outcome.status ?? "ignored"] ?? "Synchronisation terminée.",
      });
    }

    // 2. Validation / Prolongation manuelle
    if (data.action === "activate") {
      const now = new Date();
      const durationDays =
        data.duration_days ?? inferDurationDays(abo.planNom, abo.montantXof);

      const [currentActive] = await db
        .select({ dateFin: abonnements.dateFin })
        .from(abonnements)
        .where(
          and(
            eq(abonnements.eleveId, abo.eleveId),
            eq(abonnements.statut, "actif"),
            gt(abonnements.dateFin, now),
            ne(abonnements.id, abo.id)
          )
        )
        .orderBy(desc(abonnements.dateFin))
        .limit(1);

      const existingEnd =
        abo.statut === "actif" && abo.dateFin && abo.dateFin.getTime() > now.getTime()
          ? abo.dateFin
          : currentActive?.dateFin && currentActive.dateFin.getTime() > now.getTime()
          ? currentActive.dateFin
          : now;

      const endDate = new Date(existingEnd.getTime() + durationDays * 24 * 60 * 60 * 1000);

      await db
        .update(abonnements)
        .set({
          statut: "actif",
          dateDebut: abo.dateDebut ?? now,
          dateFin: endDate,
          validatedBy: profile.id,
          validatedAt: now,
          updatedAt: now,
        })
        .where(eq(abonnements.id, abo.id));

      await createNotification({
        userId: abo.eleveId,
        type: "system",
        title: "Abonnement activé !",
        body: `Votre ${abo.planNom} est actif jusqu'au ${endDate.toLocaleDateString("fr-SN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })}.`,
        linkUrl: "/compte?tab=abonnement",
      });

      return NextResponse.json({
        ok: true,
        date_fin: endDate.toISOString(),
        message: `Abonnement validé jusqu'au ${endDate.toLocaleDateString("fr-SN")}.`,
      });
    }

    // 3. Révocation / Expiration immédiate
    if (data.action === "revoke") {
      const now = new Date();
      await db
        .update(abonnements)
        .set({
          statut: "expire",
          dateFin: now,
          updatedAt: now,
        })
        .where(eq(abonnements.id, abo.id));

      await createNotification({
        userId: abo.eleveId,
        type: "system",
        title: "Abonnement désactivé",
        body:
          data.reason && data.reason.length > 0
            ? `Votre accès (${abo.planNom}) a été désactivé : ${data.reason}`
            : `Votre accès (${abo.planNom}) a été désactivé par l'administration. Vous pouvez le renouveler à tout moment via Wave ou Orange Money.`,
        linkUrl: "/compte?tab=abonnement",
      });

      return NextResponse.json({
        ok: true,
        message: "Abonnement révoqué et marqué comme expiré.",
      });
    }

    // 3b. Annulation d'une demande d'abonnement en attente
    if (data.action === "cancel") {
      if (abo.statut !== "en_attente") {
        return NextResponse.json(
          { error: "Seule une demande en attente peut être annulée." },
          { status: 400 }
        );
      }

      const now = new Date();
      await db
        .update(abonnements)
        .set({
          statut: "expire",
          dateFin: now,
          updatedAt: now,
        })
        .where(eq(abonnements.id, abo.id));

      await createNotification({
        userId: abo.eleveId,
        type: "system",
        title: "Demande d'abonnement annulée",
        body:
          data.reason && data.reason.length > 0
            ? `Votre demande (${abo.planNom}) a été annulée : ${data.reason}`
            : `Votre demande d'abonnement (${abo.planNom}) en attente a été annulée par l'administration. Vous pouvez initier un nouveau paiement à tout moment.`,
        linkUrl: "/compte?tab=abonnement",
      });

      return NextResponse.json({
        ok: true,
        message: "Demande d'abonnement en attente annulée.",
      });
    }

    // 4. Relance de renouvellement (notification in-app)
    if (data.action === "remind") {
      const dateStr = abo.dateFin
        ? new Date(abo.dateFin).toLocaleDateString("fr-SN", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })
        : null;

      const isStillActive =
        abo.statut === "actif" && abo.dateFin && new Date(abo.dateFin).getTime() > Date.now();

      await createNotification({
        userId: abo.eleveId,
        type: "system",
        title: isStillActive
          ? "Votre abonnement expire bientôt"
          : "Renouvelez votre abonnement Téranga S'cool",
        body: isStillActive && dateStr
          ? `Votre ${abo.planNom} arrive à échéance le ${dateStr}. Renouvelez facilement via Wave ou Orange Money pour garder un accès continu.`
          : `Votre accès complet est arrivé à échéance. Renouvelez en quelques secondes via Wave ou Orange Money (${getPaymentProviderLabel(getDefaultPaymentProvider().name)}).`,
        linkUrl: "/compte?tab=abonnement",
      });

      return NextResponse.json({
        ok: true,
        message: "Relance envoyée dans les notifications de l'élève.",
      });
    }

    return NextResponse.json({ error: "Action non supportée." }, { status: 400 });
  } catch (err) {
    console.error("[PATCH /api/admin/abonnements/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour cet abonnement." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminPermission("abonnements", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant d'abonnement invalide." }, { status: 400 });
  }

  const [abo] = await db
    .select({ id: abonnements.id, statut: abonnements.statut, dateFin: abonnements.dateFin })
    .from(abonnements)
    .where(eq(abonnements.id, id))
    .limit(1);

  if (!abo) {
    return NextResponse.json({ error: "Abonnement introuvable." }, { status: 404 });
  }

  const isCurrentlyActive =
    abo.statut === "actif" && (!abo.dateFin || abo.dateFin.getTime() > Date.now());
  if (isCurrentlyActive) {
    return NextResponse.json(
      { error: "Révoquez d'abord un abonnement actif avant de le supprimer." },
      { status: 400 }
    );
  }

  await db.delete(abonnements).where(eq(abonnements.id, id));
  return NextResponse.json({ ok: true });
}
