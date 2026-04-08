import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Crown, Zap, Upload, Loader2,
  CheckCircle2, Tag, Diamond, CreditCard, Star
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useVideoCredits } from "@/hooks/useVideoCredits";
import { useToast } from "@/hooks/use-toast";
import fampayQr599 from "@/assets/fampay-qr.png";
import fampayQr400 from "@/assets/fampay-qr-400.png";
import fampayQr1199 from "@/assets/fampay-qr-1199.png";
import fampayQr149 from "@/assets/fampay-qr-149.jpeg";
import fampayQr299 from "@/assets/fampay-qr-299.jpeg";

type SelectedTier = 'pro' | 'aeterna' | null;
type RefillOption = '2clips' | '5clips' | null;

const Upgrade: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plan } = useSubscription();
  const { extraCredits } = useVideoCredits();
  const { toast } = useToast();

  const [selectedTier, setSelectedTier] = useState<SelectedTier>(null);
  const [selectedRefill, setSelectedRefill] = useState<RefillOption>(null);
  const [transactionId, setTransactionId] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);

  const isAeterna = plan === 'aeterna';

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

  if (isAeterna) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center mx-auto shadow-[0_0_40px_rgba(139,92,246,0.4)]">
            <Diamond className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-bold">You're Aeterna! 💎</h1>
          <p className="text-muted-foreground">Maximum power. Clean videos. No limits.</p>
          <Button onClick={() => navigate("/")} className="rounded-full">Back to Chat</Button>
        </motion.div>
      </div>
    );
  }

  // Pro users skip to Aeterna upgrade + refill options (no "Already Subscribed" block)
  const isProNotAeterna = plan === 'pro';

  const showPaymentFlow = selectedTier || selectedRefill;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full blur-[150px] opacity-[0.07] dark:opacity-[0.12]" style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-15%', right: '-10%' }} />
        <div className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-[0.05] dark:opacity-[0.08]" style={{ background: 'radial-gradient(circle, hsl(270 80% 62%) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }} />
        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => {
            if (showPaymentFlow) { setSelectedTier(null); setSelectedRefill(null); setSubmitted(false); setTransactionId(''); }
            else navigate("/");
          }} className="rounded-xl h-9 w-9">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-lg font-bold bg-gradient-to-r from-amber-400 to-yellow-600 bg-clip-text text-transparent">
            {showPaymentFlow ? `Pay for ${payment.label}` : 'Upgrade SSGPT'}
          </h1>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8 relative z-10">
        {!showPaymentFlow ? (
          <>
            {/* Hero */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-medium text-amber-500">Unlock God-Level Access</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold">Choose Your Power</h2>
              <p className="text-muted-foreground max-w-lg mx-auto">
                Unleash unlimited power. No limits, no restrictions — pure AI greatness.
              </p>
            </motion.div>

            {/* Pro-to-Aeterna Upgrade Banner */}
            {isProNotAeterna && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="rounded-3xl border-2 border-violet-500/40 bg-gradient-to-b from-violet-500/10 via-fuchsia-500/5 to-transparent backdrop-blur-xl p-8 space-y-5 max-w-xl mx-auto text-center cursor-pointer hover:border-violet-500/60 transition-all shadow-[0_0_60px_rgba(139,92,246,0.15)]"
                onClick={() => setSelectedTier('aeterna')}
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center mx-auto shadow-[0_0_40px_rgba(139,92,246,0.4)]">
                  <Diamond className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-black bg-gradient-to-r from-violet-400 to-fuchsia-500 bg-clip-text text-transparent">
                  👑 Upgrade to Aeterna Elite
                </h2>
                <p className="text-sm text-muted-foreground">You're Pro — now go God-Level. Unlock ∞ daily videos, Prompt Genius, and Diamond status.</p>
                <ul className="text-sm space-y-2 text-left max-w-xs mx-auto">
                  {['∞ Daily Videos (20/day safety cap)', 'Prompt Genius Mode', 'Clean Videos (No Watermark)', 'Diamond Profile Border', 'Early access to all features'].map(f => (
                    <li key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-violet-500 flex-shrink-0" />{f}</li>
                  ))}
                </ul>
                <Button className="w-full rounded-full h-14 text-base bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white font-black shadow-[0_4px_30px_rgba(139,92,246,0.4)] animate-pulse">
                  <Diamond className="w-5 h-5 mr-2" /> Upgrade to Aeterna — ₹1199/mo
                </Button>
              </motion.div>
            )}

            {/* Tier Cards - only for free users */}
            {!isProNotAeterna && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
                {/* Pro Card */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                  className="rounded-3xl border border-amber-500/20 bg-gradient-to-b from-amber-500/5 to-transparent backdrop-blur-xl p-6 space-y-4 cursor-pointer hover:border-amber-500/40 transition-all"
                  onClick={() => setSelectedTier('pro')}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center">
                      <Crown className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">SSGPT Pro</h3>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-amber-500">₹599</span>
                        <span className="text-xs text-muted-foreground">/month</span>
                      </div>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {['500 messages/month', 'Unlimited images', '2 videos/day', 'Priority support'].map(f => (
                      <li key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-amber-500 flex-shrink-0" />{f}</li>
                    ))}
                  </ul>
                  <Button className="w-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-bold">
                    <Crown className="w-4 h-4 mr-2" /> Get Pro
                  </Button>
                </motion.div>

                {/* Aeterna Card */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                  className="rounded-3xl border-2 border-violet-500/30 bg-gradient-to-b from-violet-500/10 to-transparent backdrop-blur-xl p-6 space-y-4 cursor-pointer hover:border-violet-500/50 transition-all relative"
                  onClick={() => setSelectedTier('aeterna')}
                >
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white text-[10px] px-3">
                    <Star className="w-3 h-3 mr-1" /> ULTIMATE
                  </Badge>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.3)]">
                      <Diamond className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold bg-gradient-to-r from-violet-400 to-fuchsia-500 bg-clip-text text-transparent">SSGPT Aeterna</h3>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-violet-500">₹1199</span>
                        <span className="text-xs text-muted-foreground">/month</span>
                      </div>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {['Everything in Pro', '∞ videos/day (standard quality)', 'No watermark on videos', 'Diamond profile border', 'Early access to all features'].map(f => (
                      <li key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-violet-500 flex-shrink-0" />{f}</li>
                    ))}
                  </ul>
                  <Button className="w-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white font-bold shadow-[0_4px_20px_rgba(139,92,246,0.3)]">
                    <Diamond className="w-4 h-4 mr-2" /> Get Aeterna
                  </Button>
                </motion.div>
              </div>
            )}

            {/* Coupon */}
            {!couponApplied && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="max-w-md mx-auto">
                <div className="flex gap-2">
                  <input
                    type="text" value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <Button onClick={handleApplyCoupon} variant="outline" size="sm" className="rounded-xl h-auto px-4 gap-1.5">
                    <Tag className="w-3.5 h-3.5" /> Apply
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Refill Shop */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
              className="rounded-3xl border border-purple-500/20 bg-gradient-to-b from-purple-500/5 to-transparent backdrop-blur-xl p-6 space-y-4 max-w-3xl mx-auto"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center mx-auto">
                  <CreditCard className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold">Refill Shop</h3>
                <p className="text-sm text-muted-foreground">Need more video credits? Top up instantly.</p>
                {extraCredits > 0 && <Badge variant="outline" className="text-[10px]">Current extra credits: {extraCredits}</Badge>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedRefill('2clips')}
                  className="relative p-4 rounded-2xl border border-purple-500/20 bg-purple-500/5 hover:border-purple-500/40 transition-all text-center space-y-2"
                >
                  <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }} className="text-2xl font-black text-purple-500">₹149</motion.div>
                  <p className="text-sm font-bold">2 Video Clips</p>
                  <Badge className="bg-purple-500/20 text-purple-400 text-[9px]">POPULAR</Badge>
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedRefill('5clips')}
                  className="relative p-4 rounded-2xl border border-pink-500/20 bg-pink-500/5 hover:border-pink-500/40 transition-all text-center space-y-2"
                >
                  <motion.div animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity, delay: 0.5 }} className="text-2xl font-black text-pink-500">₹299</motion.div>
                  <p className="text-sm font-bold">5 Video Clips</p>
                  <Badge className="bg-pink-500/20 text-pink-400 text-[9px]">BEST VALUE</Badge>
                </motion.button>
              </div>
            </motion.div>
          </>
        ) : (
          /* Payment Flow */
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-border/40 bg-card/60 backdrop-blur-xl p-6 sm:p-8 max-w-lg mx-auto space-y-6"
          >
            <h3 className="text-lg font-bold text-center">Pay ₹{payment.amount} via UPI</h3>

            <div className="flex justify-center">
              <div className="rounded-2xl overflow-hidden border border-border/30 shadow-lg max-w-[280px]">
                <img src={payment.qr} alt={`₹${payment.amount} QR Code`} className="w-full" />
              </div>
            </div>

            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-1">Or pay directly to UPI ID:</p>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/30">
                <span className="font-mono font-bold text-foreground">sanpreetking@fam</span>
                <button onClick={() => { navigator.clipboard.writeText("sanpreetking@fam"); toast({ title: "Copied!" }); }}
                  className="text-xs text-primary hover:underline">Copy</button>
              </div>
            </div>

            <p className="text-[11px] text-center text-amber-500/80 italic">
              Note: Pay exactly ₹{payment.amount}. Incorrect amounts will not be approved.
            </p>

            {submitted ? (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <h4 className="text-lg font-bold">Payment Submitted!</h4>
                <p className="text-sm text-muted-foreground">
                  {selectedRefill ? "We'll verify and add your video credits shortly." : "We'll verify and activate your access shortly."}
                </p>
                <Button onClick={() => navigate("/")} className="rounded-full mt-4">Back to Chat</Button>
              </motion.div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Transaction ID (UTR) *</label>
                  <input type="text" inputMode="numeric" pattern="[0-9]*" value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter numbers only (e.g. 412345678901)"
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Payment Screenshot (optional)</label>
                  <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-border/50 bg-background cursor-pointer hover:bg-muted/30 transition-colors">
                    <Upload className="w-5 h-5 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{screenshotFile ? screenshotFile.name : "Upload screenshot"}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)} />
                  </label>
                </div>
                <Button onClick={handleSubmit} disabled={submitting || !transactionId.trim()}
                  className="w-full rounded-full h-12 text-base font-bold bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white shadow-[0_4px_20px_rgba(245,158,11,0.3)]">
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Crown className="w-5 h-5 mr-2" />}
                  Submit Payment Proof
                </Button>
              </>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default Upgrade;
