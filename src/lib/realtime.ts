type MessageEventPayload = {
  type: "new_message";
  conversationId: string;
  messageId: string;
  senderId: string;
  createdAt: string;
};

type Listener = (payload: MessageEventPayload) => void;

const globalForRealtime = globalThis as unknown as {
  terangaMessageListeners?: Map<string, Set<Listener>>;
};

const listenersMap: Map<string, Set<Listener>> =
  globalForRealtime.terangaMessageListeners ?? new Map();

if (!globalForRealtime.terangaMessageListeners) {
  globalForRealtime.terangaMessageListeners = listenersMap;
}

export function subscribeUserMessages(userId: string, listener: Listener): () => void {
  let userSet = listenersMap.get(userId);
  if (!userSet) {
    userSet = new Set();
    listenersMap.set(userId, userSet);
  }
  userSet.add(listener);

  return () => {
    const current = listenersMap.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      listenersMap.delete(userId);
    }
  };
}

export function publishNewMessage(
  recipientUserIds: string[],
  payload: Omit<MessageEventPayload, "type">
): void {
  const event: MessageEventPayload = { type: "new_message", ...payload };
  const uniqueIds = new Set(recipientUserIds);
  for (const uid of uniqueIds) {
    const userSet = listenersMap.get(uid);
    if (!userSet) continue;
    for (const listener of userSet) {
      try {
        listener(event);
      } catch {
        // Ignore broken stream listeners
      }
    }
  }
}
