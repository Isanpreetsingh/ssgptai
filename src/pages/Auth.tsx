import React, { Suspense, lazy, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { authSchema } from "@/lib/validation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const Spline = lazy(() => import("@splinetool/react-spline"));

const pageStyle: React.CSSProperties & Record<string, string> = {
  fontFamily: "'Sora', 'General Sans', sans-serif",
  backgroundColor: "#070612",
  color: "hsl(0 0% 96%)",
};

const styleBlock = `
@keyframes ssgpt-fade-up {
  0% { opacity: 0; transform: translateY(20px); filter: blur(4px); }
  100% { opacity: 1; transform: translateY(0); filter: blur(0); }
}
.ssgpt-fade-up {
  opacity: 0;
  animation: ssgpt-fade-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.ssgpt-input:focus-visible {
  outline: none;
  border-color: #FFBF00 !important;
  box-shadow: 0 0 0 1px rgba(255, 191, 0, 0.4);
}
`;

const MinimalNavbar: React.FC = () => (
  <nav className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-6 sm:px-8 lg:px-16 py-5">
    <div
      className="text-xl font-semibold tracking-[0.2em]"
      style={{ color: "#FFBF00" }}
    >
      SSGPT
    </div>
    <Link
      to="/landing"
      className="text-xs sm:text-sm uppercase tracking-widest transition-colors"
      style={{ color: "hsl(0 0% 60%)" }}
      onMouseEnter={(e) => (e.currentTarget.style.color = "#FFBF00")}
      onMouseLeave={(e) => (e.currentTarget.style.color = "hsl(0 0% 60%)")}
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

  const heading =
    mode === "login" ? "INITIALIZE CONNECTION" : "ESTABLISH CLEARANCE";
  const action = mode === "login" ? "Authenticate" : "Initialize";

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
        if (error) toast.error(error.message || "Clearance request failed");
        else toast.success("Clearance issued. Verify your email to proceed.");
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
    <section
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: "#070612" }}
    >
      {/* Spline 3D Background */}
      <div className="absolute inset-0 pointer-events-none">
        <Suspense
          fallback={
            <div
              className="absolute inset-0"
              style={{ backgroundColor: "#070612" }}
            />
          }
        >
          <Spline
            scene="https://prod.spline.design/Slk6b8kz3LRlKiyk/scene.splinecode"
            className="w-full h-full"
          />
        </Suspense>
      </div>

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] z-[1] pointer-events-none" />

      {/* Auth card */}
      <div
        className="ssgpt-fade-up relative z-10 pointer-events-auto w-full max-w-md mx-4 p-8 md:p-10 rounded-2xl backdrop-blur-xl shadow-2xl"
        style={{
          backgroundColor: "rgba(7, 6, 18, 0.65)",
          border: "1px solid rgba(255, 191, 0, 0.15)",
          animationDelay: "0.2s",
        }}
      >
        <h2
          className="text-xl font-semibold tracking-widest uppercase mb-2"
          style={{ color: "#FFBF00" }}
        >
          {heading}
        </h2>
        <p className="text-sm mb-6" style={{ color: "hsl(0 0% 65%)" }}>
          Enter your credentials to access the Aeterna War Room.
        </p>

        {/* Tabs */}
        <div
          className="flex gap-6 mb-8 border-b"
          style={{ borderColor: "rgba(255, 191, 0, 0.1)" }}
        >
          {(["login", "signup"] as const).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className="pb-2 text-sm uppercase tracking-widest transition-colors"
                style={{
                  color: active ? "#FFBF00" : "hsl(0 0% 60%)",
                  borderBottom: active
                    ? "2px solid #FFBF00"
                    : "2px solid transparent",
                  marginBottom: "-1px",
                }}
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
              placeholder="OPERATIVE NAME"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="ssgpt-input mb-4 h-12 uppercase tracking-wide text-xs border"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.04)",
                borderColor: "rgba(255, 191, 0, 0.15)",
                color: "hsl(0 0% 96%)",
              }}
            />
          )}
          <Input
            type="email"
            placeholder="OPERATIVE EMAIL"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="ssgpt-input mb-4 h-12 uppercase tracking-wide text-xs border"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              borderColor: "rgba(255, 191, 0, 0.15)",
              color: "hsl(0 0% 96%)",
            }}
          />
          <Input
            type="password"
            placeholder="SECURITY CLEARANCE CODE"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="ssgpt-input mb-6 h-12 uppercase tracking-wide text-xs border"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              borderColor: "rgba(255, 191, 0, 0.15)",
              color: "hsl(0 0% 96%)",
            }}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 text-sm font-bold rounded-sm cursor-pointer transition-all active:scale-[0.97] uppercase tracking-widest mb-4 hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{
              backgroundColor: "#FFBF00",
              color: "#070612",
              boxShadow: "0 0 24px rgba(255, 191, 0, 0.25)",
            }}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {action}
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div
              className="flex-1 h-px"
              style={{ backgroundColor: "rgba(255, 191, 0, 0.15)" }}
            />
            <span className="text-xs" style={{ color: "hsl(0 0% 60%)" }}>
              OR
            </span>
            <div
              className="flex-1 h-px"
              style={{ backgroundColor: "rgba(255, 191, 0, 0.15)" }}
            />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading}
            className="w-full h-12 text-sm font-medium rounded-sm cursor-pointer transition-all active:scale-[0.97] flex items-center justify-center gap-2 bg-transparent hover:bg-white/5 disabled:opacity-60"
            style={{
              color: "hsl(0 0% 96%)",
              border: "1px solid rgba(255, 191, 0, 0.2)",
            }}
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFBF00"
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
