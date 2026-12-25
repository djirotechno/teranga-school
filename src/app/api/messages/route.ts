import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  chapitres,
  conversations,
  cours,
  enseignantMatieres,
  exercices,
  matieres,
  messages,
  profiles,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { isReligionMatiere } from "@/lib/constants/religion";
import { ensureSplitMatieres } from "@/lib/matieres-split";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

const startConversationSchema = z.object({
  enseignant_id: z.string().uuid("Enseignant invalide.").optional(),
  eleve_id: z.string().uuid("Élève invalide.").optional(),
  matiere_id: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await ensureSplitMatieres();

  // Enforce strict visibility per role
  const convRows =
    profile.role === "eleve"
      ? await db
          .select()
          .from(conversations)
          .where(eq(conversations.eleveId, profile.id))
          .orderBy(desc(conversations.lastMessageAt))
      : profile.role === "enseignant"
      ? await db
          .select()
          .from(conversations)
          .where(eq(conversations.enseignantId, profile.id))
          .orderBy(desc(conversations.lastMessageAt))
      : await db
          .select()
          .from(conversations)
          .orderBy(desc(conversations.lastMessageAt));

  const convIds = convRows.map((c) => c.id);
  const participantIds = Array.from(
    new Set(convRows.flatMap((c) => [c.eleveId, c.enseignantId]))
  );
  const matiereIds = Array.from(
    new Set(convRows.map((c) => c.matiereId).filter((id): id is string => Boolean(id)))
  );

  const [
    msgRows,
    profileRows,
    matRows,
    allMatRows,
    teacherRows,
    teacherMatRows,
    courseMatRows,
    exoMatRows,
    studentRows,
  ] = await Promise.all([
    convIds.length > 0
      ? db
          .select()
          .from(messages)
          .where(inArray(messages.conversationId, convIds))
          .orderBy(asc(messages.createdAt))
      : Promise.resolve([]),
    participantIds.length > 0
      ? db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            niveau: profiles.niveau,
            serie: profiles.serie,
          })
          .from(profiles)
          .where(inArray(profiles.id, participantIds))
      : Promise.resolve([]),
    matiereIds.length > 0
      ? db
          .select({ id: matieres.id, nom: matieres.nom })
          .from(matieres)
          .where(inArray(matieres.id, matiereIds))
      : Promise.resolve([]),
    profile.role === "eleve" || profile.role === "admin"
      ? db
          .select({ id: matieres.id, nom: matieres.nom, slug: matieres.slug })
          .from(matieres)
          .orderBy(asc(matieres.ordre))
      : Promise.resolve([]),
    profile.role === "eleve" || profile.role === "admin"
      ? db
          .select({ id: profiles.id, fullName: profiles.fullName })
          .from(profiles)
          .where(and(eq(profiles.role, "enseignant"), eq(profiles.statut, "actif")))
          .orderBy(asc(profiles.fullName))
      : Promise.resolve([]),
    db
      .select({
        enseignantId: enseignantMatieres.enseignantId,
        matiereId: enseignantMatieres.matiereId,
        matiereNom: matieres.nom,
      })
      .from(enseignantMatieres)
      .leftJoin(matieres, eq(enseignantMatieres.matiereId, matieres.id))
      .orderBy(asc(matieres.ordre)),
    db
      .select({
        enseignantId: cours.enseignantId,
        matiereId: chapitres.matiereId,
        matiereNom: matieres.nom,
      })
      .from(cours)
      .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .innerJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .orderBy(asc(matieres.ordre)),
    db
      .select({
        enseignantId: exercices.enseignantId,
        matiereId: exercices.matiereId,
        matiereNom: matieres.nom,
      })
      .from(exercices)
      .innerJoin(matieres, eq(exercices.matiereId, matieres.id))
      .orderBy(asc(matieres.ordre)),
    profile.role === "enseignant" || profile.role === "admin"
      ? db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            niveau: profiles.niveau,
            serie: profiles.serie,
          })
          .from(profiles)
          .where(and(eq(profiles.role, "eleve"), eq(profiles.statut, "actif")))
          .orderBy(asc(profiles.fullName))
      : Promise.resolve([]),
  ]);

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const matMap = new Map(matRows.map((m) => [m.id, m.nom]));
  const msgsByConv = new Map<string, typeof msgRows>();
  for (const m of msgRows) {
    const arr = msgsByConv.get(m.conversationId) ?? [];
    arr.push(m);
    msgsByConv.set(m.conversationId, arr);
  }

  const matsByTeacher = new Map<string, Array<{ matiereId: string; matiereNom: string }>>();
  const addTeacherMatiere = (
    enseignantId: string | null | undefined,
    matiereId: string | null | undefined,
    matiereNom: string | null | undefined
  ) => {
    if (!enseignantId || !matiereId || !matiereNom) return;
    const arr = matsByTeacher.get(enseignantId) ?? [];
    if (!arr.some((item) => item.matiereId === matiereId)) {
      arr.push({ matiereId, matiereNom });
    }
    matsByTeacher.set(enseignantId, arr);
  };

  for (const tm of teacherMatRows) {
    addTeacherMatiere(tm.enseignantId, tm.matiereId, tm.matiereNom);
  }
  for (const cm of courseMatRows) {
    addTeacherMatiere(cm.enseignantId, cm.matiereId, cm.matiereNom);
  }
  for (const em of exoMatRows) {
    addTeacherMatiere(em.enseignantId, em.matiereId, em.matiereNom);
  }

  const getTeacherSubjectLabel = (teacherId: string): string | null => {
    const list = matsByTeacher.get(teacherId);
    if (!list || list.length === 0) return null;
    if (list.length <= 2) return list.map((x) => x.matiereNom).join(" · ");
    return `${list[0].matiereNom} (+${list.length - 1})`;
  };

  const studentPole =
    profile.role === "eleve" ? getUserPole(profile.preferences) : null;

  const filteredTeachers = teacherRows
    .map((t) => {
      const fullList = matsByTeacher.get(t.id) ?? [];
      const list =
        studentPole === "religion"
          ? fullList.filter((m) => isReligionMatiere({ nom: m.matiereNom }))
          : studentPole === "ecole"
          ? fullList.filter((m) => !isReligionMatiere({ nom: m.matiereNom }))
          : fullList;

      if (studentPole === "religion" && list.length === 0) {
        return null;
      }
      if (studentPole === "ecole" && fullList.length > 0 && list.length === 0) {
        return null;
      }

      const subjectLabel =
        list.length === 0
          ? null
          : list.length <= 2
          ? list.map((x) => x.matiereNom).join(" · ")
          : `${list[0].matiereNom} (+${list.length - 1})`;

      return {
        id: t.id,
        full_name: t.fullName,
        matiere_id: list[0]?.matiereId ?? null,
        matiere_nom: subjectLabel,
        matieres: list.map((m) => ({ id: m.matiereId, nom: m.matiereNom })),
      };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);

  const filteredAllMatRows =
    studentPole === "religion"
      ? allMatRows.filter((m) => isReligionMatiere(m))
      : studentPole === "ecole"
      ? allMatRows.filter((m) => !isReligionMatiere(m))
      : allMatRows;

  return NextResponse.json({
    conversations: convRows.map((c) => {
      const eleve = profileMap.get(c.eleveId);
      const enseignant = profileMap.get(c.enseignantId);
      const cMsgs = msgsByConv.get(c.id) ?? [];
      const resolvedMatiereNom =
        (c.matiereId ? matMap.get(c.matiereId) ?? null : null) ??
        getTeacherSubjectLabel(c.enseignantId);

      return {
        id: c.id,
        eleve_id: c.eleveId,
        enseignant_id: c.enseignantId,
        last_message_at: c.lastMessageAt.toISOString(),
        matiere_nom: resolvedMatiereNom,
        eleve: eleve
          ? {
              id: eleve.id,
              full_name: eleve.fullName,
              niveau: eleve.niveau,
              serie: eleve.serie,
            }
          : null,
        enseignant: enseignant
          ? {
              id: enseignant.id,
              full_name: enseignant.fullName,
            }
          : null,
        messages: cMsgs.map((m) => ({
          id: m.id,
          sender_id: m.senderId,
          contenu: m.contenu,
          audio_url: m.audioUrl,
          audio_duration: m.audioDuration,
          attachment_url: m.attachmentUrl,
          attachment_name: m.attachmentName,
          attachment_size_bytes: m.attachmentSizeBytes,
          is_read: m.isRead,
          created_at: m.createdAt.toISOString(),
        })),
      };
    }),
    teachers: filteredTeachers,
    students: studentRows.map((s) => ({
      id: s.id,
      full_name: s.fullName,
      niveau: s.niveau,
      serie: s.serie,
    })),
    my_matieres: (matsByTeacher.get(profile.id) ?? []).map((m) => ({
      id: m.matiereId,
      nom: m.matiereNom,
    })),
    matieres: filteredAllMatRows,
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = startConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const eleveId =
      profile.role === "eleve" ? profile.id : parsed.data.eleve_id;
    const enseignantId =
      profile.role === "enseignant" ? profile.id : parsed.data.enseignant_id;

    if (!eleveId || !enseignantId) {
      return NextResponse.json(
        { error: "Destinataire requis pour démarrer une conversation." },
        { status: 400 }
      );
    }

    if (eleveId === enseignantId) {
      return NextResponse.json(
        { error: "Impossible de démarrer une conversation avec vous-même." },
        { status: 400 }
      );
    }

    const [eleveTarget, teacherTarget] = await Promise.all([
      db
        .select({ id: profiles.id, role: profiles.role })
        .from(profiles)
        .where(eq(profiles.id, eleveId))
        .limit(1),
      db
        .select({ id: profiles.id, role: profiles.role })
        .from(profiles)
        .where(eq(profiles.id, enseignantId))
        .limit(1),
    ]);

    if (!eleveTarget[0]) {
      return NextResponse.json({ error: "Profil élève introuvable." }, { status: 404 });
    }
    if (
      !teacherTarget[0] ||
      (teacherTarget[0].role !== "enseignant" && teacherTarget[0].role !== "admin")
    ) {
      return NextResponse.json(
        { error: "Le destinataire sélectionné n'est pas un enseignant." },
        { status: 403 }
      );
    }

    let resolvedMatiereId = parsed.data.matiere_id ?? null;
    if (!resolvedMatiereId) {
      const [firstTeacherMat] = await db
        .select({ matiereId: enseignantMatieres.matiereId })
        .from(enseignantMatieres)
        .where(eq(enseignantMatieres.enseignantId, enseignantId))
        .limit(1);
      resolvedMatiereId = firstTeacherMat?.matiereId ?? null;
    }

    const [created] = await db
      .insert(conversations)
      .values({
        eleveId,
        enseignantId,
        matiereId: resolvedMatiereId,
      })
      .onConflictDoUpdate({
        target: [conversations.eleveId, conversations.enseignantId],
        set: {
          updatedAt: new Date(),
          ...(resolvedMatiereId ? { matiereId: resolvedMatiereId } : {}),
        },
      })
      .returning({ id: conversations.id });

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/messages]", err);
    return NextResponse.json(
      { error: "Impossible de créer la conversation." },
      { status: 500 }
    );
  }
}
