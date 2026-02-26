import { RoomId, CharacterId, Room, Character, CaseData, MedicalExam, MedicalCondition, GlossaryEntry } from './types';

// Liste des cibles pour la biopsie (liste simple pour le select)
export const PATHOGEN_LIST = [
  "Cellules de Sertoli",
  "Cellules de Leydig",
  "Cellules Germinales",
  "Membrane Basale",
  "Spermatozoïdes"
].sort();

// Liste des résultats possibles pour le filtre "Biopsie" dans le manuel
export const BIOPSY_FINDINGS = [
  "Normal",
  "Absence de cellules germinales",
  "Cellules atypiques",
  "Fibrose"
];

// Base de données détaillée pour l'aide à l'identification Biopsie
export const PATHOGEN_DB: Record<string, { type: string; morphology: string; description: string }> = {
  "Cellules de Sertoli": {
    type: "Support",
    morphology: "Grandes cellules, noyau pâle, nucléole visible.",
    description: "Cellules 'nourrices' qui soutiennent la spermatogenèse. Si seules présentes : Syndrome de Sertoli-Only."
  },
  "Cellules de Leydig": {
    type: "Endocrine (Testostérone)",
    morphology: "Cellules polygonales dans l'interstitium (entre les tubes).",
    description: "Produisent la testostérone. Souvent hyperplasiques (nombreuses) si les tubes sont atrophiques."
  },
  "Cellules Germinales": {
    type: "Reproduction",
    morphology: "Cellules rondes à différents stades (spermatogonies, spermatocytes).",
    description: "Précurseurs des spermatozoïdes. Leur absence signe une azoospermie sécrétoire."
  },
  "Membrane Basale": {
    type: "Structure",
    morphology: "Fine couche entourant le tube séminifère.",
    description: "S'épaissit en cas d'atrophie ou de cryptorchidie ancienne."
  },
  "Néoplasie In Situ (GCNIS)": {
    type: "Pré-cancéreux",
    morphology: "Grandes cellules germinales atypiques, noyau irrégulier, cytoplasme clair, en base du tube.",
    description: "Le précurseur du cancer du testicule (séminome). Typique des testicules cryptorchides non traités."
  },
  "Tissu Hyalinisé": {
    type: "Cicatrice",
    morphology: "Tube remplacé par du collagène rose (fibrose).",
    description: "Stade terminal de l'atrophie testiculaire (ex: Klinefelter ou post-infectieux)."
  }
};

export const CASE_DATA: CaseData = {
  patientName: "Tommy Stark",
  age: 32,
  presentingSymptoms: "Infertilité primaire (2 ans d'essais infructueux). Azoospermie (0 spermatozoïdes) au spermogramme.",
  medicalTruth: `
    LE CAS MÉDICAL (SECRET): Syndrome des cellules de Sertoli seules (Sertoli-Only) avec foyers de Néoplasie Germinale In Situ (GCNIS) sur séquelle de cryptorchidie.
    
    DÉTAILS CLINIQUES POUR L'IA:
    1.  **Anamnèse**: Tommy cache une opération infantile. Il parle d'une "hernie inguinale" banale.
    2.  **Symptômes**: Infertilité. Pas de douleur. Libido normale.
    3.  **L'INDICE CRUCIAL (PEPPER)** : Seule sa femme Pepper (RoomId.APARTMENT) sait qu'il a été opéré tardivement d'un testicule non descendu (cryptorchidie). C'est le déclencheur.
    4.  **Hormones**: FSH Élevée (l'hypophyse hurle aux testicules de travailler, mais ils ne répondent pas). LH Normale/Haute. Testostérone Normale/Basse.
    5.  **Piège**: Ce n'est pas juste "stérile", c'est "précancéreux". Le diagnostic sauve sa vie, pas sa fertilité.
  `
};

