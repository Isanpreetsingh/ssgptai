import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Crown,
  Zap,
  Image,
  Headphones,
  Video,
  Upload,
  Loader2,
  CheckCircle2,
  Sparkles,
  Tag,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useToast } from "@/hooks/use-toast";
import fampayQr599 from "@/assets/fampay-qr.png";
import fampayQr400 from "@/assets/fampay-qr-400.png";

const Upgrade: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isProUser } = useSubscription();
  const { toast } = useToast();
  const [transactionId, setTransactionId] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);

  const isFamilyCoupon = couponApplied && couponCode.trim().toUpperCase() === "FAMILY";
  const price = isFamilyCoupon ? 400 : 599;
  const qrImage = isFamilyCoupon ? fampayQr400 : fampayQr599;

  const handleApplyCoupon = () => {
    if (couponCode.trim().toUpperCase() === "FAMILY") {
      setCouponApplied(true);
      toast({ title: "🎉 Coupon Applied!", description: "FAMILY discount: ₹599 → ₹400" });
    } else {
      toast({ title: "Invalid Coupon 😭", description: "That coupon code doesn't exist.", variant: "destructive" });
    }
  };

  const handleUtrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, "");
    setTransactionId(val);
  };

  const features = [
    { icon: Image, label: "Unlimited Image Generations", desc: "No daily limits — create as much as you want" },
    { icon: Sparkles, label: "God-Level Savage Personality", desc: "Unlock the full unfiltered SSGPT experience" },
    { icon: Headphones, label: "Priority Support", desc: "Get help faster with dedicated support" },
    { icon: Video, label: "Future Video Early Access", desc: "Be the first to try upcoming video features" },
  ];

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
        amount: price,
      });

      if (error) throw error;

      setSubmitted(true);
      toast({ title: "🎉 Payment submitted!", description: "We'll verify and activate your Pro access shortly." });
    } catch (err) {
      console.error("Payment submission error:", err);
      toast({
        title: "Submission failed",
        description: "Please try again or contact support.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (isProUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center space-y-4"
        >
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center mx-auto shadow-[0_0_40px_rgba(245,158,11,0.4)]">
            <Crown className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-bold">You're already Pro! 👑</h1>
          <p className="text-muted-foreground">Enjoy unlimited access to all SSGPT features.</p>
          <Button onClick={() => navigate("/")} className="rounded-full">
            Back to Chat
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[500px] h-[500px] rounded-full bg-amber-500/5 blur-[120px] top-[-10%] right-[-10%]" />
        <div className="absolute w-[400px] h-[400px] rounded-full bg-primary/5 blur-[100px] bottom-[-10%] left-[-10%]" />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="rounded-xl h-9 w-9">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center">
              <Crown className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-amber-400 to-yellow-600 bg-clip-text text-transparent">
              SSGPT Pro
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8 relative z-10">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20">
            <Zap className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-medium text-amber-500">Unlock God-Level Access</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold">
            Upgrade to{" "}
            <span className="bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 bg-clip-text text-transparent">
              SSGPT Pro
            </span>
          </h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Unleash unlimited power. No limits, no restrictions — pure AI greatness.
          </p>
        </motion.div>

        {/* Price Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-3xl border border-amber-500/20 bg-gradient-to-b from-amber-500/5 to-transparent backdrop-blur-xl p-6 sm:p-8 max-w-lg mx-auto"
        >
          <div className="text-center mb-6">
            <div className="flex items-baseline justify-center gap-1">
              {isFamilyCoupon && <span className="text-2xl text-muted-foreground line-through mr-2">₹599</span>}
              <span className="text-5xl font-black bg-gradient-to-r from-amber-400 to-yellow-600 bg-clip-text text-transparent">
                ₹{price}
              </span>
              <span className="text-muted-foreground">/month</span>
            </div>
            {isFamilyCoupon && (
              <p className="text-xs text-emerald-500 font-semibold mt-1">🎉 FAMILY discount applied!</p>
            )}
          </div>

          <div className="space-y-3 mb-6">
            {features.map((f, i) => (
              <motion.div
                key={f.label}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
                className="flex items-center gap-3 p-3 rounded-xl bg-background/50"
              >
                <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                  <f.icon className="w-4.5 h-4.5 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{f.label}</p>
                  <p className="text-[11px] text-muted-foreground">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Coupon */}
          {!couponApplied && (
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Enter coupon code"
                className="flex-1 px-4 py-2.5 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <Button
                onClick={handleApplyCoupon}
                variant="outline"
                size="sm"
                className="rounded-xl h-auto px-4 gap-1.5"
              >
                <Tag className="w-3.5 h-3.5" />
                Apply
              </Button>
            </div>
          )}
        </motion.div>

        {/* Payment Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-3xl border border-border/40 bg-card/60 backdrop-blur-xl p-6 sm:p-8 max-w-lg mx-auto space-y-6"
        >
          <h3 className="text-lg font-bold text-center">Pay via UPI</h3>

          <div className="flex justify-center">
            <div className="rounded-2xl overflow-hidden border border-border/30 shadow-lg max-w-[280px]">
              <img src={qrImage} alt="UPI QR Code" className="w-full" />
            </div>
          </div>

          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-1">Or pay directly to UPI ID:</p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-muted/50 border border-border/30">
              <span className="font-mono font-bold text-foreground">sanpreetking@fam</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText("sanpreetking@fam");
                  toast({ title: "Copied!", description: "UPI ID copied to clipboard" });
                }}
                className="text-xs text-primary hover:underline"
              >
                Copy
              </button>
            </div>
          </div>

          {/* Price warning */}
          <p className="text-[11px] text-center text-amber-500/80 italic px-4">
            Note: Payments of more or less than ₹{price} will not be approved. Accuracy is mandatory for God-Level
            access.
          </p>

          {submitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-6 space-y-3"
            >
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h4 className="text-lg font-bold">Payment Submitted!</h4>
              <p className="text-sm text-muted-foreground">
                We'll verify your payment and activate Pro within a few hours.
              </p>
              <Button onClick={() => navigate("/")} className="rounded-full mt-4">
                Back to Chat
              </Button>
            </motion.div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">Transaction ID (UTR) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={transactionId}
                  onChange={handleUtrChange}
                  placeholder="Enter numbers only (e.g. 412345678901)"
                  className="w-full px-4 py-3 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Payment Screenshot (optional)</label>
                <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-border/50 bg-background cursor-pointer hover:bg-muted/30 transition-colors">
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {screenshotFile ? screenshotFile.name : "Upload screenshot"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <Button
                onClick={handleSubmit}
                disabled={submitting || !transactionId.trim()}
                className="w-full rounded-full h-12 text-base font-bold bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white shadow-[0_4px_20px_rgba(245,158,11,0.3)]"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Crown className="w-5 h-5 mr-2" />}
                Submit Payment Proof
              </Button>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
};

export default Upgrade;
