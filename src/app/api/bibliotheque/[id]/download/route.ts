import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bibliothequeDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const [updated] = await db
    .update(bibliothequeDocuments)
    .set({
      telechargementsCount: sql`${bibliothequeDocuments.telechargementsCount} + 1`,
    })
    .where(eq(bibliothequeDocuments.id, id))
    .returning({ fichierUrl: bibliothequeDocuments.fichierUrl });

  if (!updated) {
    return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, fichier_url: updated.fichierUrl });
}
