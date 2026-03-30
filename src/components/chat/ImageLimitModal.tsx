import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, X, Zap, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

interface ImageLimitModalProps {
  open: boolean;
  onClose: () => void;
  resetAt?: string;
}

export const ImageLimitModal: React.FC<ImageLimitModalProps> = ({ open, onClose, resetAt }) => {
  const navigate = useNavigate();

  const getTimeRemaining = () => {
    if (!resetAt) return '';
    const diff = new Date(resetAt).getTime() - Date.now();
    if (diff <= 0) return 'soon';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-amber-500/20 bg-background/95 backdrop-blur-xl p-6 shadow-[0_20px_60px_rgba(0,0,0,0.3)] space-y-5"
          >
            <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(245,158,11,0.3)]">
                <Image className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold">God-Level Limit Reached 🔥</h3>
              <p className="text-sm text-muted-foreground">
                You've used all 3 free image generations today.
                {resetAt && ` Resets in ${getTimeRemaining()}.`}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/10 flex items-center gap-3">
              <Zap className="w-5 h-5 text-amber-500 flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                <span className="font-bold text-foreground">SSGPT Pro</span> users get unlimited image generations for just ₹599/month.
              </p>
            </div>

            <Button
              onClick={() => { onClose(); navigate('/upgrade'); }}
              className="w-full rounded-full h-11 font-bold bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white shadow-[0_4px_20px_rgba(245,158,11,0.3)]"
            >
              <Crown className="w-4 h-4 mr-2" />
              Upgrade to Pro
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
