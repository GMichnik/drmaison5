import React, { useState, useEffect, useRef } from 'react';
import { 
  GameState, 
  RoomId, 
  CharacterId, 
  ChatMessage, 
  MedicalExam, 
  Character,
  MedicalCondition,
  DiagnosticFilters
} from './types';
import { 
  ROOMS, 
  CHARACTERS, 
  INITIAL_EXAMS, 
  CASE_DATA,
  CHARACTER_SPECIFIC_QUESTIONS,
  SCIENTIFIC_GLOSSARY
} from './constants';
import { generateCharacterResponse, getHintFromHouse, getHouseFeedback } from './services/geminiService';
import { MedicalPad } from './components/MedicalPad';
import { MedicalManual } from './components/MedicalManual';
import { RoomView } from './components/RoomView';
import { GenieGenModal } from './components/GenieGenModal';

const getCharactersInRoom = (roomId: RoomId): Character[] => {
  return ROOMS[roomId].availableCharacters.map(id => CHARACTERS[id]);
};

// Complex Formatter to handle both bold and scientific glossary terms
// Now accepts callbacks to handle tooltip positioning at the App level (avoiding overflow clipping)
const FormattedText: React.FC<{ 
  text: string; 
  onShowTooltip?: (term: string, def: string, rect: DOMRect) => void;
  onHideTooltip?: () => void;
}> = ({ text, onShowTooltip, onHideTooltip }) => {
  if (!text) return null;

  // 1. Split for Bold tags **text**
  const boldParts = text.split(/(\*\*.*?\*\*)/g);

  return (
    <span>
      {boldParts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          const content = part.slice(2, -2);
          return <strong key={i} className="font-bold text-amber-200">{content}</strong>;
        }

        // 2. For non-bold parts, scan for glossary terms
        // Create a regex from glossary keys (case insensitive)
        const glossaryKeys = Object.keys(SCIENTIFIC_GLOSSARY).sort((a, b) => b.length - a.length);
        const glossaryRegex = new RegExp(`(${glossaryKeys.join('|')})`, 'gi');
        const termParts = part.split(glossaryRegex);

        return (
          <React.Fragment key={i}>
            {termParts.map((subPart, j) => {
              const lowerSubPart = subPart.toLowerCase();
              if (SCIENTIFIC_GLOSSARY[lowerSubPart]) {
                return (
                  <span 
                    key={j}
                    className="border-b border-dotted border-amber-500/60 text-amber-100/90 hover:text-amber-400 transition-colors cursor-help"
                    onMouseEnter={(e) => {
                      if (onShowTooltip) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        onShowTooltip(subPart, SCIENTIFIC_GLOSSARY[lowerSubPart], rect);
                      }
                    }}
                    onMouseLeave={() => {
                      if (onHideTooltip) onHideTooltip();
                    }}
                  >
                    {subPart}
                  </span>
                );
              }
              return subPart;
            })}
          </React.Fragment>
        );
      })}
    </span>
  );
};

interface EndGameData {
  status: 'WON' | 'LOST';
  message: string;
  diagnosisName: string;
}

interface TooltipState {
  term: string;
  definition: string;
  rect: DOMRect;
}

