import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Veuillez saisir votre mot de passe actuel."),
  newPassword: z
    .string()
    .min(8, "Le nouveau mot de passe doit comporter au moins 8 caractères.")
    .max(128),
});

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const reqHeaders = await headers();
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: false,
      },
      headers: reqHeaders,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Mot de passe actuel incorrect ou erreur lors de la mise à jour.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
