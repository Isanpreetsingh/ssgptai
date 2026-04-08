import React from 'react';
import { motion } from 'framer-motion';

interface PremiumPageWrapperProps {
  children: React.ReactNode;
}

export const PremiumPageWrapper: React.FC<PremiumPageWrapperProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Ambient glow blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute w-[600px] h-[600px] rounded-full blur-[150px] opacity-[0.07] dark:opacity-[0.12]"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-15%', right: '-10%' }}
          animate={{ x: [0, 40, 0], y: [0, -20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-[0.05] dark:opacity-[0.08]"
          style={{ background: 'radial-gradient(circle, hsl(270 80% 62%) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }}
          animate={{ x: [0, -30, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
        />
        {/* Subtle grid */}
        <div
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>
      {children}
    </div>
  );
};
