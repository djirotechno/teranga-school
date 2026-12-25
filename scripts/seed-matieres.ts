/**
 * Script idempotent de seed des 6 matières (Français, Histoire-Géo, Philosophie,
 * Mathématiques, Sciences Physiques, SVT) et de leurs chapitres de Terminale
 * pour Téranga S'cool (PostgreSQL 16 + Drizzle ORM).
 *
 * Usage local :
 *   npm run seed:matieres
 *
 * Usage VPS en une commande Docker (depuis le dossier du projet) :
 *   set -a && source .env.production && set +a
 *   docker run --rm --network teranga-scool_teranga_net -e DATABASE_URL="$DATABASE_URL" \
 *     -v "$(pwd):/app" -w /app node:20-alpine \
 *     sh -c "npm ci --silent && npx tsx scripts/seed-matieres.ts"
 */
import { db, pool } from "../src/db";
import { chapitres, matieres } from "../src/db/schema";

interface ChapitreSeed {
  numero: string;
  titre: string;
  slug: string;
  objectif: string;
  niveau: "Terminale" | "Première" | "Seconde" | "Troisième" | "Autre";
  serie: "L" | "L1" | "L2" | "S" | "S1" | "S2" | "G" | "Autre" | null;
  ordre: number;
}

interface MatiereSeed {
  nom: string;
  slug: string;
  description: string;
  niveauCible: string;
  couleurBg: string;
  couleurText: string;
  couleurBorder: string;
  statut: "disponible" | "bientot_disponible";
  ordre: number;
  chapitres: ChapitreSeed[];
}

