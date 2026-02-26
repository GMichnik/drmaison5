
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Character, CaseData, ChatMessage, MedicalExam, CharacterId } from '../types';

// Use the API key directly from environment variables as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to delay execution
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Executes an API call with retry logic for rate limits (429).
 */
async function withRetry<T>(operation: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const isRateLimit = 
      error?.status === 429 || 
      error?.code === 429 || 
      error?.message?.includes('429') ||
      error?.message?.includes('RESOURCE_EXHAUSTED');

    if (isRateLimit && retries > 0) {
      console.warn(`Gemini API Quota exceeded. Retrying in ${delay}ms...`);
      await wait(delay);
      return withRetry(operation, retries - 1, delay * 2);
    }
    throw error;
  }
}

/**
 * Generates a response from a specific character based on the conversation history and the medical case.
 * Supports streaming via the optional onChunk callback.
 */
export const generateCharacterResponse = async (
  character: Character,
  userMessage: string,
  history: ChatMessage[],
  caseData: CaseData,
  exams: MedicalExam[],
  difficulty: 'EASY' | 'NORMAL' | 'EXPERT' = 'NORMAL',
  onChunk?: (text: string) => void
): Promise<string> => {
  // Use gemini-3-flash-preview for faster chat responses.
  const model = "gemini-3-flash-preview";

  // Build a concise history string
  const conversationContext = history.slice(-10).map(msg => 
    `${msg.sender === 'PLAYER' ? 'Interne (Joueur)' : msg.sender}: ${msg.text}`
  ).join('\n');

  // --- GAMEPLAY MECHANIC: SPECIALTY RESTRICTIONS ---
  const ALLOWED_TYPES: Record<string, string[]> = {
    [CharacterId.DR_MAISON]: ['BLOOD', 'IMAGING', 'NEURO', 'PHYSICAL'], 
    [CharacterId.DR_ENDO]: ['BLOOD'], 
    [CharacterId.DR_GENETIC]: ['BLOOD'], 
    [CharacterId.DR_NEURO]: ['PHYSICAL', 'IMAGING', 'NEURO'], 
    [CharacterId.PARTNER]: ['FIELD'], 
    [CharacterId.DR_CUDDY]: [], 
    [CharacterId.PATIENT]: [] 
  };

  const myAllowedTypes = ALLOWED_TYPES[character.id] || [];
  
  // Create lists for the prompt
  const examsContext = exams.map(e => 
    `- Nom: "${e.name}" (ID: ${e.id}, Type: ${e.type}). Statut: ${e.isUnlocked ? `DÉJÀ FAIT. RÉSULTAT: ${e.result}` : 'NON FAIT'}`
  ).join('\n');

  const authorizedExams = exams.filter(e => !e.isUnlocked && myAllowedTypes.includes(e.type));
  const authorizedExamsList = authorizedExams.map(e => `- ${e.name} (ID: ${e.id})`).join('\n');

  // --- DIFFICULTY ADJUSTMENTS ---
  let styleInstruction = "";
  if (difficulty === 'EASY') {
    styleInstruction = `
      MODE "FACILE" ACTIVÉ (IMPORTANT) :
      - Ton interlocuteur a des difficultés de lecture.
      - Fais des phrases TRÈS COURTES.
      - Utilise un vocabulaire SIMPLE et accessible.
      - Évite l'ironie complexe ou les sous-entendus. Sois bienveillant et clair.
      - Structure tes réponses : une idée par phrase.
      - Limite tes réponses à 30-40 mots maximum si possible.
    `;
  } else {
    styleInstruction = `
      - Style: Adopte le ton spécifique de ton personnage (Sarcasme autorisé pour Dr. Maison).
      - Réponses détaillées autorisées.
      - Vocabulaire médical précis (Dopamine, Récepteurs, Synapse).
    `;
  }

  const systemInstruction = `
    ${character.systemPrompt}
    
    IMPORTANT : Dans tout cet univers, le chef du département de diagnostic s'appelle "Dr. Maison". 
    Assure-toi de TOUJOURS utiliser le nom "Dr. Maison" dans tes répliques si tu dois le nommer.
    
    CONTEXTE DU JEU (Jeu de rôle éducatif niveau Lycée/Seconde):
    Tu es un personnage interagissant avec un élève (l'interne).
    Le but est de résoudre le cas de Tommy Stark (Infertilité masculine).
    Le thème est la REPRODUCTION et l'HISTOLOGIE TESTICULAIRE.
    
    DONNÉES MÉDICALES (LA VÉRITÉ DU CAS - SECRET ABSOLU):
    ${caseData.medicalTruth}

    ÉTAT DES EXAMENS (GLOBAL):
    ${examsContext}

    RÈGLES ABSOLUES DE NON-RÉSOLUTION (ANTI-SPOIL):
    1. INTERDICTION FORMELLE de prononcer "GCNIS" ou "Sertoli-Only" avant que la BIOPSIE ne soit faite.
    2. C'est au JOUEUR et à lui seul de formuler le diagnostic final.
    3. Si l'élève te demande "C'est quoi ?", réponds par le doute : "Problème hormonal ?", "Blocage ?", "Anomalie cellulaire ?".
    4. Reste TOUJOURS dans le diagnostic différentiel. Pose des questions. Ne donne pas de réponses.

    RÈGLES DE PRESCRIPTION (CRUCIAL):
    Dans ce jeu, chaque médecin a sa spécialité. Tu ne peux prescrire (via le tag SUGGEST) QUE les examens de ta spécialité.
    TES TYPES AUTORISÉS : ${myAllowedTypes.length > 0 ? myAllowedTypes.join(', ') : "AUCUN (Tu ne peux rien prescrire)"}.
    
    LISTE DES EXAMENS QUE TU PEUX DÉBLOQUER MAINTENANT :
    ${authorizedExamsList || "(Aucun examen disponible pour ta spécialité ou tout est déjà fait)"}

    MÉCANIQUE DE JEU:
    1. Si l'élève te demande un examen présent dans ta "LISTE DES EXAMENS QUE TU PEUX DÉBLOQUER" (ex: Fouille pour la copine, IRM pour Foreman) et que c'est justifié et cohérent avec ton personnage :
       - Dis "D'accord, je le fais." ou une phrase de ton style.
       - AJOUTE LE TAG : [SUGGEST: id_systeme_de_l_examen] à la fin.
    
    2. Si l'élève te demande un examen QUI N'EST PAS dans ta liste (hors spécialité) :
       - REFUSE catégoriquement mais poliment (ou sarcastiquement pour Maison).
       - Explique que ce n'est pas ton rayon.
       - NE METS PAS LE TAG [SUGGEST].

    Exemple de refus (Si on demande une IRM à la copine) :
    "Je suis architecte, pas radiologue ! Je peux chercher dans l'appart, mais pour le cerveau, voyez un docteur."
    
    CONSIGNES DE STYLE ET DE LANGUE:
    ${styleInstruction}
  `;

  try {
    const response = await withRetry(() => ai.models.generateContentStream({
      model: model,
      contents: `Historique de conversation:\n${conversationContext}\n\nDernière question de l'Interne (Joueur): ${userMessage}`,
      config: {
        systemInstruction: systemInstruction,
        temperature: difficulty === 'EASY' ? 0.5 : 0.7, 
        maxOutputTokens: 2000,
      }
    }));

    let fullText = '';
    // Cast response to AsyncIterable<GenerateContentResponse> to fix TS error "Type 'unknown' must have a '[Symbol.asyncIterator]()' method"
    for await (const chunk of (response as AsyncIterable<GenerateContentResponse>)) {
        const text = chunk.text;
        if (text) {
            fullText += text;
            if (onChunk) onChunk(fullText);
        }
    }

    return fullText || "...";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Désolé, je suis perdu dans mes pensées... (Erreur API ou Quota)";
  }
};

