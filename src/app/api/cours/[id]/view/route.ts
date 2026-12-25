import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cours } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureCoursPublishedAtColumn,
  isCoursVisibleToStudent,
} from "@/lib/cours-visibility";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: coursId } = await context.params;
  if (!z.string().uuid().safeParse(coursId).success) {
    return NextResponse.json(
      { error: "Identifiant de cours invalide." },
      { status: 400 }
    );
  }

  try {
    await ensureCoursPublishedAtColumn();

    const [updated] = await db
      .update(cours)
      .set({
        vuesCount: sql`${cours.vuesCount} + 1`,
      })
      .where(
        and(
          eq(cours.id, coursId),
          profile.role === "eleve" ? isCoursVisibleToStudent() : undefined
        )
      )
      .returning({ vuesCount: cours.vuesCount });

    if (!updated) {
      return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
    }

    return NextResponse.json({ vues_count: updated.vuesCount });
  } catch (err) {
    console.error("[POST /api/cours/[id]/view]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la vue." },
      { status: 500 }
    );
  }
}
