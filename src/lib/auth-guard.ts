import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { touchUserPresence } from "@/lib/presence";
import { db } from "@/db";
import { profiles } from "@/db/schema";

export type UserRole = "eleve" | "enseignant" | "admin";

export async function getServerSession() {
  const reqHeaders = await headers();
  return auth.api.getSession({ headers: reqHeaders });
}

export async function getCurrentProfile() {
  const session = await getServerSession();
  if (!session?.user?.id) return null;

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, session.user.id))
    .limit(1);

  if (profile) {
    touchUserPresence(profile.id, session.session?.id);
  }

  return profile ?? null;
}

export async function requireApiAuth(allowedRoles?: UserRole[]) {
  const profile = await getCurrentProfile();

  if (!profile) {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Authentification requise." },
        { status: 401 }
      ),
    };
  }

  if (profile.statut === "suspendu") {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Compte suspendu. Contactez l'administration." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return {
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Accès interdit pour votre rôle." },
        { status: 403 }
      ),
    };
  }

  return { profile, errorResponse: null };
}
