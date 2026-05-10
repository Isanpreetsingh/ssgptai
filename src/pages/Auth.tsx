import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { authSchema } from "@/lib/validation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const pageStyle: React.CSSProperties = {
  fontFamily: "'Sora', 'General Sans', sans-serif",
  color: "#ffffff",
};

const styleBlock = `
@keyframes ssgpt-materialize {
  0% { opacity: 0; transform: scale(0.96) translateY(12px); filter: blur(8px); }
  100% { opacity: 1; transform: scale(1) translateY(0); filter: blur(0); }
}
.ssgpt-materialize {
  opacity: 0;
  animation: ssgpt-materialize 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes ssgpt-mesh-drift {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  33%      { transform: translate3d(4%, -3%, 0) scale(1.08); }
  66%      { transform: translate3d(-3%, 4%, 0) scale(1.05); }
}
.ssgpt-mesh-layer {
  position: absolute; inset: -20%;
  filter: blur(80px);
  will-change: transform;
}
.ssgpt-mesh-a { animation: ssgpt-mesh-drift 22s ease-in-out infinite; }
.ssgpt-mesh-b { animation: ssgpt-mesh-drift 28s ease-in-out infinite reverse; }
.ssgpt-mesh-c { animation: ssgpt-mesh-drift 34s ease-in-out infinite; animation-delay: -8s; }

.ssgpt-input {
  background: rgba(255,255,255,0.06) !important;
  border: 1px solid rgba(255,255,255,0.18) !important;
  color: #fff !important;
  transition: border-color .25s ease, box-shadow .25s ease, background .25s ease;
}
.ssgpt-input::placeholder { color: rgba(255,255,255,0.55); letter-spacing: 0.12em; }
.ssgpt-input:focus-visible {
  outline: none !important;
  border-color: rgba(186, 148, 255, 0.7) !important;
  box-shadow: 0 0 0 3px rgba(168, 130, 255, 0.25), 0 0 24px rgba(168, 130, 255, 0.35) !important;
  background: rgba(255,255,255,0.09) !important;
}

.ssgpt-cta {
  background: linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06));
  border: 1px solid rgba(255,255,255,0.25);
  box-shadow:
    inset 0 0 24px rgba(170, 130, 255, 0.55),
    inset 0 0 60px rgba(90, 130, 255, 0.35),
    0 0 28px rgba(160, 120, 255, 0.45),
    0 0 60px rgba(120, 90, 255, 0.25);
  transition: transform .2s ease, box-shadow .3s ease, filter .2s ease;
}
.ssgpt-cta:hover {
  filter: brightness(1.08);
  box-shadow:
    inset 0 0 30px rgba(190, 150, 255, 0.7),
    inset 0 0 80px rgba(110, 150, 255, 0.45),
    0 0 40px rgba(180, 140, 255, 0.6),
    0 0 90px rgba(130, 100, 255, 0.35);
}

.ssgpt-google {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.2);
  transition: background .25s ease, border-color .25s ease;
}
.ssgpt-google:hover {
  background: rgba(255,255,255,0.14);
  border-color: rgba(255,255,255,0.35);
}
`;

const MeshBackground: React.FC = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    <div className="absolute inset-0" style={{ background: "#0a0612" }} />
    <div
      className="ssgpt-mesh-layer ssgpt-mesh-a"
      style={{
        background:
          "radial-gradient(40% 40% at 25% 30%, rgba(139, 92, 246, 0.85) 0%, rgba(139,92,246,0) 70%)",
      }}
    />
    <div
      className="ssgpt-mesh-layer ssgpt-mesh-b"
      style={{
        background:
          "radial-gradient(45% 45% at 75% 35%, rgba(59, 130, 246, 0.75) 0%, rgba(59,130,246,0) 70%)",
      }}
    />
    <div
      className="ssgpt-mesh-layer ssgpt-mesh-c"
      style={{
        background:
          "radial-gradient(50% 50% at 60% 80%, rgba(236, 72, 153, 0.65) 0%, rgba(236,72,153,0) 70%)",
      }}
    />
    <div
      className="ssgpt-mesh-layer"
      style={{
        background:
          "radial-gradient(35% 35% at 20% 85%, rgba(99, 102, 241, 0.55) 0%, rgba(99,102,241,0) 70%)",
        animation: "ssgpt-mesh-drift 40s ease-in-out infinite",
        animationDelay: "-14s",
      }}
    />
    {/* subtle dark vignette for contrast */}
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(120% 80% at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 100%)",
      }}
    />
  </div>
);

