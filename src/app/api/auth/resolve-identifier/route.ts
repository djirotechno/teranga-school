import { NextResponse } from "next/server";
import { eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, user } from "@/db/schema";
import {
  getPhoneLookupCandidates,
  normalizePhoneNumber,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

export const dynamic = "force-dynamic";

const resolveSchema = z.object({
  identifier: z.string().trim().min(3, "Veuillez saisir votre e-mail ou numéro de téléphone.").max(255),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    const raw = parsed.data.identifier;
    if (raw.includes("@")) {
      return NextResponse.json({ email: raw.toLowerCase() });
    }

    const normalizedPhone = normalizePhoneNumber(raw);
    const phoneCandidates = getPhoneLookupCandidates(raw);
    if (!normalizedPhone || phoneCandidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "Merci de saisir une adresse e-mail ou un numéro de téléphone valide (ex : 77 123 45 67 ou +33 6 12 34 56 78).",
        },
        { status: 400 }
      );
    }

    // 1. Chercher dans la table Better Auth "user" par téléphone (normalisé ou mêmes chiffres)
    const [userRow] = await db
      .select({ email: user.email })
      .from(user)
      .where(
        or(
          eq(user.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${user.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (userRow?.email) {
      return NextResponse.json({ email: userRow.email });
    }

    // 2. Fallback : chercher dans "profiles" puis récupérer l'e-mail Better Auth lié
    const [profileRow] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(
        or(
          eq(profiles.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${profiles.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (profileRow) {
      const [linkedUser] = await db
        .select({ email: user.email })
        .from(user)
        .where(eq(user.id, profileRow.id))
        .limit(1);
      if (linkedUser?.email) {
        return NextResponse.json({ email: linkedUser.email });
      }
    }

    // Ne pas révéler si le numéro existe ou non : Better Auth renverra l'erreur générique
    return NextResponse.json({ email: phoneToInternalEmail(normalizedPhone) });
  } catch (err) {
    console.error("[POST /api/auth/resolve-identifier]", err);
    return NextResponse.json(
      { error: "Impossible de vérifier cet identifiant pour le moment." },
      { status: 500 }
    );
  }
}
