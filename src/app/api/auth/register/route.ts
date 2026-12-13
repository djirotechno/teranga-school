import { NextResponse } from "next/server";
import { eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { resolveNiveauForDb } from "@/lib/niveau-enum";
import {
  extractSenegalLocalDigits,
  normalizeSenegalPhone,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Le prénom et nom doit contenir au moins 2 caractères.")
    .max(120),
  phone: z.string().trim().min(9, "Le numéro de téléphone est obligatoire.").max(30),
  email: z
    .string()
    .trim()
    .max(255)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, {
      message: "Merci de saisir une adresse e-mail valide (ou laisse le champ vide).",
    }),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128),
  niveau: z
    .enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"])
    .optional()
    .default("Terminale"),
  serie: z
    .enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"])
    .optional()
    .default("L"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données d'inscription invalides." },
        { status: 400 }
      );
    }

    const { full_name, email: optionalEmail, password, niveau, serie } = parsed.data;
    const normalizedPhone = normalizeSenegalPhone(parsed.data.phone);
    const localDigits = extractSenegalLocalDigits(parsed.data.phone);

    if (!normalizedPhone || !localDigits) {
      return NextResponse.json(
        {
          error:
            "Merci de saisir un numéro de téléphone sénégalais valide (9 chiffres, ex : 77 123 45 67).",
        },
        { status: 400 }
      );
    }

    // 1. Vérifier unicité du téléphone (normalisé ou mêmes 9 chiffres)
    const [existingByPhone] = await db
      .select({ id: user.id })
      .from(user)
      .where(
        or(
          eq(user.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${user.phone}, ''), '\\D', '', 'g') IN (${localDigits}, ${`221${localDigits}`})`
        )
      )
      .limit(1);

    if (existingByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un compte." },
        { status: 409 }
      );
    }

    const [existingProfileByPhone] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(
        or(
          eq(profiles.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${profiles.phone}, ''), '\\D', '', 'g') IN (${localDigits}, ${`221${localDigits}`})`
        )
      )
      .limit(1);

    if (existingProfileByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un compte." },
        { status: 409 }
      );
    }

    // 2. Vérifier unicité de l'e-mail si renseigné
    if (optionalEmail) {
      const [existingByEmail] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, optionalEmail))
        .limit(1);

      if (existingByEmail) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cette adresse e-mail. Essaie de te connecter." },
          { status: 409 }
        );
      }
    }

    // 3. Générer l'identifiant interne Better Auth côté serveur si aucun e-mail fourni
    const authEmail = optionalEmail ?? phoneToInternalEmail(normalizedPhone);
    const dbNiveau = await resolveNiveauForDb(niveau);

    const signUpResponse = await auth.api.signUpEmail({
      body: {
        email: authEmail,
        password,
        name: full_name,
        phone: normalizedPhone,
        niveau: dbNiveau,
        serie,
      },
      headers: request.headers,
      asResponse: true,
    });

    if (!signUpResponse.ok) {
      const errData = (await signUpResponse.json().catch(() => ({}))) as {
        message?: string;
        code?: string;
      };
      const msgLower = (errData.message ?? "").toLowerCase();
      if (msgLower.includes("phone") || msgLower.includes("téléphone")) {
        return NextResponse.json(
          { error: "Ce numéro de téléphone est déjà associé à un compte." },
          { status: 409 }
        );
      }
      if (msgLower.includes("already") || errData.code === "USER_ALREADY_EXISTS") {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cet identifiant. Essaie de te connecter." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: errData.message ?? "Erreur lors de la création du compte." },
        { status: signUpResponse.status }
      );
    }

    // Sécurité supplémentaire : s'assurer que profiles.email = null lorsqu'aucun e-mail réel n'a été fourni
    if (!optionalEmail) {
      await db
        .update(profiles)
        .set({ email: null })
        .where(eq(profiles.phone, normalizedPhone))
        .catch(() => {});
    }

    return signUpResponse;
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Impossible de créer le compte pour le moment." },
      { status: 500 }
    );
  }
}
