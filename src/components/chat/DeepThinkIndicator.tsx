import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';

const thinkingMessages = [
  "Judging your prompt...",
  "Rewriting your bad logic...",
  "Consulting the Aeterna Core...",
  "Summoning forbidden knowledge...",
  "Cross-referencing your questionable taste...",
  "Evaluating your life choices...",
  "Running neural simulations...",
  "Decoding your cryptic request...",
  "Analyzing with extreme prejudice...",
  "Calibrating the roast engine...",
];

interface DeepThinkIndicatorProps {
  isDeepThinking?: boolean;
}

export const DeepThinkIndicator: React.FC<DeepThinkIndicatorProps> = ({ isDeepThinking = false }) => {
  const [msgIndex, setMsgIndex] = useState(0);

  const shuffled = useMemo(() => 
    [...thinkingMessages].sort(() => Math.random() - 0.5), []
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIndex(prev => (prev + 1) % shuffled.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [shuffled.length]);

  return (
    <div className="flex w-full gap-3 p-4 animate-fade-in relative">
      {/* Liquid glass perimeter glow — only for Deep Thinking */}
      {isDeepThinking && (
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            className="absolute inset-0 rounded-2xl"
            style={{
              background: 'linear-gradient(90deg, transparent, hsl(38 92% 50% / 0.2), hsl(45 93% 47% / 0.15), transparent)',
              backgroundSize: '300% 100%',
            }}
            animate={{ backgroundPosition: ['0% 0%', '100% 0%', '0% 0%'] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute inset-0 rounded-2xl border-2 border-amber-500/30"
            animate={{ opacity: [0.2, 0.8, 0.2] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      )}

      {/* Standard subtle glow */}
      {!isDeepThinking && (
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            className="absolute inset-0 rounded-2xl"
            style={{
              background: 'linear-gradient(90deg, transparent, hsl(38 92% 50% / 0.1), transparent)',
              backgroundSize: '300% 100%',
            }}
            animate={{ backgroundPosition: ['0% 0%', '100% 0%', '0% 0%'] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute inset-0 rounded-2xl border border-amber-500/15"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      )}

      <div className="relative">
        <motion.img
          src="/lovable-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png"
          alt="SSGPT"
          className="flex-shrink-0 w-8 h-8 rounded-full"
          animate={{
            boxShadow: [
              '0 0 8px hsl(38 92% 50% / 0.4)',
              '0 0 20px hsl(38 92% 50% / 0.6)',
              '0 0 8px hsl(38 92% 50% / 0.4)',
            ],
          }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="flex-1 max-w-3xl mr-12">
        <motion.div
          className={cn(
            "rounded-2xl px-4 py-3 bg-chat-bubble-assistant shadow-chat relative overflow-hidden",
          )}
          animate={{
            boxShadow: isDeepThinking
              ? [
                  '0 0 0 2px hsl(38 92% 50% / 0.15)',
                  '0 0 25px 4px hsl(38 92% 50% / 0.25)',
                  '0 0 0 2px hsl(38 92% 50% / 0.15)',
                ]
              : [
                  '0 0 0 1px hsl(38 92% 50% / 0.1)',
                  '0 0 15px 2px hsl(38 92% 50% / 0.15)',
                  '0 0 0 1px hsl(38 92% 50% / 0.1)',
                ],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Liquid glass sweep */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(120deg, transparent 30%, hsl(38 92% 50% / ${isDeepThinking ? 0.12 : 0.08}) 50%, transparent 70%)`,
              backgroundSize: '200% 100%',
            }}
            animate={{ backgroundPosition: ['-100% 0', '200% 0'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          />

          <div className="flex items-center space-x-3 relative z-10">
            <div className="flex space-x-1.5">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    background: isDeepThinking
                      ? 'linear-gradient(135deg, hsl(38 92% 55%), hsl(45 93% 50%))'
                      : 'linear-gradient(135deg, hsl(38 92% 50%), hsl(45 93% 47%))',
                  }}
                  animate={{ scale: [1, 1.4, 1], opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: 'easeInOut' }}
                />
              ))}
            </div>
            <motion.span
              key={msgIndex}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="text-sm text-muted-foreground font-medium"
            >
              {shuffled[msgIndex]}
            </motion.span>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

// Need cn import
import { cn } from '@/lib/utils';
