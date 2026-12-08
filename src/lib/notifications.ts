import { sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { publishUserNotification } from "@/lib/realtime";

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
