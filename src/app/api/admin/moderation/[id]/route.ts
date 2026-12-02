import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { signalements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const treatSignalementSchema = z.object({
  statut: z.enum(["traite", "rejete"]),
  notes_moderation: z.string().trim().min(1).max(1000),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = treatSignalementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(signalements)
      .set({
        statut: parsed.data.statut,
        treatedBy: profile.id,
        treatedAt: new Date(),
        notesModeration: parsed.data.notes_moderation,
      })
      .where(eq(signalements.id, id))
      .returning({ id: signalements.id });

    if (!updated) {
      return NextResponse.json({ error: "Signalement introuvable." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/admin/moderation/[id]]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la décision." },
      { status: 500 }
    );
  }
}
