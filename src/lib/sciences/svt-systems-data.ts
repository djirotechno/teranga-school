export type SvtSystemId = 'nerveux' | 'digestif' | 'respiratoire' | 'reproducteur';

export interface SvtOrganInfo {
  id: string;
  name: string;
  shortRole: string;
  details: string;
  keyPoint: string;
  /** Pinpoint coordinates in % (0..100) on the 1:1 anatomical plate */
  xPct: number;
  yPct: number;
}

export interface SvtQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SvtSystemSpec {
  id: SvtSystemId;
  title: string;
  subtitle: string;
  niveau: string;
  imageUrl: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  organs: SvtOrganInfo[];
  quiz: SvtQuizItem[];
}

export interface DigestionStage {
  organ: string;
  pH: string;
  mechanical: string;
  enzymes: Record<'amidon' | 'proteines' | 'lipides', string>;
  result: Record<'amidon' | 'proteines' | 'lipides', string>;
}

export const DIGESTION_STAGES: DigestionStage[] = [
  {
    organ: '1. Bouche',
    pH: 'pH ≈ 7 (neutre)',
    mechanical: 'Mastication par les dents + imprégnation par la salive (bol alimentaire).',
    enzymes: {
      amidon: 'Amylase salivaire (début d’hydrolyse)',
      proteines: 'Aucune enzyme protéolytique',
      lipides: 'Aucune enzyme majeure',
    },
    result: {
      amidon: 'Amidon → Maltose (partiel)',
      proteines: 'Protéines intactes (broyées)',
      lipides: 'Lipides intacts',
    },
  },
  {
    organ: '2. Estomac',
    pH: 'pH ≈ 1,5 à 2 (très acide, HCl)',
    mechanical: 'Brassage par les parois musculaires → formation du chyme.',
    enzymes: {
      amidon: 'Amylase inactivée par l’acidité',
      proteines: 'Pepsine (suc gastrique)',
      lipides: 'Lipase gastrique (faible)',
    },
    result: {
      amidon: 'Pas de transformation majeure',
      proteines: 'Protéines → Polypeptides',
      lipides: 'Gouttelettes lipidiques',
    },
  },
  {
    organ: '3. Intestin grêle (duodénum)',
    pH: 'pH ≈ 8 (légèrement basique)',
    mechanical: 'Émulsion des graisses par la bile (foie) + péristaltisme.',
    enzymes: {
      amidon: 'Amylase pancréatique + maltase intestinale',
      proteines: 'Trypsine pancréatique + peptidases',
      lipides: 'Bile (émulsion) + Lipase pancréatique',
    },
    result: {
      amidon: 'Glucose (nutriment absorbable)',
      proteines: 'Acides aminés (nutriments absorbables)',
      lipides: 'Acides gras + Glycérol (absorbables)',
    },
  },
  {
    organ: '4. Absorption intestinale (villosités)',
    pH: 'Passage vers le milieu intérieur',
    mechanical: 'Grande surface d’échange grâce aux millions de villosités et microvillosités.',
    enzymes: {
      amidon: 'Transport actif / facilité vers les capillaires sanguins',
      proteines: 'Passage dans les capillaires sanguins (veine porte)',
      lipides: 'Passage principalement dans les vaisseaux lymphatiques (chylifères)',
    },
    result: {
      amidon: 'Glucose distribué aux cellules (énergie)',
      proteines: 'Acides aminés distribués (synthèse protéique)',
      lipides: 'Lipides reconstitués (chylomicrons → lymphe → sang)',
    },
  },
];

export interface CycleDayState {
  day: number;
  phase: string;
  ovaryState: string;
  uterusState: string;
  fsh: number; // 0..100 relative level
  lh: number;
  estrogen: number;
  progesterone: number;
}

/**
 * Computes physiological hormone curves and phase description for a 28-day ovarian/uterine cycle.
 */
