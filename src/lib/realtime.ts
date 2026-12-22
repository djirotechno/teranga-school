export type MessageEventPayload = {
  type: "new_message";
  conversationId: string;
  messageId: string;
  senderId: string;
  createdAt: string;
};

export type NotificationEventPayload = {
  type: "notification";
  id: string;
  notificationType:
    | "message"
    | "forum_reply"
    | "exercice_corrige"
    | "nouvelle_matiere"
    | "system";
  title: string;
  body: string | null;
  linkUrl: string | null;
  createdAt: string;
};

export type CommentEventPayload = {
  type: "comment_change";
  channel: string;
  action: "created" | "updated" | "deleted";
  commentId: string;
  actorId: string;
  createdAt: string;
};

type MessageListener = (payload: MessageEventPayload) => void;
type NotificationListener = (payload: NotificationEventPayload) => void;
type CommentListener = (payload: CommentEventPayload) => void;

const globalForRealtime = globalThis as unknown as {
  terangaMessageListeners?: Map<string, Set<MessageListener>>;
  terangaNotificationListeners?: Map<string, Set<NotificationListener>>;
  terangaCommentListeners?: Map<string, Set<CommentListener>>;
};

const listenersMap: Map<string, Set<MessageListener>> =
  globalForRealtime.terangaMessageListeners ?? new Map();
if (!globalForRealtime.terangaMessageListeners) {
  globalForRealtime.terangaMessageListeners = listenersMap;
}

const notifListenersMap: Map<string, Set<NotificationListener>> =
  globalForRealtime.terangaNotificationListeners ?? new Map();
if (!globalForRealtime.terangaNotificationListeners) {
  globalForRealtime.terangaNotificationListeners = notifListenersMap;
}

const commentListenersMap: Map<string, Set<CommentListener>> =
  globalForRealtime.terangaCommentListeners ?? new Map();
if (!globalForRealtime.terangaCommentListeners) {
  globalForRealtime.terangaCommentListeners = commentListenersMap;
}

export function subscribeUserMessages(userId: string, listener: MessageListener): () => void {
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

export function subscribeUserNotifications(
  userId: string,
  listener: NotificationListener
): () => void {
  let userSet = notifListenersMap.get(userId);
  if (!userSet) {
    userSet = new Set();
    notifListenersMap.set(userId, userSet);
  }
  userSet.add(listener);

  return () => {
    const current = notifListenersMap.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      notifListenersMap.delete(userId);
    }
  };
}

export function publishUserNotification(
  recipientUserId: string,
  payload: Omit<NotificationEventPayload, "type">
): void {
  const event: NotificationEventPayload = { type: "notification", ...payload };
  const userSet = notifListenersMap.get(recipientUserId);
  if (!userSet) return;
  for (const listener of userSet) {
    try {
      listener(event);
    } catch {
      // Ignore broken stream listeners
    }
  }
}

export function subscribeCommentsChannel(
  channel: string,
  listener: CommentListener
): () => void {
  let channelSet = commentListenersMap.get(channel);
  if (!channelSet) {
    channelSet = new Set();
    commentListenersMap.set(channel, channelSet);
  }
  channelSet.add(listener);

  return () => {
    const current = commentListenersMap.get(channel);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      commentListenersMap.delete(channel);
    }
  };
}

export function publishCommentChange(
  channel: string,
  payload: Omit<CommentEventPayload, "type" | "channel">
): void {
  const event: CommentEventPayload = {
    type: "comment_change",
    channel,
    ...payload,
  };
  const channelSet = commentListenersMap.get(channel);
  if (!channelSet) return;
  for (const listener of channelSet) {
    try {
      listener(event);
    } catch {
      // Ignore broken stream listeners
    }
  }
}
