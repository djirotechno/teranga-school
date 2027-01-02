import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { getHomePathForRole, type UserPole, type UserRole } from "@/types/user";

const PUBLIC_AUTH_ROUTES = [
  "/connexion",
  "/inscription",
  "/mot-de-passe-oublie",
  "/admin/connexion",
];

const PUBLIC_UTILITY_ROUTES = [
  "/reinitialiser-mot-de-passe",
  "/confidentialite",
  "/a-propos",
  "/nos-enseignants",
];

const ELEVE_ECOLE_ROUTES = [
  "/accueil",
  "/matieres",
  "/bibliotheque",
  "/messages",
  "/mon-suivi",
  "/labo",
  "/compte",
];

const ELEVE_RELIGION_ROUTES = [
  "/religion",
  "/messages",
  "/compte",
];

const ENSEIGNANT_ROUTES = ["/enseignant"];

const ADMIN_ROUTES = ["/admin"];

function isAllowedForRole(
  pathname: string,
  role: UserRole,
  pole: UserPole = "ecole"
): boolean {
  if (
    pathname === "/forum" ||
    pathname.startsWith("/forum/") ||
    pathname === "/religion/forum" ||
    pathname.startsWith("/religion/forum/") ||
    pathname === "/enseignant/forum" ||
    pathname.startsWith("/enseignant/forum/")
  ) {
    return false;
  }
  if (role === "eleve") {
    return isRouteMatch(
      pathname,
      pole === "religion" ? ELEVE_RELIGION_ROUTES : ELEVE_ECOLE_ROUTES
    );
  }
  if (role === "enseignant") {
    return isRouteMatch(pathname, ENSEIGNANT_ROUTES);
  }
  if (role === "admin") {
    return isRouteMatch(pathname, ADMIN_ROUTES);
  }
  return false;
}

function isRouteMatch(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthPage = isRouteMatch(pathname, PUBLIC_AUTH_ROUTES);
  const isPublicUtility = isRouteMatch(pathname, PUBLIC_UTILITY_ROUTES);
  const isApiRoute = pathname.startsWith("/api/");

  if (isPublicUtility || isApiRoute) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);

  // Aucune session présente
  if (!sessionCookie) {
    if (isAuthPage || pathname === "/") {
      return NextResponse.next();
    }

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = pathname.startsWith("/admin")
      ? "/admin/connexion"
      : "/connexion";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Validation de la session + récupération du rôle via /api/me (évite pg dans Edge Runtime)
  try {
    const internalOrigin =
      process.env.INTERNAL_APP_URL ?? request.nextUrl.origin;
    const meResponse = await fetch(`${internalOrigin}/api/me`, {
      headers: {
        cookie: request.headers.get("cookie") ?? "",
      },
      cache: "no-store",
    });

    if (meResponse.status === 401) {
      if (isAuthPage || pathname === "/") {
        return NextResponse.next();
      }
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = pathname.startsWith("/admin")
        ? "/admin/connexion"
        : "/connexion";
      redirectUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(redirectUrl);
    }

    if (meResponse.status === 403) {
      if (pathname === "/connexion" || pathname === "/admin/connexion") {
        return NextResponse.next();
      }
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = pathname.startsWith("/admin")
        ? "/admin/connexion"
        : "/connexion";
      redirectUrl.searchParams.set("error", "compte_suspendu");
      return NextResponse.redirect(redirectUrl);
    }

    if (meResponse.ok) {
      const data = (await meResponse.json()) as {
        profile?: { role?: UserRole; pole?: UserPole; statut?: string };
      };
      const role: UserRole = data.profile?.role ?? "eleve";
      const pole: UserPole = data.profile?.pole === "religion" ? "religion" : "ecole";
      const roleHome = getHomePathForRole(role, pole);

      if (pathname === "/" || isAuthPage) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = roleHome;
        redirectUrl.search = "";
        return NextResponse.redirect(redirectUrl);
      }

      // Isolation stricte des 3 espaces par rôle (RBAC) et des 2 pôles (École / Religion)
      if (!isAllowedForRole(pathname, role, pole)) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = roleHome;
        redirectUrl.search = "";
        return NextResponse.redirect(redirectUrl);
      }
    }
  } catch {
    // En cas d'erreur réseau transitoire, laisser les Route Handlers re-vérifier l'auth
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|manifest\\.json|sw\\.js|pdf\\.worker\\.min\\.mjs|offline\\.html|\\.well-known/|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
