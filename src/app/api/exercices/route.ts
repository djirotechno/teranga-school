import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  chapitres,
  cours,
  enseignantMatieres,
  exercices,
  matieres,
  profiles,
  progressionCours,
  soumissionsExercices,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureExercicesExtensions,
  quizDataSchema,
  resolveExerciseCorrectionForUser,
  sanitizeQuizForStudent,
} from "@/lib/exercices-schema";
import { notifyExercisePublished } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const uploadUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val.startsWith("/api/uploads/") ||
      val.startsWith("http://") ||
      val.startsWith("https://"),
    "URL de fichier joint invalide."
  );

const createExerciceSchema = z.object({
  titre: z
    .string()
    .trim()
    .min(3, "Le titre doit contenir au moins 3 caractères.")
    .max(200, "Le titre est trop long (200 caractères maximum)."),
  consignes: z
    .string()
    .trim()
    .min(5, "Les consignes doivent contenir au moins 5 caractères.")
    .max(6000),
  matiere_id: z.string().uuid("Matière invalide."),
  chapitre_id: z.string().uuid("Chapitre invalide.").nullable().optional(),
  type: z
    .enum(["qcm", "dissertation", "entrainement", "devoir", "epreuve_bac"])
    .default("devoir"),
  difficulte: z.enum(["facile", "moyen", "difficile"]).default("moyen"),
  fichier_joint_url: uploadUrlSchema.nullable().optional(),
  correction_texte: z.string().trim().max(12000).nullable().optional(),
  correction_fichier_url: uploadUrlSchema.nullable().optional(),
  quiz_data: quizDataSchema.nullable().optional(),
  date_limite: z.string().trim().nullable().optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).default("publie"),
});

const updateExerciceSchema = z.object({
  id: z.string().uuid("Identifiant d'exercice invalide."),
  titre: z.string().trim().min(3).max(200).optional(),
  consignes: z.string().trim().min(5).max(6000).optional(),
  matiere_id: z.string().uuid().optional(),
  chapitre_id: z.string().uuid().nullable().optional(),
  type: z
    .enum(["qcm", "dissertation", "entrainement", "devoir", "epreuve_bac"])
    .optional(),
  difficulte: z.enum(["facile", "moyen", "difficile"]).optional(),
  fichier_joint_url: uploadUrlSchema.nullable().optional(),
  correction_texte: z.string().trim().max(12000).nullable().optional(),
  correction_fichier_url: uploadUrlSchema.nullable().optional(),
  quiz_data: quizDataSchema.nullable().optional(),
  date_limite: z.string().trim().nullable().optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
});