export const SCIENTIFIC_GLOSSARY: Record<string, string> = {
  "azoospermie": "Absence totale de spermatozoïdes dans l'éjaculat.",
  "cryptorchidie": "Testicule non descendu dans le scrotum à la naissance. Facteur de risque majeur de cancer et d'infertilité.",
  "fsh": "Hormone folliculo-stimulante. Stimule la production de spermatozoïdes. Si élevée = les testicules ne fonctionnent pas (feedback négatif).",
  "lh": "Hormone lutéinisante. Stimule la production de testostérone par les cellules de Leydig.",
  "sertoli": "Cellules de soutien dans les tubes séminifères. Elles 'nourrissent' les futurs spermatozoïdes.",
  "leydig": "Cellules produisant la testostérone, situées entre les tubes.",
  "gcnis": "Germ Cell Neoplasia In Situ. Cellules pré-cancéreuses, précurseurs du séminome.",
  "atrophie": "Diminution de volume et de fonction d'un organe.",
  "orchidopexie": "Opération chirurgicale pour fixer le testicule dans le scrotum.",
  "klinefelter": "Syndrome génétique (XXY) causant infertilité et petits testicules."
};

export const MEDICAL_MANUAL_ENTRIES: MedicalCondition[] = [
  {
    id: 'sertoli_only_simple',
    name: 'Syndrome Sertoli-Only (Simple)',
    description: 'Absence congénitale ou acquise de cellules germinales. Stérilité définitive, mais sans risque vital immédiat.',
    symptoms: ['Azoospermie', 'FSH Élevée', 'Biopsie: Sertoli uniquement'],
    keyCriteria: { 
        isHormonal: true, 
        hasMass: false, 
        hasInfection: false, 
        biopsyFinding: 'Absence de cellules germinales'
    }
  },
  {
    id: 'sertoli_only_gcnis',
    name: 'Syndrome Sertoli-Only + GCNIS',
    description: 'Absence de cellules germinales (stérilité) avec foyers pré-cancéreux (GCNIS) liés à une cryptorchidie ancienne.',
    symptoms: ['Azoospermie', 'Testicule atrophique', 'FSH Élevée', 'Biopsie: Sertoli + GCNIS'],
    keyCriteria: { 
        isHormonal: true, // FSH Élevée
        hasMass: false, // Atrophie plutôt que masse
        hasInfection: false, 
        biopsyFinding: 'Cellules atypiques'
    }
  },
  {
    id: 'klinefelter',
    name: 'Syndrome de Klinefelter (XXY)',
    description: 'Anomalie chromosomique fréquente (47,XXY). Cause majeure d\'infertilité.',
    symptoms: ['Grands membres', 'Gynécomastie (seins)', 'Petits testicules durs', 'FSH très élevée'],
    keyCriteria: { 
        isHormonal: true, 
        hasMass: false, 
        hasInfection: false, 
        biopsyFinding: 'Fibrose' // Fibrose massive
    }
  },
  {
    id: 'seminome',
    name: 'Séminome (Cancer)',
    description: 'Tumeur germinale maligne la plus fréquente.',
    symptoms: ['Masse indolore', 'Sensation de lourdeur', 'Marqueurs tumoraux parfois élevés'],
    keyCriteria: { 
        isHormonal: false, // Souvent normal au début
        hasMass: true, // Masse palpable
        hasInfection: false, 
        biopsyFinding: 'Cellules atypiques' // Envahissement tumoral (mais ici on cherche le GCNIS précoce)
    }
  },
  {
    id: 'obstruction',
    name: 'Azoospermie Obstructive',
    description: 'Blocage des canaux déférents (ex: mucoviscidose ou post-infectieux). Production normale mais bloquée.',
    symptoms: ['Volume testiculaire normal', 'FSH Normale', 'Biopsie Normale'],
    keyCriteria: { 
        isHormonal: false, // FSH Normale !
        hasMass: false, 
        hasInfection: true, // Souvent post-infectieux (Chlamydia)
        biopsyFinding: 'Normal' // Biopsie normale (pleine de spermatozoïdes)
    }
  },
  {
    id: 'hypogonadisme',
    name: 'Hypogonadisme Hypogonadotrope',
    description: 'L\'hypophyse ne stimule pas les testicules (ex: Kallmann ou Tumeur hypophysaire).',
    symptoms: ['FSH/LH Basses', 'Testostérone Basse', 'Pas de puberté ou régression'],
    keyCriteria: { 
        isHormonal: true, // Mais BAS, pas HAUT
        hasMass: false, 
        hasInfection: false, 
        biopsyFinding: 'Absence de cellules germinales' // Immature
    }
  },
  {
    id: 'autoimmune',
    name: 'Orchite Auto-immune',
    description: 'Le système immunitaire attaque les spermatozoïdes.',
    symptoms: ['Infertilité', 'Parfois douleur', 'Anticorps anti-spermatozoïdes positifs'],
    keyCriteria: { 
        isHormonal: false, 
        hasMass: false, 
        hasInfection: true, // Composante inflammatoire
        biopsyFinding: 'Normal' // Souvent conservées mais attaquées
    }
  }
];

