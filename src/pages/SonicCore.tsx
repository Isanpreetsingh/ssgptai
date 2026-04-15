import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Play, Pause, Lock, Music, Headphones, Waves } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import logoImg from "@/assets/logo.png";

const GENRES = ["Ambient", "Lo-Fi", "Cinematic", "Synthwave", "Orchestral", "Hip-Hop", "Electronic"];
const MOODS = ["Chill", "Intense", "Euphoric", "Dark", "Dreamy", "Focused", "Melancholic"];

interface DemoTrack {
  id: string;
  title: string;
  genre: string;
  duration: string;
}

const DEMO_TRACKS: DemoTrack[] = [
  { id: "1", title: "Neon Drift", genre: "Synthwave", duration: "2:34" },
  { id: "2", title: "Midnight Protocol", genre: "Lo-Fi", duration: "3:12" },
  { id: "3", title: "Quantum Field", genre: "Ambient", duration: "4:01" },
  { id: "4", title: "Iron Cascade", genre: "Cinematic", duration: "2:48" },
  { id: "5", title: "Solar Flare", genre: "Electronic", duration: "3:22" },
  { id: "6", title: "Deep Horizon", genre: "Orchestral", duration: "5:10" },
];

const WaveformVisualizer: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => {
  const bars = 24;
  return (
    <div className="flex items-center gap-[2px] h-8">
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="w-[3px] rounded-full bg-gradient-to-t from-amber-500 to-purple-500"
          animate={isPlaying ? {
            height: [4, Math.random() * 28 + 4, 4],
          } : { height: 4 }}
          transition={{
            duration: 0.4 + Math.random() * 0.3,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.03,
          }}
        />
      ))}
    </div>
  );
};

const SonicCore: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [selectedGenre, setSelectedGenre] = useState("Ambient");
  const [selectedMood, setSelectedMood] = useState("Chill");
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleTogglePlay = (trackId: string) => {
    setPlayingTrack(prev => prev === trackId ? null : trackId);
  };

  const handleWaitlistSubmit = async () => {
    if (!user) {
      toast.error("Please log in to join the waitlist.");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Please describe your desired audio.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke("sonic-waitlist", {
        body: { prompt: prompt.trim(), genre: selectedGenre, mood: selectedMood },
      });
      if (error) throw error;
      toast.success("Access logged. Aeterna Core is evaluating your Lyria 3 clearance.");
      setPrompt("");
    } catch (err) {
      console.error(err);
      toast.error("Failed to submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "#070612", fontFamily: "'General Sans', sans-serif" }}>
      {/* Ambient lighting */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-purple-900/10 via-[#070612]/80 to-[#070612]" />
        <div className="absolute inset-0 bg-grid-white/[0.02]" />
      </div>

      {/* Header */}
      <header className="border-b border-white/10 bg-black/40 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-xl h-9 w-9 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <img src={logoImg} alt="SSGPT" className="h-7 w-auto object-contain animate-[spin_12s_linear_infinite]" />
            <div>
              <h1 className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-br from-white to-neutral-500">Aeterna Sonic Core</h1>
              <p className="text-[11px] text-white/40">High-fidelity, studio-grade audio synthesis powered by Aeterna.</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-10 relative z-10">
        {/* Audio Vault */}
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.3)]">
              <Headphones className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Aeterna Original Tracks</h2>
              <p className="text-xs text-white/40">Pre-generated studio samples</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DEMO_TRACKS.map((track) => (
              <motion.div
                key={track.id}
                whileHover={{ scale: 1.01 }}
                className="bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">{track.title}</h3>
                    <p className="text-[11px] text-white/40">{track.genre} · {track.duration}</p>
                  </div>
                  <button
                    onClick={() => handleTogglePlay(track.id)}
                    className="w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center hover:bg-white/20 transition-all"
                  >
                    {playingTrack === track.id ? (
                      <Pause className="w-4 h-4 text-white" />
                    ) : (
                      <Play className="w-4 h-4 text-white ml-0.5" />
                    )}
                  </button>
                </div>
                <WaveformVisualizer isPlaying={playingTrack === track.id} />
                <button className="w-full bg-white text-black font-semibold rounded-full px-4 py-2 text-xs shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all">
                  Use in Chain-Reaction
                </button>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Custom Generator - Waitlist */}
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.3)]">
              <Waves className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Custom Synthesis</h2>
              <p className="text-xs text-white/40">Describe your vision, let Aeterna compose</p>
            </div>
          </div>

          <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A cinematic orchestral piece with rising tension, brass instruments, and a heroic climax..."
                rows={3}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 placeholder:text-white/30 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Genre</label>
                <div className="flex flex-wrap gap-2">
                  {GENRES.map((g) => (
                    <button
                      key={g}
                      onClick={() => setSelectedGenre(g)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        selectedGenre === g
                          ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                          : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Mood</label>
                <div className="flex flex-wrap gap-2">
                  {MOODS.map((m) => (
                    <button
                      key={m}
                      onClick={() => setSelectedMood(m)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        selectedMood === m
                          ? "bg-purple-500/20 border-purple-500/50 text-purple-300"
                          : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleWaitlistSubmit}
              disabled={submitting}
              className="w-full bg-white text-black font-semibold rounded-full px-6 py-3 shadow-[inset_0px_1px_0px_0px_rgba(255,255,255,0.8)] hover:bg-gray-100 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {submitting ? "Submitting..." : "Unlock Custom Generation (Elite Waitlist)"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default SonicCore;
