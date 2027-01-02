export interface PhetSimulation {
  slug: string;
  title: string;
  discipline: 'physique' | 'chimie' | 'svt';
  chapitre: string;
  niveau: string;
  description: string;
  guidedSteps: string[];
}

export const PHET_SIMULATIONS: PhetSimulation[] = [
  {
    slug: 'circuit-construction-kit-dc',
    title: 'Kit de construction de circuit : CC',
    discipline: 'physique',
    chapitre: 'Électricité · Loi d’Ohm & circuits en courant continu',
    niveau: 'Seconde · Première · Terminale S',
    description:
      'Construisez des circuits en série ou en dérivation, mesurez tensions et intensités au voltmètre et à l’ampèremètre.',
    guidedSteps: [
      'Montez un générateur (12 V) et deux résistances (10 Ω et 20 Ω) en série.',
      'Vérifiez la loi d’additivité des tensions et la loi d’Ohm U = R·I.',
      'Passez les deux résistances en dérivation et comparez l’intensité principale.',
    ],
  },
  {
    slug: 'circuit-construction-kit-ac',
    title: 'Kit de construction de circuit : CA (RC, RL, RLC)',
    discipline: 'physique',
    chapitre: 'Électricité · Dipôles RC, RL, RLC & oscillations',
    niveau: 'Terminale S1 & S2',
    description:
      'Visualisez la charge/décharge d’un condensateur, l’influence d’une bobine et les courbes à l’oscilloscope virtuel.',
    guidedSteps: [
      'Placez un condensateur et une résistance en série avec un générateur de tension continue.',
      'Ouvrez le graphique de tension pour observer la courbe exponentielle uC(t) et τ = R·C.',
      'Ajoutez une bobine pour étudier les oscillations amorties d’un circuit RLC.',
    ],
  },
  {
    slug: 'projectile-motion',
    title: 'Mouvement d’un projectile',
    discipline: 'physique',
    chapitre: 'Mécanique · Cinématique & champ de pesanteur',
    niveau: 'Terminale S1 & S2',
    description:
      'Lancez un projectile en réglant la vitesse initiale v₀, l’angle α et la résistance de l’air ; affichez les vecteurs vitesse et accélération.',
    guidedSteps: [
      'Réglez v₀ = 18 m/s sans frottement et comparez la portée pour α = 30°, 45° et 60°.',
      'Activez les vecteurs vitesse et accélération pour observer vx constant et ay = -g.',
      'Activez la résistance de l’air et observez la déformation de la parabole.',
    ],
  },
  {
    slug: 'pendulum-lab',
    title: 'Laboratoire du pendule',
    discipline: 'physique',
    chapitre: 'Mécanique · Oscillateurs mécaniques',
    niveau: 'Terminale S1 & S2',
    description:
      'Mesurez la période T d’un pendule simple en faisant varier la longueur L, la masse m, l’angle initial et l’intensité de pesanteur g.',
    guidedSteps: [
      'Chronométrez 10 oscillations pour L = 1,0 m et vérifiez T = 2π·√(L/g).',
      'Doublez la masse m et constatez que la période reste inchangée (isochronisme).',
      'Passez sur la Lune (g = 1,62 m/s²) et observez l’augmentation de la période.',
    ],
  },
  {
    slug: 'geometric-optics',
    title: 'Optique géométrique',
    discipline: 'physique',
    chapitre: 'Optique · Lentilles minces convergentes & miroirs',
    niveau: 'Première & Terminale S',
    description:
      'Déplacez un objet devant une lentille mince convergente ou divergente pour tracer les rayons principaux et observer l’image réelle ou virtuelle.',
    guidedSteps: [
      'Placez l’objet à une distance supérieure à 2f’ et observez la taille et le sens de l’image.',
      'Amenez l’objet entre le foyer F et la lentille pour obtenir une image virtuelle agrandie (loupe).',
      'Vérifiez la relation de conjugaison 1/OA’ - 1/OA = 1/f’.',
    ],
  },
  {
    slug: 'wave-interference',
    title: 'Interférences d’ondes',
    discipline: 'physique',
    chapitre: 'Ondes · Propagation, diffraction & interférences',
    niveau: 'Terminale S1 & S2',
    description:
      'Expérimentez avec des ondes mécaniques, sonores et lumineuses (fentes d’Young) en modifiant la fréquence et l’écartement des sources.',
    guidedSteps: [
      'Activez deux sources synchrones et repérez les zones d’interférences constructives et destructives.',
      'Augmentez la fréquence et observez le resserrement des franges d’interférence.',
      'Testez la diffraction lumineuse à travers une fente étroite.',
    ],
  },
  {
    slug: 'ph-scale',
    title: 'Échelle de pH',
    discipline: 'chimie',
    chapitre: 'Solutions aqueuses · Acides, bases & pH',
    niveau: 'Terminale S1 & S2',
    description:
      'Mesurez le pH de solutions courantes, diluez avec de l’eau et suivez l’évolution des concentrations [H₃O⁺] et [HO⁻].',
    guidedSteps: [
      'Mesurez le pH d’une solution acide puis diluez-la d’un facteur 10 : vérifiez ΔpH ≈ +1.',
      'Affichez le rapport [H₃O⁺]/[HO⁻] et vérifiez le produit ionique Ke = 10⁻¹⁴ à 25 °C.',
      'Comparez une solution basique diluée et une solution neutre (pH = 7).',
    ],
  },
  {
    slug: 'molarity',
    title: 'Concentration molaire (Molarité)',
    discipline: 'chimie',
    chapitre: 'Solutions aqueuses · Concentration & dissolution',
    niveau: 'Seconde · Première · Terminale S',
    description:
      'Faites varier la quantité de soluté n et le volume V de solution pour visualiser C = n / V et la saturation.',
    guidedSteps: [
      'Réglez n = 0,50 mol et V = 0,50 L et vérifiez C = 1,0 mol/L.',
      'Augmentez le volume à 1,0 L (dilution) et observez la diminution proportionnelle de C.',
      'Ajoutez du soluté jusqu’à observer le précipité de saturation.',
    ],
  },
  {
    slug: 'balancing-chemical-equations',
    title: 'Équilibrer des équations chimiques',
    discipline: 'chimie',
    chapitre: 'Stoechiométrie · Conservation des atomes',
    niveau: 'Seconde · Première · Terminale S',
    description:
      'Visualisez les molécules et les balances d’atomes pour équilibrer des réactions chimiques puis testez-vous en mode jeu.',
    guidedSteps: [
      'Activez l’outil « Balance » pour visualiser chaque élément à gauche et à droite.',
      'Équilibrez la synthèse de l’ammoniac, l’électrolyse de l’eau et la combustion du méthane.',
      'Tentez le mode Jeu (Niveau 2 et 3) pour valider vos réflexes.',
    ],
  },
  {
    slug: 'build-a-molecule',
    title: 'Construire une molécule',
    discipline: 'chimie',
    chapitre: 'Chimie organique · Formules brutes & géométrie 3D',
    niveau: 'Première & Terminale S',
    description:
      'Assemblez des atomes de C, H, O, N pour construire des molécules organiques et inspecter leur géométrie en 3D.',
    guidedSteps: [
      'Construisez H₂O, CO₂, NH₃ et CH₄ puis ouvrez la vue 3D pour comparer leurs géométries.',
      'Assemblez l’éthanol (C₂H₆O) et observez le groupe hydroxyle -OH.',
      'Comparez deux isomères possédant la même formule brute.',
    ],
  },
  {
    slug: 'neuron',
    title: 'Neurone & Potentiel d’action',
    discipline: 'svt',
    chapitre: 'SVT · Système nerveux & propagation de l’influx nerveux',
    niveau: 'Terminale S2',
    description:
      'Stimulez un neurone, observez l’ouverture des canaux Na⁺ et K⁺ et mesurez le potentiel d’action sur le graphique en temps réel.',
    guidedSteps: [
      'Activez le graphique de potentiel membranaire et vérifiez le potentiel de repos (−70 mV).',
      'Cliquez sur « Stimuler le neurone » et observez l’entrée massive d’ions Na⁺ (dépolarisation).',
      'Repérez la sortie d’ions K⁺ lors de la repolarisation puis la période réfractaire.',
    ],
  },
  {
    slug: 'natural-selection',
    title: 'Sélection naturelle & Génétique',
    discipline: 'svt',
    chapitre: 'SVT · Génétique des populations & évolution',
    niveau: 'Terminale S2',
    description:
      'Ajoutez des mutations (dominantes ou récessives) et des facteurs environnementaux pour observer l’évolution d’une population sur plusieurs générations.',
    guidedSteps: [
      'Ajoutez un compagnon puis introduisez une mutation de pelage et observez les proportions.',
      'Activez le facteur « Loups » dans différents environnements (équateur vs arctique).',
      'Analysez le graphique des fréquences alléliques au fil des générations.',
    ],
  },
];

/**
 * Resolves the iframe URL for a PhET HTML5 French simulation.
 * If NEXT_PUBLIC_PHET_BASE_URL is configured (e.g. "/simulations/phet" or RustFS URL),
 * loads the self-hosted file; otherwise falls back to the official PhET HTML5 FR CDN.
 */
export function getPhetSimUrl(slug: string): string {
  const selfHostedBase = process.env.NEXT_PUBLIC_PHET_BASE_URL?.trim().replace(/\/+$/, '');
  if (selfHostedBase) {
    return `${selfHostedBase}/${slug}_fr.html`;
  }
  return `https://phet.colorado.edu/sims/html/${slug}/latest/${slug}_all.html?locale=fr`;
}
