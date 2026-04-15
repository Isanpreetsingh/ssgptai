import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Sparkles, ArrowRight, Zap, Brain, Code2, Image, Video, Swords, Music } from 'lucide-react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { DailyHustleBanner } from './DailyHustleBanner';
import { WarRoomLauncher } from './WarRoomLauncher';
import { FeatureErrorBoundary } from '@/components/ui/FeatureErrorBoundary';

interface WelcomeScreenProps {
  onSendMessage: (message: string) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSendMessage }) => {
  const navigate = useNavigate();
  const [warRoomOpen, setWarRoomOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: scrollRef });

  const springConfig = { stiffness: 50, damping: 30, mass: 1 };
  const smoothProgress = useSpring(scrollYProgress, springConfig);

  const yBlob1 = useTransform(smoothProgress, [0, 1], [0, -120]);
  const yBlob2 = useTransform(smoothProgress, [0, 1], [0, -80]);
  const yGrid = useTransform(smoothProgress, [0, 1], [0, -40]);
  const yCards = useTransform(smoothProgress, [0, 1], [0, -60]);
  const yHero = useTransform(smoothProgress, [0, 1], [0, -30]);
  const yFeatures = useTransform(smoothProgress, [0, 1], [0, -15]);

  const allPrompts = [
    "Explain quantum computing simply",
    "Write a Python sort function",
    "How do React hooks work?",
    "What are design patterns?",
    "Create a REST API endpoint",
    "Explain async/await in JS",
    "How does machine learning work?",
    "SQL vs NoSQL differences",
  ];

  const suggestedPrompts = useMemo(() => {
    const shuffled = [...allPrompts].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 4);
  }, []);

  const floatingCards = [
    { label: 'Code Generation', x: '5%', y: '18%', delay: 0, rotate: -6 },
    { label: 'Image Creation', x: '78%', y: '12%', delay: 0.3, rotate: 4 },
    { label: 'Web Search', x: '2%', y: '58%', delay: 0.6, rotate: -3 },
    { label: 'Document Analysis', x: '80%', y: '55%', delay: 0.9, rotate: 5 },
  ];

  const features = [
    { icon: Brain, label: 'Smart AI', desc: 'Advanced reasoning' },
    { icon: Code2, label: 'Code Gen', desc: 'Any language' },
    { icon: Image, label: 'Images', desc: 'Text to image' },
    { icon: Zap, label: 'Fast', desc: 'Instant responses' },
  ];

  return (
    <div ref={scrollRef} className="flex-1 flex flex-col items-center justify-start p-4 sm:p-8 overflow-y-auto relative bg-[#070612]">
      {/* Ambient lighting */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Cinematic radial gradient */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-900/10 via-[#070612]/80 to-[#070612]" />

        {/* Grid overlay */}
        <motion.div className="absolute inset-0 bg-grid-white/[0.02]"
          style={{ y: yGrid }}
        />

        {/* Large moving gradient blobs */}
        <motion.div
          className="absolute w-[600px] h-[600px] rounded-full opacity-15 blur-[120px]"
          style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.3) 0%, transparent 70%)', top: '-10%', left: '20%', y: yBlob1 }}
          animate={{ x: [0, 80, -40, 0], scale: [1, 1.2, 0.9, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-[500px] h-[500px] rounded-full opacity-10 blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.3) 0%, transparent 70%)', bottom: '0%', right: '10%', y: yBlob2 }}
          animate={{ x: [0, -70, 50, 0], scale: [1, 0.85, 1.15, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* Floating glass cards - 3D Memory Nodes */}
      {floatingCards.map((card, i) => (
        <motion.div
          key={card.label}
          className="absolute hidden sm:flex items-center gap-2 px-4 py-3 rounded-full backdrop-blur-md bg-white/[0.02] border border-white/10 shadow-[0_0_20px_rgba(255,191,0,0.1)]"
          style={{ left: card.x, top: card.y, rotate: card.rotate, y: yCards }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            opacity: [0.4, 0.7, 0.4],
            y: [0, -10, 0],
            rotate: [card.rotate, card.rotate + 2, card.rotate],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: card.delay,
          }}
        >
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-amber-400" />
          </div>
          <span className="text-xs font-medium text-white/50">{card.label}</span>
        </motion.div>
      ))}

      {/* Main content */}
      <motion.div className="text-center max-w-3xl relative z-10" style={{ y: yHero }}>
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] backdrop-blur-xl border border-white/10 mb-8"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-xs font-medium text-white/50 tracking-wide uppercase">Powered by Sanpreet Singh</span>
        </motion.div>

        {/* Hero heading */}
        <motion.h1
          className="text-5xl sm:text-7xl font-extrabold tracking-tight mb-4 leading-[1.1]"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.7 }}
        >
          <span className="text-transparent bg-clip-text bg-gradient-to-br from-white to-neutral-500">Ask </span>
          <span className="text-transparent bg-clip-text bg-gradient-to-br from-white to-neutral-500">Anything.</span>
        </motion.h1>

        <motion.p
          className="text-base sm:text-lg text-white/50 mb-10 leading-relaxed max-w-xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6 }}
        >
          Experience next-gen AI — seamlessly blending code, creativity & intelligence in real time.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          className="flex items-center justify-center gap-3 mb-12"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 300 }}
        >
          <button
            onClick={() => {
              const textarea = document.querySelector('textarea');
              textarea?.focus();
            }}
            className="bg-white text-black font-semibold rounded-full px-6 py-3 shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all text-base flex items-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            Start Creating
          </button>
          <button
            onClick={() => onSendMessage('What can you do?')}
            className="rounded-full px-6 py-3 text-base font-semibold text-white bg-white/[0.06] backdrop-blur-xl border border-white/10 hover:bg-white/10 transition-all flex items-center gap-2"
          >
            View Capabilities
            <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>

        {/* Feature pills */}
        <motion.div
          className="flex flex-wrap justify-center gap-3 mb-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65 }}
          style={{ y: yFeatures }}
        >
          {features.map((f, i) => (
            <motion.div
              key={f.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 + i * 0.08 }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.02] backdrop-blur-xl border border-white/10 hover:bg-white/[0.04] transition-all"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <f.icon className="h-4 w-4 text-amber-400" />
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-white leading-none">{f.label}</p>
                <p className="text-[10px] text-white/40">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Daily Hustle Banner */}
        <FeatureErrorBoundary name="DailyHustle">
          <DailyHustleBanner className="w-full px-2 sm:px-0" />
        </FeatureErrorBoundary>

        {/* Video Studio Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          whileHover={{ scale: 1.01, y: -2 }}
          onClick={() => navigate('/video-studio')}
          className="w-full px-2 sm:px-0 cursor-pointer"
        >
          <div className="relative rounded-2xl bg-white/[0.02] backdrop-blur-xl border border-white/10 hover:bg-white/[0.04] transition-all p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.3)]">
                <Video className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Video Studio</h3>
                  <Badge className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[9px] px-2 py-0 animate-pulse">NEW</Badge>
                </div>
                <p className="text-xs text-white/40 mt-0.5">Create cinematic AI videos with Veo 3.1</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/30 flex-shrink-0" />
            </div>
          </div>
        </motion.div>

        {/* Chain Reaction Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.95 }}
          whileHover={{ scale: 1.01, y: -2 }}
          onClick={() => navigate('/chain-reaction')}
          className="w-full px-2 sm:px-0 cursor-pointer"
        >
          <div className="relative rounded-2xl bg-white/[0.02] backdrop-blur-xl border border-white/10 hover:bg-white/[0.04] transition-all p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-red-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(245,158,11,0.3)]">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Chain Reaction</h3>
                  <Badge className="bg-gradient-to-r from-amber-500 to-red-500 text-white text-[9px] px-2 py-0 animate-pulse">NEW</Badge>
                </div>
                <p className="text-xs text-white/40 mt-0.5">Concept → Image → Video in one click</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/30 flex-shrink-0" />
            </div>
          </div>
        </motion.div>

        {/* War Room Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          whileHover={{ scale: 1.01, y: -2 }}
          onClick={() => setWarRoomOpen(true)}
          className="w-full px-2 sm:px-0 cursor-pointer"
        >
          <div className="relative rounded-2xl bg-white/[0.02] backdrop-blur-xl border border-white/10 hover:bg-white/[0.04] transition-all p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(239,68,68,0.3)]">
                <Swords className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">War Room</h3>
                  <Badge className="bg-gradient-to-r from-red-500 to-orange-500 text-white text-[9px] px-2 py-0">AETERNA</Badge>
                </div>
                <p className="text-xs text-white/40 mt-0.5">Multiplayer AI strategy sessions</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/30 flex-shrink-0" />
            </div>
          </div>
        </motion.div>

        {/* Sonic Core Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.05 }}
          whileHover={{ scale: 1.01, y: -2 }}
          onClick={() => navigate('/sonic-core')}
          className="w-full px-2 sm:px-0 cursor-pointer"
        >
          <div className="relative rounded-2xl bg-white/[0.02] backdrop-blur-xl border border-white/10 hover:bg-white/[0.04] transition-all p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
                <Music className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Sonic Core</h3>
                  <Badge className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-[9px] px-2 py-0 animate-pulse">NEW</Badge>
                </div>
                <p className="text-xs text-white/40 mt-0.5">Studio-grade AI audio synthesis</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/30 flex-shrink-0" />
            </div>
          </div>
        </motion.div>

        {/* Suggested Prompts */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2 px-2 sm:px-0"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1 }}
        >
          {suggestedPrompts.map((prompt, index) => (
            <motion.div
              key={index}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <button
                className="w-full text-left flex items-center h-auto p-3.5 rounded-xl bg-white/[0.02] backdrop-blur-md border border-white/10 hover:bg-white/[0.04] transition-all duration-300"
                onClick={() => onSendMessage(prompt)}
              >
                <MessageCircle className="h-3.5 w-3.5 mr-2.5 flex-shrink-0 text-amber-400/60" />
                <span className="text-xs sm:text-sm text-white/40">{prompt}</span>
              </button>
            </motion.div>
          ))}
        </motion.div>

        <WarRoomLauncher open={warRoomOpen} onOpenChange={setWarRoomOpen} />
      </motion.div>
    </div>
  );
};