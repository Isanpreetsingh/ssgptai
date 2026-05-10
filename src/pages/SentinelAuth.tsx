import React, { Suspense, lazy, useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";

const Spline = lazy(() => import("@splinetool/react-spline"));

const sentinelStyle: React.CSSProperties & Record<string, string> = {
  // Scoped CSS variables (HSL triplets)
  ["--s-bg"]: "0 0% 10%",
  ["--s-fg"]: "0 0% 96%",
  ["--s-primary"]: "119 99% 46%",
  ["--s-primary-fg"]: "0 0% 4%",
  ["--s-muted"]: "0 0% 16%",
  ["--s-muted-fg"]: "0 0% 60%",
  ["--s-border"]: "0 0% 20%",
  ["--s-input"]: "0 0% 15%",
  ["--s-hero-bg"]: "0 0% 8%",
  fontFamily: "'Sora', sans-serif",
  backgroundColor: "hsl(0 0% 8%)",
  color: "hsl(0 0% 96%)",
};

const fadeUpKeyframes = `
@keyframes sentinel-fade-up {
  0% { opacity: 0; transform: translateY(20px); filter: blur(4px); }
  100% { opacity: 1; transform: translateY(0); filter: blur(0); }
}
.sentinel-fade-up {
  opacity: 0;
  animation: sentinel-fade-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.sentinel-input:focus-visible {
  outline: none;
  border-color: hsl(119 99% 46%) !important;
  box-shadow: 0 0 0 1px hsl(119 99% 46% / 0.4);
}
`;

const MinimalNavbar: React.FC = () => (
  <nav className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-8 lg:px-16 py-5">
    <div className="text-xl font-semibold tracking-tight" style={{ color: "hsl(0 0% 96%)" }}>
      SENTINEL
    </div>
    <Link
      to="/"
      className="text-sm uppercase tracking-widest transition-colors"
      style={{ color: "hsl(0 0% 60%)" }}
      onMouseEnter={(e) => (e.currentTarget.style.color = "hsl(0 0% 96%)")}
      onMouseLeave={(e) => (e.currentTarget.style.color = "hsl(0 0% 60%)")}
    >
      Back to Home
    </Link>
  </nav>
);

const AuthSection: React.FC = () => {
  const [mode, setMode] = useState<"login" | "signup">("login");

  const heading = mode === "login" ? "INITIALIZE CONNECTION" : "ESTABLISH CLEARANCE";
  const action = mode === "login" ? "Authenticate" : "Initialize";

  return (
    <section
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: "hsl(0 0% 8%)" }}
    >
      {/* Spline 3D Background */}
      <div className="absolute inset-0 pointer-events-none">
        <Suspense fallback={<div className="absolute inset-0" style={{ backgroundColor: "hsl(0 0% 8%)" }} />}>
          <Spline
            scene="https://prod.spline.design/Slk6b8kz3LRlKiyk/scene.splinecode"
            className="w-full h-full"
          />
        </Suspense>
      </div>

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] z-[1] pointer-events-none" />

      {/* Auth card */}
      <div
        className="sentinel-fade-up relative z-10 pointer-events-auto w-full max-w-md mx-4 p-8 md:p-10 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 shadow-2xl"
        style={{ animationDelay: "0.2s" }}
      >
        <h2
          className="text-xl font-semibold tracking-widest uppercase mb-2"
          style={{ color: "hsl(0 0% 96%)" }}
        >
          {heading}
        </h2>
        <p className="text-sm mb-6" style={{ color: "hsl(0 0% 60%)" }}>
          Enter your credentials to access the Sentinel network.
        </p>

        {/* Tabs */}
        <div className="flex gap-6 mb-8 border-b" style={{ borderColor: "hsl(0 0% 20%)" }}>
          {(["login", "signup"] as const).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="pb-2 text-sm uppercase tracking-widest transition-colors"
                style={{
                  color: active ? "hsl(119 99% 46%)" : "hsl(0 0% 60%)",
                  borderBottom: active ? "2px solid hsl(119 99% 46%)" : "2px solid transparent",
                  marginBottom: "-1px",
                }}
              >
                {m === "login" ? "Log In" : "Sign Up"}
              </button>
            );
          })}
        </div>

        {/* Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <Input
            type="email"
            placeholder="OPERATIVE EMAIL"
            className="sentinel-input mb-4 h-12 uppercase tracking-wide text-xs border"
            style={{
              backgroundColor: "hsl(0 0% 15% / 0.5)",
              borderColor: "hsl(0 0% 20% / 0.5)",
              color: "hsl(0 0% 96%)",
            }}
          />
          <Input
            type="password"
            placeholder="SECURITY CLEARANCE CODE"
            className="sentinel-input mb-6 h-12 uppercase tracking-wide text-xs border"
            style={{
              backgroundColor: "hsl(0 0% 15% / 0.5)",
              borderColor: "hsl(0 0% 20% / 0.5)",
              color: "hsl(0 0% 96%)",
            }}
          />

          <button
            type="submit"
            className="w-full h-12 text-sm font-bold rounded-sm cursor-pointer transition-all active:scale-[0.97] uppercase tracking-widest mb-4 hover:brightness-110"
            style={{
              backgroundColor: "hsl(119 99% 46%)",
              color: "hsl(0 0% 4%)",
            }}
          >
            {action}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px" style={{ backgroundColor: "hsl(0 0% 20%)" }} />
            <span className="text-xs" style={{ color: "hsl(0 0% 60%)" }}>OR</span>
            <div className="flex-1 h-px" style={{ backgroundColor: "hsl(0 0% 20%)" }} />
          </div>

          {/* SSO */}
          <button
            type="button"
            className="w-full h-12 text-sm font-medium rounded-sm cursor-pointer transition-all active:scale-[0.97] flex items-center justify-center gap-2 bg-transparent border border-white/10 hover:bg-white/5"
            style={{ color: "hsl(0 0% 96%)" }}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.6 4-5.5 4-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.7 2.5 2.5 6.7 2.5 12s4.2 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.5H12z"/>
            </svg>
            Continue with Google
          </button>
        </form>
      </div>
    </section>
  );
};

const SentinelAuth: React.FC = () => {
  return (
    <div className="min-h-screen" style={sentinelStyle}>
      <style>{fadeUpKeyframes}</style>
      <MinimalNavbar />
      <AuthSection />
    </div>
  );
};

export default SentinelAuth;
