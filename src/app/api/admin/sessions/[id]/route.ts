import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { session as sessionTable } from "@/db/schema";
import { getServerSession, requireAdminPermission } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminPermission("utilisateurs", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: "Identifiant de session invalide." },
      { status: 400 }
    );
  }

  try {
    const currentAuthSession = await getServerSession();
    if (currentAuthSession?.session?.id === id) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas fermer votre propre session en cours." },
        { status: 400 }
      );
    }

    const [deleted] = await db
      .delete(sessionTable)
      .where(eq(sessionTable.id, id))
      .returning({ id: sessionTable.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Session introuvable ou déjà fermée." },
        { status: 404 }
      );
    }

    return NextResponse.json({ revoked: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /api/admin/sessions/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de fermer cette session." },
      { status: 500 }
    );
  }
}
