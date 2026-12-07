import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  isValidBucket,
  saveUploadedFile,
  validateUploadFile,
} from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawBucket = String(formData.get("bucket") ?? "");
    const prefix = String(formData.get("prefix") ?? "").trim();

    if (!isValidBucket(rawBucket)) {
      return NextResponse.json(
        { error: "Espace de stockage invalide." },
        { status: 400 }
      );
    }

    if (
      (rawBucket === "cours-videos" || rawBucket === "bibliotheque-pdf") &&
      profile.role === "eleve"
    ) {
      return NextResponse.json(
        { error: "Seuls les enseignants et administrateurs peuvent déposer des cours." },
        { status: 403 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Aucun fichier fourni." },
        { status: 400 }
      );
    }

    const validationError = validateUploadFile(rawBucket, file);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const subPath = prefix
      ? `${prefix}/${Date.now()}-${safeName}`
      : `${profile.id}/${Date.now()}-${safeName}`;

    const saved = await saveUploadedFile(rawBucket, subPath, file);

    return NextResponse.json({
      url: saved.url,
      path: saved.relativePath,
      name: file.name,
      size: file.size,
    });
  } catch (err) {
    console.error("[POST /api/uploads]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer le fichier." },
      { status: 500 }
    );
  }
}
