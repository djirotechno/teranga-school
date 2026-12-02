import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { matiereNotifications, matieres } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: matiereId } = await context.params;
  if (!z.string().uuid().safeParse(matiereId).success) {
    return NextResponse.json({ error: "Identifiant de matière invalide." }, { status: 400 });
  }

  const [mat] = await db
    .select({ id: matieres.id })
    .from(matieres)
    .where(eq(matieres.id, matiereId))
    .limit(1);

  if (!mat) {
    return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
  }

  const [existing] = await db
    .select({ id: matiereNotifications.id })
    .from(matiereNotifications)
    .where(
      and(
        eq(matiereNotifications.eleveId, profile.id),
        eq(matiereNotifications.matiereId, matiereId)
      )
    )
    .limit(1);

  if (existing) {
    await db
      .delete(matiereNotifications)
      .where(eq(matiereNotifications.id, existing.id));
    return NextResponse.json({ notified: false });
  }

  await db.insert(matiereNotifications).values({
    eleveId: profile.id,
    matiereId,
  });

  return NextResponse.json({ notified: true });
}