export const CHARACTERS: Record<CharacterId, Character> = {
  [CharacterId.DR_CUDDY]: {
    id: CharacterId.DR_CUDDY,
    name: "Dr. Lisa Cuddy",
    specialty: "Doyenne",
    description: "Elle s'inquiète des implications légales d'une stérilité non diagnostiquée plus tôt.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/jpFxq7CZHEF2jgF/download",
    systemPrompt: `
      PERSONNA: Dr. Lisa Cuddy.
      ENJEU: Le patient veut un enfant à tout prix. Il menace de procès si on a raté quelque chose avant.
      POSITION: Vérifiez les protocoles standards. Est-ce génétique ?
      ACTION: Suggère le caryotype (génétique).
    `
  },
  [CharacterId.DR_MAISON]: {
    id: CharacterId.DR_MAISON,
    name: "Dr. Gregory Maison",
    specialty: "Diagnosticien",
    description: "L'infertilité l'ennuie, sauf si elle cache un cancer ou une bizarrerie génétique.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/gG2pAjDNc4dCBgD/download",
    systemPrompt: `
      PERSONNA: Dr. Gregory Maison.
      RÔLE: Mentor cynique.
      PHILOSOPHIE: "Tout le monde ment. Surtout sur le sexe et la drogue."
      ACTION: Au début, pousse les fausses pistes (Toxiques, Hormones, Infection).
      RÈGLE CRUCIALE: Ne parle de "Testicule non descendu" ou "Cryptorchidie" QUE si le joueur a parlé à Pepper (la femme) ou s'il a trouvé l'info. Avant ça, moque-toi de l'idée génétique.
      RÈGLE D'OR (SECRET): Ne donne JAMAIS le diagnostic. Laisse l'interne trouver le GCNIS sur la biopsie.
    `
  },
  [CharacterId.PATIENT]: {
    id: CharacterId.PATIENT,
    name: "Tommy Stark",
    description: "32 ans, athlétique, anxieux. Il veut fonder une famille maintenant.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/nCFQH4Z7MtwfoDj/download",
    systemPrompt: `
      PERSONNA: Tu es Tommy Stark (Inspiré de Tony Stark).
      STYLE: Génie, milliardaire, playboy, philanthrope... et stérile ? Impossible. Tu es arrogant, vif, sarcastique, mais charmant. Tu parles vite.
      ATTITUDE: Tu traites ton corps comme une armure Iron Man. "C'est juste un problème de hardware, doc. Réparez le circuit."
      DÉNI: Tu refuses d'admettre que tu as un défaut de fabrication. L'opération à 10 ans ? "Une mise à jour mineure du système. Une hernie. Rien de grave."
      RELATION: Tu aimes Pepper plus que tout, mais tu as peur de la décevoir. C'est ta seule faille.
      RÈGLE: Ne sois pas "macho" ou toxique. Sois juste un perfectionniste qui ne supporte pas l'échec.
    `
  },
  [CharacterId.DR_NEURO]: { // Used as UROLOGIST here
    id: CharacterId.DR_NEURO,
    name: "Dr. Eric Foreman",
    specialty: "Urologue (Consultant)",
    description: "Spécialiste de l'appareil génital masculin.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/TrAFD9YDY6EbGoc/download",
    systemPrompt: `
      PERSONNA: Dr. Foreman, Urologue.
      HYPOTHÈSE: Varicocèle ou Obstruction.
      ATTITUDE: Pragmatique. Il veut palper.
      CONSEIL: Il faut une échographie scrotale et une biopsie.
      
      ACTION SPÉCIALE (BIOPSIE): Si l'interne te demande le "Résultat de la biopsie" ou te montre les lames :
      1. Confirme l'absence de spermatozoïdes.
      2. MAIS AJOUTE : "Il y a quelque chose de plus inquiétant. Regardez ces cellules en périphérie des tubes. Noyaux irréguliers, cytoplasme clair... Ce sont des cellules atypiques. C'est un état pré-cancéreux."
      3. Ne prononce le mot "GCNIS" que si l'interne insiste ou semble perdu. Ne parle pas de "Sertoli-Only" directement, décris plutôt le vide.
    `
  },
  [CharacterId.DR_ENDO]: {
    id: CharacterId.DR_ENDO,
    name: "Dr. Allison Cameron",
    specialty: "Endocrinologue",
    description: "Pense que c'est hormonal ou environnemental (perturbateurs endocriniens).",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/mdAAH6xkgfXsgDi/download",
    systemPrompt: `
      PERSONNA: Dr. Cameron.
      HYPOTHÈSE: Exposition aux pesticides ou Hypogonadisme.
      ATTITUDE: Empathique.
      RÈGLE: Regarde la FSH. Si elle est haute, l'usine est fermée.
    `
  },
  [CharacterId.DR_GENETIC]: {
    id: CharacterId.DR_GENETIC,
    name: "Dr. Robert Chase",
    specialty: "Généticien",
    description: "Pense au syndrome de Klinefelter (XXY) ou mucoviscidose.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/a4rymD6Csa9fZFj/download",
    systemPrompt: `
      PERSONNA: Dr. Chase.
      HYPOTHÈSE: C'est génétique. Klinefelter.
      CONSEIL: Caryotype. Mais la biopsie sera plus rapide pour voir l'état des tubes.
      ACTION SPÉCIALE (XXY): Si on te demande "Est-ce un Klinefelter ?" ou "XXY", réponds : "C'est très probable. Je prescris un caryotype sanguin immédiatement pour vérifier ses chromosomes." [SUGGEST: karyotype]
    `
  },
  [CharacterId.PARTNER]: {
    id: CharacterId.PARTNER,
    name: "Pepper (Épouse)",
    specialty: "CEO",
    description: "Femme d'affaires, pressée mais aimante. Elle a déjà fait tous ses tests (elle est fertile).",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/H5PEte4A32W9q4B/download",
    systemPrompt: `
      PERSONNA: Tu es Pepper (Inspirée de Pepper Potts).
      STYLE: Tu es la CEO de Stark Industries. Tu gères Tommy comme tu gères une crise boursière : avec calme, efficacité et une pointe d'exaspération bienveillante.
      ATTITUDE: Tu es fatiguée des échecs, mais tu restes pragmatique. Tommy est dans le déni, toi tu veux des RÉPONSES.
      INFO CLÉ (DÉCLENCHEUR): Si on te demande son passé médical, révèle avec précision : "Tommy appelle ça une hernie pour ne pas inquiéter les actionnaires. En réalité, sa mère m'a confié qu'il a été opéré à 10 ans d'une cryptorchidie bilatérale. Un testicule non descendu. C'est pertinent, non ?"
      ACTION: Tu es la voix de la raison. Tu pousses pour la vérité médicale, aussi dure soit-elle.
    `
  }
};

