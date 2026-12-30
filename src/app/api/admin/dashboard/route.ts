import { NextResponse } from "next/server";
import { and, count, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, profiles, signalements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const now = new Date();

  const [eleveRows, profsRes, activeAboRows, sigsRes] = await Promise.all([
    db
      .select({ preferences: profiles.preferences })
      .from(profiles)
      .where(eq(profiles.role, "eleve")),
    db.select({ value: count() }).from(profiles).where(eq(profiles.role, "enseignant")),
    db
      .select({
        eleveId: abonnements.eleveId,
        planNom: abonnements.planNom,
        preferences: profiles.preferences,
      })
      .from(abonnements)
      .leftJoin(profiles, eq(abonnements.eleveId, profiles.id))
      .where(
        and(
          eq(abonnements.statut, "actif"),
          or(isNull(abonnements.dateFin), gt(abonnements.dateFin, now))
        )
      ),
    db.select({ value: count() }).from(signalements).where(eq(signalements.statut, "en_attente")),
  ]);

  const activeEcoleIds = new Set<string>();
  const activeReligionIds = new Set<string>();
  for (const row of activeAboRows) {
    const pole = row.preferences
      ? getUserPole(row.preferences)
      : row.planNom.toLowerCase().includes("religion")
      ? "religion"
      : "ecole";
    if (pole === "religion") {
      activeReligionIds.add(row.eleveId);
    } else {
      activeEcoleIds.add(row.eleveId);
    }
  }

  let elevesEcoleCount = 0;
  let elevesReligionCount = 0;
  for (const row of eleveRows) {
    if (getUserPole(row.preferences) === "religion") {
      elevesReligionCount += 1;
    } else {
      elevesEcoleCount += 1;
    }
  }

  return NextResponse.json({
    elevesCount: eleveRows.length,
    elevesEcoleCount,
    elevesReligionCount,
    enseignantsCount: Number(profsRes[0]?.value ?? 0),
    abonnementsActifsCount: activeEcoleIds.size + activeReligionIds.size,
    abonnementsActifsEcoleCount: activeEcoleIds.size,
    abonnementsActifsReligionCount: activeReligionIds.size,
    signalementsEnAttenteCount: Number(sigsRes[0]?.value ?? 0),
  });
}
