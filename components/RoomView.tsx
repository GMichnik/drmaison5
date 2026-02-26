
import React from 'react';
import { Room, Character, CharacterId } from '../types';

interface RoomViewProps {
  room: Room;
  charactersInRoom: Character[];
  activeCharacterId: CharacterId | null;
  onCharacterClick: (charId: CharacterId) => void;
  imageUrl?: string; // Optional override for room background
  characterImages?: Record<string, string>; // Optional override for character portraits
}

export const RoomView: React.FC<RoomViewProps> = ({ 
  room, 
  charactersInRoom, 
  activeCharacterId, 
  onCharacterClick,
  imageUrl,
  characterImages = {}
}) => {
  const displayImage = imageUrl || room.imageUrl;

  return (
    <div className="relative w-full h-full bg-black overflow-hidden shadow-2xl border-b border-neutral-800">
      {/* Background Image */}
      <img 
        src={displayImage} 
        alt={room.name}
        className="absolute inset-0 w-full h-full object-cover opacity-50 transition-opacity duration-1000 animate-fade-in"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-transparent to-transparent opacity-90"></div>
      
      {/* Room Overlay Name */}
      <div className="absolute top-6 left-6 z-10">
        <h2 className="text-2xl font-bold tracking-tighter text-neutral-200 uppercase">{room.name}</h2>
        <div className="h-1 w-12 bg-amber-600 mt-1 mb-2"></div>
        <p className="text-xs text-neutral-400 font-mono tracking-wide max-w-xs">{room.description}</p>
      </div>

      {/* Characters - Flex container that centers content */}
      <div className="absolute bottom-0 w-full flex justify-center items-end space-x-2 md:space-x-8 px-4 h-[85%] pointer-events-none z-10 pb-4">
        {charactersInRoom.map((char) => {
          const isActive = activeCharacterId === char.id;
          // Use generated image if available, else fallback to static
          const charImageSrc = characterImages[char.id] || char.imageUrl;
          
          return (
            <div 
              key={char.id}
              onClick={() => onCharacterClick(char.id)}
              className={`
                relative transition-all duration-500 cursor-pointer pointer-events-auto group flex flex-col justify-end
                ${isActive ? 'scale-105 z-20 brightness-110 grayscale-0' : 'scale-95 opacity-60 hover:opacity-100 hover:scale-100 grayscale hover:grayscale-0'}
              `}
            >
              <div className="relative flex flex-col items-center">
                 <img 
                  src={charImageSrc} 
                  alt={char.name}
                  // Responsive height: smaller on phones, larger on desktop columns
                  className={`h-48 md:h-64 lg:h-[32rem] max-h-full w-auto object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] transition-all duration-500`}
                />
                
                {/* Character Name Tag - Only visible on hover/active */}
                <div className={`
                  mt-4 bg-black/80 backdrop-blur text-white text-[10px] md:text-xs uppercase tracking-[0.2em] px-3 py-1 border-b-2 border-amber-600
                  transition-all duration-300 transform
                  ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0'}
                `}>
                  {char.name}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
