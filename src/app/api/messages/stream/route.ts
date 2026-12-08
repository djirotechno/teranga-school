import { requireApiAuth } from "@/lib/auth-guard";
import {
  subscribeUserMessages,
  subscribeUserNotifications,
} from "@/lib/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      safeEnqueue(`event: connected\ndata: ${JSON.stringify({ userId: profile.id })}\n\n`);

      const unsubscribeMessages = subscribeUserMessages(profile.id, (payload) => {
        safeEnqueue(`event: new_message\ndata: ${JSON.stringify(payload)}\n\n`);
      });

      const unsubscribeNotifications = subscribeUserNotifications(profile.id, (payload) => {
        safeEnqueue(`event: notification\ndata: ${JSON.stringify(payload)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        safeEnqueue(`: keepalive ${Date.now()}\n\n`);
      }, 25_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribeMessages();
        unsubscribeNotifications();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
