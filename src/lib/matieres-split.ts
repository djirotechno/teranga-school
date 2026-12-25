import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { chapitres, enseignantMatieres, matieres } from "@/db/schema";

const globalForMatiereSplit = globalThis as unknown as {
  terangaMatieresSplitReady?: Promise<void>;
};

/**
 * Dissocie de manière idempotente :
 * - Histoire-Géographie (`histoire-geo`) -> Histoire (`histoire`) + Géographie (`geographie`)
 * - Sciences Physiques (`sciences-physiques`) -> Physique (`physique`) + Chimie (`chimie`)
 *
 * Préserve les cours et chapitres existants et copie les affectations enseignants.
 */
export async function ensureSplitMatieres(): Promise<void> {
  if (!globalForMatiereSplit.terangaMatieresSplitReady) {
    globalForMatiereSplit.terangaMatieresSplitReady = (async () => {
      // 1. Histoire & Géographie
      const [legacyHg] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "histoire-geo"))
        .limit(1);

      const [existingHistoire] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "histoire"))
        .limit(1);

      let histoireId = existingHistoire?.id ?? null;

      if (legacyHg && !existingHistoire) {
        await db
          .update(matieres)
          .set({
            nom: "Histoire",
            slug: "histoire",
            description:
              "Les relations internationales depuis 1945, la décolonisation en Afrique et en Asie, et l'histoire contemporaine.",
            niveauCible: "Terminale L & S",
            couleurBg: "#EBF4EE",
            couleurText: "#236B48",
            couleurBorder: "#D9EADB",
            ordre: 2,
          })
          .where(eq(matieres.id, legacyHg.id));
        histoireId = legacyHg.id;
      } else if (!existingHistoire) {
        const [created] = await db
          .insert(matieres)
          .values({
            nom: "Histoire",
            slug: "histoire",
            description:
              "Les relations internationales depuis 1945, la décolonisation en Afrique et en Asie, et l'histoire contemporaine.",
            niveauCible: "Terminale L & S",
            couleurBg: "#EBF4EE",
            couleurText: "#236B48",
            couleurBorder: "#D9EADB",
            statut: "disponible",
            ordre: 2,
          })
          .onConflictDoNothing({ target: matieres.slug })
          .returning({ id: matieres.id });
        histoireId = created?.id ?? null;
      }

      const [existingGeo] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "geographie"))
        .limit(1);

      let geoId = existingGeo?.id ?? null;
      if (!existingGeo) {
        const [createdGeo] = await db
          .insert(matieres)
          .values({
            nom: "Géographie",
            slug: "geographie",
            description:
              "Le Sénégal (économie et population), les pôles de puissance et les dynamiques de la mondialisation.",
            niveauCible: "Terminale L & S",
            couleurBg: "#E6F5F0",
            couleurText: "#1D6F5A",
            couleurBorder: "#C5E8DD",
            statut: "disponible",
            ordre: 3,
          })
          .onConflictDoNothing({ target: matieres.slug })
          .returning({ id: matieres.id });
        geoId = createdGeo?.id ?? null;

        // Migrer les chapitres géographiques existants + affectations enseignants
        if (geoId && histoireId) {
          await db
            .update(chapitres)
            .set({ matiereId: geoId })
            .where(
              and(
                eq(chapitres.matiereId, histoireId),
                inArray(chapitres.slug, ["senegal", "espaces-mondiaux"])
              )
            )
            .catch(() => {});

          const histTeachers = await db
            .select({ enseignantId: enseignantMatieres.enseignantId })
            .from(enseignantMatieres)
            .where(eq(enseignantMatieres.matiereId, histoireId));

          if (histTeachers.length > 0) {
            await db
              .insert(enseignantMatieres)
              .values(
                histTeachers.map((t) => ({
                  enseignantId: t.enseignantId,
                  matiereId: geoId!,
                }))
              )
              .onConflictDoNothing();
          }
        }
      }

      // 2. Physique & Chimie
      const [legacySp] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "sciences-physiques"))
        .limit(1);

      const [existingPhysique] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "physique"))
        .limit(1);

      let physiqueId = existingPhysique?.id ?? null;

      if (legacySp && !existingPhysique) {
        await db
          .update(matieres)
          .set({
            nom: "Physique",
            slug: "physique",
            description:
              "Mécanique, lois de Newton, champ magnétique, électromagnétisme et oscillations.",
            niveauCible: "Terminale S",
            couleurBg: "#FEF3E2",
            couleurText: "#B86B1D",
            couleurBorder: "#F7E5C8",
            ordre: 6,
          })
          .where(eq(matieres.id, legacySp.id));
        physiqueId = legacySp.id;
      } else if (!existingPhysique) {
        const [created] = await db
          .insert(matieres)
          .values({
            nom: "Physique",
            slug: "physique",
            description:
              "Mécanique, lois de Newton, champ magnétique, électromagnétisme et oscillations.",
            niveauCible: "Terminale S",
            couleurBg: "#FEF3E2",
            couleurText: "#B86B1D",
            couleurBorder: "#F7E5C8",
            statut: "disponible",
            ordre: 6,
          })
          .onConflictDoNothing({ target: matieres.slug })
          .returning({ id: matieres.id });
        physiqueId = created?.id ?? null;
      }

      const [existingChimie] = await db
        .select({ id: matieres.id })
        .from(matieres)
        .where(eq(matieres.slug, "chimie"))
        .limit(1);

      let chimieId = existingChimie?.id ?? null;
      if (!existingChimie) {
        const [createdChimie] = await db
          .insert(matieres)
          .values({
            nom: "Chimie",
            slug: "chimie",
            description:
              "Chimie des solutions aqueuses, acides et bases, dosages pH-métriques et chimie organique.",
            niveauCible: "Terminale S",
            couleurBg: "#FFF1E6",
            couleurText: "#C2410C",
            couleurBorder: "#FED7AA",
            statut: "disponible",
            ordre: 7,
          })
          .onConflictDoNothing({ target: matieres.slug })
          .returning({ id: matieres.id });
        chimieId = createdChimie?.id ?? null;

        if (chimieId && physiqueId) {
          await db
            .update(chapitres)
            .set({ matiereId: chimieId })
            .where(
              and(
                eq(chapitres.matiereId, physiqueId),
                inArray(chapitres.slug, ["acides-bases", "chimie-organique"])
              )
            )
            .catch(() => {});

          const physTeachers = await db
            .select({ enseignantId: enseignantMatieres.enseignantId })
            .from(enseignantMatieres)
            .where(eq(enseignantMatieres.matiereId, physiqueId));

          if (physTeachers.length > 0) {
            await db
              .insert(enseignantMatieres)
              .values(
                physTeachers.map((t) => ({
                  enseignantId: t.enseignantId,
                  matiereId: chimieId!,
                }))
              )
              .onConflictDoNothing();
          }
        }
      }
    })().catch((err) => {
      globalForMatiereSplit.terangaMatieresSplitReady = undefined;
      console.error("[ensureSplitMatieres]", err);
    });
  }
  await globalForMatiereSplit.terangaMatieresSplitReady;
}