const MATIERES_SEED: MatiereSeed[] = [
  {
    nom: "Français",
    slug: "francais",
    description:
      "Littérature africaine et francophone, dissertation, commentaire composé, grammaire et argumentation.",
    niveauCible: "Terminale L & S",
    couleurBg: "#FBECE2",
    couleurText: "#C85A2B",
    couleurBorder: "#F4DACB",
    statut: "disponible",
    ordre: 1,
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "L'argumentation",
        slug: "argumentation",
        objectif: "Construire un raisonnement structuré, convaincre et persuader.",
        niveau: "Terminale",
        serie: null,
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "La dissertation littéraire",
        slug: "dissertation",
        objectif: "Maîtriser l'analyse du sujet, la problématisation et le plan dialectique.",
        niveau: "Terminale",
        serie: null,
        ordre: 2,
      },
      {
        numero: "Chapitre 03",
        titre: "La poésie négro-africaine",
        slug: "poesie",
        objectif: "Analyser les thèmes, la Négritude et l'engagement poétique (Senghor, Césaire, Damas).",
        niveau: "Terminale",
        serie: null,
        ordre: 3,
      },
      {
        numero: "Chapitre 04",
        titre: "Le roman contemporain",
        slug: "roman",
        objectif: "Étudier l'évolution narrative et sociale dans le roman africain et francophone.",
        niveau: "Terminale",
        serie: null,
        ordre: 4,
      },
    ],
  },
  {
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
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Les relations internationales depuis 1945",
        slug: "guerre-froide",
        objectif: "Comprendre l'ordre bipolaire, les crises de la Guerre froide et le monde multipolaire.",
        niveau: "Terminale",
        serie: null,
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "La décolonisation en Afrique et en Asie",
        slug: "decolonisation",
        objectif: "Analyser les facteurs, les formes et les étapes des indépendances africaines et asiatiques.",
        niveau: "Terminale",
        serie: null,
        ordre: 2,
      },
    ],
  },
  {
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
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Le Sénégal : économie et population",
        slug: "senegal",
        objectif: "Étudier les dynamiques démographiques, territoriales et économiques du Sénégal.",
        niveau: "Terminale",
        serie: null,
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "L'espace nord-américain et l'Union européenne",
        slug: "espaces-mondiaux",
        objectif: "Analyser les pôles de puissance économique et les dynamiques de la mondialisation.",
        niveau: "Terminale",
        serie: null,
        ordre: 2,
      },
    ],
  },
  {
    nom: "Philosophie",
    slug: "philosophie",
    description:
      "Épistémologie, métaphysique, morale, philosophie politique et méthodologie de la dissertation philosophique.",
    niveauCible: "Terminale L & S",
    couleurBg: "#F0EDFA",
    couleurText: "#6644B8",
    couleurBorder: "#E2DCF4",
    statut: "disponible",
    ordre: 3,
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "La conscience et l'inconscient",
        slug: "conscience",
        objectif: "Interroger la nature du sujet pensant, le Cogito cartésien et l'hypothèse freudienne.",
        niveau: "Terminale",
        serie: null,
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "L'État, le droit et la liberté",
        slug: "etat-pouvoir",
        objectif: "Penser le pouvoir politique, le contrat social, la justice et la citoyenneté.",
        niveau: "Terminale",
        serie: null,
        ordre: 2,
      },
      {
        numero: "Chapitre 03",
        titre: "Science, vérité et raison",
        slug: "science-verite",
        objectif: "Distinguer démonstration, expérience et croyance dans la démarche scientifique.",
        niveau: "Terminale",
        serie: null,
        ordre: 3,
      },
      {
        numero: "Chapitre 04",
        titre: "Culture, travail et technique",
        slug: "culture-technique",
        objectif: "Réfléchir aux rapports entre nature, culture, progrès technique et libération humaine.",
        niveau: "Terminale",
        serie: null,
        ordre: 4,
      },
    ],
  },
  {
    nom: "Mathématiques",
    slug: "mathematiques",
    description:
      "Analyse, suites numériques, fonctions logarithmes et exponentielles, nombres complexes, calcul intégral et probabilités.",
    niveauCible: "Terminale S & L",
    couleurBg: "#E6F0FA",
    couleurText: "#1D63B8",
    couleurBorder: "#D0E2F7",
    statut: "disponible",
    ordre: 4,
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Fonctions logarithmes et exponentielles",
        slug: "fonctions",
        objectif: "Maîtriser les propriétés algébriques, limites, dérivées et études complètes de fonctions.",
        niveau: "Terminale",
        serie: "S",
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "Suites numériques et raisonnement par récurrence",
        slug: "suites-numeriques",
        objectif: "Étudier la monotonie, la convergence et les limites de suites récurrentes.",
        niveau: "Terminale",
        serie: "S",
        ordre: 2,
      },
      {
        numero: "Chapitre 03",
        titre: "Nombres complexes et géométrie",
        slug: "nombres-complexes",
        objectif: "Manipuler les formes algébrique, trigonométrique et exponentielle et leurs applications géométriques.",
        niveau: "Terminale",
        serie: "S",
        ordre: 3,
      },
      {
        numero: "Chapitre 04",
        titre: "Calcul intégral et probabilités",
        slug: "integrales-probabilites",
        objectif: "Calculer des primitives, des aires et résoudre des problèmes de probabilités conditionnelles.",
        niveau: "Terminale",
        serie: "S",
        ordre: 4,
      },
    ],
  },
  {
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
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Lois de Newton et mouvements dans un champ uniforme",
        slug: "newton",
        objectif: "Établir les bilans de forces, équations horaires et trajectoires en mécanique.",
        niveau: "Terminale",
        serie: "S",
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "Champ magnétique et induction électromagnétique",
        slug: "electromagnetisme",
        objectif: "Analyser la force de Lorentz, la loi de Laplace et les phénomènes d'auto-induction.",
        niveau: "Terminale",
        serie: "S",
        ordre: 2,
      },
    ],
  },
  {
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
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Acides, bases et dosages pH-métriques",
        slug: "acides-bases",
        objectif: "Maîtriser les équilibres acido-basiques, les courbes de titrage et les solutions tampons.",
        niveau: "Terminale",
        serie: "S",
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "Chimie organique : alcools, acides carboxyliques et esters",
        slug: "chimie-organique",
        objectif: "Identifier les fonctions organiques et maîtriser les réactions d'estérification et de saponification.",
        niveau: "Terminale",
        serie: "S",
        ordre: 2,
      },
    ],
  },
  {
    nom: "SVT",
    slug: "svt",
    description:
      "Neurophysiologie, immunologie, reproduction humaine, génétique et géologie au programme de Terminale S.",
    niveauCible: "Terminale S",
    couleurBg: "#E8F6F1",
    couleurText: "#157A5E",
    couleurBorder: "#C1E8DA",
    statut: "disponible",
    ordre: 6,
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Le système nerveux et la communication nerveuse",
        slug: "systeme-nerveux",
        objectif: "Comprendre le potentiel d'action, la transmission synaptique et les réflexes.",
        niveau: "Terminale",
        serie: "S",
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "L'immunologie et la défense de l'organisme",
        slug: "immunologie",
        objectif: "Expliquer la reconnaissance du soi/non-soi et les réponses immunitaires humorale et cellulaire.",
        niveau: "Terminale",
        serie: "S",
        ordre: 2,
      },
      {
        numero: "Chapitre 03",
        titre: "Reproduction humaine et génétique",
        slug: "reproduction-genetique",
        objectif: "Maîtriser la régulation hormonale, la méiose, la fécondation et la transmission des caractères héréditaires.",
        niveau: "Terminale",
        serie: "S",
        ordre: 3,
      },
      {
        numero: "Chapitre 04",
        titre: "Géologie et histoire de la Terre",
        slug: "geologie",
        objectif: "Analyser la tectonique des plaques, la datation relative/absolue et les bassins sédimentaires.",
        niveau: "Terminale",
        serie: "S",
        ordre: 4,
      },
    ],
  },
  {
    nom: "Religion",
    slug: "religion",
    description:
      "Éducation islamique, textes fondamentaux, éthique et valeurs du vivre-ensemble.",
    niveauCible: "Tous niveaux",
    couleurBg: "#EBF4EE",
    couleurText: "#236B48",
    couleurBorder: "#D9EADB",
    statut: "disponible",
    ordre: 7,
    chapitres: [
      {
        numero: "Chapitre 01",
        titre: "Éducation islamique",
        slug: "education-islamique",
        objectif: "Comprendre les fondements, l'histoire prophétique et les repères spirituels au quotidien.",
        niveau: "Terminale",
        serie: null,
        ordre: 1,
      },
      {
        numero: "Chapitre 02",
        titre: "Valeurs, Éthique & Vivre-ensemble",
        slug: "valeurs-vivre-ensemble",
        objectif: "Cultiver le dialogue, le respect mutuel et l'esprit de Téranga.",
        niveau: "Terminale",
        serie: null,
        ordre: 2,
      },
    ],
  },
];

