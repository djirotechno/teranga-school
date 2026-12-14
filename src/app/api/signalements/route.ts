import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, signalements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { createNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const createSignalementSchema = z.object({
  target_type: z.enum([
    "forum_discussion",
    "forum_reponse",
    "bibliotheque",
    "commentaire",
    "message",
  ]),
  target_id: z.string().uuid("Cible invalide."),
  motif: z.string().trim().min(3, "Précise le motif du signalement.").max(200),
  extrait: z.string().trim().max(500).nullable().optional(),
});

const TARGET_LABEL_FR: Record<
  z.infer<typeof createSignalementSchema>["target_type"],
  string
> = {
  forum_discussion: "une discussion du forum",
  forum_reponse: "une réponse du forum",
  commentaire: "un commentaire de cours",
  bibliotheque: "un document de la bibliothèque",
  message: "un message privé",
};

const globalForSignalementEnum = globalThis as unknown as {
  terangaSignalementMessageReady?: Promise<void>;
};

async function ensureMessageSignalementEnum(): Promise<void> {
  if (!globalForSignalementEnum.terangaSignalementMessageReady) {
    globalForSignalementEnum.terangaSignalementMessageReady = (async () => {
      const check = await db.execute(sql`
        SELECT 1
        FROM pg_enum e
        JOIN pg_type t ON e.enumtypid = t.oid
        JOIN pg_namespace n ON t.typnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.typname = 'signalement_target_type'
          AND e.enumlabel = 'message'
        LIMIT 1;
      `);
      if (check.rows.length === 0) {
        await db.execute(sql`
          ALTER TYPE public.signalement_target_type ADD VALUE IF NOT EXISTS 'message';
        `);
      }
    })().catch((err) => {
      globalForSignalementEnum.terangaSignalementMessageReady = undefined;
      throw err;
    });
  }
  await globalForSignalementEnum.terangaSignalementMessageReady;
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createSignalementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    if (parsed.data.target_type === "message") {
      await ensureMessageSignalementEnum();
    }

    // Éviter les signalements en double par le même utilisateur sur la même cible
    const [duplicate] = await db
      .select({ id: signalements.id })
      .from(signalements)
      .where(
        and(
          eq(signalements.reporterId, profile.id),
          eq(signalements.targetType, parsed.data.target_type),
          eq(signalements.targetId, parsed.data.target_id),
          eq(signalements.statut, "en_attente")
        )
      )
      .limit(1);

    if (duplicate) {
      return NextResponse.json(
        { error: "Tu as déjà signalé ce contenu. Notre équipe de modération l'examine." },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(signalements)
      .values({
        targetType: parsed.data.target_type,
        targetId: parsed.data.target_id,
        reporterId: profile.id,
        motif: parsed.data.motif,
        extrait: parsed.data.extrait ?? null,
        statut: "en_attente",
      })
      .returning({ id: signalements.id });

    // Seuls les administrateurs actifs reçoivent une notification de signalement
    const admins = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.role, "admin"), eq(profiles.statut, "actif")));

    if (admins.length > 0) {
      await createNotifications(
        admins.map((admin) => ({
          userId: admin.id,
          type: "system" as const,
          title: `Signalement : ${parsed.data.motif}`.slice(0, 140),
          body: `${profile.fullName} a signalé ${TARGET_LABEL_FR[parsed.data.target_type]}.`.slice(
            0,
            180
          ),
          linkUrl: "/admin/moderation",
        }))
      );
    }

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/signalements]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer le signalement." },
      { status: 500 }
    );
  }
}