const MinimalNavbar: React.FC = () => (
  <nav className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-6 sm:px-8 lg:px-16 py-5">
    <div
      className="text-xl font-semibold tracking-[0.25em] text-white"
      style={{ textShadow: "0 0 24px rgba(255,255,255,0.35)" }}
    >
      SSGPT
    </div>
    <Link
      to="/landing"
      className="text-xs sm:text-sm uppercase tracking-widest text-white/70 hover:text-white transition-colors"
    >
      Back to Home
    </Link>
  </nav>
);

const AuthSection: React.FC = () => {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const action = mode === "login" ? "Sign In" : "Create Account";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data =
        mode === "login" ? { email, password } : { email, password, fullName };
      const result = authSchema.safeParse(data);
      if (!result.success) {
        toast.error(result.error.errors[0].message);
        return;
      }

      if (mode === "login") {
        const { error } = await signIn(email, password);
        if (error) {
          toast.error(error.message || "Authentication failed");
        } else {
          const warRoom = sessionStorage.getItem("war_room_redirect");
          if (warRoom) {
            sessionStorage.removeItem("war_room_redirect");
            navigate(warRoom);
          } else {
            navigate("/chat");
          }
        }
      } else {
        const { error } = await signUp(email, password, fullName);
        if (error) toast.error(error.message || "Sign up failed");
        else toast.success("Account created. Verify your email to continue.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) toast.error(error.message || "Google sign-in failed");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <MeshBackground />

      {/* Auth card — Bright Frosted Glass */}
      <div
        className="ssgpt-materialize relative z-10 w-full max-w-md mx-4 p-8 md:p-10 rounded-2xl"
        style={{
          background: "rgba(255, 255, 255, 0.10)",
          border: "1px solid rgba(255, 255, 255, 0.25)",
          backdropFilter: "blur(28px) saturate(140%)",
          WebkitBackdropFilter: "blur(28px) saturate(140%)",
          boxShadow:
            "0 8px 60px rgba(255,255,255,0.10), 0 0 0 1px rgba(255,255,255,0.06) inset, 0 30px 80px rgba(0,0,0,0.45)",
        }}
      >
        <h2 className="text-2xl font-semibold tracking-wide text-white mb-2">
          Welcome to SSGPT
        </h2>
        <p className="text-sm text-white/70 mb-8">
          Enter your credentials to access the Aeterna platform.
        </p>

        {/* Mode links */}
        <div className="flex gap-6 mb-8">
          {(["login", "signup"] as const).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`text-sm transition-colors ${
                  active
                    ? "text-white font-medium"
                    : "text-white/50 hover:text-white/80"
                }`}
              >
                {m === "login" ? "Log In" : "Sign Up"}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <Input
              type="text"
              placeholder="FULL NAME"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="ssgpt-input mb-4 h-12 uppercase tracking-wide text-xs rounded-lg"
            />
          )}
          <Input
            type="email"
            placeholder="EMAIL ADDRESS"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="ssgpt-input mb-4 h-12 uppercase tracking-wide text-xs rounded-lg"
          />
          <Input
            type="password"
            placeholder="PASSWORD"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="ssgpt-input mb-6 h-12 uppercase tracking-wide text-xs rounded-lg"
          />

          <button
            type="submit"
            disabled={loading}
            className="ssgpt-cta w-full h-12 text-sm font-semibold rounded-lg cursor-pointer active:scale-[0.98] uppercase tracking-widest mb-4 text-white disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {action}
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-white/15" />
            <span className="text-xs text-white/50">OR</span>
            <div className="flex-1 h-px bg-white/15" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading}
            className="ssgpt-google w-full h-12 text-sm font-medium rounded-lg cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2 text-white disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#ffffff"
                  d="M12 10.2v3.9h5.5c-.2 1.4-1.6 4-5.5 4-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.7 2.5 2.5 6.7 2.5 12s4.2 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.5H12z"
                />
              </svg>
            )}
            Continue with Google
          </button>
        </form>
      </div>
    </section>
  );
};

const Auth: React.FC = () => {
  return (
    <div className="min-h-screen" style={pageStyle}>
      <style>{styleBlock}</style>
      <MinimalNavbar />
      <AuthSection />
    </div>
  );
};

export default Auth;
