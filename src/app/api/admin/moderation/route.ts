import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, signalements } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireAdminPermission("moderation", "read");
  if (errorResponse) return errorResponse;

  const rows = await db
    .select({
      id: signalements.id,
      targetId: signalements.targetId,
      targetType: signalements.targetType,
      motif: signalements.motif,
      extrait: signalements.extrait,
      statut: signalements.statut,
      createdAt: signalements.createdAt,
      reporterName: profiles.fullName,
    })
    .from(signalements)
    .leftJoin(profiles, eq(signalements.reporterId, profiles.id))
    .orderBy(desc(signalements.createdAt));

  return NextResponse.json({
    signalements: rows.map((r) => ({
      id: r.id,
      target_id: r.targetId,
      target_type: r.targetType,
      motif: r.motif,
      extrait: r.extrait,
      statut: r.statut,
      reporterName: r.reporterName ?? "Système",
      created_at: r.createdAt.toISOString(),
    })),
  });
}