async function main() {
  console.log("Seed idempotent des 6 matières et chapitres Terminale...\n");

  let totalChapitres = 0;

  for (const mat of MATIERES_SEED) {
    const [upsertedMatiere] = await db
      .insert(matieres)
      .values({
        nom: mat.nom,
        slug: mat.slug,
        description: mat.description,
        niveauCible: mat.niveauCible,
        couleurBg: mat.couleurBg,
        couleurText: mat.couleurText,
        couleurBorder: mat.couleurBorder,
        statut: mat.statut,
        ordre: mat.ordre,
      })
      .onConflictDoUpdate({
        target: matieres.slug,
        set: {
          nom: mat.nom,
          description: mat.description,
          niveauCible: mat.niveauCible,
          couleurBg: mat.couleurBg,
          couleurText: mat.couleurText,
          couleurBorder: mat.couleurBorder,
          statut: mat.statut,
          ordre: mat.ordre,
        },
      })
      .returning({ id: matieres.id, nom: matieres.nom });

    for (const chap of mat.chapitres) {
      await db
        .insert(chapitres)
        .values({
          matiereId: upsertedMatiere.id,
          numero: chap.numero,
          titre: chap.titre,
          slug: chap.slug,
          objectif: chap.objectif,
          niveau: chap.niveau,
          serie: chap.serie,
          ordre: chap.ordre,
        })
        .onConflictDoUpdate({
          target: [chapitres.matiereId, chapitres.slug],
          set: {
            numero: chap.numero,
            titre: chap.titre,
            objectif: chap.objectif,
            niveau: chap.niveau,
            serie: chap.serie,
            ordre: chap.ordre,
          },
        });
      totalChapitres += 1;
    }

    console.log(
      `  ✓ ${upsertedMatiere.nom} (${mat.slug}) — ${mat.chapitres.length} chapitres`
    );
  }

  console.log(
    `\nTerminé : ${MATIERES_SEED.length} matières et ${totalChapitres} chapitres synchronisés.`
  );
}

main()
  .catch((err) => {
    console.error("Erreur lors du seed des matières :", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