export default function App() {
  const [showCredits, setShowCredits] = useState(false);
  const [gameState, setGameState] = useState<GameState>({
    currentRoom: RoomId.RECEPTION,
    unlockedExams: ['anamnese'],
    chatHistory: [],
    isThinking: false,
    notes: [],
    gameStatus: 'MENU', // Start in MENU
    budget: 2000,
    maxBudget: 2000,
    difficulty: 'EXPERT'
  });

  const [activeCharacter, setActiveCharacter] = useState<CharacterId | null>(null);
  const [userInput, setUserInput] = useState('');
  const [isPadOpen, setIsPadOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  
  // State for diagnostic filters
  const [diagnosticFilters, setDiagnosticFilters] = useState<DiagnosticFilters>({
    isHormonal: null,
    hasMass: null,
    hasInfection: null,
    biopsyFinding: ''
  });

  const [exams, setExams] = useState<MedicalExam[]>(INITIAL_EXAMS);
  const [endGameData, setEndGameData] = useState<EndGameData | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [hasNewResults, setHasNewResults] = useState(false);
  const [lastUnlockedExamName, setLastUnlockedExamName] = useState<string | null>(null);
  const [suggestedExamIds, setSuggestedExamIds] = useState<string[]>([]);
  const [currentExternalToolUrl, setCurrentExternalToolUrl] = useState<string | null>(null);
  
  // Tooltip state for glossary terms
  const [activeTooltip, setActiveTooltip] = useState<TooltipState | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.chatHistory, activeCharacter]);

  const startGame = (difficulty: 'EASY' | 'NORMAL' | 'EXPERT') => {
    const startingBudget = difficulty === 'EXPERT' ? 2000 : 999999;
    setGameState(prev => ({
      ...prev,
      gameStatus: 'PLAYING',
      difficulty: difficulty,
      budget: startingBudget,
      maxBudget: startingBudget
    }));
  };

  const resetGame = () => {
    // Reset GameState to initial values (Back to Menu)
    setGameState({
      currentRoom: RoomId.RECEPTION,
      unlockedExams: ['anamnese'],
      chatHistory: [],
      isThinking: false,
      notes: [],
      gameStatus: 'MENU',
      budget: 2000,
      maxBudget: 2000,
      difficulty: 'EXPERT'
    });
    
    // Reset local state
    setActiveCharacter(null);
    setUserInput('');
    setIsPadOpen(false);
    setIsManualOpen(false);
    setEndGameData(null);
    setIsDiagnosing(false);
    setHasNewResults(false);
    setSuggestedExamIds([]);
    setCurrentExternalToolUrl(null);
    setActiveTooltip(null);

    // Reset exams to original state (using a fresh copy to ensure no reference issues)
    setExams(INITIAL_EXAMS.map(exam => ({ ...exam })));
    
    // Reset filters
    setDiagnosticFilters({
      isHormonal: null,
      hasMass: null,
      hasInfection: null,
      biopsyFinding: ''
    });
  };

  const handleSendMessage = async (e?: React.FormEvent, manualInput?: string) => {
    e?.preventDefault();
    const inputToSend = manualInput || userInput;
    if (!inputToSend.trim() || !activeCharacter || gameState.isThinking) return;

    setUserInput('');
    const userMsg: ChatMessage = { 
        sender: 'PLAYER', 
        text: inputToSend, 
        timestamp: Date.now(),
        conversationId: activeCharacter 
    };
    
    // Create placeholder for AI response immediately
    const character = CHARACTERS[activeCharacter];
    const aiMsgPlaceholder: ChatMessage = { 
        sender: character.id, 
        text: "...", 
        timestamp: Date.now() + 1,
        conversationId: activeCharacter 
    };
    
    setGameState(prev => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMsg, aiMsgPlaceholder],
      isThinking: true
    }));

    const conversationHistory = gameState.chatHistory.filter(m => m.conversationId === activeCharacter);
    
    // Callback for streaming updates
    const onChunk = (streamedText: string) => {
        setGameState(prev => {
            const newHistory = [...prev.chatHistory];
            const lastIndex = newHistory.length - 1;
            // Update the last message if it belongs to the character
            if (newHistory[lastIndex].sender === character.id) {
                 newHistory[lastIndex] = {
                    ...newHistory[lastIndex],
                    text: streamedText
                 };
            }
            return { ...prev, chatHistory: newHistory };
        });
    };
    
    let responseText = await generateCharacterResponse(
      character, 
      inputToSend, 
      conversationHistory, 
      CASE_DATA,
      exams,
      gameState.difficulty,
      onChunk
    );

    // Force suggestion for Karyotype if talking to Chase about Klinefelter
    if (activeCharacter === CharacterId.DR_GENETIC && 
        (inputToSend.toLowerCase().includes('klinefelter') || inputToSend.toLowerCase().includes('xxy'))) {
        responseText += " [SUGGEST: karyotype]";
    }

    const tagRegex = /\[SUGGEST:\s*(.*?)\]/g;
    const newSuggestions = new Set(suggestedExamIds);
    let match;
    while ((match = tagRegex.exec(responseText)) !== null) {
      const examId = match[1].trim();
      if (exams.find(e => e.id === examId && !e.isUnlocked)) {
        newSuggestions.add(examId);
      }
    }
    
    const cleanText = responseText.replace(tagRegex, '').trim();
    setSuggestedExamIds(Array.from(newSuggestions));

    // Final update to state (clean text and remove isThinking)
    setGameState(prev => {
        const newHistory = [...prev.chatHistory];
        const lastIndex = newHistory.length - 1;
        if (newHistory[lastIndex].sender === character.id) {
                newHistory[lastIndex] = {
                ...newHistory[lastIndex],
                text: cleanText
                };
        }
        return {
            ...prev,
            chatHistory: newHistory,
            isThinking: false
        }
    });
  };

  const changeRoom = (RoomId: RoomId) => {
    setGameState(prev => ({ ...prev, currentRoom: RoomId }));
    setActiveCharacter(null);
  };

  const unlockExam = (examId: string) => {
    const exam = exams.find(e => e.id === examId);
    if (!exam) return;

    if (gameState.budget < exam.cost) {
      alert("Budget insuffisant ! Le Dr. Cuddy refuse de financer cet examen pour le moment.");
      return;
    }

    // LISTE DES EXAMENS A DEBLOQUER (Chaining)
    const examsToUnlockIds = [examId];
    // Si on fouille le sac, on trouve automatiquement la photo (qui se débloque gratuitement)
    if (examId === 'camp_inspection') {
      examsToUnlockIds.push('erythema_photo');
    }

    setExams(prev => prev.map(ex => examsToUnlockIds.includes(ex.id) ? { ...ex, isUnlocked: true } : ex));
    
    setGameState(prev => ({
      ...prev,
      budget: prev.budget - exam.cost,
      unlockedExams: [...prev.unlockedExams, ...examsToUnlockIds],
      chatHistory: [...prev.chatHistory, { 
          sender: 'SYSTEM', 
          text: `DÉPENSE : ${exam.cost} Credits. RÉSULTAT DISPONIBLE : ${exam.name}`, 
          timestamp: Date.now(),
          conversationId: activeCharacter || CharacterId.DR_MAISON
      }] 
    }));

    setHasNewResults(true);
    setLastUnlockedExamName(exam.name);
    setTimeout(() => setLastUnlockedExamName(null), 4000);
    setSuggestedExamIds(prev => prev.filter(id => id !== examId));

    if (exam?.externalUrl) setCurrentExternalToolUrl(exam.externalUrl);
  };

  // Callback triggered when the player successfully identifies pathogen in the Modal
  const handleMicroscopeValidation = () => {
    // Update the exam result to reflect the confirmed diagnosis
    setExams(prev => prev.map(ex => 
      ex.id === 'biopsy' 
        ? { ...ex, result: "OBSERVATION MICROSCOPIE : Absence totale de spermatozoïdes et de cellules germinales. \n\nNOTE : L'analyse fine de la structure des tubes nécessite l'avis du Dr. Foreman." } 
        : ex
    ));
    
    // Notify player
    setHasNewResults(true);
    setLastUnlockedExamName("ANOMALIE HISTOLOGIQUE IDENTIFIÉE");
    setTimeout(() => setLastUnlockedExamName(null), 4000);
  };

  // --- MENU SCREEN ---
  if (gameState.gameStatus === 'MENU') {
    return (
      <div className="flex h-screen w-full bg-neutral-950 items-center justify-center p-4 relative overflow-hidden">
        {/* Background ambience */}
        <div className="absolute inset-0 bg-[url('https://nuage02.apps.education.fr/index.php/s/SHbtyntmbPmTZ3t/download')] opacity-20 bg-cover bg-center grayscale blur-sm"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/80 to-transparent"></div>

        <div className="relative z-10 max-w-5xl w-full bg-black/40 backdrop-blur-md border border-neutral-800 p-8 md:p-12 rounded-2xl shadow-2xl flex flex-col items-center text-center overflow-y-auto max-h-screen">
          <h1 className="text-4xl md:text-6xl font-black text-amber-500 tracking-tighter mb-2 uppercase drop-shadow-lg">
            Docteur Maison
          </h1>
          <h2 className="text-xl md:text-2xl font-mono text-neutral-400 mb-12 tracking-widest uppercase">
            Cas Clinique #5 : Tommy Stark
          </h2>

          <div className="grid md:grid-cols-3 gap-6 w-full">
             {/* EASY MODE */}
             <button 
              onClick={() => startGame('EASY')}
              className="group relative bg-neutral-900/80 hover:bg-emerald-900/30 border border-neutral-700 hover:border-emerald-500 p-6 rounded-xl transition-all duration-300 flex flex-col items-center gap-4 hover:scale-105 shadow-lg"
            >
              <div className="w-14 h-14 rounded-full bg-neutral-800 group-hover:bg-emerald-600 flex items-center justify-center text-3xl transition-colors">
                🌱
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-white mb-2 uppercase tracking-wide">Mode Découverte</h3>
                <span className="inline-block bg-emerald-900 text-emerald-200 text-[10px] font-bold px-2 py-1 rounded mb-3">LECTURE FACILE</span>
                <p className="text-xs text-neutral-400 font-serif leading-relaxed">
                  Dialogues courts et simplifiés. Idéal pour débuter ou pour un confort de lecture maximal.
                  <br/>
                  <span className="text-emerald-400 font-bold mt-2 block">Budget Illimité</span>
                </p>
              </div>
            </button>

            {/* NORMAL MODE */}
            <button 
              onClick={() => startGame('NORMAL')}
              className="group relative bg-neutral-900/80 hover:bg-teal-900/30 border border-neutral-700 hover:border-teal-500 p-6 rounded-xl transition-all duration-300 flex flex-col items-center gap-4 hover:scale-105 shadow-lg"
            >
              <div className="w-14 h-14 rounded-full bg-neutral-800 group-hover:bg-teal-600 flex items-center justify-center text-3xl transition-colors">
                🎓
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-white mb-2 uppercase tracking-wide">Mode Interne</h3>
                <span className="inline-block bg-teal-900 text-teal-200 text-[10px] font-bold px-2 py-1 rounded mb-3">RECOMMANDÉ</span>
                <p className="text-xs text-neutral-400 font-serif leading-relaxed">
                  L'expérience standard. Menez l'enquête avec des dialogues réalistes.
                  <br/>
                  <span className="text-teal-400 font-bold mt-2 block">Budget Illimité</span>
                </p>
              </div>
            </button>

            {/* EXPERT MODE */}
            <button 
              onClick={() => startGame('EXPERT')}
              className="group relative bg-neutral-900/80 hover:bg-red-900/20 border border-neutral-700 hover:border-red-500 p-6 rounded-xl transition-all duration-300 flex flex-col items-center gap-4 hover:scale-105 shadow-lg"
            >
              <div className="w-14 h-14 rounded-full bg-neutral-800 group-hover:bg-red-700 flex items-center justify-center text-3xl transition-colors">
                💊
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-white mb-2 uppercase tracking-wide">Mode Expert</h3>
                <span className="inline-block bg-red-900 text-red-200 text-[10px] font-bold px-2 py-1 rounded mb-3">DIFFICILE</span>
                <p className="text-xs text-neutral-400 font-serif leading-relaxed">
                  Gérez les ressources de l'hôpital. Chaque examen a un coût.
                  <br/>
                  <span className="text-red-400 font-bold mt-2 block">Budget Strict (2000$)</span>
                </p>
              </div>
            </button>
          </div>
          
          <div className="mt-8 pt-6 border-t border-neutral-800/50 w-full flex flex-col items-center gap-4">
             <div className="flex flex-wrap justify-center gap-4">
                 <a 
                    href="mailto:gregory.michnik@ac-lille.fr"
                    className="flex items-center gap-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white text-[10px] font-bold uppercase tracking-widest rounded border border-neutral-700 transition-all"
                 >
                    <span>✉️</span> Me contacter
                 </a>
                 <button 
                    onClick={() => setShowCredits(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white text-[10px] font-bold uppercase tracking-widest rounded border border-neutral-700 transition-all"
                 >
                    <span>📷</span> Crédits
                 </button>
            </div>

            {showCredits && (
                <div className="fixed inset-0 bg-black/90 z-[200] flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowCredits(false)}>
                    <div className="bg-neutral-900 border border-neutral-700 p-8 rounded-xl max-w-md w-full shadow-2xl relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowCredits(false)} className="absolute top-4 right-4 text-neutral-500 hover:text-white">✕</button>
                        <h3 className="text-lg font-bold text-white mb-6 uppercase tracking-wide border-b border-neutral-800 pb-2">Crédits Photographiques</h3>
                        <p className="text-sm text-neutral-300 font-serif leading-relaxed text-center">
                            Crédits - photographie de coupe de testicule cryptorchide : <br/>
                            <span className="text-amber-500 font-bold block mt-2">Catherine Palmier - 2011</span>
                        </p>
                    </div>
                </div>
            )}

            <div className="mt-2 text-neutral-700 text-[9px] font-mono">
                Un jeu de rôle éducatif conçu par Grégory Michnik.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentRoomData = ROOMS[gameState.currentRoom];
  const charactersInRoom = getCharactersInRoom(gameState.currentRoom);
  const currentMessages = activeCharacter ? gameState.chatHistory.filter(m => m.conversationId === activeCharacter) : [];
  const budgetPercentage = (gameState.budget / gameState.maxBudget) * 100;

  return (
    <div className="flex h-screen w-full bg-neutral-900 text-neutral-200 font-sans">
      {lastUnlockedExamName && (
        <div className="fixed top-6 right-6 z-[100] pointer-events-none animate-float-notification">
          <div className="bg-teal-600 text-white px-6 py-4 rounded shadow-2xl border border-teal-400 flex items-center gap-3">
             <span className="text-xl">📄</span>
             <div>
               <p className="font-bold text-sm uppercase tracking-wider">Résultat disponible</p>
               <p className="text-xs opacity-90">{lastUnlockedExamName} ajouté au dossier.</p>
             </div>
          </div>
        </div>
      )}

      {/* Floating Tooltip - Fixed Position to avoid clipping */}
      {activeTooltip && (
        <div 
          className="fixed z-[9999] pointer-events-none w-64 p-3 bg-neutral-900/95 backdrop-blur-md border border-neutral-700 text-neutral-200 text-xs rounded shadow-2xl animate-fade-in"
          style={{
            // Position above or below depending on space
            top: activeTooltip.rect.top < 150 
                 ? activeTooltip.rect.bottom + 10 
                 : activeTooltip.rect.top - 10,
            left: activeTooltip.rect.left + activeTooltip.rect.width / 2,
            transform: activeTooltip.rect.top < 150 
                       ? 'translate(-50%, 0)' 
                       : 'translate(-50%, -100%)'
          }}
        >
          <span className="block font-bold text-amber-500 uppercase mb-1 tracking-widest text-[10px] border-b border-neutral-800 pb-1">
            {activeTooltip.term}
          </span>
          <span className="leading-relaxed block">
            {activeTooltip.definition}
          </span>
          {/* Dynamic Arrow */}
          <div 
            className={`absolute left-1/2 -translate-x-1/2 border-8 border-transparent ${
              activeTooltip.rect.top < 150 
              ? 'bottom-full border-b-neutral-900/95' 
              : 'top-full border-t-neutral-900/95'
            }`}
          ></div>
        </div>
      )}

      {/* COLUMN 1: SIDEBAR (UNCHANGED) */}
      <div className="w-20 md:w-64 flex flex-col border-r border-neutral-800 bg-neutral-950 flex-shrink-0 z-40 shadow-xl">
        {/* LOGO AREA */}
        <div className="p-4 border-b border-neutral-800 bg-black/20 flex items-center justify-center md:justify-start gap-3">
          <div className="w-10 h-10 border-2 border-neutral-700 md:border-amber-600 flex items-center justify-center shrink-0 rounded-sm bg-neutral-900 shadow-lg">
             <span className="text-amber-600 font-serif font-bold text-2xl pt-1">H</span>
          </div>
          <div className="hidden md:block overflow-hidden">
            <h1 className="text-sm font-bold tracking-tighter text-amber-600 uppercase font-mono truncate">
              PRINCETON-PLAINSBORO
            </h1>
            <h2 className="text-[9px] text-neutral-500 font-bold uppercase tracking-widest">Département de Diagnostic</h2>
          </div>
        </div>

        {/* Budget Meter - ONLY VISIBLE IN EXPERT MODE */}
        {gameState.difficulty === 'EXPERT' ? (
          <div className="p-4 border-b border-neutral-800 bg-black/10">
            <div className="flex justify-between items-end mb-2">
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Budget Clinique</span>
              <span className={`text-xs font-mono font-bold ${gameState.budget < 300 ? 'text-red-500 animate-pulse' : 'text-amber-500'}`}>
                {gameState.budget} $
              </span>
            </div>
            <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden border border-neutral-700">
              <div 
                className={`h-full transition-all duration-1000 ${gameState.budget < 300 ? 'bg-red-600' : gameState.budget < 800 ? 'bg-amber-600' : 'bg-teal-600'}`}
                style={{ width: `${budgetPercentage}%` }}
              />
            </div>
          </div>
        ) : (
           <div className="p-4 border-b border-neutral-800 bg-black/10">
            <div className="flex justify-between items-end">
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Budget</span>
              <span className="text-xs font-mono font-bold text-teal-500">ILLIMITÉ</span>
            </div>
          </div>
        )}
        
        <nav className="flex-1 overflow-y-auto py-4 space-y-1">
          {Object.values(ROOMS).map(room => (
            <button
              key={room.id}
              onClick={() => changeRoom(room.id)}
              className={`w-full text-left px-4 py-3 flex items-center transition-all duration-200
                ${gameState.currentRoom === room.id 
                  ? 'bg-teal-900/30 text-teal-400 border-r-2 border-teal-500' 
                  : 'text-neutral-500 hover:bg-neutral-900 hover:text-neutral-300 border-r-2 border-transparent'}
              `}
            >
              <div className="w-3 h-3 rounded-full bg-current mr-3 flex-shrink-0" />
              <span className="hidden md:inline text-sm font-medium tracking-wide">{room.name}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-neutral-800 space-y-3 bg-neutral-950">
          <button 
            onClick={() => { setIsPadOpen(true); setHasNewResults(false); }}
            className={`w-full py-3 px-3 rounded text-sm font-bold shadow-lg flex items-center justify-center gap-2 border transition-all relative
              ${hasNewResults ? 'bg-cyan-900/50 border-cyan-500 text-cyan-100 animate-pulse-cyan' : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border-neutral-700'}
            `}
          >
            {hasNewResults && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
              </span>
            )}
            <span>📋</span> <span className="hidden md:inline">Dossier Médical</span>
          </button>

          <button 
            onClick={() => gameState.gameStatus === 'PLAYING' && setIsManualOpen(true)}
            disabled={gameState.gameStatus !== 'PLAYING'}
            className={`w-full py-3 px-3 rounded text-sm font-bold shadow-lg flex items-center justify-center gap-2 border transition-colors
              ${gameState.gameStatus === 'PLAYING' ? 'bg-amber-700 hover:bg-amber-600 text-white border-amber-800' : 'bg-neutral-800 text-neutral-500 border-neutral-700 cursor-not-allowed opacity-50'}
            `}
          >
            <span>📚</span> 
            <span className="hidden md:inline">Diagnostic</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTENT AREA: Now a Row on Desktop */}
      <div className="flex-1 flex flex-col lg:flex-row h-full relative bg-neutral-900 overflow-hidden z-30">
        
        {/* COLUMN 2: ROOM VIEW & CHARACTERS */}
        <div className="w-full lg:w-[45%] h-[40vh] lg:h-full shrink-0 relative border-b lg:border-b-0 lg:border-r border-neutral-800">
           <RoomView 
              room={currentRoomData} 
              charactersInRoom={charactersInRoom}
              activeCharacterId={activeCharacter}
              onCharacterClick={setActiveCharacter}
           />
        </div>

        {/* COLUMN 3: CHAT AREA */}
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-neutral-950 z-10">
          <div className="flex-1 flex flex-col p-4 md:p-6 w-full h-full relative">
            {activeCharacter ? (
              <>
                <div className="flex items-center gap-3 mb-4 pb-2 border-b border-neutral-800 shrink-0">
                  <div className="w-12 h-12 rounded overflow-hidden border border-neutral-700 shadow-md bg-black">
                     <img src={CHARACTERS[activeCharacter].imageUrl} className="w-full h-full object-cover opacity-90" alt="Avatar" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-amber-500 tracking-wide uppercase">{CHARACTERS[activeCharacter].name}</h3>
                    <p className="text-xs text-neutral-500 font-mono uppercase tracking-wider">{CHARACTERS[activeCharacter].specialty || 'Patient'}</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 custom-scrollbar">
                  {currentMessages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.sender === 'PLAYER' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[95%] rounded px-5 py-3 text-sm shadow-md whitespace-pre-wrap break-words leading-relaxed transition-all
                        ${msg.sender === 'PLAYER' ? 'bg-teal-900 text-teal-50 border border-teal-800' : msg.sender === 'SYSTEM' ? 'bg-neutral-900 text-neutral-400 border border-neutral-800 font-mono text-[10px]' : 'bg-neutral-800 text-neutral-300 border border-neutral-700'}
                      `}>
                        <FormattedText 
                          text={msg.text} 
                          onShowTooltip={(term, def, rect) => setActiveTooltip({term, definition: def, rect})}
                          onHideTooltip={() => setActiveTooltip(null)}
                        />
                      </div>
                    </div>
                  ))}
                  {gameState.isThinking && !currentMessages[currentMessages.length - 1]?.text && (
                      <div className="text-xs text-neutral-600 animate-pulse font-mono px-6">Analyse en cours...</div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Economic Suggestions */}
                <div className="shrink-0 space-y-3 mb-4">
                  {suggestedExamIds.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {exams.filter(ex => suggestedExamIds.includes(ex.id) && !ex.isUnlocked).map(exam => (
                        <button
                          key={exam.id}
                          onClick={() => unlockExam(exam.id)}
                          className="px-4 py-2 bg-neutral-900 border border-teal-900 hover:border-teal-500 text-teal-100 text-[10px] font-bold uppercase rounded shadow-lg flex items-center gap-2 transition-all hover:scale-105"
                        >
                          <span className="bg-teal-950 px-1.5 py-0.5 rounded border border-teal-800 text-teal-400">-{exam.cost} $</span>
                          <span>🔬 Lancer : {exam.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  
                  {activeCharacter && CHARACTER_SPECIFIC_QUESTIONS[activeCharacter]?.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                      {CHARACTER_SPECIFIC_QUESTIONS[activeCharacter]
                        .filter(suggestion => {
                          // Special logic for Dr. Foreman's biopsy result question
                          if (activeCharacter === CharacterId.DR_NEURO && suggestion.label === "Résultat Biopsie") {
                            const biopsyExam = exams.find(e => e.id === 'biopsy');
                            return biopsyExam && biopsyExam.result.includes("OBSERVATION MICROSCOPIE");
                          }
                          return true;
                        })
                        .map((suggestion, i) => (
                        <button 
                          key={i}
                          onClick={() => {
                            // Special logic: If asking Foreman about Biopsy result, update the exam record
                            if (activeCharacter === CharacterId.DR_NEURO && suggestion.label === "Résultat Biopsie") {
                              setExams(prev => prev.map(ex => 
                                ex.id === 'biopsy' && !ex.result.includes("ANALYSE EXPERTE")
                                  ? { ...ex, result: ex.result + "\n\nANALYSE EXPERTE (DR. FOREMAN) : Présence confirmée de cellules germinales atypiques en périphérie des tubes. Risque de cancérisation." } 
                                  : ex
                              ));
                            }
                            handleSendMessage(undefined, suggestion.text);
                          }}
                          disabled={gameState.isThinking}
                          className="whitespace-nowrap px-4 py-2 bg-neutral-800/50 border border-neutral-700 hover:bg-amber-900/20 hover:border-amber-700/50 rounded text-[10px] uppercase font-bold text-neutral-400 hover:text-amber-200 transition-all shadow-sm flex-shrink-0"
                        >
                          {suggestion.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <form onSubmit={(e) => handleSendMessage(e)} className="flex gap-2 shrink-0">
                  <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder={`Échanger avec ${CHARACTERS[activeCharacter].name}...`}
                    className="flex-1 bg-neutral-900 border border-neutral-700 rounded-lg px-5 py-4 focus:outline-none focus:border-amber-600 text-sm text-neutral-200"
                    disabled={gameState.isThinking}
                  />
                  <button type="submit" disabled={gameState.isThinking || !userInput.trim()} className="bg-neutral-800 hover:bg-amber-700 text-white px-8 py-2 rounded-lg font-bold uppercase text-xs border border-neutral-700 transition-all shadow-lg active:scale-95">Envoyer</button>
                </form>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-neutral-600 space-y-4">
                <div className="w-16 h-16 rounded-full border-2 border-neutral-800 flex items-center justify-center opacity-30 animate-pulse">
                  <span className="text-3xl">💬</span>
                </div>
                <p className="text-xs italic font-mono uppercase tracking-widest opacity-50">SÉLECTIONNEZ UN MEMBRE DE L'ÉQUIPE</p>
                <p className="text-[10px] text-neutral-600 max-w-xs text-center">(Cliquez sur un personnage dans la scène de gauche pour démarrer la consultation)</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {isDiagnosing && (
        <div className="fixed inset-0 z-[110] bg-black/90 flex flex-col items-center justify-center animate-fade-in backdrop-blur-sm">
           <div className="w-16 h-16 border-4 border-amber-900 border-t-amber-500 rounded-full animate-spin mb-6"></div>
           <h2 className="text-xl font-bold text-amber-500 tracking-widest uppercase animate-pulse">Dr. Maison analyse...</h2>
        </div>
      )}

      {currentExternalToolUrl && (
        <GenieGenModal 
          url={currentExternalToolUrl} 
          onClose={() => setCurrentExternalToolUrl(null)}
          onValidate={handleMicroscopeValidation}
        />
      )}
      
      {isPadOpen && <MedicalPad exams={exams.filter(e => e.isUnlocked)} onClose={() => setIsPadOpen(false)} onOpenExternalTool={setCurrentExternalToolUrl} />}
      {isManualOpen && <MedicalManual 
        onClose={() => setIsManualOpen(false)} 
        onDiagnose={async (c) => { 
          setIsManualOpen(false); setIsDiagnosing(true); 
          const fb = await getHouseFeedback(c.id, c.id === 'sertoli_only_gcnis', CASE_DATA); 
          setIsDiagnosing(false); 
          setGameState(prev => ({ ...prev, gameStatus: c.id === 'sertoli_only_gcnis' ? 'WON' : 'LOST' }));
          setEndGameData({ status: c.id === 'sertoli_only_gcnis' ? 'WON' : 'LOST', message: fb, diagnosisName: c.name });
        }} 
        filters={diagnosticFilters} 
        onFilterChange={setDiagnosticFilters} 
      />}

      {endGameData && (
        <div className="fixed inset-0 z-[120] bg-black/95 flex flex-col items-center justify-center p-8 animate-fade-in">
            <div className="max-w-2xl w-full bg-neutral-900 border border-neutral-700 rounded p-10 text-center shadow-2xl relative">
                <h2 className={`text-5xl font-bold mb-4 tracking-tighter ${endGameData.status === 'WON' ? 'text-teal-500' : 'text-red-500'}`}>
                    {endGameData.status === 'WON' ? 'CAS RÉSOLU' : 'DÉFAITE'}
                </h2>
                <p className="text-2xl text-white mb-10 font-mono tracking-widest uppercase">{endGameData.diagnosisName}</p>
                <div className="bg-neutral-800/50 p-8 rounded mb-10 text-left border-l-2 border-amber-600">
                    <p className="text-xs font-bold text-amber-600 mb-2 uppercase tracking-widest">Dr. Maison</p>
                    <p className="text-lg italic text-neutral-300 leading-relaxed font-serif">"{endGameData.message}"</p>
                    <div className="mt-6 pt-6 border-t border-neutral-700 text-xs text-neutral-500">
                        Budget final : {gameState.budget} $ / {gameState.maxBudget} $
                    </div>
                </div>
                <button onClick={resetGame} className="bg-stone-800 hover:bg-stone-700 text-white px-12 py-4 rounded-lg border border-stone-600 font-bold uppercase tracking-widest transition-all">RECOMMENCER</button>
            </div>
        </div>
      )}

      <button onClick={() => setShowCredits(true)} className="fixed bottom-4 right-4 z-50 bg-neutral-900/90 hover:bg-amber-900/90 text-neutral-400 hover:text-amber-100 p-3 rounded-full border border-neutral-700 transition-all shadow-lg"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" /></svg></button>

      {showCredits && (
        <div className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowCredits(false)}>
          <div className="bg-neutral-900 border border-neutral-600 rounded-lg shadow-2xl max-w-md w-full p-6 relative" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-amber-500 mb-4 uppercase">Crédits</h3>
            <div className="space-y-3 text-sm font-mono text-neutral-300">
               <div><span className="text-neutral-500 text-xs uppercase">Auteur</span><br/><span className="font-bold">Grégory Michnik</span></div>
               <div><span className="text-neutral-500 text-xs uppercase">Contact</span><br/><a href="mailto:gregory.michnik@ac-lille.fr" className="text-teal-400 hover:underline">gregory.michnik@ac-lille.fr</a></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}