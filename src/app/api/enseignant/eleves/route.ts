import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  exercices,
  profiles,
  progressionCours,
  soumissionsExercices,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export async function GET() {
  const { errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const [students, soums, progs] = await Promise.all([
    db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        niveau: profiles.niveau,
        serie: profiles.serie,
      })
      .from(profiles)
      .where(eq(profiles.role, "eleve"))
      .orderBy(asc(profiles.fullName)),
    db
      .select({
        eleveId: soumissionsExercices.eleveId,
        statut: soumissionsExercices.statut,
        note: soumissionsExercices.note,
        soumisAt: soumissionsExercices.soumisAt,
        exerciceTitre: exercices.titre,
      })
      .from(soumissionsExercices)
      .leftJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
      .orderBy(desc(soumissionsExercices.soumisAt)),
    db
      .select({
        eleveId: progressionCours.eleveId,
        pourcentage: progressionCours.pourcentage,
      })
      .from(progressionCours),
  ]);

  const soumsByEleve = new Map<string, typeof soums>();
  for (const s of soums) {
    const arr = soumsByEleve.get(s.eleveId) ?? [];
    arr.push(s);
    soumsByEleve.set(s.eleveId, arr);
  }

  const progsByEleve = new Map<string, number[]>();
  for (const p of progs) {
    const arr = progsByEleve.get(p.eleveId) ?? [];
    arr.push(p.pourcentage);
    progsByEleve.set(p.eleveId, arr);
  }

  const eleves = students.map((st) => {
    const stSoums = soumsByEleve.get(st.id) ?? [];
    const pending = stSoums.find((s) => s.statut === "envoye");
    const latest = stSoums[0];
    const graded = stSoums
      .map((s) => (s.note !== null ? Number(s.note) : null))
      .filter((n): n is number => n !== null);
    const avgNote =
      graded.length > 0
        ? `${(graded.reduce((a, b) => a + b, 0) / graded.length).toFixed(1)}/20`
        : "—";

    const stProgs = progsByEleve.get(st.id) ?? [];
    const avgProg =
      stProgs.length > 0
        ? `${Math.round(stProgs.reduce((a, b) => a + b, 0) / stProgs.length)}%`
        : "0%";

    const classe = [st.niveau, st.serie].filter(Boolean).join(" ") || "Terminale";

    return {
      id: st.id,
      name: st.fullName,
      initials: makeInitials(st.fullName),
      classe,
      statut: pending ? "Exercice à corriger" : "À jour",
      devoir: latest?.exerciceTitre ?? "Aucun devoir soumis pour le moment",
      noteMoyenne: avgNote,
      progression: avgProg,
      urgent: Boolean(pending),
    };
  });

  return NextResponse.json({ eleves });
}
