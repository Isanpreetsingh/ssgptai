import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Sparkles, ArrowRight, Zap, Brain, Code2, Image, Video, Swords } from 'lucide-react';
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

  // Smooth spring config for buttery parallax
  const springConfig = { stiffness: 50, damping: 30, mass: 1 };
  const smoothProgress = useSpring(scrollYProgress, springConfig);

  // Parallax transforms at different speeds with heavy dampening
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
    <div ref={scrollRef} className="flex-1 flex flex-col items-center justify-start p-4 sm:p-8 overflow-y-auto relative bg-background">
      {/* Animated gradient mesh background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Large moving gradient blobs - fastest parallax */}
        <motion.div
          className="absolute w-[600px] h-[600px] rounded-full opacity-20 dark:opacity-15 blur-[120px]"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-10%', left: '20%', y: yBlob1 }}
          animate={{ x: [0, 80, -40, 0], scale: [1, 1.2, 0.9, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-[500px] h-[500px] rounded-full opacity-15 dark:opacity-10 blur-[100px]"
          style={{ background: 'radial-gradient(circle, hsl(var(--accent)) 0%, transparent 70%)', bottom: '0%', right: '10%', y: yBlob2 }}
          animate={{ x: [0, -70, 50, 0], scale: [1, 0.85, 1.15, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-[400px] h-[400px] rounded-full opacity-10 dark:opacity-8 blur-[80px]"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '40%', left: '60%', y: yBlob1 }}
          animate={{ x: [0, 40, -60, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Grid overlay - medium parallax */}
        <motion.div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
          style={{
            backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
            y: yGrid,
          }}
        />
      </div>

      {/* Floating glass cards in background */}
      {floatingCards.map((card, i) => (
        <motion.div
          key={card.label}
          className="absolute hidden sm:flex items-center gap-2 px-4 py-3 rounded-2xl bg-card/30 dark:bg-card/20 backdrop-blur-xl border border-border/20 shadow-lg"
          style={{ left: card.x, top: card.y, rotate: card.rotate, y: yCards }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            opacity: [0.4, 0.7, 0.4],
            y: [0, -15, 0],
            rotate: [card.rotate, card.rotate + 2, card.rotate],
          }}
          transition={{
            duration: 6 + i,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: card.delay,
          }}
        >
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
        </motion.div>
      ))}

      {/* Main content */}
      <motion.div className="text-center max-w-3xl relative z-10" style={{ y: yHero }}>
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card/40 dark:bg-card/30 backdrop-blur-xl border border-border/30 mb-8"
        >
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-medium text-muted-foreground tracking-wide uppercase">Powered by Sanpreet Singh</span>
        </motion.div>

        {/* Hero heading */}
        <motion.h1
          className="text-5xl sm:text-7xl font-extrabold tracking-tight mb-4 leading-[1.1]"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.7 }}
        >
          <span className="text-foreground">Ask </span>
          <span className="bg-gradient-primary bg-clip-text text-transparent">Anything.</span>
        </motion.h1>

        <motion.p
          className="text-base sm:text-lg text-muted-foreground mb-10 leading-relaxed max-w-xl mx-auto"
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
          <Button
            variant="ai"
            size="lg"
            onClick={() => {
              const textarea = document.querySelector('textarea');
              textarea?.focus();
            }}
            className="rounded-full px-8 py-6 text-base font-semibold gap-3 shadow-glow"
          >
            <Sparkles className="h-4 w-4" />
            Start Creating
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => onSendMessage('What can you do?')}
            className="rounded-full px-8 py-6 text-base font-semibold gap-2 border-border/40 bg-card/30 backdrop-blur-xl hover:bg-card/50"
          >
            View Capabilities
            <ArrowRight className="h-4 w-4" />
          </Button>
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
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-card/30 dark:bg-card/20 backdrop-blur-xl border border-border/20 shadow-sm"
            >
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                <f.icon className="h-4 w-4 text-primary" />
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-foreground leading-none">{f.label}</p>
                <p className="text-[10px] text-muted-foreground">{f.desc}</p>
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
          <div className="relative rounded-2xl border border-purple-500/20 bg-gradient-to-r from-purple-500/10 via-pink-500/5 to-purple-500/10 backdrop-blur-xl p-5 overflow-hidden">
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-pink-500/5"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.3)]">
                <Video className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">Video Studio</h3>
                  <Badge className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[9px] px-2 py-0 animate-pulse">NEW</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">Create cinematic AI videos with Veo 3.1</p>
              </div>
              <ArrowRight className="w-5 h-5 text-purple-400 flex-shrink-0" />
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
          <div className="relative rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-500/10 via-red-500/5 to-amber-500/10 backdrop-blur-xl p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-red-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(245,158,11,0.3)]">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">Chain Reaction</h3>
                  <Badge className="bg-gradient-to-r from-amber-500 to-red-500 text-white text-[9px] px-2 py-0 animate-pulse">NEW</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">Concept → Image → Video in one click</p>
              </div>
              <ArrowRight className="w-5 h-5 text-amber-400 flex-shrink-0" />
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
          <div className="relative rounded-2xl border border-red-500/20 bg-gradient-to-r from-red-500/10 via-orange-500/5 to-red-500/10 backdrop-blur-xl p-5 overflow-hidden">
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(239,68,68,0.3)]">
                <Swords className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">War Room</h3>
                  <Badge className="bg-gradient-to-r from-red-500 to-orange-500 text-white text-[9px] px-2 py-0">AETERNA</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">Multiplayer AI strategy sessions</p>
              </div>
              <ArrowRight className="w-5 h-5 text-red-400 flex-shrink-0" />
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
              <Button
                variant="ghost"
                className="w-full text-left justify-start h-auto p-3.5 text-wrap rounded-xl bg-card/20 dark:bg-card/15 backdrop-blur-md border border-border/15 hover:bg-card/40 hover:border-primary/20 transition-all duration-300"
                onClick={() => onSendMessage(prompt)}
              >
                <MessageCircle className="h-3.5 w-3.5 mr-2.5 flex-shrink-0 text-primary/60" />
                <span className="text-xs sm:text-sm text-muted-foreground">{prompt}</span>
              </Button>
            </motion.div>
          ))}
        </motion.div>

        <WarRoomLauncher open={warRoomOpen} onOpenChange={setWarRoomOpen} />
      </motion.div>
    </div>
  );
};
