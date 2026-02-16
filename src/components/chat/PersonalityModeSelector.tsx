import React from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePersonalityMode, PERSONALITY_MODES } from '@/contexts/PersonalityModeContext';
import { cn } from '@/lib/utils';

export const PersonalityModeSelector: React.FC = () => {
  const { mode, setMode, getModeInfo } = usePersonalityMode();
  const currentMode = getModeInfo();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs h-8 px-2.5"
          title="Switch personality mode"
        >
          <span>{currentMode.emoji}</span>
          <span className="hidden sm:inline">{currentMode.label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {PERSONALITY_MODES.map((m) => (
          <DropdownMenuItem
            key={m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              'flex items-center gap-2 cursor-pointer',
              mode === m.id && 'bg-primary/10 text-primary'
            )}
          >
            <span className="text-base">{m.emoji}</span>
            <div className="flex flex-col">
              <span className="font-medium text-sm">{m.label}</span>
              <span className="text-xs text-muted-foreground">{m.description}</span>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
