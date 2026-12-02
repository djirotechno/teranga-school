import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  const rows = await db
    .select({
      id: profiles.id,
      full_name: profiles.fullName,
      email: profiles.email,
      phone: profiles.phone,
      role: profiles.role,
      niveau: profiles.niveau,
      serie: profiles.serie,
      statut: profiles.statut,
    })
    .from(profiles)
    .orderBy(desc(profiles.createdAt));

  return NextResponse.json({ users: rows });
}
