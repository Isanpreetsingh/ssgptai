import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Sparkles, Clapperboard, Loader2, Video, Film, Monitor, Smartphone } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { useVideoCredits } from '@/hooks/useVideoCredits';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { ProBadge } from '@/components/chat/ProBadge';
import { cn } from '@/lib/utils';

const sseStatuses: Record<string, { color: string; text: string }> = {
  brainstorming: { color: 'from-blue-500 to-cyan-500', text: '🧠 Expanding your concept into a cinematic vision...' },
  brainstorming_done: { color: 'from-blue-500 to-cyan-500', text: '🧠 Concept expanded!' },
  painting: { color: 'from-purple-500 to-pink-500', text: '🎨 Generating the base visual asset...' },
  painting_done: { color: 'from-purple-500 to-pink-500', text: '🎨 Visual asset ready!' },
  animating: { color: 'from-amber-500 to-red-500', text: '🎬 Bringing your vision to life...' },
  complete: { color: 'from-emerald-500 to-green-500', text: '✨ Your cinematic vision is ready!' },
  error: { color: 'from-red-500 to-red-700', text: '❌ Pipeline error' },
};

const styles = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'anime', label: 'Anime' },
  { id: '3d-render', label: '3D Render' },
];

const aspectRatios = [
  { id: '16:9', label: '16:9', icon: Monitor },
  { id: '9:16', label: '9:16', icon: Smartphone },
];

const ChainReactionStudio: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plan } = useSubscription();
  const { refetch } = useVideoCredits();
  const { toast } = useToast();

  const [concept, setConcept] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [selectedRatio, setSelectedRatio] = useState('16:9');
  const [pipelineStatus, setPipelineStatus] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [expandedPrompt, setExpandedPrompt] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const lastRunRef = useRef<number>(0);

  const isPaidUser = plan === 'pro' || plan === 'aeterna';

  const handleRun = async () => {
    if (!concept.trim() || !user || running) return;

    // 5-second debounce
    const now = Date.now();
    if (now - lastRunRef.current < 5000) {
      toast({ title: 'Slow down', description: 'Wait before launching another pipeline.', variant: 'destructive' });
      return;
    }
    lastRunRef.current = now;

    if (!isPaidUser) {
      toast({ title: '🔒 Pro Required', description: 'Chain Reaction requires a Pro or Aeterna subscription.', variant: 'destructive' });
      return;
    }

    setRunning(true);
    setPipelineStatus('brainstorming');
    setStatusMessage('Starting pipeline...');
    setVideoUrl(null);
    setExpandedPrompt('');

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) throw new Error('No auth session');

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chain-reaction-pipeline`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ concept: concept.trim(), style: selectedStyle, aspectRatio: selectedRatio }),
      });

      if (!response.ok || !response.body) throw new Error('Pipeline failed to start');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIdx: number;
        while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          if (!line.startsWith('data: ')) continue;

          try {
            const data = JSON.parse(line.slice(6));
            if (data.status) setPipelineStatus(data.status);
            if (data.message) setStatusMessage(data.message);
            if (data.expandedPrompt) setExpandedPrompt(data.expandedPrompt);
            if (data.videoUrl) setVideoUrl(data.videoUrl);
            if (data.status === 'error') {
              toast({ title: 'Pipeline Error', description: data.message, variant: 'destructive' });
            }
          } catch {}
        }
      }

      refetch();
    } catch (err) {
      setPipelineStatus('error');
      setStatusMessage(err instanceof Error ? err.message : 'Pipeline failed');
      toast({ title: 'Pipeline Failed', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setRunning(false);
    }
  };

  const currentStatus = pipelineStatus ? sseStatuses[pipelineStatus] || sseStatuses.brainstorming : null;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full bg-primary/5 blur-[150px] top-[-15%] right-[-10%]" />
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="rounded-xl">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-red-600 flex items-center justify-center">
                <Sparkles className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold bg-gradient-to-r from-amber-400 to-red-500 bg-clip-text text-transparent">Chain Reaction</h1>
                <p className="text-[10px] text-muted-foreground">Concept → Image → Video</p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6 relative z-10">
        {/* Concept Input */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-6 space-y-4">
          <label className="text-sm font-semibold flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-amber-500" />
            Describe your concept (keep it simple)
          </label>
          <textarea
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="A robot discovering emotions for the first time in a neon city..."
            rows={2}
            maxLength={500}
            className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 resize-none"
          />
          <div className="flex items-center gap-2 flex-wrap">
            {styles.map(s => (
              <button key={s.id} onClick={() => setSelectedStyle(s.id)}
                className={cn('px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                  selectedStyle === s.id ? 'border-amber-500/50 bg-amber-500/10 text-amber-500' : 'border-border/30 text-muted-foreground'
                )}>{s.label}</button>
            ))}
            <div className="w-px h-5 bg-border/30 mx-1" />
            {aspectRatios.map(r => (
              <button key={r.id} onClick={() => setSelectedRatio(r.id)}
                className={cn('px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1',
                  selectedRatio === r.id ? 'border-amber-500/50 bg-amber-500/10 text-amber-500' : 'border-border/30 text-muted-foreground'
                )}>
                <r.icon className="w-3 h-3" />{r.label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Pipeline Status */}
        <AnimatePresence>
          {currentStatus && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={cn('rounded-2xl border p-5 backdrop-blur-xl overflow-hidden relative',
                pipelineStatus === 'error' ? 'border-red-500/30 bg-red-500/5' : 'border-amber-500/20 bg-card/60'
              )}
            >
              <motion.div
                className={cn('absolute inset-0 bg-gradient-to-r opacity-10', currentStatus.color)}
                animate={{ opacity: [0.05, 0.15, 0.05] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <div className="relative space-y-2">
                <p className="text-sm font-medium text-foreground">{currentStatus.text}</p>
                {statusMessage && statusMessage !== currentStatus.text && (
                  <p className="text-xs text-muted-foreground">{statusMessage}</p>
                )}
                {expandedPrompt && (
                  <p className="text-xs text-muted-foreground italic border-l-2 border-amber-500/30 pl-3 mt-2">"{expandedPrompt}"</p>
                )}
                {running && <div className="w-full h-1 rounded-full bg-muted overflow-hidden mt-2">
                  <motion.div
                    className={cn('h-full bg-gradient-to-r', currentStatus.color)}
                    animate={{ width: ['0%', '100%'] }}
                    transition={{ duration: 8, repeat: Infinity }}
                  />
                </div>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Launch Button */}
        <Button
          onClick={handleRun}
          disabled={!concept.trim() || running || !isPaidUser}
          className="w-full rounded-2xl h-14 text-base font-bold bg-gradient-to-r from-amber-500 to-red-600 text-white shadow-[0_4px_30px_rgba(245,158,11,0.3)] hover:shadow-[0_4px_40px_rgba(245,158,11,0.5)]"
        >
          {running ? (
            <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Pipeline Running...</>
          ) : (
            <><Sparkles className="w-5 h-5 mr-2" /> Launch Chain Reaction</>
          )}
        </Button>

        {/* Video Result */}
        {videoUrl && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-emerald-500/20 bg-card/60 backdrop-blur-xl overflow-hidden">
            <video src={videoUrl} controls className="w-full rounded-t-2xl" />
            <div className="p-4 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Chain Reaction Complete • +100 rank points</span>
              <a href={videoUrl} download className="text-xs text-emerald-500 font-medium hover:underline">Download</a>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default ChainReactionStudio;
