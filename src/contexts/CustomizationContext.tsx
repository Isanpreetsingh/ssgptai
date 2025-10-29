import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { customizationSchema } from '@/lib/validation';

export interface CustomizationSettings {
  nickname: string;
  profession: string;
  traits: string[];
  enableForNewChats: boolean;
}

interface CustomizationContextType {
  settings: CustomizationSettings;
  updateSettings: (settings: Partial<CustomizationSettings>) => void;
  resetSettings: () => void;
}

const defaultSettings: CustomizationSettings = {
  nickname: '',
  profession: '',
  traits: [],
  enableForNewChats: true,
};

const CustomizationContext = createContext<CustomizationContextType | undefined>(undefined);

export const useCustomization = () => {
  const context = useContext(CustomizationContext);
  if (!context) {
    throw new Error('useCustomization must be used within a CustomizationProvider');
  }
  return context;
};

interface CustomizationProviderProps {
  children: ReactNode;
}

export const CustomizationProvider: React.FC<CustomizationProviderProps> = ({ children }) => {
  console.log('CustomizationProvider rendering');
  const [settings, setSettings] = useState<CustomizationSettings>(defaultSettings);

  // Load settings from localStorage on mount with validation
  useEffect(() => {
    const savedSettings = localStorage.getItem('ssgpt-customization');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        const validated = customizationSchema.parse(parsed);
        setSettings({ ...defaultSettings, ...validated });
      } catch (error) {
        console.error('Invalid customization settings, resetting:', error);
        localStorage.removeItem('ssgpt-customization');
      }
    }
  }, []);

  // Save settings to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('ssgpt-customization', JSON.stringify(settings));
  }, [settings]);

  const updateSettings = (newSettings: Partial<CustomizationSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const resetSettings = () => {
    setSettings(defaultSettings);
  };

  const value = {
    settings,
    updateSettings,
    resetSettings,
  };

  return (
    <CustomizationContext.Provider value={value}>
      {children}
    </CustomizationContext.Provider>
  );
};