function parseOptionalDate(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function isTeacherAllowedForMatiere(
  teacherId: string,
  matiereId: string
): Promise<boolean> {
  const assigned = await db
    .select({ matiereId: enseignantMatieres.matiereId })
    .from(enseignantMatieres)
    .where(eq(enseignantMatieres.enseignantId, teacherId));

  // Si aucune matière spécifique n'est assignée, l'enseignant garde l'accès au catalogue
  if (assigned.length === 0) return true;
  return assigned.some((row) => row.matiereId === matiereId);
}

export async function GET(request: Request) {
  await ensureExercicesExtensions();
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");

  // Mode espace Enseignant / Admin : mes exercices + copies à corriger + copies corrigées
  if (scope === "enseignant") {
    const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
    if (errorResponse) return errorResponse;

    const baseExoQuery = db
      .select({
        id: exercices.id,
        titre: exercices.titre,
        consignes: exercices.consignes,
        type: exercices.type,
        difficulte: exercices.difficulte,
        fichierJointUrl: exercices.fichierJointUrl,
        correctionTexte: exercices.correctionTexte,
        correctionFichierUrl: exercices.correctionFichierUrl,
        quizData: exercices.quizData,
        dateLimite: exercices.dateLimite,
        statut: exercices.statut,
        matiereId: exercices.matiereId,
        chapitreId: exercices.chapitreId,
        enseignantId: exercices.enseignantId,
        createdAt: exercices.createdAt,
        matiereNom: matieres.nom,
        chapitreNumero: chapitres.numero,
        chapitreTitre: chapitres.titre,
      })
      .from(exercices)
      .leftJoin(matieres, eq(exercices.matiereId, matieres.id))
      .leftJoin(chapitres, eq(exercices.chapitreId, chapitres.id));

    const [exoRows, allMatieres, teacherMats, allChapitres] = await Promise.all([
      profile.role === "admin"
        ? baseExoQuery.orderBy(desc(exercices.createdAt))
        : baseExoQuery
            .where(eq(exercices.enseignantId, profile.id))
            .orderBy(desc(exercices.createdAt)),
      db
        .select({ id: matieres.id, nom: matieres.nom, slug: matieres.slug })
        .from(matieres)
        .orderBy(asc(matieres.ordre)),
      profile.role !== "admin"
        ? db
            .select({ id: matieres.id, nom: matieres.nom, slug: matieres.slug })
            .from(enseignantMatieres)
            .innerJoin(matieres, eq(enseignantMatieres.matiereId, matieres.id))
            .where(eq(enseignantMatieres.enseignantId, profile.id))
            .orderBy(asc(matieres.ordre))
        : Promise.resolve([]),
      db
        .select({
          id: chapitres.id,
          matiere_id: chapitres.matiereId,
          numero: chapitres.numero,
          titre: chapitres.titre,
        })
        .from(chapitres)
        .orderBy(asc(chapitres.ordre)),
    ]);

    const exoIds = exoRows.map((e) => e.id);
    const soumRows =
      exoIds.length > 0
        ? await db
            .select({
              id: soumissionsExercices.id,
              exerciceId: soumissionsExercices.exerciceId,
              eleveId: soumissionsExercices.eleveId,
              statut: soumissionsExercices.statut,
              note: soumissionsExercices.note,
              feedbackTexte: soumissionsExercices.feedbackTexte,
              fichierRenduUrl: soumissionsExercices.fichierRenduUrl,
              commentaireEleve: soumissionsExercices.commentaireEleve,
              soumisAt: soumissionsExercices.soumisAt,
              corrigeAt: soumissionsExercices.corrigeAt,
              eleveNom: profiles.fullName,
              eleveNiveau: profiles.niveau,
              eleveSerie: profiles.serie,
            })
            .from(soumissionsExercices)
            .leftJoin(profiles, eq(soumissionsExercices.eleveId, profiles.id))
            .where(inArray(soumissionsExercices.exerciceId, exoIds))
            .orderBy(desc(soumissionsExercices.soumisAt), desc(soumissionsExercices.createdAt))
        : [];

    const exoMap = new Map(exoRows.map((e) => [e.id, e]));
    const pendingCountByExo = new Map<string, number>();
    const gradedCountByExo = new Map<string, number>();

    for (const s of soumRows) {
      if (s.statut === "envoye") {
        pendingCountByExo.set(s.exerciceId, (pendingCountByExo.get(s.exerciceId) ?? 0) + 1);
      } else if (s.statut === "corrige") {
        gradedCountByExo.set(s.exerciceId, (gradedCountByExo.get(s.exerciceId) ?? 0) + 1);
      }
    }

    const allowedMatieres = teacherMats.length > 0 ? teacherMats : allMatieres;

    return NextResponse.json({
      exercices: exoRows.map((e) => ({
        id: e.id,
        titre: e.titre,
        consignes: e.consignes,
        type: e.type,
        difficulte: e.difficulte,
        fichier_joint_url: e.fichierJointUrl,
        correction_texte: e.correctionTexte ?? null,
        correction_fichier_url: e.correctionFichierUrl ?? null,
        has_correction: Boolean(e.correctionTexte?.trim() || e.correctionFichierUrl?.trim()),
        quiz_data: e.quizData ?? null,
        date_limite: e.dateLimite?.toISOString() ?? null,
        statut: e.statut,
        matiere_id: e.matiereId,
        matiere_nom: e.matiereNom ?? "Matière",
        chapitre_id: e.chapitreId,
        chapitre_label: e.chapitreTitre
          ? `${e.chapitreNumero ?? ""} — ${e.chapitreTitre}`.replace(/^ — /, "")
          : null,
        created_at: e.createdAt.toISOString(),
        soumissions_en_attente: pendingCountByExo.get(e.id) ?? 0,
        soumissions_corrigees: gradedCountByExo.get(e.id) ?? 0,
      })),
      soumissions: soumRows.map((s) => {
        const exo = exoMap.get(s.exerciceId);
        return {
          id: s.id,
          exercice_id: s.exerciceId,
          exercice_titre: exo?.titre ?? "Exercice",
          matiere_nom: exo?.matiereNom ?? "Matière",
          eleve_id: s.eleveId,
          eleve_nom: s.eleveNom ?? "Élève",
          eleve_classe:
            [s.eleveNiveau, s.eleveSerie].filter(Boolean).join(" ") || "Terminale",
          statut: s.statut,
          note: s.note !== null ? Number(s.note) : null,
          feedback_texte: s.feedbackTexte,
          fichier_rendu_url: s.fichierRenduUrl,
          commentaire_eleve: s.commentaireEleve,
          soumis_at: s.soumisAt?.toISOString() ?? null,
          corrige_at: s.corrigeAt?.toISOString() ?? null,
        };
      }),
      matieres: allowedMatieres,
      chapitres: allChapitres,
    });
  }

  // Mode espace Élève (défaut)
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [exos, soums, progs] = await Promise.all([
    db
      .select({
        id: exercices.id,
        titre: exercices.titre,
        consignes: exercices.consignes,
        type: exercices.type,
        difficulte: exercices.difficulte,
        fichierJointUrl: exercices.fichierJointUrl,
        correctionTexte: exercices.correctionTexte,
        correctionFichierUrl: exercices.correctionFichierUrl,
        quizData: exercices.quizData,
        dateLimite: exercices.dateLimite,
        matiereNom: matieres.nom,
        enseignantNom: profiles.fullName,
      })
      .from(exercices)
      .leftJoin(matieres, eq(exercices.matiereId, matieres.id))
      .leftJoin(profiles, eq(exercices.enseignantId, profiles.id))
      .where(eq(exercices.statut, "publie"))
      .orderBy(desc(exercices.createdAt)),
    db
      .select()
      .from(soumissionsExercices)
      .where(eq(soumissionsExercices.eleveId, profile.id)),
    db
      .select({
        pourcentage: progressionCours.pourcentage,
        tempsPasseSecondes: progressionCours.tempsPasseSecondes,
        matiereNom: matieres.nom,
      })
      .from(progressionCours)
      .leftJoin(cours, eq(progressionCours.coursId, cours.id))
      .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .where(eq(progressionCours.eleveId, profile.id)),
  ]);

  const soumByExo = new Map(soums.map((s) => [s.exerciceId, s]));

  const exercicesPayload = exos.map((e) => {
    const s = soumByExo.get(e.id);
    const correction = resolveExerciseCorrectionForUser({
      role: profile.role,
      soumissionStatut: s?.statut ?? null,
      correctionTexte: e.correctionTexte,
      correctionFichierUrl: e.correctionFichierUrl,
    });
    return {
      id: e.id,
      titre: e.titre,
      consignes: e.consignes,
      type: e.type,
      difficulte: e.difficulte,
      fichier_joint_url: e.fichierJointUrl,
      ...correction,
      quiz_data: sanitizeQuizForStudent(e.quizData, s?.statut === "corrige"),
      date_limite: e.dateLimite?.toISOString() ?? null,
      matiere_nom: e.matiereNom ?? "Matière",
      enseignant_nom: e.enseignantNom ?? "Enseignant",
      soumission: s
        ? {
            id: s.id,
            statut: s.statut,
            note: s.note !== null ? Number(s.note) : null,
            feedback_texte: s.feedbackTexte,
            fichier_rendu_url: s.fichierRenduUrl,
            commentaire_eleve: s.commentaireEleve,
            soumis_at: s.soumisAt?.toISOString() ?? null,
            corrige_at: s.corrigeAt?.toISOString() ?? null,
          }
        : null,
    };
  });

  return NextResponse.json({
    exercices: exercicesPayload,
    progressions: progs.map((p) => ({
      pourcentage: p.pourcentage,
      temps_passe_secondes: p.tempsPasseSecondes,
      matiere_nom: p.matiereNom ?? "Général",
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    await ensureExercicesExtensions();
    const body = await request.json();
    const parsed = createExerciceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données d'exercice invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [matRow] = await db
      .select({ id: matieres.id })
      .from(matieres)
      .where(eq(matieres.id, d.matiere_id))
      .limit(1);

    if (!matRow) {
      return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
    }

    if (profile.role !== "admin") {
      const allowed = await isTeacherAllowedForMatiere(profile.id, d.matiere_id);
      if (!allowed) {
        return NextResponse.json(
          { error: "Vous n'êtes pas affecté à cette matière." },
          { status: 403 }
        );
      }
    }

    if (d.chapitre_id) {
      const [chapRow] = await db
        .select({ id: chapitres.id })
        .from(chapitres)
        .where(
          and(eq(chapitres.id, d.chapitre_id), eq(chapitres.matiereId, d.matiere_id))
        )
        .limit(1);

      if (!chapRow) {
        return NextResponse.json(
          { error: "Le chapitre sélectionné ne correspond pas à cette matière." },
          { status: 400 }
        );
      }
    }

    const [created] = await db
      .insert(exercices)
      .values({
        matiereId: d.matiere_id,
        chapitreId: d.chapitre_id ?? null,
        enseignantId: profile.id,
        titre: d.titre,
        consignes: d.consignes,
        type: d.type,
        difficulte: d.difficulte,
        fichierJointUrl: d.fichier_joint_url ?? null,
        correctionTexte: d.correction_texte?.trim() || null,
        correctionFichierUrl: d.correction_fichier_url ?? null,
        quizData: d.quiz_data ?? null,
        dateLimite: parseOptionalDate(d.date_limite),
        statut: d.statut,
      })
      .returning({ id: exercices.id });

    if (d.statut === "publie") {
      await notifyExercisePublished({
        exerciceId: created.id,
        titre: d.titre,
        matiereId: d.matiere_id,
        chapitreId: d.chapitre_id ?? null,
        authorId: profile.id,
        authorName: profile.fullName,
      });
    }

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/exercices]", err);
    return NextResponse.json(
      { error: "Impossible de créer l'exercice." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    await ensureExercicesExtensions();
    const body = await request.json();
    const parsed = updateExerciceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données de modification invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [existing] = await db
      .select({
        id: exercices.id,
        enseignantId: exercices.enseignantId,
        statut: exercices.statut,
        titre: exercices.titre,
        matiereId: exercices.matiereId,
        chapitreId: exercices.chapitreId,
      })
      .from(exercices)
      .where(eq(exercices.id, d.id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
    }

    if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez modifier que vos propres exercices." },
        { status: 403 }
      );
    }

    const effectiveMatiereId = d.matiere_id ?? existing.matiereId;
    const effectiveChapitreId =
      d.chapitre_id !== undefined ? d.chapitre_id : existing.chapitreId;

    if (d.matiere_id !== undefined) {
      const [matRow] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.id, d.matiere_id))
        .limit(1);

      if (!matRow) {
        return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
      }

      if (profile.role !== "admin") {
        const allowed = await isTeacherAllowedForMatiere(profile.id, d.matiere_id);
        if (!allowed) {
          return NextResponse.json(
            { error: "Vous n'êtes pas affecté à cette matière." },
            { status: 403 }
          );
        }
      }
    }

    if (effectiveChapitreId && (d.chapitre_id !== undefined || d.matiere_id !== undefined)) {
      const [chapRow] = await db
        .select({ id: chapitres.id })
        .from(chapitres)
        .where(
          and(
            eq(chapitres.id, effectiveChapitreId),
            eq(chapitres.matiereId, effectiveMatiereId)
          )
        )
        .limit(1);

      if (!chapRow) {
        return NextResponse.json(
          { error: "Le chapitre sélectionné ne correspond pas à cette matière." },
          { status: 400 }
        );
      }
    }

    const updates: Partial<typeof exercices.$inferInsert> = {};
    if (d.titre !== undefined) updates.titre = d.titre;
    if (d.consignes !== undefined) updates.consignes = d.consignes;
    if (d.matiere_id !== undefined) updates.matiereId = d.matiere_id;
    if (d.chapitre_id !== undefined) updates.chapitreId = d.chapitre_id;
    if (d.type !== undefined) updates.type = d.type;
    if (d.difficulte !== undefined) updates.difficulte = d.difficulte;
    if (d.fichier_joint_url !== undefined) updates.fichierJointUrl = d.fichier_joint_url;
    if (d.correction_texte !== undefined) {
      updates.correctionTexte = d.correction_texte?.trim() || null;
    }
    if (d.correction_fichier_url !== undefined) {
      updates.correctionFichierUrl = d.correction_fichier_url;
    }
    if (d.quiz_data !== undefined) updates.quizData = d.quiz_data;
    if (d.date_limite !== undefined) updates.dateLimite = parseOptionalDate(d.date_limite);
    if (d.statut !== undefined) updates.statut = d.statut;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true });
    }

    await db.update(exercices).set(updates).where(eq(exercices.id, d.id));

    if (existing.statut !== "publie" && d.statut === "publie") {
      await notifyExercisePublished({
        exerciceId: existing.id,
        titre: d.titre ?? existing.titre,
        matiereId: d.matiere_id ?? existing.matiereId,
        chapitreId: d.chapitre_id !== undefined ? d.chapitre_id : existing.chapitreId,
        authorId: profile.id,
        authorName: profile.fullName,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/exercices]", err);
    return NextResponse.json(
      { error: "Impossible de modifier l'exercice." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    let targetId = searchParams.get("id");
    if (!targetId) {
      const body = await request.json().catch(() => ({}));
      targetId = typeof body?.id === "string" ? body.id : null;
    }

    if (!targetId || !z.string().uuid().safeParse(targetId).success) {
      return NextResponse.json(
        { error: "Identifiant d'exercice invalide." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select({ id: exercices.id, enseignantId: exercices.enseignantId })
      .from(exercices)
      .where(eq(exercices.id, targetId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
    }

    if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez supprimer que vos propres exercices." },
        { status: 403 }
      );
    }

    await db.delete(exercices).where(eq(exercices.id, targetId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/exercices]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer l'exercice." },
      { status: 500 }
    );
  }
}
