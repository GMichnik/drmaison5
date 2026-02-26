import React, { useState } from 'react';
import { PATHOGEN_LIST } from '../constants';

interface GenieGenModalProps {
  url: string;
  onClose: () => void;
  onValidate?: () => void;
}

export const GenieGenModal: React.FC<GenieGenModalProps> = ({ url, onClose, onValidate }) => {
  const [selectedPathogens, setSelectedPathogens] = useState<string[]>([]);

  const handleCheckboxChange = (pathogen: string) => {
    setSelectedPathogens(prev => 
      prev.includes(pathogen) 
        ? prev.filter(p => p !== pathogen)
        : [...prev, pathogen]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPathogens.length === 0) return;

    // Validation : Il faut avoir coché "Cellules Germinales" ET "Spermatozoïdes" comme ABSENTS
    const hasGermCells = selectedPathogens.includes('Cellules Germinales');
    const hasSperm = selectedPathogens.includes('Spermatozoïdes');
    
    // On vérifie que ce sont les seuls ou au moins qu'ils sont présents
    if (hasGermCells && hasSperm) {
      if (onValidate) {
        onValidate();
      }
    }
    
    // Fermeture de la fenêtre
    onClose();
  };

  const openExternalMicroscope = () => {
    // Placeholder for a real virtual microscope if available, or just a large image
    window.open(url, "_blank");
  };

  return (
    <div className="absolute inset-0 bg-black/95 z-[70] flex flex-col items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-5xl h-[85vh] bg-neutral-900 border border-neutral-700 rounded shadow-2xl flex flex-col overflow-hidden relative">
        
        {/* Header */}
        <div className="bg-neutral-800 p-4 flex justify-between items-center border-b border-neutral-700 shrink-0">
          <div className="flex items-center gap-4">
            <span className="text-2xl grayscale opacity-70">🔬</span>
            <div>
              <h2 className="text-lg font-bold text-amber-500 uppercase tracking-widest">Laboratoire d'Anatomopathologie</h2>
              <p className="text-[10px] text-neutral-400 font-mono uppercase">Biopsie Testiculaire • Coloration HE</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button 
                onClick={onClose}
                className="bg-stone-800 hover:bg-stone-700 text-white px-4 py-2 rounded font-bold transition-colors text-xs uppercase tracking-widest border border-stone-600"
            >
                Fermer
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden relative bg-neutral-900/50">
           
           <div className="h-full flex flex-col md:flex-row">
                {/* Left Column: Image & Tools */}
                <div className="w-full md:w-2/3 p-6 md:p-8 flex flex-col border-b md:border-b-0 md:border-r border-neutral-800 overflow-y-auto">
                    
                    <div className="bg-teal-900/20 border-l-4 border-teal-500 p-4 mb-6">
                        <h4 className="text-teal-400 font-bold uppercase text-xs tracking-widest mb-2 flex items-center gap-2">
                            Protocole d'Identification Cellulaire
                        </h4>
                        <div className="text-neutral-300 text-sm leading-relaxed font-serif space-y-2">
                            <p>1. <strong className="text-teal-200">Observez</strong> la coupe histologique ci-dessous.</p>
                            <p>2. Comparez avec une coupe de testicule sain (Tubes remplis).</p>
                            <p>3. <strong className="text-teal-200">Cochez</strong> ci-contre TOUTES les structures qui sont <strong>ABSENTES</strong> de cette biopsie.</p>
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] bg-black border border-neutral-700 relative group overflow-hidden rounded-lg">
                        {/* Placeholder image for biopsy if url is generic, otherwise use url */}
                        <img src="https://phototheque.enseigne.ac-lyon.fr/photossql/images/coupe_testicule_cryptorchide.jpg" alt="Biopsy View" className="w-full h-full object-cover opacity-90 hover:scale-150 transition-transform duration-500 cursor-zoom-in" />
                        <div className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] px-2 py-1 rounded border border-white/20">
                            PATIENT : TOMMY STARK (Biopsie G)
                        </div>
                    </div>
                </div>

                {/* Right Column: Form */}
                <div className="w-full md:w-1/3 p-6 md:p-8 flex flex-col justify-center bg-neutral-950">
                    <h3 className="text-white font-bold uppercase tracking-widest text-sm border-b border-neutral-800 pb-2 mb-6">
                    Rapport Pathologique
                    </h3>
                    
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase font-bold text-neutral-500">Structures manquantes (Cochez les absents)</label>
                            <div className="bg-neutral-900 border border-neutral-700 rounded p-4 space-y-3 max-h-60 overflow-y-auto">
                                {PATHOGEN_LIST.map(p => (
                                  <label key={p} className="flex items-center gap-3 cursor-pointer group">
                                    <div className={`w-4 h-4 border rounded flex items-center justify-center transition-colors ${selectedPathogens.includes(p) ? 'bg-amber-600 border-amber-600' : 'border-neutral-600 group-hover:border-neutral-400'}`}>
                                      {selectedPathogens.includes(p) && <span className="text-white text-xs">✓</span>}
                                    </div>
                                    <input 
                                      type="checkbox" 
                                      value={p}
                                      checked={selectedPathogens.includes(p)}
                                      onChange={() => handleCheckboxChange(p)}
                                      className="hidden"
                                    />
                                    <span className={`text-sm ${selectedPathogens.includes(p) ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-300'}`}>{p}</span>
                                  </label>
                                ))}
                            </div>
                        </div>

                        <button 
                            type="submit"
                            disabled={selectedPathogens.length === 0}
                            className={`w-full py-4 font-bold uppercase tracking-widest transition-all rounded shadow-lg text-xs
                                ${selectedPathogens.length > 0
                                ? 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer' 
                                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'}
                            `}
                        >
                            Valider l'Analyse
                        </button>
                        
                        <p className="text-[10px] text-neutral-600 italic text-center leading-relaxed">
                            Le Dr. Foreman attend votre confirmation pour exclure le cancer invasif.
                        </p>
                    </form>
                </div>
           </div>

        </div>

        {/* Pied de page */}
        <div className="bg-neutral-900 p-2 border-t border-neutral-800 text-[10px] text-center text-neutral-500 font-mono uppercase tracking-[0.2em] shrink-0">
          Département d'Anatomopathologie • Hôpital Princeton-Plainsboro
        </div>
      </div>
    </div>
  );
};
