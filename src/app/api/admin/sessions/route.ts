import { NextResponse } from "next/server";
import { desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { profiles, session as sessionTable } from "@/db/schema";
import { getServerSession, requireAdminPermission } from "@/lib/auth-guard";
import {
  getLastSeenTimestamp,
  isTimestampOnline,
  parseDeviceLabel,
} from "@/lib/presence";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireAdminPermission("utilisateurs", "read");
  if (errorResponse) return errorResponse;

  try {
    const now = new Date();
    const nowMs = now.getTime();
    const currentAuthSession = await getServerSession();
    const currentSessionId = currentAuthSession?.session?.id ?? null;

    const rows = await db
      .select({
        sessionId: sessionTable.id,
        userId: sessionTable.userId,
        ipAddress: sessionTable.ipAddress,
        userAgent: sessionTable.userAgent,
        createdAt: sessionTable.createdAt,
        updatedAt: sessionTable.updatedAt,
        expiresAt: sessionTable.expiresAt,
        fullName: profiles.fullName,
        role: profiles.role,
        phone: profiles.phone,
        email: profiles.email,
        etablissement: profiles.etablissement,
        preferences: profiles.preferences,
      })
      .from(sessionTable)
      .innerJoin(profiles, eq(sessionTable.userId, profiles.id))
      .where(gt(sessionTable.expiresAt, now))
      .orderBy(desc(sessionTable.updatedAt));

    const mapped = rows.map((r) => {
      const dbUpdatedMs = r.updatedAt.getTime();
      const memLastSeenMs = getLastSeenTimestamp(r.userId, r.sessionId);
      const lastActivityMs = Math.max(dbUpdatedMs, memLastSeenMs ?? 0);
      const isOnline = isTimestampOnline(lastActivityMs, nowMs);

      return {
        id: r.sessionId,
        user_id: r.userId,
        full_name: r.fullName,
        role: r.role,
        pole: r.role === "eleve" ? getUserPole(r.preferences) : null,
        phone: r.phone,
        email: r.email,
        etablissement: r.etablissement,
        device: parseDeviceLabel(r.userAgent),
        ip_address: r.ipAddress ?? null,
        is_online: isOnline,
        is_current_session: currentSessionId === r.sessionId,
        last_activity_at: new Date(lastActivityMs).toISOString(),
        created_at: r.createdAt.toISOString(),
        expires_at: r.expiresAt.toISOString(),
      };
    });

    // Trier : utilisateurs en ligne d'abord, puis par dernière activité la plus récente
    mapped.sort((a, b) => {
      if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
      return (
        new Date(b.last_activity_at).getTime() -
        new Date(a.last_activity_at).getTime()
      );
    });

    const onlineUserIds = new Set(
      mapped.filter((s) => s.is_online).map((s) => s.user_id)
    );
    const activeUserIds = new Set(mapped.map((s) => s.user_id));
    const activeSessionsEcoleCount = mapped.filter(
      (s) => s.role === "eleve" && s.pole === "ecole"
    ).length;
    const activeSessionsReligionCount = mapped.filter(
      (s) => s.role === "eleve" && s.pole === "religion"
    ).length;
    const activeSessionsStaffCount =
      mapped.length - activeSessionsEcoleCount - activeSessionsReligionCount;

    return NextResponse.json({
      online_users_count: onlineUserIds.size,
      active_users_count: activeUserIds.size,
      active_sessions_count: mapped.length,
      active_sessions_ecole_count: activeSessionsEcoleCount,
      active_sessions_religion_count: activeSessionsReligionCount,
      active_sessions_staff_count: activeSessionsStaffCount,
      server_time: now.toISOString(),
      sessions: mapped.slice(0, 200),
    });
  } catch (err) {
    console.error("[GET /api/admin/sessions]", err);
    return NextResponse.json(
      { error: "Impossible de charger les sessions en cours." },
      { status: 500 }
    );
  }
}
