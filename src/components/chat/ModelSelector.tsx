import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Brain, Diamond, Check, Lock } from 'lucide-react';
import { useSubscription } from '@/hooks/useSubscription';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export type ModelId = 'pulse' | 'thinking' | 'pro';

interface ModelOption {
  id: ModelId;
  label: string;
  emoji: React.ReactNode;
  description: string;
  minPlan: 'free' | 'pro' | 'aeterna';
}

const models: ModelOption[] = [
  {
    id: 'pulse',
    label: 'Pulse',
    emoji: <Zap className="w-4 h-4 text-sky-400" />,
    description: 'Answers quickly.',
    minPlan: 'free',
  },
  {
    id: 'thinking',
    label: 'Deep Thinking',
    emoji: <Brain className="w-4 h-4 text-amber-400" />,
    description: 'Solves complex problems.',
    minPlan: 'pro',
  },
  {
    id: 'pro',
    label: 'Pro',
    emoji: <Diamond className="w-4 h-4 text-violet-400" />,
    description: 'Advanced logic & reasoning.',
    minPlan: 'aeterna',
  },
];

const planRank = { free: 0, pro: 1, aeterna: 2 };

interface ModelSelectorProps {
  selectedModel: ModelId;
  onSelectModel: (model: ModelId) => void;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({ selectedModel, onSelectModel }) => {
  const [open, setOpen] = useState(false);
  const { plan } = useSubscription();
  const navigate = useNavigate();
  const currentPlan = (plan || 'free') as 'free' | 'pro' | 'aeterna';

  const currentModel = models.find(m => m.id === selectedModel) || models[0];

  const handleSelect = (model: ModelOption) => {
    if (planRank[currentPlan] < planRank[model.minPlan]) {
      toast('🔒 Upgrade Required', {
        description: `${model.label} requires ${model.minPlan === 'aeterna' ? 'Aeterna' : 'Pro'} plan.`,
        action: {
          label: 'Upgrade',
          onClick: () => navigate('/upgrade'),
        },
      });
      setOpen(false);
      return;
    }
    onSelectModel(model.id);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium",
          "bg-card/40 dark:bg-card/30 backdrop-blur-xl",
          "border border-border/30 hover:border-primary/30",
          "transition-all duration-200 hover:shadow-chat"
        )}
      >
        {currentModel.emoji}
        <span>{currentModel.label}</span>
        <span className="text-muted-foreground/50">▾</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "absolute bottom-full mb-2 left-0 z-50 w-64",
                "rounded-2xl overflow-hidden",
                "bg-card/80 dark:bg-card/70 backdrop-blur-2xl backdrop-saturate-150",
                "border border-border/30 dark:border-border/20",
                "shadow-[0_16px_64px_hsl(var(--primary)/0.15),0_4px_16px_hsl(0_0%_0%/0.1)]",
              )}
            >
              <div className="px-4 py-3 border-b border-border/20">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">SSGPT Logic Engine</p>
              </div>
              <div className="p-1.5 space-y-0.5">
                {models.map((model) => {
                  const locked = planRank[currentPlan] < planRank[model.minPlan];
                  const isSelected = selectedModel === model.id;
                  return (
                    <button
                      key={model.id}
                      onClick={() => handleSelect(model)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200",
                        isSelected && "bg-primary/10",
                        !isSelected && "hover:bg-muted/50",
                        locked && "opacity-60"
                      )}
                    >
                      <div className="flex-shrink-0">{model.emoji}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground">{model.label}</span>
                          {locked && <Lock className="w-3 h-3 text-amber-500" />}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{model.description}</p>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-sky-500 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
