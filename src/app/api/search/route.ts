import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  forumDiscussions,
  matieres,
  profiles,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureCoursPublishedAtColumn,
  isCoursVisibleToStudent,
} from "@/lib/cours-visibility";

export const dynamic = "force-dynamic";

export interface SearchResultItem {
  id: string;
  category: "matiere" | "cours" | "document" | "forum" | "profile";
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

export async function GET(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") ?? "").trim();

  if (rawQuery.length < 2) {
    return NextResponse.json({
      query: rawQuery,
      total: 0,
      results: {
        matieres: [],
        cours: [],
        documents: [],
        forum: [],
        profiles: [],
      },
    });
  }

  const q = rawQuery.slice(0, 100);
  const pattern = `%${q}%`;
  const isAdmin = profile.role === "admin";
  const isTeacher = profile.role === "enseignant";

  try {
    await ensureCoursPublishedAtColumn();

    const [matRows, coursRows, docRows, forumRows, profileRows] = await Promise.all([
      // 1. Matières (FTS + trigram/ILIKE)
      db
        .select({
          id: matieres.id,
          nom: matieres.nom,
          slug: matieres.slug,
          niveauCible: matieres.niveauCible,
          statut: matieres.statut,
        })
        .from(matieres)
        .where(
          or(
            sql`${matieres.nom} ILIKE ${pattern}`,
            sql`${matieres.description} ILIKE ${pattern}`,
            sql`to_tsvector('french', coalesce(${matieres.nom}, '') || ' ' || coalesce(${matieres.description}, '')) @@ plainto_tsquery('french', ${q})`
          )
        )
        .limit(5),

      // 2. Cours (vidéos & documents publiés, ou propres brouillons pour enseignant/admin)
      db
        .select({
          id: cours.id,
          titre: cours.titre,
          type: cours.type,
          chapitreTitre: chapitres.titre,
          chapitreSlug: chapitres.slug,
          matiereNom: matieres.nom,
          matiereSlug: matieres.slug,
        })
        .from(cours)
        .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
        .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
        .where(
          and(
            isAdmin
              ? sql`true`
              : isTeacher
              ? or(eq(cours.statut, "publie"), eq(cours.enseignantId, profile.id))
              : isCoursVisibleToStudent(),
            or(
              ilike(cours.titre, pattern),
              ilike(cours.description, pattern),
              ilike(chapitres.titre, pattern),
              sql`to_tsvector('french', coalesce(${cours.titre}, '') || ' ' || coalesce(${cours.description}, '')) @@ plainto_tsquery('french', ${q})`
            )
          )
        )
        .orderBy(desc(cours.createdAt))
        .limit(5),

      // 3. Bibliothèque (FTS + ILIKE)
      db
        .select({
          id: bibliothequeDocuments.id,
          titre: bibliothequeDocuments.titre,
          categorie: bibliothequeDocuments.categorie,
          matiereNom: matieres.nom,
        })
        .from(bibliothequeDocuments)
        .leftJoin(matieres, eq(bibliothequeDocuments.matiereId, matieres.id))
        .where(
          and(
            isAdmin ? sql`true` : eq(bibliothequeDocuments.statut, "publie"),
            or(
              ilike(bibliothequeDocuments.titre, pattern),
              ilike(bibliothequeDocuments.description, pattern),
              sql`to_tsvector('french', coalesce(${bibliothequeDocuments.titre}, '') || ' ' || coalesce(${bibliothequeDocuments.description}, '')) @@ plainto_tsquery('french', ${q})`
            )
          )
        )
        .orderBy(desc(bibliothequeDocuments.createdAt))
        .limit(5),

      // 4. Forum discussions (FTS + ILIKE)
      db
        .select({
          id: forumDiscussions.id,
          titre: forumDiscussions.titre,
          isResolved: forumDiscussions.isResolved,
          matiereNom: matieres.nom,
          authorName: profiles.fullName,
        })
        .from(forumDiscussions)
        .leftJoin(matieres, eq(forumDiscussions.matiereId, matieres.id))
        .leftJoin(profiles, eq(forumDiscussions.authorId, profiles.id))
        .where(
          or(
            ilike(forumDiscussions.titre, pattern),
            ilike(forumDiscussions.contenu, pattern),
            sql`to_tsvector('french', coalesce(${forumDiscussions.titre}, '') || ' ' || coalesce(${forumDiscussions.contenu}, '')) @@ plainto_tsquery('french', ${q})`
          )
        )
        .orderBy(desc(forumDiscussions.createdAt))
        .limit(5),

      // 5. Profils (filtrage strict selon le rôle)
      isAdmin
        ? db
            .select({
              id: profiles.id,
              fullName: profiles.fullName,
              role: profiles.role,
              niveau: profiles.niveau,
              serie: profiles.serie,
              email: profiles.email,
            })
            .from(profiles)
            .where(
              or(
                ilike(profiles.fullName, pattern),
                ilike(profiles.email, pattern),
                ilike(profiles.phone, pattern)
              )
            )
            .limit(5)
        : isTeacher
        ? db
            .select({
              id: profiles.id,
              fullName: profiles.fullName,
              role: profiles.role,
              niveau: profiles.niveau,
              serie: profiles.serie,
              email: profiles.email,
            })
            .from(profiles)
            .where(
              and(
                eq(profiles.role, "eleve"),
                eq(profiles.statut, "actif"),
                ilike(profiles.fullName, pattern)
              )
            )
            .limit(5)
        : db
            .select({
              id: profiles.id,
              fullName: profiles.fullName,
              role: profiles.role,
              niveau: profiles.niveau,
              serie: profiles.serie,
              email: profiles.email,
            })
            .from(profiles)
            .where(
              and(
                eq(profiles.role, "enseignant"),
                eq(profiles.statut, "actif"),
                ilike(profiles.fullName, pattern)
              )
            )
            .limit(5),
    ]);

    const matieresResults: SearchResultItem[] = matRows.map((m) => ({
      id: m.id,
      category: "matiere",
      title: m.nom,
      subtitle: m.niveauCible,
      badge: m.statut === "disponible" ? "Disponible" : "Bientôt",
      href: isAdmin ? "/admin/contenus" : `/matieres/${m.slug}`,
    }));

    const coursResults: SearchResultItem[] = coursRows.map((c) => ({
      id: c.id,
      category: "cours",
      title: c.titre,
      subtitle: [c.matiereNom, c.chapitreTitre].filter(Boolean).join(" · ") || "Cours",
      badge: c.type === "video" ? "Vidéo" : "PDF",
      href: isAdmin
        ? "/admin/contenus"
        : isTeacher
        ? "/enseignant/cours"
        : c.matiereSlug && c.chapitreSlug
        ? `/matieres/${c.matiereSlug}/${c.chapitreSlug}/cours/${c.id}`
        : "/matieres",
    }));

    const documentsResults: SearchResultItem[] = docRows.map((d) => ({
      id: d.id,
      category: "document",
      title: d.titre,
      subtitle: d.matiereNom ?? "Bibliothèque",
      badge: d.categorie.toUpperCase(),
      href: isAdmin ? "/admin/contenus" : `/bibliotheque/${d.id}`,
    }));

    const forumResults: SearchResultItem[] = forumRows.map((f) => ({
      id: f.id,
      category: "forum",
      title: f.titre,
      subtitle: [f.matiereNom ?? "Général", f.authorName].filter(Boolean).join(" · "),
      badge: f.isResolved ? "Résolue" : "Forum",
      href: isTeacher ? "/enseignant/forum" : `/forum/${f.id}`,
    }));

    const profilesResults: SearchResultItem[] = profileRows.map((p) => {
      const roleLabel =
        p.role === "admin"
          ? "Administrateur"
          : p.role === "enseignant"
          ? "Enseignant"
          : [p.niveau, p.serie].filter(Boolean).join(" ") || "Élève";

      return {
        id: p.id,
        category: "profile",
        title: p.fullName,
        subtitle: isAdmin && p.email ? `${roleLabel} · ${p.email}` : roleLabel,
        badge: p.role === "enseignant" ? "Prof" : p.role === "admin" ? "Admin" : "Élève",
        href: isAdmin
          ? "/admin/utilisateurs"
          : isTeacher
          ? `/enseignant/eleves/${p.id}`
          : "/messages",
      };
    });

    const total =
      matieresResults.length +
      coursResults.length +
      documentsResults.length +
      forumResults.length +
      profilesResults.length;

    return NextResponse.json({
      query: q,
      total,
      results: {
        matieres: matieresResults,
        cours: coursResults,
        documents: documentsResults,
        forum: forumResults,
        profiles: profilesResults,
      },
    });
  } catch (err) {
    console.error("[GET /api/search]", err);
    return NextResponse.json(
      { error: "Erreur lors de la recherche globale." },
      { status: 500 }
    );
  }
}
