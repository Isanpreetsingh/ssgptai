import React, { createContext, useContext, useState, ReactNode } from 'react';

export type PersonalityMode = 'normal' | 'bestfriend' | 'funnysavage' | 'motivator' | 'aigirlfriend' | 'kids';

export interface PersonalityModeInfo {
  id: PersonalityMode;
  label: string;
  emoji: string;
  description: string;
}

export const PERSONALITY_MODES: PersonalityModeInfo[] = [
  { id: 'normal', label: 'Normal', emoji: '🤖', description: 'Helpful & professional' },
  { id: 'bestfriend', label: 'Best Friend', emoji: '🤝', description: 'Casual & caring' },
  { id: 'funnysavage', label: 'Funny Savage', emoji: '😈', description: 'Witty & sarcastic' },
  { id: 'motivator', label: 'Motivator', emoji: '🔥', description: 'Inspiring & powerful' },
  { id: 'aigirlfriend', label: 'AI Girlfriend', emoji: '💖', description: 'Sweet & supportive' },
  { id: 'kids', label: 'Kids Mode', emoji: '🧒', description: 'Safe & fun for children' },
];

interface PersonalityModeContextType {
  mode: PersonalityMode;
  setMode: (mode: PersonalityMode) => void;
  getModeInfo: () => PersonalityModeInfo;
}

const PersonalityModeContext = createContext<PersonalityModeContextType | undefined>(undefined);

export const usePersonalityMode = () => {
  const context = useContext(PersonalityModeContext);
  if (!context) throw new Error('usePersonalityMode must be used within PersonalityModeProvider');
  return context;
};

export const PersonalityModeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<PersonalityMode>(() => {
    const saved = localStorage.getItem('ssgpt-personality-mode');
    return (saved as PersonalityMode) || 'normal';
  });

  const handleSetMode = (newMode: PersonalityMode) => {
    setMode(newMode);
    localStorage.setItem('ssgpt-personality-mode', newMode);
  };

  const getModeInfo = () => PERSONALITY_MODES.find(m => m.id === mode) || PERSONALITY_MODES[0];

  return (
    <PersonalityModeContext.Provider value={{ mode, setMode: handleSetMode, getModeInfo }}>
      {children}
    </PersonalityModeContext.Provider>
  );
};
