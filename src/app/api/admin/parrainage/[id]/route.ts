import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { codesParrainage } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { ensureParrainageSchema } from "@/lib/parrainage-schema";

export const dynamic = "force-dynamic";

const patchCodeSchema = z.object({
  label: z.string().trim().max(120).optional(),
  description: z.string().trim().max(400).optional(),
  max_utilisations: z
    .union([z.number().int().min(1).max(100000), z.null()])
    .optional(),
  expires_at: z.string().trim().nullable().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminPermission("abonnements", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureParrainageSchema();
    const body = await request.json();
    const parsed = patchCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const updates: Partial<typeof codesParrainage.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.label !== undefined) updates.label = parsed.data.label;
    if (parsed.data.description !== undefined)
      updates.description = parsed.data.description;
    if (parsed.data.max_utilisations !== undefined)
      updates.maxUtilisations = parsed.data.max_utilisations;
    if (parsed.data.is_active !== undefined)
      updates.isActive = parsed.data.is_active;
    if (parsed.data.expires_at !== undefined) {
      if (parsed.data.expires_at === null || parsed.data.expires_at === "") {
        updates.expiresAt = null;
      } else {
        const dt = new Date(parsed.data.expires_at);
        if (Number.isNaN(dt.getTime())) {
          return NextResponse.json(
            { error: "Date d'expiration invalide." },
            { status: 400 }
          );
        }
        updates.expiresAt = dt;
      }
    }

    const [updated] = await db
      .update(codesParrainage)
      .set(updates)
      .where(eq(codesParrainage.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Code de parrainage introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      code: {
        id: updated.id,
        code: updated.code,
        label: updated.label,
        description: updated.description,
        max_utilisations: updated.maxUtilisations,
        utilisations_count: updated.utilisationsCount,
        is_active: updated.isActive,
        expires_at: updated.expiresAt ? updated.expiresAt.toISOString() : null,
        created_at: updated.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/admin/parrainage/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour ce code de parrainage." },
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
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureParrainageSchema();
    const [deleted] = await db
      .delete(codesParrainage)
      .where(eq(codesParrainage.id, id))
      .returning({ id: codesParrainage.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Code de parrainage introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /api/admin/parrainage/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce code de parrainage." },
      { status: 500 }
    );
  }
}
