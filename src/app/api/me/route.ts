import { NextResponse } from "next/server";
import { getAdminPermissionsForUser, requireApiAuth } from "@/lib/auth-guard";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const adminPerms = await getAdminPermissionsForUser(profile.id, profile.role);

  return NextResponse.json({
    profile: {
      id: profile.id,
      role: profile.role,
      pole: getUserPole(profile.preferences),
      full_name: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      ville: profile.ville,
      etablissement: profile.etablissement,
      niveau: profile.niveau,
      serie: profile.serie,
      avatar_url: profile.avatarUrl,
      statut: profile.statut,
      preferences: profile.preferences,
      admin_permissions: adminPerms,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    },
  });
}