export function getMenstrualCycleState(dayInput: number): CycleDayState {
  const day = Math.max(1, Math.min(28, Math.round(dayInput)));

  // Gaussian helper for realistic hormone peaks
  const gauss = (x: number, mu: number, sigma: number) =>
    Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2));

  const fsh = Math.round(22 + 25 * gauss(day, 5, 3) + 38 * gauss(day, 14, 1.1));
  const lh = Math.round(14 + 84 * gauss(day, 13.8, 0.95));
  const estrogen = Math.round(
    18 + 75 * gauss(day, 12.5, 2.2) + 36 * gauss(day, 21.5, 3.2)
  );
  const progesterone = Math.round(6 + 82 * gauss(day, 21.5, 3.4) * (day >= 14 ? 1 : 0.08));

  let phase = 'Phase folliculaire';
  let ovaryState = 'Croissance d’un follicule dominant qui sécrète des œstrogènes.';
  let uterusState = 'Reconstruction et épaississement progressif de l’endomètre (muqueuse utérine).';

  if (day <= 5) {
    phase = 'Menstruation (règles)';
    ovaryState = 'Début de recrutement de nouveaux follicules sous l’effet de la FSH.';
    uterusState = 'Desquamation (destruction partielle) de la muqueuse utérine suite à la chute hormonale.';
  } else if (day === 13 || day === 14) {
    phase = 'Ovulation (pic de LH)';
    ovaryState = 'Le pic de LH déclenche la rupture du follicule mûr (de Graaf) et l’expulsion de l’ovocyte.';
    uterusState = 'Endomètre épais, glaire cervicale filante et perméable aux spermatozoïdes.';
  } else if (day >= 15) {
    phase = 'Phase lutéale';
    ovaryState =
      day <= 25
        ? 'Le follicule rompu devient le corps jaune qui sécrète progestérone et œstrogènes.'
        : 'Sans fécondation, régression du corps jaune et chute brutale de la progestérone.';
    uterusState =
      day <= 25
        ? 'Dentelle utérine très vascularisée, prête à une éventuelle nidation.'
        : 'Contraction des vaisseaux spiralés préparant le déclenchement des règles suivantes.';
  }

  return { day, phase, ovaryState, uterusState, fsh, lh, estrogen, progesterone };
}

