import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Skull } from 'lucide-react';

const HallOfShame: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Red glow background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full bg-red-500/10 blur-[150px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', damping: 15 }}
        className="text-center space-y-6 max-w-md relative z-10"
      >
        <motion.div
          animate={{ rotate: [0, -5, 5, -5, 0] }}
          transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
          className="w-28 h-28 rounded-full bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center mx-auto shadow-[0_0_60px_rgba(239,68,68,0.5)]"
        >
          <Skull className="w-14 h-14 text-white" />
        </motion.div>

        <div className="space-y-3">
          <h1 className="text-3xl font-black text-red-500">HALL OF SHAME 🚫</h1>
          <p className="text-lg font-semibold text-foreground">Busted. 💀</p>
        </div>

        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 backdrop-blur-xl p-6">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Nice try with the fake screenshot. Our AI is smarter than your scam. 
            You've been added to the <span className="text-red-500 font-bold">Hall of Shame</span>. 
            Stick to Tetris, kid. 🎮
          </p>
        </div>

        <p className="text-xs text-muted-foreground">
          If you believe this is an error, contact support.
        </p>

        <Button 
          variant="outline" 
          onClick={() => navigate('/contact')} 
          className="rounded-full border-red-500/30 text-red-500 hover:bg-red-500/10"
        >
          Contact Support
        </Button>
      </motion.div>
    </div>
  );
};

export default HallOfShame;
