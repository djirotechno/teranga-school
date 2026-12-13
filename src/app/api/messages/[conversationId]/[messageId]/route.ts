import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { publishNewMessage } from "@/lib/realtime";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ conversationId: string; messageId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { conversationId, messageId } = await context.params;
  if (
    !z.string().uuid().safeParse(conversationId).success ||
    !z.string().uuid().safeParse(messageId).success
  ) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const [conv] = await db
    .select({
      id: conversations.id,
      eleveId: conversations.eleveId,
      enseignantId: conversations.enseignantId,
    })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conv) {
    return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  }

  const isParticipant = conv.eleveId === profile.id || conv.enseignantId === profile.id;
  if (!isParticipant && profile.role !== "admin") {
    return NextResponse.json(
      { error: "Accès interdit à cette conversation." },
      { status: 403 }
    );
  }

  const [msg] = await db
    .select({
      id: messages.id,
      senderId: messages.senderId,
      audioUrl: messages.audioUrl,
      attachmentUrl: messages.attachmentUrl,
    })
    .from(messages)
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.conversationId, conversationId)
      )
    )
    .limit(1);

  if (!msg) {
    return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  }

  const canDelete =
    msg.senderId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";
  if (!canDelete) {
    return NextResponse.json(
      { error: "Vous ne pouvez supprimer que vos propres messages." },
      { status: 403 }
    );
  }

  try {
    await db.delete(messages).where(eq(messages.id, messageId));

    const urlsToClean = [msg.audioUrl, msg.attachmentUrl].filter(
      (u): u is string => Boolean(u)
    );
    await Promise.all(
      urlsToClean.map(async (url) => {
        const parsed = parseStoredFileUrl(url);
        if (parsed) {
          await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
        }
      })
    );

    // Notifie les participants via SSE pour rafraîchir le fil en temps réel
    publishNewMessage([conv.eleveId, conv.enseignantId], {
      conversationId: conv.id,
      messageId,
      senderId: profile.id,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/messages/[conversationId]/[messageId]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce message." },
      { status: 500 }
    );
  }
}
