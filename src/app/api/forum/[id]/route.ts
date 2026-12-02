import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { forumDiscussions } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const patchDiscussionSchema = z.object({
  is_resolved: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de discussion invalide." }, { status: 400 });
  }

  const [disc] = await db
    .select({ id: forumDiscussions.id, authorId: forumDiscussions.authorId })
    .from(forumDiscussions)
    .where(eq(forumDiscussions.id, id))
    .limit(1);

  if (!disc) {
    return NextResponse.json({ error: "Discussion introuvable." }, { status: 404 });
  }

  const canResolve =
    disc.authorId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";

  if (!canResolve) {
    return NextResponse.json(
      { error: "Action réservée à l'auteur de la question ou à un enseignant." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchDiscussionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides." }, { status: 400 });
    }

    await db
      .update(forumDiscussions)
      .set({ isResolved: parsed.data.is_resolved })
      .where(eq(forumDiscussions.id, id));

    return NextResponse.json({ ok: true, is_resolved: parsed.data.is_resolved });
  } catch (err) {
    console.error("[PATCH /api/forum/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour la discussion." },
      { status: 500 }
    );
  }
}
