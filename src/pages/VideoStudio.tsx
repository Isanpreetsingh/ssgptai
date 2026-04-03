import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, Video, Clapperboard, Sparkles, Film, Monitor, Smartphone,
  Loader2, Download, Clock, CreditCard, Upload, CheckCircle2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { useVideoCredits } from '@/hooks/useVideoCredits';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { ProBadge } from '@/components/chat/ProBadge';
import fampayQr199 from '@/assets/fampay-qr-199.png';

const styles = [
  { id: 'cinematic', label: 'Cinematic', icon: Film, desc: 'Hollywood-grade visuals' },
  { id: 'anime', label: 'Anime', icon: Sparkles, desc: 'Japanese animation style' },
  { id: '3d-render', label: '3D Render', icon: Clapperboard, desc: 'Photorealistic 3D' },
];

const aspectRatios = [
  { id: '16:9', label: '16:9', icon: Monitor, desc: 'Landscape' },
  { id: '9:16', label: '9:16', icon: Smartphone, desc: 'Portrait' },
];

const VideoStudio: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isProUser } = useSubscription();
  const { dailyVideoCount, dailyVideoLimit, extraCredits, resetAt, plan, refetch } = useVideoCredits();
  const { toast } = useToast();

  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [selectedRatio, setSelectedRatio] = useState('16:9');
  const [generating, setGenerating] = useState(false);
  const [videoData, setVideoData] = useState<string | null>(null);
  const [countdown, setCountdown] = useState('');

  // Top-up state
  const [topUpUtr, setTopUpUtr] = useState('');
  const [topUpScreenshot, setTopUpScreenshot] = useState<File | null>(null);
  const [submittingTopUp, setSubmittingTopUp] = useState(false);
  const [topUpSubmitted, setTopUpSubmitted] = useState(false);

  const hasCredits = (isProUser && dailyVideoCount < dailyVideoLimit) || extraCredits > 0;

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
      if (videoData?.startsWith('blob:')) {
        URL.revokeObjectURL(videoData);
      }
    };
  }, [videoData]);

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

    setGenerating(true);
    setVideoData(null);

    try {
      // Check + consume credit server-side
      const { data: creditCheck, error: creditError } = await supabase.rpc('check_video_limit', { p_user_id: user.id });
      if (creditError) throw creditError;
      const check = creditCheck as any;
      if (!check.allowed) {
        toast({
          title: '🎬 No Credits Left',
          description: "Whoa there, James Cameron. Even Hollywood has a budget. Wait until tomorrow or refill your credits.",
          variant: 'destructive',
        });
        setGenerating(false);
        refetch();
        return;
      }

      const styledPrompt = `${selectedStyle === 'anime' ? 'In anime art style, ' : selectedStyle === '3d-render' ? 'In photorealistic 3D render style, ' : 'In cinematic film style, '}${prompt}`;

      const { data, error } = await supabase.functions.invoke('generate-video', {
        body: { prompt: styledPrompt, aspectRatio: selectedRatio },
      });

      if (error) throw error;

      if (data instanceof Blob) {
        const videoUrl = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
        setVideoData(videoUrl);
      } else if (data instanceof ArrayBuffer) {
        const videoUrl = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
        setVideoData(videoUrl);
      } else if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
        throw new Error(data.error);
      } else if (data && typeof data === 'object' && 'videoData' in data && typeof data.videoData === 'string') {
        setVideoData(data.videoData);
      } else {
        throw new Error('No video data returned from the generator.');
      }

      // Award rank points
      await supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: 50 });

      toast({ title: '🎬 Video Generated!', description: '+50 rank points earned!' });
      refetch();
    } catch (err) {
      console.error('Video generation error:', err);
      toast({ title: 'Generation Failed', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const handleTopUpSubmit = async () => {
    if (!user || !topUpUtr.trim()) {
      toast({ title: 'Missing info', description: 'Please enter your Transaction ID (UTR)', variant: 'destructive' });
      return;
    }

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
        amount: 199,
      });

      if (error) throw error;
      setTopUpSubmitted(true);
      toast({ title: '🎬 Top-Up Submitted!', description: "We'll verify and add 5 credits shortly." });
    } catch (err) {
      console.error('Top-up submission error:', err);
      toast({ title: 'Submission failed', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setSubmittingTopUp(false);
    }
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full bg-primary/5 blur-[150px] top-[-15%] right-[-10%]" />
        <div className="absolute w-[400px] h-[400px] rounded-full bg-purple-500/5 blur-[120px] bottom-[-10%] left-[-10%]" />
        {/* Grid overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      {/* Header */}
      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="rounded-xl h-9 w-9">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center">
                <Video className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">Video Studio</h1>
                  {isProUser && <ProBadge size="sm" />}
                </div>
                <p className="text-[10px] text-muted-foreground">Powered by Veo 3.1</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px] h-6 gap-1 border-purple-500/30">
              <Film className="w-3 h-3" />
              {isProUser ? `${Math.max(0, dailyVideoLimit - dailyVideoCount)} daily` : '0 daily'}
              {extraCredits > 0 && ` + ${extraCredits} extra`}
            </Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8 relative z-10">
        {/* Prompt */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-6 space-y-4">
            <label className="text-sm font-semibold flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-purple-500" />
              Describe your video
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A golden hour drone shot sweeping over a vast cyberpunk city with neon signs and flying cars..."
              rows={3}
              maxLength={2000}
              className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 resize-none"
            />
            <p className="text-[10px] text-muted-foreground text-right">{prompt.length}/2000</p>
          </div>
        </motion.div>

        {/* Style Gallery + Aspect Ratio */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">Style Gallery</h3>
            <div className="grid grid-cols-3 gap-2">
              {styles.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedStyle(s.id)}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all text-center ${
                    selectedStyle === s.id
                      ? 'border-purple-500/50 bg-purple-500/10 shadow-[0_0_20px_rgba(168,85,247,0.15)]'
                      : 'border-border/30 hover:border-border/60 bg-background/50'
                  }`}
                >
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
                <button
                  key={r.id}
                  onClick={() => setSelectedRatio(r.id)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                    selectedRatio === r.id
                      ? 'border-purple-500/50 bg-purple-500/10 shadow-[0_0_20px_rgba(168,85,247,0.15)]'
                      : 'border-border/30 hover:border-border/60 bg-background/50'
                  }`}
                >
                  <r.icon className={`w-6 h-6 ${selectedRatio === r.id ? 'text-purple-500' : 'text-muted-foreground'}`} />
                  <span className="text-sm font-bold">{r.label}</span>
                  <span className="text-[10px] text-muted-foreground">{r.desc}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Countdown Timer */}
        {!hasCredits && countdown && isProUser && (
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
          <Button
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
            className="w-full rounded-2xl h-14 text-base font-bold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-[0_4px_30px_rgba(168,85,247,0.3)] disabled:opacity-50"
          >
            {generating ? (
              <span className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin" />
                Rendering your cinematic masterpiece...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Video className="w-5 h-5" />
                Generate Video
              </span>
            )}
          </Button>
        </motion.div>

        {/* Cinematic Loading */}
        <AnimatePresence>
          {generating && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-2xl border border-purple-500/20 bg-card/80 backdrop-blur-xl p-8 text-center space-y-6"
            >
              <div className="relative w-24 h-24 mx-auto">
                <motion.div
                  className="absolute inset-0 rounded-full border-2 border-purple-500/30"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                />
                <motion.div
                  className="absolute inset-2 rounded-full border-2 border-pink-500/40 border-t-transparent"
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                />
                <motion.div
                  className="absolute inset-4 rounded-full border-2 border-purple-400/50 border-b-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Film className="w-8 h-8 text-purple-500" />
                </div>
              </div>
              <div>
                <motion.p
                  className="text-lg font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent"
                  animate={{ opacity: [1, 0.5, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  Rendering your vision...
                </motion.p>
                <p className="text-xs text-muted-foreground mt-1">This may take up to 3 minutes. Don't close this page.</p>
              </div>
              {/* Film strip animation */}
              <div className="flex justify-center gap-1">
                {[...Array(7)].map((_, i) => (
                  <motion.div
                    key={i}
                    className="w-3 h-5 rounded-sm bg-purple-500/30"
                    animate={{ opacity: [0.2, 1, 0.2], scaleY: [0.8, 1.2, 0.8] }}
                    transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }}
                  />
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
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg h-8 text-xs gap-1"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = videoData;
                  a.download = `ssgpt-video-${Date.now()}.mp4`;
                  a.click();
                }}
              >
                <Download className="w-3 h-3" />
                Download
              </Button>
            </div>
            <div className="p-4">
              <video
                src={videoData}
                controls
                autoPlay
                className="w-full rounded-xl max-h-[500px] bg-black"
              />
            </div>
          </motion.div>
        )}

        {/* Top-Up Refill Card - Show when no credits */}
        {!hasCredits && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-purple-500/20 bg-gradient-to-b from-purple-500/5 to-transparent backdrop-blur-xl p-6 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center mx-auto">
                <CreditCard className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-lg font-bold">Refill Video Credits</h3>
              <p className="text-sm text-muted-foreground">Get <span className="font-bold text-purple-500">5 extra video credits</span> for just ₹199</p>
            </div>

            <div className="flex justify-center">
              <div className="rounded-2xl overflow-hidden border border-border/30 shadow-lg max-w-[260px]">
                <img src={fampayQr199} alt="₹199 QR Code" className="w-full" />
              </div>
            </div>

            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-1">UPI ID:</p>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/30">
                <span className="font-mono font-bold text-foreground">sanpreetking@fam</span>
                <button
                  onClick={() => { navigator.clipboard.writeText('sanpreetking@fam'); toast({ title: 'Copied!' }); }}
                  className="text-xs text-primary hover:underline"
                >
                  Copy
                </button>
              </div>
            </div>

            <p className="text-[11px] text-center text-purple-500/80 italic">
              Note: Exact payments only. Incorrect amounts will not be approved.
            </p>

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
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={topUpUtr}
                    onChange={(e) => setTopUpUtr(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter numbers only"
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Screenshot (optional)</label>
                  <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-border/50 bg-background cursor-pointer hover:bg-muted/30 transition-colors">
                    <Upload className="w-5 h-5 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{topUpScreenshot ? topUpScreenshot.name : 'Upload screenshot'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setTopUpScreenshot(e.target.files?.[0] || null)} />
                  </label>
                </div>
                <Button
                  onClick={handleTopUpSubmit}
                  disabled={submittingTopUp || !topUpUtr.trim()}
                  className="w-full rounded-xl h-11 text-sm font-bold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                >
                  {submittingTopUp ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CreditCard className="w-4 h-4 mr-2" />}
                  Submit ₹199 Top-Up
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default VideoStudio;
