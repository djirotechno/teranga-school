import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chapitres, cours, matiereNotifications, matieres } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursPublishedAtColumn, isCoursVisibleToStudent } from "@/lib/cours-visibility";
import { ensureSplitMatieres } from "@/lib/matieres-split";

export const dynamic = "force-dynamic";

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await Promise.all([ensureCoursPublishedAtColumn(), ensureSplitMatieres()]);

  const [matRows, chapRows, coursRows, notifRows] = await Promise.all([
    db.select().from(matieres).orderBy(asc(matieres.ordre)),
    db
      .select({
        id: chapitres.id,
        matiereId: chapitres.matiereId,
        titre: chapitres.titre,
      })
      .from(chapitres)
      .orderBy(asc(chapitres.ordre)),
    db
      .select({
        id: cours.id,
        chapitreId: cours.chapitreId,
        type: cours.type,
      })
      .from(cours)
      .where(
        profile.role === "eleve"
          ? isCoursVisibleToStudent()
          : eq(cours.statut, "publie")
      ),
    db
      .select({ matiereId: matiereNotifications.matiereId })
      .from(matiereNotifications)
      .where(eq(matiereNotifications.eleveId, profile.id)),
  ]);

  const notifiedSet = new Set(notifRows.map((n) => n.matiereId));
  const chapToMatiere = new Map(chapRows.map((c) => [c.id, c.matiereId]));

  const chapsByMatiere = new Map<string, string[]>();
  for (const c of chapRows) {
    const arr = chapsByMatiere.get(c.matiereId) ?? [];
    arr.push(c.titre);
    chapsByMatiere.set(c.matiereId, arr);
  }

  const videosByMatiere = new Map<string, number>();
  for (const co of coursRows) {
    if (co.type !== "video") continue;
    const mId = chapToMatiere.get(co.chapitreId);
    if (!mId) continue;
    videosByMatiere.set(mId, (videosByMatiere.get(mId) ?? 0) + 1);
  }

  return NextResponse.json({
    matieres: matRows.map((m) => {
      const chaps = chapsByMatiere.get(m.id) ?? [];
      return {
        id: m.id,
        nom: m.nom,
        slug: m.slug,
        description: m.description,
        niveau_cible: m.niveauCible,
        couleur_bg: m.couleurBg,
        couleur_text: m.couleurText,
        couleur_border: m.couleurBorder,
        statut: m.statut,
        ordre: m.ordre,
        chaptersCount: chaps.length,
        videosCount: videosByMatiere.get(m.id) ?? 0,
        previewChapters: chaps.slice(0, 3),
        isNotified: notifiedSet.has(m.id),
      };
    }),
  });
}
