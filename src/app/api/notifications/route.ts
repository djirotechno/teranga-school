import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureNotificationsTable } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const patchNotificationSchema = z.object({
  id: z.string().uuid().optional(),
  mark_all: z.boolean().optional(),
});

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    await ensureNotificationsTable();

    const [rows, unreadRow] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, profile.id))
        .orderBy(desc(notifications.createdAt))
        .limit(25),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, profile.id), eq(notifications.isRead, false))),
    ]);

    return NextResponse.json({
      unreadCount: unreadRow[0]?.count ?? 0,
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link_url: n.linkUrl,
        is_read: n.isRead,
        created_at: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[GET /api/notifications]", err);
    return NextResponse.json(
      { error: "Impossible de charger les notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    await ensureNotificationsTable();

    const body = await request.json().catch(() => ({}));
    const parsed = patchNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
    }

    if (parsed.data.mark_all) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.userId, profile.id), eq(notifications.isRead, false)));
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.id) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(eq(notifications.id, parsed.data.id), eq(notifications.userId, profile.id))
        );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Précisez un identifiant ou mark_all." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[PATCH /api/notifications]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour les notifications." },
      { status: 500 }
    );
  }
}