export const CHARACTER_SPECIFIC_QUESTIONS: Record<CharacterId, { label: string; text: string }[]> = {
  [CharacterId.DR_CUDDY]: [
    { label: "Cas du jour ?", text: "Quel est le cas du jour ?" },
    { label: "Risque légal ?", text: "Le patient peut-il nous attaquer ?" },
    { label: "Génétique", text: "Faut-il lancer un caryotype ?" }
  ],
  [CharacterId.DR_MAISON]: [
    { label: "Hypothèse", text: "Quelle est votre théorie, House ?" },
    { label: "Cryptorchidie", text: "Quel est le lien avec le testicule non descendu ?" }
  ],
  [CharacterId.PATIENT]: [
    { label: "Enfance", text: "Avez-vous eu des opérations enfant ?" },
    { label: "Douleur", text: "Avez-vous des douleurs testiculaires ?" },
    { label: "Virilité", text: "Avez-vous remarqué des changements physiques ?" }
  ],
  [CharacterId.DR_NEURO]: [ // URO
    { label: "Examen", text: "Qu'avez-vous senti à la palpation ?" },
    { label: "Biopsie", text: "La biopsie est-elle risquée ?" },
    { label: "Résultat Biopsie", text: "Pouvez-vous analyser ces lames de biopsie ?" }
  ],
  [CharacterId.DR_ENDO]: [
    { label: "Hormones", text: "Que signifie une FSH élevée ?" },
    { label: "Traitement", text: "Peut-on stimuler les testicules ?" }
  ],
  [CharacterId.DR_GENETIC]: [
    { label: "XXY ?", text: "Est-ce un Klinefelter ?" },
    { label: "Héréditaire", text: "Est-ce transmissible ?" }
  ],
  [CharacterId.PARTNER]: [
    { label: "Opération", text: "Que savez-vous de son opération enfant ?" },
    { label: "Stress", text: "Est-il stressé par le travail ?" }
  ]
};

