import React, { createContext, useContext, useState, useCallback } from 'react';

export type ArtifactKind = 'html' | 'svg' | 'markdown' | 'code';

export interface Artifact {
  id: string;
  title: string;
  language: string; // e.g. 'html', 'svg', 'markdown', 'tsx', 'python'
  kind: ArtifactKind;
  content: string;
}

interface ArtifactContextType {
  artifact: Artifact | null;
  isOpen: boolean;
  openArtifact: (a: { title: string; language: string; content: string; kind?: ArtifactKind; id?: string }) => void;
  updateContent: (content: string) => void;
  closeArtifact: () => void;
}

const ArtifactContext = createContext<ArtifactContextType | undefined>(undefined);

export const useArtifact = () => {
  const ctx = useContext(ArtifactContext);
  if (!ctx) throw new Error('useArtifact must be used within ArtifactProvider');
  return ctx;
};

const detectKind = (language: string): ArtifactKind => {
  const lang = language.toLowerCase();
  if (lang === 'html') return 'html';
  if (lang === 'svg' || lang === 'xml') return 'svg';
  if (lang === 'markdown' || lang === 'md') return 'markdown';
  return 'code';
};

export const ArtifactProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openArtifact = useCallback((a: { title: string; language: string; content: string; kind?: ArtifactKind; id?: string }) => {
    const language = a.language || 'text';
    setArtifact({
      id: a.id || `artifact-${Date.now()}`,
      title: a.title || 'Canvas',
      language,
      kind: a.kind || detectKind(language),
      content: a.content,
    });
    setIsOpen(true);
  }, []);

  const updateContent = useCallback((content: string) => {
    setArtifact(prev => (prev ? { ...prev, content } : prev));
  }, []);

  const closeArtifact = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <ArtifactContext.Provider value={{ artifact, isOpen, openArtifact, updateContent, closeArtifact }}>
      {children}
    </ArtifactContext.Provider>
  );
};
