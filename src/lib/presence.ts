export const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

interface PresenceEntry {
  lastSeenAt: number;
  sessionId?: string;
}

const globalForPresence = globalThis as unknown as {
  terangaPresenceByUser?: Map<string, PresenceEntry>;
  terangaPresenceBySession?: Map<string, number>;
};

const presenceByUser =
  globalForPresence.terangaPresenceByUser ?? new Map<string, PresenceEntry>();
const presenceBySession =
  globalForPresence.terangaPresenceBySession ?? new Map<string, number>();

if (!globalForPresence.terangaPresenceByUser) {
  globalForPresence.terangaPresenceByUser = presenceByUser;
}
if (!globalForPresence.terangaPresenceBySession) {
  globalForPresence.terangaPresenceBySession = presenceBySession;
}

export function touchUserPresence(userId: string, sessionId?: string | null): void {
  if (!userId) return;
  const now = Date.now();
  presenceByUser.set(userId, {
    lastSeenAt: now,
    sessionId: sessionId ?? undefined,
  });
  if (sessionId) {
    presenceBySession.set(sessionId, now);
  }

  // Nettoyage léger si la map grandit
  if (presenceByUser.size > 5000) {
    const cutoff = now - 24 * 60 * 60 * 1000;
    for (const [uid, entry] of presenceByUser.entries()) {
      if (entry.lastSeenAt < cutoff) {
        presenceByUser.delete(uid);
      }
    }
  }
}

export function getLastSeenTimestamp(
  userId: string,
  sessionId?: string | null
): number | null {
  const bySession = sessionId ? presenceBySession.get(sessionId) ?? null : null;
  const byUser = presenceByUser.get(userId)?.lastSeenAt ?? null;
  if (bySession && byUser) return Math.max(bySession, byUser);
  return bySession ?? byUser;
}

export function isTimestampOnline(
  timestampMs: number | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!timestampMs) return false;
  return nowMs - timestampMs <= ONLINE_WINDOW_MS;
}

export function parseDeviceLabel(userAgent?: string | null): string {
  if (!userAgent) return "Appareil inconnu";
  const ua = userAgent.toLowerCase();

  let os = "Appareil";
  if (ua.includes("iphone")) os = "iPhone";
  else if (ua.includes("ipad")) os = "iPad";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("mac os") || ua.includes("macintosh")) os = "macOS";
  else if (ua.includes("linux")) os = "Linux";

  let browser = "";
  if (ua.includes("edg/")) browser = "Edge";
  else if (ua.includes("opr/") || ua.includes("opera")) browser = "Opera";
  else if (ua.includes("firefox/")) browser = "Firefox";
  else if (ua.includes("chrome/") || ua.includes("crios/")) browser = "Chrome";
  else if (ua.includes("safari/")) browser = "Safari";

  return browser ? `${os} · ${browser}` : os;
}
