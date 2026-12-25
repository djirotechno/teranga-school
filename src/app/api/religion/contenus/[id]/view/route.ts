import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureReligionSchema,
  hasReligionVuesCountColumn,
} from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: contenuId } = await context.params;
  if (!z.string().uuid().safeParse(contenuId).success) {
    return NextResponse.json(
      { error: "Identifiant de contenu invalide." },
      { status: 400 }
    );
  }

  try {
    await ensureReligionSchema();
    if (!hasReligionVuesCountColumn()) {
      return NextResponse.json({ vues_count: 0 });
    }

    const [updated] = await db
      .update(religionDocuments)
      .set({
        vuesCount: sql`${religionDocuments.vuesCount} + 1`,
      })
      .where(
        and(
          eq(religionDocuments.id, contenuId),
          profile.role === "eleve" ? eq(religionDocuments.statut, "publie") : undefined
        )
      )
      .returning({ vuesCount: religionDocuments.vuesCount });

    if (!updated) {
      return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    }

    return NextResponse.json({ vues_count: updated.vuesCount });
  } catch (err) {
    console.error("[POST /api/religion/contenus/[id]/view]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la vue." },
      { status: 500 }
    );
  }
}
