import { NextResponse } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { createNotification } from "@/lib/notifications";
import { publishNewMessage } from "@/lib/realtime";

export const dynamic = "force-dynamic";

const sendMessageSchema = z
  .object({
    contenu: z.string().trim().max(4000).nullable().optional(),
    audio_url: z
      .string()
      .trim()
      .max(500)
      .refine(
        (val) => val.startsWith("/api/uploads/notes-vocales/"),
        "URL de note vocale invalide."
      )
      .nullable()
      .optional(),
    audio_duration: z.number().int().min(1).max(3600).nullable().optional(),
    attachment_url: z
      .string()
      .trim()
      .max(500)
      .refine(
        (val) =>
          val.startsWith("/api/uploads/pieces-jointes/") ||
          val.startsWith("/api/uploads/devoirs-eleves/"),
        "URL de pièce jointe invalide."
      )
      .nullable()
      .optional(),
    attachment_name: z.string().trim().max(255).nullable().optional(),
    attachment_size_bytes: z.number().int().min(0).nullable().optional(),
  })
  .refine(
    (d) => Boolean(d.contenu?.trim() || d.audio_url || d.attachment_url),
    { message: "Le message ne peut pas être vide." }
  );

async function getAuthorizedConversation(conversationId: string, userId: string, role: string) {
  if (!z.string().uuid().safeParse(conversationId).success) {
    return { conv: null, error: NextResponse.json({ error: "Identifiant invalide." }, { status: 400 }) };
  }

  const [conv] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conv) {
    return { conv: null, error: NextResponse.json({ error: "Conversation introuvable." }, { status: 404 }) };
  }

  const isParticipant = conv.eleveId === userId || conv.enseignantId === userId;
  if (!isParticipant && role !== "admin") {
    return {
      conv: null,
      error: NextResponse.json(
        { error: "Accès interdit à cette conversation." },
        { status: 403 }
      ),
    };
  }

  return { conv, error: null };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { conversationId } = await context.params;
  const { conv, error } = await getAuthorizedConversation(
    conversationId,
    profile.id,
    profile.role
  );
  if (error || !conv) return error;

  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(asc(messages.createdAt));

  return NextResponse.json({
    messages: rows.map((m) => ({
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
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { conversationId } = await context.params;
  const { conv, error } = await getAuthorizedConversation(
    conversationId,
    profile.id,
    profile.role
  );
  if (error || !conv) return error;

  try {
    const body = await request.json();
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Message invalide." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const audioUrl = d.audio_url ?? null;
    const audioDuration =
      audioUrl && d.audio_duration && d.audio_duration > 0
        ? Math.round(d.audio_duration)
        : null;

    const [created] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        senderId: profile.id,
        contenu: d.contenu?.trim() || null,
        audioUrl,
        audioDuration,
        attachmentUrl: d.attachment_url ?? null,
        attachmentName: d.attachment_name ?? null,
        attachmentSizeBytes: d.attachment_size_bytes ?? null,
      })
      .returning();

    await db
      .update(conversations)
      .set({ lastMessageAt: created.createdAt })
      .where(eq(conversations.id, conv.id));

    publishNewMessage([conv.eleveId, conv.enseignantId], {
      conversationId: conv.id,
      messageId: created.id,
      senderId: profile.id,
      createdAt: created.createdAt.toISOString(),
    });

    const recipientId = profile.id === conv.eleveId ? conv.enseignantId : conv.eleveId;
    const recipientIsStudent = recipientId === conv.eleveId;
    const previewBody =
      d.contenu?.trim() ||
      (audioUrl ? "Nouvelle note vocale reçue" : d.attachment_name ? `Pièce jointe : ${d.attachment_name}` : "Nouveau message");

    await createNotification({
      userId: recipientId,
      type: "message",
      title: `Nouveau message de ${profile.fullName}`,
      body: previewBody.slice(0, 140),
      linkUrl: recipientIsStudent ? `/messages/${conv.id}` : "/enseignant/messages",
    });

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/messages/[conversationId]]", err);
    return NextResponse.json(
      { error: "Impossible d'envoyer le message." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { conversationId } = await context.params;
  const { conv, error } = await getAuthorizedConversation(
    conversationId,
    profile.id,
    profile.role
  );
  if (error || !conv) return error;

  await db
    .update(messages)
    .set({ isRead: true, readAt: new Date() })
    .where(
      and(
        eq(messages.conversationId, conv.id),
        ne(messages.senderId, profile.id),
        eq(messages.isRead, false)
      )
    );

  return NextResponse.json({ ok: true });
}
