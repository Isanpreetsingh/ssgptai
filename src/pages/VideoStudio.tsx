import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, Video, Clapperboard, Sparkles, Film, Monitor, Smartphone,
  Loader2, Download, Clock, CreditCard, Upload, CheckCircle2, Camera, X, Crown, Zap, FolderOpen
} from 'lucide-react';
import { toast as sonnerToast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { useVideoCredits } from '@/hooks/useVideoCredits';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { ProBadge } from '@/components/chat/ProBadge';
import fampayQr149 from '@/assets/fampay-qr-149.jpeg';
import fampayQr299 from '@/assets/fampay-qr-299.jpeg';

const styles = [
  { id: 'cinematic', label: 'Cinematic', icon: Film, desc: 'Hollywood-grade visuals' },
  { id: 'anime', label: 'Anime', icon: Sparkles, desc: 'Japanese animation style' },
  { id: '3d-render', label: '3D Render', icon: Clapperboard, desc: 'Photorealistic 3D' },
];

const aspectRatios = [
  { id: '16:9', label: '16:9', icon: Monitor, desc: 'Landscape' },
  { id: '9:16', label: '9:16', icon: Smartphone, desc: 'Portrait' },
];

type RefillOption = '2clips' | '5clips' | null;

const VideoStudio: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plan } = useSubscription();
  const { dailyVideoCount, dailyVideoLimit, extraCredits, resetAt, refetch } = useVideoCredits();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [selectedRatio, setSelectedRatio] = useState('16:9');
  const [generating, setGenerating] = useState(false);
  const [videoData, setVideoData] = useState<string | null>(null);
  const [countdown, setCountdown] = useState('');
  const [referenceImage, setReferenceImage] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const [traceId, setTraceId] = useState<string | null>(null);

  // Refill state
  const [selectedRefill, setSelectedRefill] = useState<RefillOption>(null);
  const [topUpUtr, setTopUpUtr] = useState('');
  const [topUpScreenshot, setTopUpScreenshot] = useState<File | null>(null);
  const [submittingTopUp, setSubmittingTopUp] = useState(false);
  const [topUpSubmitted, setTopUpSubmitted] = useState(false);

  const isPaidUser = plan === 'pro' || plan === 'aeterna';
  const hasCredits = (isPaidUser && dailyVideoCount < dailyVideoLimit) || extraCredits > 0;

  // Handle reference image
  const handleReferenceImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReferenceImage(file);
      setReferencePreview(URL.createObjectURL(file));
    }
  };

  const clearReference = () => {
    setReferenceImage(null);
    if (referencePreview) URL.revokeObjectURL(referencePreview);
    setReferencePreview(null);
  };

  // Load style reference from Depot
  const loadFromDepot = () => {
    const stored = localStorage.getItem('style-transfer-ref');
    if (stored) {
      try {
        const ref = JSON.parse(stored);
        setReferencePreview(ref.url);
        setReferenceImage(null); // URL-based, not file-based
        sonnerToast.success('Style reference loaded from Depot');
      } catch {
        sonnerToast.error('No valid style reference found');
      }
    } else {
      sonnerToast.info('No style reference saved', {
        description: 'Go to My Depot and use "Use as Style Ref" on an image.',
      });
    }
  };

  // Countdown timer
  useEffect(() => {
    if (!resetAt || hasCredits) { setCountdown(''); return; }
    const interval = setInterval(() => {
      const resetTime = new Date(resetAt).getTime() + 24 * 60 * 60 * 1000;
      const diff = resetTime - Date.now();
      if (diff <= 0) { setCountdown(''); refetch(); clearInterval(interval); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [resetAt, hasCredits, refetch]);

  useEffect(() => {
    return () => {
      if (videoData?.startsWith('blob:')) URL.revokeObjectURL(videoData);
      if (referencePreview) URL.revokeObjectURL(referencePreview);
    };
  }, [videoData, referencePreview]);

  const handleGenerate = async () => {
    if (!user || !prompt.trim()) return;

    if (!hasCredits) {
      toast({
        title: '🎬 No Credits',
        description: "Whoa there, James Cameron. Even Hollywood has a budget. Wait until tomorrow or refill your credits.",
        variant: 'destructive',
      });
      return;
    }

    const trace = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `vid-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    setTraceId(trace);
    console.log('[VideoStudio] Generation started, trace:', trace);

    setGenerating(true);
    setVideoData(null);

    try {
      const styledPrompt = `${selectedStyle === 'anime' ? 'In anime art style, ' : selectedStyle === '3d-render' ? 'In photorealistic 3D render style, ' : 'In cinematic film style, '}${prompt}`;

      // Build request body
      const body: any = { prompt: styledPrompt, aspectRatio: selectedRatio, traceId: trace };

      // If reference image is attached, convert to base64
      if (referenceImage) {
        const buffer = await referenceImage.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
        body.referenceImage = `data:${referenceImage.type};base64,${base64}`;
      }

      const { data, error } = await supabase.functions.invoke('generate-video', { body });

      if (error) {
        // Try to extract the real message from the edge function response body
        let realMsg: string | null = null;
        let serverTrace: string | null = null;
        try {
          const ctx: any = (error as any).context;
          if (ctx?.json) {
            const j = await ctx.json();
            if (j?.error) realMsg = j.error;
            if (j?.traceId) serverTrace = j.traceId;
          } else if (ctx?.text) {
            const t = await ctx.text();
            try {
              const parsed = JSON.parse(t);
              realMsg = parsed?.error || null;
              serverTrace = parsed?.traceId || null;
            } catch { realMsg = t; }
          }
        } catch {}
        const finalTrace = serverTrace || trace;
        throw new Error(`${realMsg || 'The video engine is busy right now. Please try again in a moment.'}\n\nTrace ID: ${finalTrace}`);
      }

      let videoUrl: string | null = null;
      if (data instanceof Blob) {
        videoUrl = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
      } else if (data instanceof ArrayBuffer) {
        videoUrl = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
      } else if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
        throw new Error(data.error);
      } else {
        throw new Error('No video data returned from the generator.');
      }

      setVideoData(videoUrl);

      const { data: creditCheck, error: creditError } = await supabase.rpc('check_video_limit', { p_user_id: user.id });
      if (creditError) throw creditError;
      const check = creditCheck as any;
      if (!check.allowed) {
        toast({ title: '🎬 Credit Sync Needed', description: 'Your video is ready, but your credit balance could not be updated. Please refresh before generating again.', variant: 'destructive' });
        refetch();
        return;
      }

      // Save to My Depot
      if (videoUrl) {
        try {
          const resp = await fetch(videoUrl);
          const blob = await resp.blob();
          const path = `${user.id}/video-${Date.now()}.mp4`;
          const { error: uploadErr } = await supabase.storage.from('user-creations').upload(path, blob, { contentType: 'video/mp4' });
          if (!uploadErr) {
            const { data: urlData } = supabase.storage.from('user-creations').getPublicUrl(path);
            await supabase.from('user_creations').insert({
              user_id: user.id,
              type: 'video',
              url: urlData.publicUrl,
              prompt: prompt.trim(),
              metadata: { style: selectedStyle, aspectRatio: selectedRatio },
            });
          }
        } catch (saveErr) {
          console.error('Failed to save to depot:', saveErr);
        }
      }

      await supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: 50 });
      toast({ title: '🎬 Video Generated!', description: '+50 rank points earned!' });
      refetch();
    } catch (err) {
      console.error('Video generation error (trace:', trace, '):', err);
      const message = err instanceof Error ? err.message : 'Please try again.';
      const isBusy = /overloaded|capacity|busy|temporarily unavailable|try again/i.test(message);
      toast({
        title: isBusy ? '🎬 Aeterna Video Busy' : 'Video Needs a Retry',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleTopUpSubmit = async () => {
    if (!user || !topUpUtr.trim()) {
      toast({ title: 'Missing info', description: 'Please enter your Transaction ID (UTR)', variant: 'destructive' });
      return;
    }
    const amount = selectedRefill === '2clips' ? 149 : 299;
    const credits = selectedRefill === '2clips' ? 2 : 5;

    setSubmittingTopUp(true);
    try {
      let screenshotUrl: string | null = null;
      if (topUpScreenshot) {
        const ext = topUpScreenshot.name.split('.').pop();
        const path = `${user.id}/topup-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('payment-screenshots').upload(path, topUpScreenshot);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('payment-screenshots').getPublicUrl(path);
        screenshotUrl = urlData.publicUrl;
      }

      const { error } = await supabase.from('payment_submissions').insert({
        user_id: user.id,
        transaction_id: topUpUtr.trim(),
        screenshot_url: screenshotUrl,
        amount,
      });

      if (error) throw error;
      setTopUpSubmitted(true);
      toast({ title: '🎬 Top-Up Submitted!', description: `We'll verify and add ${credits} credits shortly.` });
    } catch (err) {
      console.error('Top-up submission error:', err);
      toast({ title: 'Submission failed', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setSubmittingTopUp(false);
    }
  };

  const refillQr = selectedRefill === '2clips' ? fampayQr149 : fampayQr299;
  const refillAmount = selectedRefill === '2clips' ? 149 : 299;
  const refillCredits = selectedRefill === '2clips' ? 2 : 5;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full bg-primary/5 blur-[150px] top-[-15%] right-[-10%]" />
        <div className="absolute w-[400px] h-[400px] rounded-full bg-purple-500/5 blur-[120px] bottom-[-10%] left-[-10%]" />
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/chat')} className="rounded-xl h-9 w-9">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center">
                <Video className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Video Studio</h1>
                  {isPaidUser && <ProBadge size="sm" />}
                </div>
                <p className="text-[10px] text-muted-foreground">Powered by Veo 3.1</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px] h-6 gap-1 border-purple-500/30">
              <Film className="w-3 h-3" />
              {plan === 'aeterna' ? '∞ daily' : isPaidUser ? `${Math.max(0, dailyVideoLimit - dailyVideoCount)} daily` : '0 daily'}
              {extraCredits > 0 && ` + ${extraCredits} extra`}
            </Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8 relative z-10">
        {/* Prompt + Reference Image */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-6 space-y-4">
            <label className="text-sm font-semibold flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-purple-500" />
              Describe your video
            </label>
            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A golden hour drone shot sweeping over a vast cyberpunk city with neon signs and flying cars..."
                rows={3}
                maxLength={2000}
                className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 resize-none"
              />
              {referencePreview && (
                <div className="absolute bottom-3 left-3 flex items-center gap-2">
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden border-2 border-purple-500/50">
                    <img src={referencePreview} alt="Reference" className="w-full h-full object-cover" />
                    <button onClick={clearReference} className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                  <span className="text-[10px] text-purple-400 font-medium">Reference attached</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1.5 border-purple-500/30 text-purple-500 hover:bg-purple-500/10"
                  onClick={() => fileInputRef.current?.click()}>
                  <Camera className="w-3.5 h-3.5" />
                  {referenceImage || referencePreview ? 'Change Reference' : 'Upload Reference'}
                </Button>
                <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1.5 border-amber-500/30 text-amber-500 hover:bg-amber-500/10"
                  onClick={loadFromDepot}>
                  <FolderOpen className="w-3.5 h-3.5" />
                  Depot
                </Button>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleReferenceImage} />
              <p className="text-[10px] text-muted-foreground">{prompt.length}/2000</p>
            </div>
          </div>
        </motion.div>

        {/* Style Gallery + Aspect Ratio */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">Style Gallery</h3>
            <div className="grid grid-cols-3 gap-2">
              {styles.map((s) => (
                <button key={s.id} onClick={() => setSelectedStyle(s.id)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all text-center ${
                    selectedStyle === s.id ? 'border-purple-500/50 bg-purple-500/10 shadow-[0_0_20px_rgba(168,85,247,0.15)]' : 'border-border/30 hover:border-border/60 bg-background/50'
                  }`}>
                  <s.icon className={`w-5 h-5 ${selectedStyle === s.id ? 'text-purple-500' : 'text-muted-foreground'}`} />
                  <span className="text-xs font-medium">{s.label}</span>
                  <span className="text-[10px] text-muted-foreground">{s.desc}</span>
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">Aspect Ratio</h3>
            <div className="grid grid-cols-2 gap-3">
              {aspectRatios.map((r) => (
                <button key={r.id} onClick={() => setSelectedRatio(r.id)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                    selectedRatio === r.id ? 'border-purple-500/50 bg-purple-500/10 shadow-[0_0_20px_rgba(168,85,247,0.15)]' : 'border-border/30 hover:border-border/60 bg-background/50'
                  }`}>
                  <r.icon className={`w-6 h-6 ${selectedRatio === r.id ? 'text-purple-500' : 'text-muted-foreground'}`} />
                  <span className="text-sm font-bold">{r.label}</span>
                  <span className="text-[10px] text-muted-foreground">{r.desc}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Countdown Timer */}
        {!hasCredits && countdown && isPaidUser && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-amber-500/20 bg-amber-500/5 backdrop-blur-xl p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-semibold text-amber-500">Next cinematic credit available in:</span>
            </div>
            <span className="text-3xl font-black font-mono text-amber-400">{countdown}</span>
          </motion.div>
        )}

        {/* Generate Button */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Button onClick={handleGenerate} disabled={generating || !prompt.trim()}
            className="w-full rounded-2xl h-14 text-base font-bold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-[0_4px_30px_rgba(168,85,247,0.3)] disabled:opacity-50">
            {generating ? (
              <span className="flex items-center gap-3"><Loader2 className="w-5 h-5 animate-spin" />Rendering your cinematic masterpiece...</span>
            ) : (
              <span className="flex items-center gap-2"><Video className="w-5 h-5" />Generate Video</span>
            )}
          </Button>
        </motion.div>

        {/* Cinematic Loading */}
        <AnimatePresence>
          {generating && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-2xl border border-purple-500/20 bg-card/80 backdrop-blur-xl p-8 text-center space-y-6">
              <div className="relative w-24 h-24 mx-auto">
                <motion.div className="absolute inset-0 rounded-full border-2 border-purple-500/30" animate={{ rotate: 360 }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }} />
                <motion.div className="absolute inset-2 rounded-full border-2 border-pink-500/40 border-t-transparent" animate={{ rotate: -360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} />
                <motion.div className="absolute inset-4 rounded-full border-2 border-purple-400/50 border-b-transparent" animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }} />
                <div className="absolute inset-0 flex items-center justify-center"><Film className="w-8 h-8 text-purple-500" /></div>
              </div>
              <div>
                <motion.p className="text-lg font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent" animate={{ opacity: [1, 0.5, 1] }} transition={{ duration: 2, repeat: Infinity }}>
                  Rendering your vision...
                </motion.p>
                <p className="text-xs text-muted-foreground mt-1">This may take up to 3 minutes. Don't close this page.</p>
                {traceId && (
                  <p className="text-[10px] font-mono text-muted-foreground/60 mt-2 select-all" title="Copy this ID if you need support">
                    Trace ID: {traceId}
                  </p>
                )}
              </div>
              <div className="flex justify-center gap-1">
                {[...Array(7)].map((_, i) => (
                  <motion.div key={i} className="w-3 h-5 rounded-sm bg-purple-500/30" animate={{ opacity: [0.2, 1, 0.2], scaleY: [0.8, 1.2, 0.8] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Video Result */}
        {videoData && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-purple-500/20 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="p-4 border-b border-border/30 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Your Generated Video</h3>
              <Button size="sm" variant="outline" className="rounded-lg h-8 text-xs gap-1"
                onClick={() => { const a = document.createElement('a'); a.href = videoData; a.download = `ssgpt-video-${Date.now()}.mp4`; a.click(); }}>
                <Download className="w-3 h-3" /> Download
              </Button>
            </div>
            <div className="p-4">
              <video src={videoData} controls autoPlay className="w-full rounded-xl max-h-[500px] bg-black" />
            </div>
          </motion.div>
        )}

        {/* Refill Shop - Show when no credits */}
        {!hasCredits && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {/* Savage message */}
            <div className="text-center py-2">
              <p className="text-sm text-muted-foreground italic">"Whoa there, James Cameron. Even Hollywood has a budget. Wait until tomorrow or refill your credits."</p>
            </div>

            {/* Pro users get dual options */}
            {plan === 'pro' && !selectedRefill && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option 1: Quick Refill */}
                <motion.div whileHover={{ scale: 1.01 }} className="rounded-2xl border border-purple-500/20 bg-gradient-to-b from-purple-500/5 to-transparent backdrop-blur-xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-purple-500" />
                    <h3 className="text-base font-bold">Quick Refill</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">Top up your credits instantly</p>
                  <div className="grid grid-cols-2 gap-2">
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => setSelectedRefill('2clips')}
                      className="p-3 rounded-xl border border-purple-500/20 bg-purple-500/5 hover:border-purple-500/40 transition-all text-center space-y-1">
                      <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="text-xl font-black text-purple-500">₹149</motion.div>
                      <p className="text-xs font-bold">2 Clips</p>
                    </motion.button>
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => setSelectedRefill('5clips')}
                      className="p-3 rounded-xl border border-pink-500/20 bg-pink-500/5 hover:border-pink-500/40 transition-all text-center space-y-1">
                      <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity, delay: 0.5 }} className="text-xl font-black text-pink-500">₹299</motion.div>
                      <p className="text-xs font-bold">5 Clips</p>
                      <Badge className="bg-pink-500/20 text-pink-400 text-[9px]">BEST VALUE</Badge>
                    </motion.button>
                  </div>
                </motion.div>

                {/* Option 2: Go God-Level */}
                <motion.div whileHover={{ scale: 1.01 }} className="rounded-2xl border border-amber-500/20 bg-gradient-to-b from-amber-500/5 to-transparent backdrop-blur-xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-500" />
                    <h3 className="text-base font-bold">Go God-Level</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">Upgrade to Aeterna for unlimited daily videos & Prompt Genius</p>
                  <div className="space-y-3">
                    <ul className="text-xs space-y-1.5 text-muted-foreground">
                      <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-amber-500" /> ∞ Daily Videos (20/day safety cap)</li>
                      <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-amber-500" /> Prompt Genius Mode</li>
                      <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-amber-500" /> Clean Videos (No Watermark)</li>
                      <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-amber-500" /> Diamond Profile Border</li>
                    </ul>
                    <Button onClick={() => navigate('/upgrade')} className="w-full rounded-xl h-11 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white font-bold">
                      <Crown className="w-4 h-4 mr-2" /> Upgrade to Aeterna — ₹1199/mo
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Non-pro or after selecting refill: standard refill flow */}
            {(plan !== 'pro' || selectedRefill) && (
              <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-b from-purple-500/5 to-transparent backdrop-blur-xl p-6 space-y-5">
                <div className="text-center space-y-2">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center mx-auto">
                    <CreditCard className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-lg font-bold">Refill Video Credits</h3>
                  <p className="text-sm text-muted-foreground">Choose your refill pack</p>
                </div>

                {!selectedRefill ? (
                  <div className="grid grid-cols-2 gap-3">
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setSelectedRefill('2clips')}
                      className="p-4 rounded-2xl border border-purple-500/20 bg-purple-500/5 hover:border-purple-500/40 transition-all text-center space-y-2">
                      <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="text-2xl font-black text-purple-500">₹149</motion.div>
                      <p className="text-sm font-bold">2 Video Clips</p>
                    </motion.button>
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setSelectedRefill('5clips')}
                      className="p-4 rounded-2xl border border-pink-500/20 bg-pink-500/5 hover:border-pink-500/40 transition-all text-center space-y-2">
                      <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity, delay: 0.5 }} className="text-2xl font-black text-pink-500">₹299</motion.div>
                      <p className="text-sm font-bold">5 Video Clips</p>
                      <Badge className="bg-pink-500/20 text-pink-400 text-[9px]">BEST VALUE</Badge>
                    </motion.button>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-center">
                      <div className="rounded-2xl overflow-hidden border border-border/30 shadow-lg max-w-[260px]">
                        <img src={refillQr} alt={`₹${refillAmount} QR Code`} className="w-full" />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-1">Pay ₹{refillAmount} for {refillCredits} clips • UPI ID:</p>
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/30">
                        <span className="font-mono font-bold text-foreground">sanpreetking@fam</span>
                        <button onClick={() => { navigator.clipboard.writeText('sanpreetking@fam'); toast({ title: 'Copied!' }); }} className="text-xs text-primary hover:underline">Copy</button>
                      </div>
                    </div>
                    <p className="text-[11px] text-center text-purple-500/80 italic">Note: Pay exactly ₹{refillAmount}. Incorrect amounts will not be approved.</p>

                    {topUpSubmitted ? (
                      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-4 space-y-2">
                        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                        <h4 className="text-sm font-bold">Top-Up Submitted!</h4>
                        <p className="text-xs text-muted-foreground">Credits will be added after verification.</p>
                      </motion.div>
                    ) : (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium">Transaction ID (UTR) *</label>
                          <input type="text" inputMode="numeric" pattern="[0-9]*" value={topUpUtr}
                            onChange={(e) => setTopUpUtr(e.target.value.replace(/\D/g, ''))}
                            placeholder="Enter numbers only"
                            className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 font-mono" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium">Screenshot (optional)</label>
                          <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-border/50 bg-background cursor-pointer hover:bg-muted/30 transition-colors">
                            <Upload className="w-5 h-5 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">{topUpScreenshot ? topUpScreenshot.name : 'Upload screenshot'}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => setTopUpScreenshot(e.target.files?.[0] || null)} />
                          </label>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" onClick={() => setSelectedRefill(null)} className="rounded-xl flex-shrink-0">Back</Button>
                          <Button onClick={handleTopUpSubmit} disabled={submittingTopUp || !topUpUtr.trim()}
                            className="flex-1 rounded-xl h-11 text-sm font-bold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white">
                            {submittingTopUp ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CreditCard className="w-4 h-4 mr-2" />}
                            Submit ₹{refillAmount} Top-Up
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default VideoStudio;
