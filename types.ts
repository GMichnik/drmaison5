export enum RoomId {
  RECEPTION = 'RECEPTION',
  OFFICE_HOUSE = 'OFFICE_HOUSE',
  PATIENT_ROOM = 'PATIENT_ROOM',
  LAB = 'LAB',
  MEETING_ROOM = 'MEETING_ROOM',
  APARTMENT = 'APARTMENT' // Remplacement de FOREST
}

export enum CharacterId {
  DR_MAISON = 'DR_MAISON',
  PATIENT = 'PATIENT',
  DR_NEURO = 'DR_NEURO',
  DR_ENDO = 'DR_ENDO',
  DR_GENETIC = 'DR_GENETIC',
  DR_CUDDY = 'DR_CUDDY',
  PARTNER = 'PARTNER' // Remplacement de RANGER
}

export interface MedicalExam {
  id: string;
  name: string;
  description: string;
  result: string;
  isUnlocked: boolean;
  type: 'BLOOD' | 'IMAGING' | 'NEURO' | 'PHYSICAL' | 'FIELD'; // GENETIC devient NEURO
  cost: number; 
  externalUrl?: string; 
  imageUrl?: string;
}

export interface DiagnosticFilters {
  isHormonal: boolean | null; // True = FSH/LH Anormaux, False = Normaux
  hasMass: boolean | null; // True = Masse/Nodule, False = Atrophie/Normal
  hasInfection: boolean | null; // True = Infection/Auto-immun, False = Stérile
  biopsyFinding: string; // Type de cellule ou structure
}

export interface GameState {
  currentRoom: RoomId;
  unlockedExams: string[];
  chatHistory: ChatMessage[];
  isThinking: boolean;
  notes: string[];
  gameStatus: 'MENU' | 'PLAYING' | 'WON' | 'LOST';
  budget: number;
  maxBudget: number;
  difficulty: 'EASY' | 'NORMAL' | 'EXPERT';
}

export interface ChatMessage {
  sender: CharacterId | 'PLAYER' | 'SYSTEM';
  text: string;
  timestamp: number;
  conversationId: CharacterId;
}

export interface Character {
  id: CharacterId;
  name: string;
  specialty?: string;
  description: string;
  imageUrl: string;
  systemPrompt: string;
}

export interface Room {
  id: RoomId;
  name: string;
  description: string;
  imageUrl: string;
  availableCharacters: CharacterId[];
}

export interface CaseData {
  patientName: string;
  age: number;
  presentingSymptoms: string;
  medicalTruth: string;
}

export interface MedicalCondition {
  id: string;
  name: string;
  description: string;
  symptoms: string[];
  keyCriteria: {
    isHormonal: boolean | null;
    hasMass: boolean | null;
    hasInfection: boolean | null;
    biopsyFinding?: string;
  };
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}