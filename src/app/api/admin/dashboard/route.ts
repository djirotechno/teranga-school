import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, profiles, signalements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const [elevesRes, profsRes, abosRes, sigsRes] = await Promise.all([
    db.select({ value: count() }).from(profiles).where(eq(profiles.role, "eleve")),
    db.select({ value: count() }).from(profiles).where(eq(profiles.role, "enseignant")),
    db.select({ value: count() }).from(abonnements).where(eq(abonnements.statut, "actif")),
    db.select({ value: count() }).from(signalements).where(eq(signalements.statut, "en_attente")),
  ]);

  return NextResponse.json({
    elevesCount: Number(elevesRes[0]?.value ?? 0),
    enseignantsCount: Number(profsRes[0]?.value ?? 0),
    abonnementsActifsCount: Number(abosRes[0]?.value ?? 0),
    signalementsEnAttenteCount: Number(sigsRes[0]?.value ?? 0),
  });
}
