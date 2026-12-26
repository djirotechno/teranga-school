import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  chapitres,
  enseignantMatieres,
  matieres,
  notifications,
  profiles,
} from "@/db/schema";
import { publishUserNotification } from "@/lib/realtime";
import {
  formatReligionCategoryLabel,
  type ReligionCategorie,
} from "@/lib/constants/religion";
import { getUserPole, type UserRole } from "@/types/user";

export type NotificationKind =
  | "message"
  | "forum_reply"
  | "exercice_corrige"
  | "nouvelle_matiere"
  | "system";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationKind;
  title: string;
  body?: string | null;
  linkUrl?: string | null;
}

const globalForNotifications = globalThis as unknown as {
  terangaNotifTableReady?: Promise<void>;
};

export async function ensureNotificationsTable(): Promise<void> {
  if (!globalForNotifications.terangaNotifTableReady) {
    globalForNotifications.terangaNotifTableReady = (async () => {
      const existing = await db.execute(sql`
        SELECT to_regclass('public.notifications') AS tbl;
      `);
      const firstRow = existing.rows[0] as { tbl?: string | null } | undefined;
      if (firstRow?.tbl) {
        return;
      }

      await db.execute(sql`
        DO $$ BEGIN
          CREATE TYPE public.notification_type AS ENUM (
            'message',
            'forum_reply',
            'exercice_corrige',
            'nouvelle_matiere',
            'system'
          );
        EXCEPTION WHEN duplicate_object THEN NULL;
        END $$;
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.notifications (
          id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          type       public.notification_type NOT NULL DEFAULT 'system',
          title      TEXT NOT NULL,
          body       TEXT,
          link_url   TEXT,
          is_read    BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_date
          ON public.notifications (user_id, is_read, created_at DESC);
      `);
    })().catch((err) => {
      globalForNotifications.terangaNotifTableReady = undefined;
      throw err;
    });
  }
  await globalForNotifications.terangaNotifTableReady;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await ensureNotificationsTable();
    const [created] = await db
      .insert(notifications)
      .values({
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        linkUrl: input.linkUrl ?? null,
      })
      .returning();

    if (created) {
      publishUserNotification(created.userId, {
        id: created.id,
        notificationType: created.type,
        title: created.title,
        body: created.body,
        linkUrl: created.linkUrl,
        createdAt: created.createdAt.toISOString(),
      });
    }
  } catch (err) {
    console.error("[createNotification]", err);
  }
}

export async function createNotifications(
  inputs: CreateNotificationInput[]
): Promise<void> {
  if (inputs.length === 0) return;
  try {
    await ensureNotificationsTable();
    const createdRows = await db
      .insert(notifications)
      .values(
        inputs.map((i) => ({
          userId: i.userId,
          type: i.type,
          title: i.title,
          body: i.body ?? null,
          linkUrl: i.linkUrl ?? null,
        }))
      )
      .returning();

    for (const created of createdRows) {
      publishUserNotification(created.userId, {
        id: created.id,
        notificationType: created.type,
        title: created.title,
        body: created.body,
        linkUrl: created.linkUrl,
        createdAt: created.createdAt.toISOString(),
      });
    }
  } catch (err) {
    console.error("[createNotifications]", err);
  }
}

export function getForumLinkForRole(
  role: UserRole,
  discussionId: string,
  espace: "scolaire" | "religion" = "scolaire"
): string {
  if (role === "enseignant") {
    return espace === "religion" ? "/enseignant/forum?espace=religion" : "/enseignant/forum";
  }
  if (role === "admin") return "/admin/moderation";
  if (espace === "religion") return "/religion/forum";
  return `/forum/${discussionId}`;
}

export function getCourseLinkForRole(
  role: UserRole,
  coursId: string,
  matiereSlug?: string | null,
  chapitreSlug?: string | null
): string {
  if (role === "enseignant") return "/enseignant/cours";
  if (role === "admin") return "/admin/contenus";
  if (matiereSlug && chapitreSlug) {
    return `/matieres/${matiereSlug}/${chapitreSlug}/cours/${coursId}`;
  }
  return "/matieres";
}

export async function getAssignedTeacherIds(matiereId?: string | null): Promise<string[]> {
  if (!matiereId) return [];
  const rows = await db
    .select({ enseignantId: enseignantMatieres.enseignantId })
    .from(enseignantMatieres)
    .where(eq(enseignantMatieres.matiereId, matiereId));
  return rows.map((r) => r.enseignantId);
}

