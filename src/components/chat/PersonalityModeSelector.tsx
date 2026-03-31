import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePersonalityMode, PERSONALITY_MODES } from '@/contexts/PersonalityModeContext';
import { useSubscription } from '@/hooks/useSubscription';
import { cn } from '@/lib/utils';
import { Crown } from 'lucide-react';

export const PersonalityModeSelector: React.FC = () => {
  const { mode, setMode, getModeInfo } = usePersonalityMode();
  const { isProUser } = useSubscription();
  const navigate = useNavigate();
  const currentMode = getModeInfo();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [prevMode, setPrevMode] = useState(mode);

  useEffect(() => {
    if (mode !== prevMode) {
      setIsTransitioning(true);
      const timer = setTimeout(() => {
        setIsTransitioning(false);
        setPrevMode(mode);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [mode, prevMode]);

  const handleModeSelect = (modeId: string) => {
    if (modeId === 'aigirlfriend' && !isProUser) {
      navigate('/upgrade');
      return;
    }
    setMode(modeId as any);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "gap-1.5 text-xs h-8 px-2.5 transition-all duration-300",
            isTransitioning && "scale-110 shadow-glow"
          )}
          title="Switch personality mode"
        >
          <span className={cn(
            "transition-transform duration-300",
            isTransitioning && "animate-[spin_0.4s_ease-out]"
          )}>
            {currentMode.emoji}
          </span>
          <span className={cn(
            "hidden sm:inline transition-opacity duration-200",
            isTransitioning ? "opacity-0" : "opacity-100"
          )}>
            {currentMode.label}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {PERSONALITY_MODES.map((m) => {
          const isLocked = m.id === 'aigirlfriend' && !isProUser;
          return (
            <DropdownMenuItem
              key={m.id}
              onClick={() => handleModeSelect(m.id)}
              className={cn(
                'flex items-center gap-2 cursor-pointer transition-all duration-200',
                mode === m.id && 'bg-primary/10 text-primary',
                isLocked && 'opacity-70'
              )}
            >
              <span className="text-base">{m.emoji}</span>
              <div className="flex flex-col flex-1">
                <span className="font-medium text-sm flex items-center gap-1.5">
                  {m.label}
                  {isLocked && <Crown className="w-3 h-3 text-amber-500" />}
                </span>
                <span className="text-xs text-muted-foreground">
                  {isLocked ? 'Pro Only — Upgrade to unlock' : m.description}
                </span>
              </div>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