export const SVT_SYSTEMS: Record<SvtSystemId, SvtSystemSpec> = {
  nerveux: {
    id: 'nerveux',
    title: 'Système nerveux',
    subtitle: 'Centres nerveux, arc réflexe, neurone et transmission synaptique',
    niveau: 'Troisième · Première · Terminale S2',
    imageUrl: '/images/svt/systeme-nerveux.jpg',
    accentBg: '#F0EDFA',
    accentText: '#6644B8',
    accentBorder: '#D4CCF2',
    organs: [
      {
        id: 'encephale',
        name: 'Encéphale (Cerveau)',
        shortRole: 'Centre d’intégration, motricité volontaire et sensibilité consciente',
        details:
          'Composé des hémisphères cérébraux (cortex), du cervelet (équilibre et coordination) et du tronc cérébral. Il reçoit les messages sensoriels et commande les mouvements volontaires.',
        keyPoint: 'Aires corticales spécialisées (motrice, visuelle, auditive) à commande controlatérale.',
        xPct: 50,
        yPct: 20,
      },
      {
        id: 'moelle',
        name: 'Moelle épinière',
        shortRole: 'Centre des réflexes médullaires et voie de conduction',
        details:
          'Logée dans la colonne vertébrale, elle relie l’encéphale aux nerfs rachidiens. Sa substance grise centrale contient les corps cellulaires des neurones moteurs et des interneurones.',
        keyPoint: 'Centre nerveux indispensable du réflexe myotatique (ex. réflexe achilléen).',
        xPct: 50,
        yPct: 47,
      },
      {
        id: 'nerf-sensitif',
        name: 'Fibre nerveuse sensitive (afférente)',
        shortRole: 'Conduit le message nerveux du récepteur vers le centre nerveux',
        details:
          'Naît au niveau d’un récepteur sensoriel (peau, fuseau neuromusculaire) et pénètre dans la moelle épinière par la racine dorsale (portant le ganglion spinal).',
        keyPoint: 'Message codé en fréquence de potentiels d’action (loi du tout ou rien).',
        xPct: 34,
        yPct: 58,
      },
      {
        id: 'synapse',
        name: 'Synapse chimique',
        shortRole: 'Zone de jonction et de transmission entre deux neurones',
        details:
          'À l’arrivée d’un potentiel d’action, le neurone présynaptique libère un neurotransmetteur (ex. acétylcholine, GABA) dans la fente synaptique, qui se fixe sur des récepteurs postsynaptiques.',
        keyPoint: 'Transmission unidirectionnelle : peut être excitatrice (PPSE) ou inhibitrice (PPSI).',
        xPct: 50,
        yPct: 63,
      },
      {
        id: 'nerf-moteur',
        name: 'Fibre nerveuse motrice (efférente)',
        shortRole: 'Conduit la commande du centre nerveux vers l’effecteur',
        details:
          'Quitte la moelle épinière par la racine ventrale pour innerver les fibres musculaires via la plaque motrice (synapse neuromusculaire).',
        keyPoint: 'L’arrivée de l’influx provoque la libération de Ca²⁺ et la contraction du muscle.',
        xPct: 61,
        yPct: 67,
      },
      {
        id: 'effecteur',
        name: 'Organe effecteur (Muscle)',
        shortRole: 'Exécute la réponse motrice',
        details:
          'Le muscle squelettique se contracte en réponse au message nerveux moteur. Dans un réflexe myotatique, le muscle étiré se contracte tandis que son antagoniste se relâche.',
        keyPoint: 'Innervation réciproque grâce à un interneurone inhibiteur médullaire.',
        xPct: 73,
        yPct: 74,
      },
    ],
    quiz: [
      {
        question: 'Par quelle racine les fibres sensitives entrent-elles dans la moelle épinière ?',
        options: [
          'La racine ventrale',
          'La racine dorsale (avec ganglion spinal)',
          'Le tronc cérébral uniquement',
        ],
        correctIndex: 1,
        explanation:
          'Les expériences de Bell et Magendie montrent que la racine dorsale est strictement sensitive et porte le ganglion spinal.',
      },
      {
        question: 'Comment est codée l’intensité d’un stimulus le long d’une fibre nerveuse ?',
        options: [
          'Par l’amplitude du potentiel d’action',
          'Par la fréquence des potentiels d’action',
          'Par le changement de sens de propagation',
        ],
        correctIndex: 1,
        explanation:
          'Le potentiel d’action obéit à la loi du tout ou rien (amplitude constante ≈ 100 mV) : l’intensité est codée en fréquence.',
      },
      {
        question: 'Quel est le potentiel de repos typique d’un neurone ?',
        options: ['+30 mV', '0 mV', '−70 mV'],
        correctIndex: 2,
        explanation:
          'Au repos, la face interne de la membrane est négative par rapport à l’extérieur : le potentiel de repos vaut environ −70 mV.',
      },
    ],
  },

  digestif: {
    id: 'digestif',
    title: 'Système digestif',
    subtitle: 'Tube digestif, glandes annexes, enzymes et absorption intestinale',
    niveau: 'Troisième · Première',
    imageUrl: '/images/svt/systeme-digestif.jpg',
    accentBg: '#FBECE2',
    accentText: '#C85A2B',
    accentBorder: '#F4CBB2',
    organs: [
      {
        id: 'bouche',
        name: 'Bouche & Glandes salivaires',
        shortRole: 'Mastication et début de digestion chimique de l’amidon',
        details:
          'Les dents broient les aliments (digestion mécanique) pendant que l’amylase salivaire amorce l’hydrolyse de l’amidon cuit en maltose à pH neutre.',
        keyPoint: 'Transformation des aliments en bol alimentaire.',
        xPct: 44,
        yPct: 24,
      },
      {
        id: 'oesophage',
        name: 'Œsophage',
        shortRole: 'Conduit le bol alimentaire vers l’estomac',
        details:
          'Tube musculaire d’environ 25 cm qui propulse les aliments grâce aux contractions péristaltiques, sans sécréter d’enzymes digestives.',
        keyPoint: 'Transport actif par péristaltisme.',
        xPct: 50,
        yPct: 40,
      },
      {
        id: 'estomac',
        name: 'Estomac',
        shortRole: 'Brassage acide et digestion des protéines',
        details:
          'Poche musculaire sécrétant le suc gastrique (acide chlorhydrique HCl à pH ≈ 2 et pepsine). La pepsine découpe les protéines en polypeptides.',
        keyPoint: 'Le bol alimentaire devient une bouillie acide : le chyme.',
        xPct: 56,
        yPct: 58,
      },
      {
        id: 'foie',
        name: 'Foie & Vésicule biliaire',
        shortRole: 'Production et stockage de la bile (émulsion des lipides)',
        details:
          'Le foie produit la bile (stockée dans la vésicule biliaire) qui ne contient pas d’enzyme mais émulsionne les graisses en fines gouttelettes pour faciliter l’action de la lipase.',
        keyPoint: 'Le foie régule aussi la glycémie (stockage du glucose en glycogène).',
        xPct: 43,
        yPct: 53,
      },
      {
        id: 'pancreas',
        name: 'Pancréas',
        shortRole: 'Sécrétion du suc pancréatique riche en enzymes',
        details:
          'Glande mixte déversant dans le duodénum un suc basique contenant amylase, trypsine et lipase pancréatiques pour achever la digestion des trois familles d’aliments.',
        keyPoint: 'Neutralise l’acidité du chyme gastrique grâce aux bicarbonates.',
        xPct: 49,
        yPct: 63,
      },
      {
        id: 'intestin-grele',
        name: 'Intestin grêle',
        shortRole: 'Fin de la digestion et absorption des nutriments',
        details:
          'Long d’environ 6 à 7 mètres, tapissé de villosités et microvillosités offrant une immense surface d’échange (~200 m²) vers le sang et la lymphe.',
        keyPoint: 'Siège principal de l’absorption du glucose, des acides aminés et des lipides.',
        xPct: 50,
        yPct: 74,
      },
      {
        id: 'gros-intestin',
        name: 'Gros intestin (Côlon)',
        shortRole: 'Réabsorption de l’eau et formation des matières fécales',
        details:
          'Récupère la majeure partie de l’eau et des sels minéraux restants, abrite le microbiote intestinal et évacue les résidus non digérés (fibres).',
        keyPoint: 'Assure l’équilibre hydrique et la synthèse de certaines vitamines (K).',
        xPct: 60,
        yPct: 73,
      },
    ],
    quiz: [
      {
        question: 'Quel organe est le siège principal de l’absorption des nutriments vers le sang ?',
        options: ['L’estomac', 'L’intestin grêle', 'L’œsophage'],
        correctIndex: 1,
        explanation:
          'La paroi très mince et plissée (villosités) de l’intestin grêle permet le passage des nutriments vers le sang et la lymphe.',
      },
      {
        question: 'Quel est le rôle exact de la bile produite par le foie ?',
        options: [
          'Digérer chimiquement l’amidon en glucose',
          'Émulsionner les lipides pour faciliter l’action de la lipase',
          'Acidifier le contenu de l’estomac',
        ],
        correctIndex: 1,
        explanation:
          'La bile ne contient pas d’enzymes : elle fragmente les graisses en fines gouttelettes (émulsion).',
      },
      {
        question: 'En quels nutriments absorbables les protéines sont-elles finalement transformées ?',
        options: ['En glucose', 'En acides aminés', 'En acides gras'],
        correctIndex: 1,
        explanation:
          'Les protéines sont hydrolysées en polypeptides puis en acides aminés par la pepsine, la trypsine et les peptidases.',
      },
    ],
  },

  respiratoire: {
    id: 'respiratoire',
    title: 'Système respiratoire',
    subtitle: 'Voies aériennes, ventilation pulmonaire et échanges gazeux alvéolaires',
    niveau: 'Troisième · Première',
    imageUrl: '/images/svt/systeme-respiratoire.jpg',
    accentBg: '#E6F0FA',
    accentText: '#1D63B8',
    accentBorder: '#BBD6F5',
    organs: [
      {
        id: 'fosses-nasales',
        name: 'Fosses nasales & Pharynx',
        shortRole: 'Filtration, réchauffement et humidification de l’air inspiré',
        details:
          'La muqueuse nasale couverte de mucus et de cils retient les poussières et microbes tout en amenant l’air à la température du corps.',
        keyPoint: 'Carrefour aéro-digestif au niveau du pharynx (épiglotte protège la trachée).',
        xPct: 58,
        yPct: 24,
      },
      {
        id: 'trachee',
        name: 'Trachée',
        shortRole: 'Conduit cartilagineux reliant le larynx aux bronches',
        details:
          'Maintenue ouverte en permanence par des anneaux cartilagineux en forme de C. Tapissée d’un épithélium cilié qui fait remonter les impuretés.',
        keyPoint: 'Se divise en deux bronches souches (droite et gauche).',
        xPct: 50,
        yPct: 49,
      },
      {
        id: 'bronches',
        name: 'Bronches & Bronchioles',
        shortRole: 'Arbre bronchique distribuant l’air dans les deux poumons',
        details:
          'Les bronches se ramifient en bronchioles de plus en plus fines qui conduisent l’air jusqu’aux sacs alvéolaires.',
        keyPoint: 'Leur diamètre peut varier (bronchoconstriction / bronchodilatation).',
        xPct: 47,
        yPct: 59,
      },
      {
        id: 'poumons',
        name: 'Poumons',
        shortRole: 'Organes spongieux et élastiques logés dans la cage thoracique',
        details:
          'Entourés par la plèvre, ils suivent passivement les mouvements de la cage thoracique et du diaphragme lors de la ventilation.',
        keyPoint: 'Le poumon droit possède 3 lobes, le poumon gauche 2 lobes (place du cœur).',
        xPct: 61,
        yPct: 63,
      },
      {
        id: 'alveoles',
        name: 'Alvéoles pulmonaires',
        shortRole: 'Surface d’échanges gazeux O₂ / CO₂ avec le sang',
        details:
          'Environ 300 millions d’alvéoles à paroi extrêmement fine (< 1 µm) entourées d’un dense réseau de capillaires sanguins (~70 à 100 m² de surface totale).',
        keyPoint: 'Diffusion passive selon le gradient de pression partielle : O₂ → sang, CO₂ → alvéole.',
        xPct: 38,
        yPct: 68,
      },
      {
        id: 'diaphragme',
        name: 'Diaphragme',
        shortRole: 'Muscle respiratoire principal séparant thorax et abdomen',
        details:
          'Lors de l’inspiration, il se contracte et s’abaisse (le volume thoracique augmente et l’air entre). Lors de l’expiration au repos, il se relâche et remonte passivement.',
        keyPoint: 'L’inspiration est active ; l’expiration calme est passive.',
        xPct: 50,
        yPct: 76,
      },
    ],
    quiz: [
      {
        question: 'Que fait le diaphragme lors d’une inspiration ?',
        options: [
          'Il se relâche et remonte',
          'Il se contracte et s’abaisse',
          'Il reste totalement immobile',
        ],
        correctIndex: 1,
        explanation:
          'En se contractant, le diaphragme s’abaisse, ce qui augmente le volume de la cage thoracique et crée une dépression aspirant l’air.',
      },
      {
        question: 'À quel niveau précis se font les échanges gazeux entre l’air et le sang ?',
        options: ['Dans la trachée', 'Au niveau des alvéoles pulmonaires', 'Dans les fosses nasales'],
        correctIndex: 1,
        explanation:
          'La paroi ultra-fine des alvéoles pulmonaires et leur riche vascularisation permettent la diffusion de l’O₂ et du CO₂.',
      },
      {
        question: 'Comment est transportée la majorité du dioxygène (O₂) dans le sang ?',
        options: [
          'Fixé sur l’hémoglobine des globules rouges',
          'Dissous dans les plaquettes',
          'Transporté par les globules blancs',
        ],
        correctIndex: 0,
        explanation:
          'Environ 98 % de l’O₂ se fixe réversiblement sur l’hémoglobine (Hb) pour former l’oxyhémoglobine (HbO₂).',
      },
    ],
  },

  reproducteur: {
    id: 'reproducteur',
    title: 'Système reproducteur',
    subtitle: 'Appareils masculin & féminin, gamétogenèse et régulation hormonale (Bac S2)',
    niveau: 'Troisième · Terminale S2',
    imageUrl: '/images/svt/systeme-reproducteur.jpg',
    accentBg: '#EBF4EE',
    accentText: '#236B48',
    accentBorder: '#B9DEC5',
    organs: [
      {
        id: 'hypophyse',
        name: 'Complexe hypothalamo-hypophysaire',
        shortRole: 'Chef d’orchestre hormonal (GnRH, FSH et LH)',
        details:
          'L’hypothalamus sécrète la GnRH de façon pulsatile, stimulant l’hypophyse antérieure qui libère FSH et LH dans le sang pour piloter les gonades (ovaires / testicules).',
        keyPoint: 'Soumis à un rétrocontrôle négatif (et positif juste avant l’ovulation chez la femme).',
        xPct: 47,
        yPct: 20,
      },
      {
        id: 'ovaires',
        name: 'Ovaires (gonades féminines)',
        shortRole: 'Production des ovocytes et des hormones (œstrogènes, progestérone)',
        details:
          'Assurent une double fonction : exocrine (maturation folliculaire et ovulation vers J14) et endocrine (sécrétion cyclique d’œstrogènes puis de progestérone par le corps jaune).',
        keyPoint: 'Cycle ovarien de ~28 jours : phase folliculaire → ovulation → phase lutéale.',
        xPct: 36,
        yPct: 45,
      },
      {
        id: 'trompes',
        name: 'Trompes de Fallope',
        shortRole: 'Lieu de la fécondation et transport de l’embryon',
        details:
          'Captent l’ovocyte expulsé lors de l’ovulation. La rencontre avec le spermatozoïde (fécondation) a lieu dans le tiers supérieur de la trompe.',
        keyPoint: 'L’œuf (zygote) migre ensuite vers l’utérus en se divisant (segmentation).',
        xPct: 66,
        yPct: 39,
      },
      {
        id: 'uterus',
        name: 'Utérus & Endomètre',
        shortRole: 'Organe de la nidation et de la gestation',
        details:
          'Sa muqueuse interne (endomètre) s’épaissit et se vascularise sous l’action des œstrogènes puis de la progestérone pour accueillir l’embryon (nidation vers J21).',
        keyPoint: 'Sans fécondation, la chute de progestérone provoque les règles.',
        xPct: 50,
        yPct: 46,
      },
      {
        id: 'testicules',
        name: 'Testicules (gonades masculines)',
        shortRole: 'Spermatogenèse continue et sécrétion de testostérone',
        details:
          'Les tubes séminifères produisent les spermatozoïdes (stimulés par FSH et testostérone) ; les cellules de Leydig sécrètent la testostérone sous l’action de la LH.',
        keyPoint: 'Fonctionnement continu dès la puberté, régulé par rétrocontrôle négatif de la testostérone.',
        xPct: 42,
        yPct: 89,
      },
      {
        id: 'voies-masculines',
        name: 'Épididyme, canaux déférents & glandes annexes',
        shortRole: 'Maturation, stockage des spermatozoïdes et production du liquide séminal',
        details:
          'Les spermatozoïdes acquièrent leur mobilité dans l’épididyme, remontent par les canaux déférents et se mélangent aux sécrétions des vésicules séminales et de la prostate.',
        keyPoint: 'Sperme = spermatozoïdes + liquide séminal (nutritif et protecteur).',
        xPct: 59,
        yPct: 76,
      },
    ],
    quiz: [
      {
        question: 'Quelle hormone déclenche directement l’ovulation autour du 14ᵉ jour du cycle ?',
        options: ['La progestérone', 'Le pic de LH hypophysaire', 'La testostérone'],
        correctIndex: 1,
        explanation:
          'Le taux élevé d’œstrogènes exerce un rétrocontrôle positif sur l’hypophyse, provoquant un pic brutal de LH qui déclenche l’ovulation.',
      },
      {
        question: 'Dans quelle structure a lieu normalement la fécondation chez la femme ?',
        options: [
          'Dans le tiers supérieur d’une trompe de Fallope',
          'Dans le vagin',
          'Dans l’ovaire directement',
        ],
        correctIndex: 0,
        explanation:
          'La fécondation se produit dans le tiers supérieur (ampoule) de la trompe de Fallope ; la nidation a lieu ensuite dans l’utérus.',
      },
      {
        question: 'Quelles cellules du testicule sécrètent la testostérone ?',
        options: [
          'Les cellules de Sertoli',
          'Les cellules interstitielles de Leydig',
          'Les spermatozoïdes eux-mêmes',
        ],
        correctIndex: 1,
        explanation:
          'Les cellules de Leydig (situées entre les tubes séminifères) sécrètent la testostérone sous stimulation de la LH.',
      },
    ],
  },
};
