import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Crown, Upload, Loader2,
  CheckCircle2, Tag, Diamond, CreditCard, Star, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useVideoCredits } from "@/hooks/useVideoCredits";
import { useToast } from "@/hooks/use-toast";
import Hls from "hls.js";
import fampayQr599 from "@/assets/fampay-qr.png";
import fampayQr400 from "@/assets/fampay-qr-400.png";
import fampayQr1199 from "@/assets/fampay-qr-1199.png";
import fampayQr149 from "@/assets/fampay-qr-149.jpeg";
import fampayQr299 from "@/assets/fampay-qr-299.jpeg";

type SelectedTier = 'pro' | 'aeterna' | null;
type RefillOption = '2clips' | '5clips' | null;

const HLS_URL = "https://stream.mux.com/s8pMcOvMQXc4GD6AX4e1o01xFogFxipmuKltNfSYza0200.m3u8";

const SplitText: React.FC<{ text: string; delay?: number; className?: string; style?: React.CSSProperties }> = ({ text, delay = 0, className, style }) => {
  const words = text.split(' ');
  return (
    <span className={className} style={style}>
      {words.map((word, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, filter: 'blur(8px)', y: 10 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{ delay: delay + i * 0.08, duration: 0.5 }}
          className="inline-block mr-[0.3em]"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
};

const Upgrade: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plan } = useSubscription();
  const { extraCredits } = useVideoCredits();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [selectedTier, setSelectedTier] = useState<SelectedTier>(null);
  const [selectedRefill, setSelectedRefill] = useState<RefillOption>(null);
  const [transactionId, setTransactionId] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [showTiers, setShowTiers] = useState(false);

  const isAeterna = plan === 'aeterna';

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hls.loadSource(HLS_URL);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { video.play().catch(() => {}); });
      return () => hls.destroy();
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = HLS_URL;
      video.play().catch(() => {});
    }
  }, []);

  const handleApplyCoupon = () => {
    if (couponCode.trim().toUpperCase() === "FAMILY") {
      setCouponApplied(true);
      setSelectedTier('pro');
      toast({ title: "🎉 Coupon Applied!", description: "FAMILY discount: ₹599 → ₹400" });
    } else {
      toast({ title: "Invalid Coupon 😭", description: "That coupon code doesn't exist.", variant: "destructive" });
    }
  };

  const getPaymentDetails = () => {
    if (selectedRefill === '2clips') return { amount: 149, qr: fampayQr149, label: '2 Video Clips' };
    if (selectedRefill === '5clips') return { amount: 299, qr: fampayQr299, label: '5 Video Clips' };
    if (couponApplied) return { amount: 400, qr: fampayQr400, label: 'SSGPT Pro (Family)' };
    if (selectedTier === 'aeterna') return { amount: 1199, qr: fampayQr1199, label: 'SSGPT Aeterna' };
    return { amount: 599, qr: fampayQr599, label: 'SSGPT Pro' };
  };

  const payment = getPaymentDetails();

  const handleSubmit = async () => {
    if (!user || !transactionId.trim()) {
      toast({ title: "Missing info", description: "Please enter your Transaction ID (UTR)", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      let screenshotUrl: string | null = null;
      if (screenshotFile) {
        const ext = screenshotFile.name.split(".").pop();
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("payment-screenshots").upload(path, screenshotFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("payment-screenshots").getPublicUrl(path);
        screenshotUrl = urlData.publicUrl;
      }

      const { error } = await supabase.from("payment_submissions").insert({
        user_id: user.id,
        transaction_id: transactionId.trim(),
        screenshot_url: screenshotUrl,
        amount: payment.amount,
      });

      if (error) throw error;
      setSubmitted(true);
      const desc = selectedRefill ? "We'll verify and add your video credits shortly." : "We'll verify and activate your access shortly.";
      toast({ title: "🎉 Payment submitted!", description: desc });
    } catch (err) {
      console.error("Payment submission error:", err);
      toast({ title: "Submission failed", description: "Please try again or contact support.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const showPaymentFlow = selectedTier || selectedRefill;

  // ===== TIERS & PAYMENT UI =====
  if (showPaymentFlow || showTiers) {
    return (
      <div className="min-h-screen relative overflow-hidden" style={{ background: '#070612', fontFamily: "'General Sans', sans-serif" }}>
        <header className="border-b border-white/10 bg-black/40 backdrop-blur-2xl sticky top-0 z-50">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => {
              if (showPaymentFlow) { setSelectedTier(null); setSelectedRefill(null); setSubmitted(false); setTransactionId(''); }
              else { setShowTiers(false); }
            }} className="rounded-xl h-9 w-9 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-lg font-bold text-white">
              {showPaymentFlow ? `Pay for ${payment.label}` : 'Compare Tiers'}
            </h1>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 py-8 space-y-8 relative z-10">
          {showTiers && !showPaymentFlow && (
            <>
              {/* Obsidian Tier Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
                {/* Pro Card - Obsidian Slab */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                  className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 relative cursor-pointer hover:border-white/20 transition-all"
                  onClick={() => setSelectedTier('pro')}
                >
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center">
                      <Crown className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">SSGPT Pro</h3>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-amber-500">₹599</span>
                        <span className="text-xs text-white/40">/month</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs tracking-widest text-white/50 uppercase mb-4">CORE CAPABILITIES</p>
                  <ul className="space-y-2.5 text-sm text-white/70 mb-6">
                    {[
                      { name: '500 messages/month', live: true },
                      { name: 'Unlimited images', live: true },
                      { name: '2 videos/day', live: true },
                      { name: 'Priority support', live: true },
                    ].map(f => (
                      <li key={f.name} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
                        {f.name}
                      </li>
                    ))}
                  </ul>
                  <button className="w-full bg-white text-black font-semibold rounded-full px-6 py-3 shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all">
                    <Crown className="w-4 h-4 mr-2 inline" /> Get Pro
                  </button>
                </motion.div>

                {/* Aeterna Card - Obsidian with Conic Glow Border */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                  className="relative p-[1px] rounded-3xl overflow-hidden cursor-pointer"
                  onClick={() => setSelectedTier('aeterna')}
                >
                  {/* Rotating conic gradient border */}
                  <div className="absolute inset-0 bg-[conic-gradient(from_0deg,transparent_0_340deg,rgba(255,191,0,1)_360deg)] animate-[spin_4s_linear_infinite]" />
                  
                  {/* Inner card */}
                  <div className="relative z-10 bg-[#070612] rounded-3xl p-8">
                    <Badge className="absolute -top-0 left-1/2 -translate-x-1/2 translate-y-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-black text-[10px] px-3 font-bold">
                      <Star className="w-3 h-3 mr-1" /> ULTIMATE
                    </Badge>
                    <div className="flex items-center gap-3 mb-6 mt-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.3)]">
                        <Diamond className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">SSGPT Aeterna</h3>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black text-amber-500">₹1199</span>
                          <span className="text-xs text-white/40">/month</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-xs tracking-widest text-white/50 uppercase mb-4">CORE CAPABILITIES</p>
                    <ul className="space-y-2.5 text-sm text-white/70 mb-6">
                      {[
                        { name: 'Everything in Pro', live: true },
                        { name: 'Chain-Reaction Video', live: true },
                        { name: 'Multiplayer War Room', live: true },
                        { name: '∞ videos/day', live: true },
                        { name: 'Sonic Core Engine', live: false },
                        { name: 'God-Eye Scraper', live: false },
                      ].map(f => (
                        <li key={f.name} className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full animate-pulse ${f.live ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]'}`} />
                          {f.name}
                          {!f.live && <span className="ml-2 px-2 py-0.5 text-[10px] rounded-full bg-white/10 border border-white/20 text-white/70">INCOMING</span>}
                        </li>
                      ))}
                    </ul>
                    <button className="w-full bg-white text-black font-semibold rounded-full px-6 py-3 shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all">
                      <Diamond className="w-4 h-4 mr-2 inline" /> Get Aeterna
                    </button>
                  </div>
                </motion.div>
              </div>

              {/* Coupon */}
              {!couponApplied && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="max-w-md mx-auto">
                  <div className="flex gap-2">
                    <input
                      type="text" value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="flex-1 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 placeholder:text-white/30"
                    />
                    <button onClick={handleApplyCoupon} className="rounded-xl px-4 py-2.5 border border-white/20 text-white text-sm font-medium hover:bg-white/10 transition-colors flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5" /> Apply
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Refill Shop - Obsidian */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 max-w-3xl mx-auto space-y-4"
              >
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center mx-auto">
                    <CreditCard className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Refill Shop</h3>
                  <p className="text-sm text-white/40">Need more video credits? Top up instantly.</p>
                  {extraCredits > 0 && <Badge variant="outline" className="text-[10px] border-white/20 text-white/50">Current extra credits: {extraCredits}</Badge>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedRefill('2clips')}
                    className="relative p-4 rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-all text-center space-y-2"
                  >
                    <div className="text-2xl font-black text-purple-400">₹149</div>
                    <p className="text-sm font-bold text-white">2 Video Clips</p>
                    <Badge className="bg-purple-500/20 text-purple-300 text-[9px]">POPULAR</Badge>
                  </motion.button>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedRefill('5clips')}
                    className="relative p-4 rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-all text-center space-y-2"
                  >
                    <div className="text-2xl font-black text-pink-400">₹299</div>
                    <p className="text-sm font-bold text-white">5 Video Clips</p>
                    <Badge className="bg-pink-500/20 text-pink-300 text-[9px]">BEST VALUE</Badge>
                  </motion.button>
                </div>
              </motion.div>
            </>
          )}

          {/* UPI Payment Screen - Frosted */}
          {showPaymentFlow && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 sm:p-8 max-w-lg mx-auto space-y-6"
            >
              <h3 className="text-lg font-bold text-center text-white">Pay ₹{payment.amount} via UPI</h3>
              <div className="flex justify-center">
                <div className="bg-white/5 border border-white/10 p-6 rounded-2xl flex items-center justify-center">
                  <img src={payment.qr} alt={`₹${payment.amount} QR Code`} className="max-w-[260px] w-full rounded-lg" />
                </div>
              </div>
              <div className="text-center">
                <p className="text-sm text-white/40 mb-1">Or pay directly to UPI ID:</p>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10">
                  <span className="font-mono font-bold text-white">sanpreetking@fam</span>
                </div>
              </div>
              {!submitted ? (
                <div className="space-y-4">
                  <input
                    type="text" value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="Enter UTR / Transaction ID"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 placeholder:text-white/30"
                  />
                  <div className="flex items-center gap-3">
                    <label className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/[0.08] transition-colors">
                      <Upload className="w-4 h-4 text-white/40" />
                      <span className="text-sm text-white/40">{screenshotFile ? screenshotFile.name : 'Upload screenshot (optional)'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                  <button onClick={handleSubmit} disabled={submitting}
                    className="w-full bg-white text-black font-semibold rounded-full px-6 py-3 shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all disabled:opacity-50"
                  >
                    {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin inline" /> Submitting...</> : 'Submit Payment'}
                  </button>
                </div>
              ) : (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-3 py-4">
                  <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto" />
                  <h4 className="font-bold text-white">Payment Submitted! 🎉</h4>
                  <p className="text-sm text-white/50">We'll verify and activate your access within a few hours.</p>
                  <button onClick={() => navigate("/chat")} className="rounded-full px-6 py-2.5 border border-white/20 text-white text-sm font-medium hover:bg-white/10 transition-colors">Back to Chat</button>
                </motion.div>
              )}
            </motion.div>
          )}
        </main>
      </div>
    );
  }

  // ===== HERO UPGRADE PAGE =====
  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: '#070612', fontFamily: "'General Sans', sans-serif" }}>
      <video
        ref={videoRef}
        autoPlay loop muted playsInline
        className="absolute inset-0 h-full object-cover z-0"
        style={{ marginLeft: 200, transform: 'scale(1.2)', transformOrigin: 'left center', width: 'calc(100% - 200px)' }}
      />
      <div className="absolute bottom-0 left-0 right-0 h-40 z-10" style={{ background: 'linear-gradient(to top, #070612, transparent)' }} />
      <div className="absolute top-0 left-0 right-0 h-32 z-10" style={{ background: 'linear-gradient(to bottom, #070612 10%, transparent)' }} />
      <div className="absolute top-0 left-0 bottom-0 w-[60%] z-10" style={{ background: 'linear-gradient(to right, #070612 40%, transparent)' }} />

      <div className="relative z-20 min-h-screen flex items-center">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-16 w-full">
          <div className="max-w-xl flex flex-col gap-12">
            <motion.div
              initial={{ opacity: 0, filter: 'blur(10px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 backdrop-blur-sm w-fit"
              style={{ background: 'rgba(255,255,255,0.05)' }}
            >
              <Sparkles className="w-4 h-4 text-amber-400" style={{ filter: 'drop-shadow(0 0 4px rgba(245,158,11,0.6))' }} />
              <span className="text-white/70 text-[13px] font-medium">SSGPT Core V1 Active</span>
            </motion.div>

            <div className="space-y-1">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-white leading-[1.1]">
                <SplitText text="Unlock the Power of Aeterna" delay={0.2} />
              </h1>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-white leading-[1.1]">
                <SplitText text="for Your" delay={0.6} />
              </h1>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-white leading-[1.1]">
                <SplitText text="Reality." delay={0.9} style={{ fontFamily: "'Georgia', 'Times New Roman', serif", fontStyle: 'italic' }} />
              </h1>
            </div>

            <motion.p
              initial={{ opacity: 0, filter: 'blur(8px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className="text-white/80 max-w-xl leading-relaxed" style={{ fontSize: 15 }}
            >
              Our cutting-edge logic engine automates code, analyzes data, and accelerates video generation so you can build at the speed of thought.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8, duration: 0.5 }}
              className="flex flex-wrap gap-4"
            >
              <button
                onClick={() => {
                  if (isAeterna) {
                    toast({ title: "You're already Aeterna! 💎", description: "Maximum power unlocked." });
                  } else {
                    setSelectedTier('aeterna');
                  }
                }}
                className="bg-white text-black font-semibold rounded-full px-8 py-3.5 text-base shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all"
              >
                Upgrade to Aeterna
              </button>
              <button
                onClick={() => setShowTiers(true)}
                className="rounded-full px-8 py-3.5 text-base text-white font-medium backdrop-blur-sm transition-all hover:bg-white/30"
                style={{ background: 'rgba(255,255,255,0.2)', border: '0.6px solid rgba(255,255,255,0.2)' }}
              >
                Compare Tiers
              </button>
            </motion.div>
          </div>
        </div>
      </div>

      <button
        onClick={() => navigate(-1)}
        className="fixed top-6 left-6 z-50 rounded-full p-2.5 bg-white/10 backdrop-blur-sm border border-white/10 text-white hover:bg-white/20 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
    </div>
  );
};

export default Upgrade;