/**
 * Analyzes the player's current notes/progress to give a hint via Dr. Maison thinking process.
 */
export const getHintFromHouse = async (unlockedExamsNames: string[], caseData: CaseData): Promise<string> => {
  try {
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Le joueur a découvert ces éléments : ${unlockedExamsNames.join(', ')}. Donne un indice sur la reproduction et les testicules. Si la Biopsie n'est pas faite, insiste pour aller voir "à l'intérieur".`,
      config: {
        systemInstruction: "Tu es le Dr. Gregory Maison. Analyse la progression. Donne un indice sarcastique sur la virilité et les cellules. Ne dis jamais 'GCNIS'.",
        temperature: 0.8,
        maxOutputTokens: 500,
      }
    }));
    return response.text || "Cherchez encore.";
  } catch (e) {
    return "Je ne vais pas faire le travail à votre place.";
  }
};

/**
 * Generates specific feedback from House based on the player's final diagnosis.
 */
export const getHouseFeedback = async (diagnosisId: string, isCorrect: boolean, caseData: CaseData): Promise<string> => {
  const model = "gemini-3-flash-preview";

  const prompt = `
    CONTEXTE: Jeu de rôle médical "Dr Maison" pour des lycéens (15 ans). Sujet : Système de récompense.
    SITUATION: L'interne (joueur) vient de proposer un diagnostic final pour le cas de ${caseData.patientName}.
    
    LE DIAGNOSTIC PROPOSÉ PAR LE JOUEUR: ${diagnosisId.toUpperCase()}.
    LE VRAI DIAGNOSTIC (SECRET): Syndrome Sertoli-Only avec GCNIS (Pré-cancer) sur séquelle de cryptorchidie.
    
    TÂCHE: Incarne Dr. Gregory Maison. Réagis à cette proposition finale.
    
    SI LE DIAGNOSTIC EST CORRECT (isCorrect=true):
    - Félicite-le. "Il ne sera jamais père, mais il vivra."
    - Explique brièvement que le testicule non descendu a cuit les cellules germinales et créé un foyer pré-cancéreux.
    - Conclus que l'orchidectomie est nécessaire.
    
    SI LE DIAGNOSTIC EST INCORRECT (isCorrect=false):
    - Soupir d'exaspération.
    - Explique pourquoi c'est faux (Klinefelter aurait donné une fibrose totale, etc.).
    - Moque-toi gentiment.
    
    Format: 
    - Longueur : 2 à 3 paragraphes détaillés.
    - Ton : Sarcasme intellectuel, pédagogue à la fin.
  `;

  try {
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        systemInstruction: isCorrect ? "Tu es le Dr. Maison, fier mais sarcastique." : "Tu es le Dr. Maison, exaspéré.",
        temperature: 0.9,
        maxOutputTokens: 1000,
      }
    }));
    return response.text || "Intéressant... (Erreur de génération)";
  } catch (e) {
    console.error("House feedback error", e);
    return isCorrect ? "Bravo. C'est ça." : "Non. Recommencez.";
  }
};