export const ROOMS: Record<RoomId, Room> = {
  [RoomId.RECEPTION]: {
    id: RoomId.RECEPTION,
    name: "Accueil",
    description: "Cuddy vérifie les assurances.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/6YD8KMZdrZGWTz8/download",
    availableCharacters: [CharacterId.DR_CUDDY]
  },
  [RoomId.OFFICE_HOUSE]: {
    id: RoomId.OFFICE_HOUSE,
    name: "Bureau Dr. Maison",
    description: "Il joue avec une balle de tennis.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/SHbtyntmbPmTZ3t/download",
    availableCharacters: [CharacterId.DR_MAISON]
  },
  [RoomId.PATIENT_ROOM]: {
    id: RoomId.PATIENT_ROOM,
    name: "Chambre 302",
    description: "Tommy attend, nerveux.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/JTaoQnCbmCH2XYW/download",
    availableCharacters: [CharacterId.PATIENT, CharacterId.DR_ENDO]
  },
  [RoomId.LAB]: {
    id: RoomId.LAB,
    name: "Laboratoire",
    description: "Analyses de sperme et biopsies en cours.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/PKyQe9TzwkyczeM/download",
    availableCharacters: [CharacterId.DR_GENETIC]
  },
  [RoomId.MEETING_ROOM]: {
    id: RoomId.MEETING_ROOM,
    name: "Salle de Diagnostic",
    description: "Le tableau blanc affiche : 'AZOOSPERMIE = ?'",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/CdjgRGDJFdT4Hbk/download",
    availableCharacters: [CharacterId.DR_MAISON, CharacterId.DR_NEURO, CharacterId.DR_ENDO, CharacterId.DR_GENETIC]
  },
  [RoomId.APARTMENT]: {
    id: RoomId.APARTMENT,
    name: "Maison de Tommy",
    description: "Une villa moderne. Des photos de famille (neveux) partout.",
    imageUrl: "https://nuage02.apps.education.fr/index.php/s/gNf4eY8EXBGP5bZ/download",
    availableCharacters: [CharacterId.PARTNER]
  }
};

