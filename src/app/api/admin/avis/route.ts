import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { avisUtilisateurs, profiles } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { ensureAvisSchema } from "@/lib/avis-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireAdminPermission("moderation", "read");
  if (errorResponse) return errorResponse;

  try {
    const ready = await ensureAvisSchema();
    if (!ready) {
      return NextResponse.json(
        { error: "La table des avis n'est pas encore initialisée en base." },
        { status: 503 }
      );
    }

    const rows = await db
      .select({
        id: avisUtilisateurs.id,
        note: avisUtilisateurs.note,
        categorie: avisUtilisateurs.categorie,
        commentaire: avisUtilisateurs.commentaire,
        pole: avisUtilisateurs.pole,
        statut: avisUtilisateurs.statut,
        createdAt: avisUtilisateurs.createdAt,
        eleveId: profiles.id,
        eleveNom: profiles.fullName,
        elevePhone: profiles.phone,
        eleveEtablissement: profiles.etablissement,
        eleveNiveau: profiles.niveau,
        eleveSerie: profiles.serie,
      })
      .from(avisUtilisateurs)
      .innerJoin(profiles, eq(avisUtilisateurs.eleveId, profiles.id))
      .orderBy(desc(avisUtilisateurs.createdAt))
      .limit(300);

    const total = rows.length;
    const nouveaux = rows.filter((r) => r.statut === "nouveau").length;
    const sumNotes = rows.reduce((acc, r) => acc + r.note, 0);
    const moyenne = total > 0 ? Math.round((sumNotes / total) * 10) / 10 : 0;

    const repartition: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of rows) {
      if (r.note >= 1 && r.note <= 5) {
        repartition[r.note] += 1;
      }
    }

    return NextResponse.json({
      avis: rows.map((r) => ({
        id: r.id,
        note: r.note,
        categorie: r.categorie,
        commentaire: r.commentaire,
        pole: r.pole === "religion" ? "religion" : "ecole",
        statut: r.statut,
        created_at: r.createdAt.toISOString(),
        eleve: {
          id: r.eleveId,
          full_name: r.eleveNom,
          phone: r.elevePhone,
          etablissement: r.eleveEtablissement,
          niveau: r.eleveNiveau,
          serie: r.eleveSerie,
        },
      })),
      stats: {
        total,
        nouveaux,
        moyenne,
        repartition,
      },
    });
  } catch (err) {
    console.error("[GET /api/admin/avis]", err);
    return NextResponse.json(
      { error: "Impossible de charger les avis des élèves." },
      { status: 500 }
    );
  }
}
