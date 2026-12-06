/**
 * Script idempotent de création des 3 profils de test (eleve, enseignant, admin)
 * pour Téranga S'cool (Better Auth + PostgreSQL 16).
 *
 * Usage local :
 *   npm run seed:test-users
 *
 * Usage VPS en une commande Docker (depuis le dossier du projet) :
 *   set -a && source .env.production && set +a
 *   docker run --rm --network teranga-scool_teranga_net -e DATABASE_URL="$DATABASE_URL" \
 *     -v "$(pwd):/app" -w /app node:20-alpine \
 *     sh -c "npm ci --silent && npx tsx scripts/seed-test-users.ts"
 */
import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, pool } from "../src/db";
import {
  account,
  enseignantMatieres,
  matieres,
  profiles,
  user,
} from "../src/db/schema";

interface TestUserSpec {
  role: "eleve" | "enseignant" | "admin";
  fullName: string;
  email: string;
  password: string;
  phone: string;
  ville: string;
  etablissement: string | null;
  niveau: "Terminale" | "Première" | "Seconde" | "Troisième" | "Autre";
  serie: "L" | "L1" | "L2" | "S" | "S1" | "S2" | "G" | "Autre";
  loginPath: string;
}

const TEST_USERS: TestUserSpec[] = [
  {
    role: "eleve",
    fullName: "Awa Diop",
    email: (process.env.SEED_STUDENT_EMAIL ?? "eleve@terangascool.sn").toLowerCase(),
    password: process.env.SEED_STUDENT_PASSWORD ?? "TerangaEleve2026!",
    phone: "+221 77 100 00 01",
    ville: "Dakar",
    etablissement: "Lycée Lamine Guèye",
    niveau: "Terminale",
    serie: "L",
    loginPath: "/connexion",
  },
  {
    role: "enseignant",
    fullName: "M. Mamadou Ndiaye",
    email: (process.env.SEED_TEACHER_EMAIL ?? "enseignant@terangascool.sn").toLowerCase(),
    password: process.env.SEED_TEACHER_PASSWORD ?? "TerangaProf2026!",
    phone: "+221 77 100 00 02",
    ville: "Dakar",
    etablissement: "Téranga S'cool",
    niveau: "Autre",
    serie: "Autre",
    loginPath: "/connexion",
  },
  {
    role: "admin",
    fullName: "Admin Téranga",
    email: (process.env.SEED_ADMIN_EMAIL ?? "admin@terangascool.sn").toLowerCase(),
    password: process.env.SEED_ADMIN_PASSWORD ?? "TerangaAdmin2026!",
    phone: "+221 77 100 00 03",
    ville: "Dakar",
    etablissement: "Téranga S'cool",
    niveau: "Autre",
    serie: "Autre",
    loginPath: "/admin/connexion",
  },
];

async function upsertTestUser(spec: TestUserSpec): Promise<{ id: string; created: boolean }> {
  const hashedPassword = await hashPassword(spec.password);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, spec.email))
      .limit(1);

    const userId = existing?.id ?? crypto.randomUUID();
    const created = !existing;

    if (existing) {
      await tx
        .update(user)
        .set({
          name: spec.fullName,
          emailVerified: true,
          role: spec.role,
          niveau: spec.niveau,
          serie: spec.serie,
        })
        .where(eq(user.id, userId));
    } else {
      await tx.insert(user).values({
        id: userId,
        name: spec.fullName,
        email: spec.email,
        emailVerified: true,
        role: spec.role,
        phone: spec.phone,
        niveau: spec.niveau,
        serie: spec.serie,
      });
    }

    // Garantit la synchronisation du profil métier (même si le trigger SQL l'a déjà créé)
    await tx
      .insert(profiles)
      .values({
        id: userId,
        role: spec.role,
        fullName: spec.fullName,
        email: spec.email,
        phone: existing ? null : spec.phone,
        ville: spec.ville,
        etablissement: spec.etablissement,
        niveau: spec.niveau,
        serie: spec.serie,
        statut: "actif",
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: {
          role: spec.role,
          fullName: spec.fullName,
          email: spec.email,
          ville: spec.ville,
          etablissement: spec.etablissement,
          niveau: spec.niveau,
          serie: spec.serie,
          statut: "actif",
        },
      });

    // Garantit le compte credential Better Auth avec le mot de passe hashé
    const [existingAccount] = await tx
      .select({ id: account.id })
      .from(account)
      .where(
        and(eq(account.userId, userId), eq(account.providerId, "credential"))
      )
      .limit(1);

    if (existingAccount) {
      await tx
        .update(account)
        .set({ password: hashedPassword })
        .where(eq(account.id, existingAccount.id));
    } else {
      await tx.insert(account).values({
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
      });
    }

    // Associe les matières existantes à l'enseignant de test (si la table est peuplée)
    if (spec.role === "enseignant") {
      const existingMatieres = await tx
        .select({ id: matieres.id })
        .from(matieres);

      if (existingMatieres.length > 0) {
        await tx
          .insert(enseignantMatieres)
          .values(
            existingMatieres.map((m) => ({
              enseignantId: userId,
              matiereId: m.id,
            }))
          )
          .onConflictDoNothing();
      }
    }

    return { id: userId, created };
  });
}

async function main() {
  console.log("Initialisation des 3 comptes de test Téranga S'cool...\n");

  for (const spec of TEST_USERS) {
    const { id, created } = await upsertTestUser(spec);
    const statusLabel = created ? "créé" : "mis à jour";
    console.log(
      `  ✓ [${spec.role.toUpperCase()}] ${spec.fullName} (${statusLabel}, id=${id})`
    );
    console.log(`      Portail  : ${spec.loginPath}`);
    console.log(`      Login    : ${spec.email}`);
    console.log(`      Password : ${spec.password}\n`);
  }

  console.log("Les 3 comptes de test sont prêts.");
}

main()
  .catch((err) => {
    console.error("Erreur lors du seed des comptes de test :", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