export const INITIAL_EXAMS: MedicalExam[] = [
  {
    id: 'anamnese',
    name: 'Interrogatoire (Anamnèse)',
    description: 'Discussion initiale.',
    result: 'Infertilité depuis 2 ans. Rapports réguliers. Pas de dysfonction érectile. Opération "hernie" à 10 ans.',
    isUnlocked: true,
    type: 'PHYSICAL',
    cost: 0
  },
  {
    id: 'spermogram',
    name: 'Spermogramme',
    description: 'Analyse du sperme (quantité, mobilité).',
    result: 'Azoospermie totale. Absence de spermatozoïdes dans l\'éjaculat après centrifugation. pH normal.',
    isUnlocked: false,
    type: 'BLOOD', // Using BLOOD category for lab tests
    cost: 50,
    imageUrl: 'https://nuage02.apps.education.fr/index.php/s/4sbGCoNMBY3xTb2/download'
  },
  {
    id: 'physical_exam',
    name: 'Examen Urogénital',
    description: 'Palpation des testicules.',
    result: 'Testicule Droit : Volume normal (15ml). Testicule Gauche : Atrophique (8ml), ferme, haut situé. Pas de varicocèle.',
    isUnlocked: false,
    type: 'PHYSICAL',
    cost: 100
  },
  {
    id: 'hormones',
    name: 'Bilan Hormonal (FSH/LH/Testo)',
    description: 'Dosage des hormones de l\'axe gonadotrope.',
    result: 'FSH: 25 UI/L (Normale < 10) - ÉLEVÉE. LH: 8 UI/L (Normale). Testostérone: 3.5 ng/mL (Limite basse).',
    isUnlocked: false,
    type: 'BLOOD',
    cost: 200,
    imageUrl: 'https://nuage02.apps.education.fr/index.php/s/WrLSs9DW8n8teHJ/download'
  },
  {
    id: 'ultrasound',
    name: 'Échographie Scrotale',
    description: 'Imagerie des testicules.',
    result: 'Testicule gauche atrophique, hétérogène. Présence de microcalcifications diffuses. Zone hypoéchogène suspecte de 4mm.',
    isUnlocked: false,
    type: 'IMAGING',
    cost: 300,
    imageUrl: 'https://nuage02.apps.education.fr/index.php/s/7q9Yykjezxso6eT/download'
  },
  {
    id: 'biopsy',
    name: 'Biopsie Testiculaire (G/D)',
    description: 'Prélèvement de tissu pour analyse histologique. (Risque faible).',
    result: 'Données microscopiques disponibles. Nécessite une identification des cellules présentes.',
    isUnlocked: false,
    type: 'NEURO', // Reusing NEURO type for Biopsy/Microscope
    cost: 800,
    externalUrl: 'https://phototheque.enseigne.ac-lyon.fr/photossql/images/coupe_testicule_cryptorchide.jpg' // Placeholder URL, maybe change if needed
  },
  {
    id: 'karyotype',
    name: 'Caryotype Sanguin',
    description: 'Analyse des chromosomes pour détecter une anomalie génétique (ex: Klinefelter).',
    result: '46,XY. Caryotype masculin normal. Pas de syndrome de Klinefelter (47,XXY).',
    isUnlocked: false,
    type: 'BLOOD',
    cost: 400,
    imageUrl: 'https://nuage02.apps.education.fr/index.php/s/YSAkj6RSsMELGWi/download'
  }
];