export async function notifyCoursePublished(params: {
  coursId: string;
  titre: string;
  type: "video" | "document";
  chapitreId: string;
  authorId: string;
  authorName: string;
}): Promise<void> {
  try {
    const [ctx] = await db
      .select({
        chapitreTitre: chapitres.titre,
        chapitreSlug: chapitres.slug,
        matiereNom: matieres.nom,
        matiereSlug: matieres.slug,
      })
      .from(chapitres)
      .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .where(eq(chapitres.id, params.chapitreId))
      .limit(1);

    const recipients = await db
      .select({
        id: profiles.id,
        role: profiles.role,
        preferences: profiles.preferences,
      })
      .from(profiles)
      .where(
        and(
          eq(profiles.statut, "actif"),
          inArray(profiles.role, ["eleve", "admin"]),
          ne(profiles.id, params.authorId)
        )
      );

    const courseLinkEleve = getCourseLinkForRole(
      "eleve",
      params.coursId,
      ctx?.matiereSlug,
      ctx?.chapitreSlug
    );
    const kindLabel = params.type === "video" ? "vidéo" : "document";

    const inputs: CreateNotificationInput[] = [];
    for (const user of recipients) {
      if (user.role === "eleve") {
        if (getUserPole(user.preferences) === "religion") continue;
        if (user.preferences?.notif_cours === false) continue;
        inputs.push({
          userId: user.id,
          type: "nouvelle_matiere",
          title: `Nouveau cours${ctx?.matiereNom ? ` en ${ctx.matiereNom}` : ""} : ${params.titre}`.slice(
            0,
            140
          ),
          body: `Publié par ${params.authorName}${ctx?.chapitreTitre ? ` · ${ctx.chapitreTitre}` : ""}`.slice(
            0,
            180
          ),
          linkUrl: courseLinkEleve,
        });
      } else if (user.role === "admin") {
        inputs.push({
          userId: user.id,
          type: "system",
          title: `Nouveau cours publié : ${params.titre}`.slice(0, 140),
          body: `${params.authorName} a publié un cours (${kindLabel})${ctx?.matiereNom ? ` en ${ctx.matiereNom}` : ""}.`.slice(
            0,
            180
          ),
          linkUrl: "/admin/contenus",
        });
      }
    }

    await createNotifications(inputs);
  } catch (err) {
    console.error("[notifyCoursePublished]", err);
  }
}

export async function notifyReligionContentPublished(params: {
  titre: string;
  type: "video" | "document";
  categorie: ReligionCategorie;
  authorId: string;
  authorName: string;
}): Promise<void> {
  try {
    const recipients = await db
      .select({
        id: profiles.id,
        role: profiles.role,
        preferences: profiles.preferences,
      })
      .from(profiles)
      .where(
        and(
          eq(profiles.statut, "actif"),
          inArray(profiles.role, ["eleve", "admin"]),
          ne(profiles.id, params.authorId)
        )
      );

    const kindLabel = params.type === "video" ? "vidéo" : "document PDF";
    const catLabel = formatReligionCategoryLabel(params.categorie);
    const eleveLink = params.type === "document" ? "/religion/bibliotheque" : "/religion";

    const inputs: CreateNotificationInput[] = [];
    for (const user of recipients) {
      if (user.role === "eleve") {
        if (getUserPole(user.preferences) !== "religion") continue;
        if (user.preferences?.notif_cours === false) continue;
        inputs.push({
          userId: user.id,
          type: "nouvelle_matiere",
          title: `Nouveau contenu Religion : ${params.titre}`.slice(0, 140),
          body: `${catLabel} (${kindLabel}) · Publié par ${params.authorName}`.slice(0, 180),
          linkUrl: eleveLink,
        });
      } else if (user.role === "admin") {
        inputs.push({
          userId: user.id,
          type: "system",
          title: `Nouveau contenu Religion publié : ${params.titre}`.slice(0, 140),
          body: `${params.authorName} a publié un contenu (${kindLabel}) dans ${catLabel}.`.slice(
            0,
            180
          ),
          linkUrl: "/admin/contenus",
        });
      }
    }

    await createNotifications(inputs);
  } catch (err) {
    console.error("[notifyReligionContentPublished]", err);
  }
}

export async function notifyExercisePublished(params: {
  exerciceId: string;
  titre: string;
  matiereId: string;
  chapitreId?: string | null;
  authorId: string;
  authorName: string;
}): Promise<void> {
  try {
    const [[matRow], chapRow, recipients] = await Promise.all([
      db
        .select({ nom: matieres.nom })
        .from(matieres)
        .where(eq(matieres.id, params.matiereId))
        .limit(1),
      params.chapitreId
        ? db
            .select({ titre: chapitres.titre })
            .from(chapitres)
            .where(eq(chapitres.id, params.chapitreId))
            .limit(1)
            .then((rows) => rows[0] ?? null)
        : Promise.resolve(null),
      db
        .select({
          id: profiles.id,
          role: profiles.role,
          preferences: profiles.preferences,
        })
        .from(profiles)
        .where(
          and(
            eq(profiles.statut, "actif"),
            inArray(profiles.role, ["eleve", "admin"]),
            ne(profiles.id, params.authorId)
          )
        ),
    ]);

    const matiereNom = matRow?.nom ?? null;
    const chapitreTitre = chapRow?.titre ?? null;

    const inputs: CreateNotificationInput[] = [];
    for (const user of recipients) {
      if (user.role === "eleve") {
        if (getUserPole(user.preferences) === "religion") continue;
        if (user.preferences?.notif_cours === false) continue;
        inputs.push({
          userId: user.id,
          type: "exercice_corrige",
          title: `Nouvel exercice${matiereNom ? ` en ${matiereNom}` : ""} : ${params.titre}`.slice(
            0,
            140
          ),
          body: `Publié par ${params.authorName}${chapitreTitre ? ` · ${chapitreTitre}` : ""}`.slice(
            0,
            180
          ),
          linkUrl: "/mon-suivi/exercices",
        });
      } else if (user.role === "admin") {
        inputs.push({
          userId: user.id,
          type: "system",
          title: `Nouvel exercice publié : ${params.titre}`.slice(0, 140),
          body: `${params.authorName} a publié un exercice${matiereNom ? ` en ${matiereNom}` : ""}.`.slice(
            0,
            180
          ),
          linkUrl: "/admin/contenus",
        });
      }
    }

    await createNotifications(inputs);
  } catch (err) {
    console.error("[notifyExercisePublished]", err);
  }
}
