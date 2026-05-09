import React, { useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Shield,
  Gavel,
  Brain,
  AlertTriangle,
  Sparkles,
  KeyRound,
  Lock,
  Database,
  Cpu,
  Eye,
  Scale,
  FileWarning,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { cn } from '@/lib/utils';

type SectionId = 'about' | 'terms' | 'privacy' | 'ai-usage' | 'disclaimer';

const SECTIONS: {
  id: SectionId;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
}[] = [
  { id: 'about',     label: 'About SSGPT',   path: '/about',           icon: Sparkles,      tag: 'Directive 01' },
  { id: 'terms',     label: 'Terms of Service', path: '/terms',        icon: Gavel,         tag: 'Directive 02' },
  { id: 'privacy',   label: 'Privacy Policy',   path: '/privacy-policy', icon: Shield,      tag: 'Directive 03' },
  { id: 'ai-usage',  label: 'AI Usage Policy',  path: '/ai-usage-policy', icon: Brain,      tag: 'Directive 04' },
  { id: 'disclaimer',label: 'Disclaimer',       path: '/disclaimer',   icon: AlertTriangle, tag: 'Directive 05' },
];

const PATH_TO_ID: Record<string, SectionId> = {
  '/about': 'about',
  '/terms': 'terms',
  '/privacy-policy': 'privacy',
  '/ai-usage-policy': 'ai-usage',
  '/disclaimer': 'disclaimer',
};

interface ClauseCardProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
  index: number;
}

const ClauseCard: React.FC<ClauseCardProps> = ({ icon: Icon, title, children, index }) => (
  <motion.section
    initial={{ opacity: 0, y: 24 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
    className="group relative rounded-2xl border border-amber-400/10 bg-[#070612]/90 backdrop-blur-xl p-6 sm:p-7
               transition-all duration-300 hover:border-amber-400/50 hover:shadow-[0_0_40px_-8px_rgba(255,191,0,0.35)]"
  >
    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-400/[0.03] to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    <div className="relative">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-lg bg-amber-400/10 border border-amber-400/20 flex items-center justify-center
                        group-hover:bg-amber-400/20 group-hover:border-amber-400/40 transition-colors">
          <Icon className="w-4 h-4 text-amber-400" />
        </div>
        <h2 className="text-lg sm:text-xl font-semibold text-amber-400 tracking-tight">{title}</h2>
      </div>
      <div className="text-[15px] leading-relaxed text-white/85 space-y-3">
        {children}
      </div>
    </div>
  </motion.section>
);

const Limitation: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong className="font-semibold text-amber-400">{children}</strong>
);

// ─────────────────────────────────────────────────────────────────────────────
// Section content
// ─────────────────────────────────────────────────────────────────────────────

const AboutContent: React.FC = () => (
  <>
    <ClauseCard icon={Sparkles} title="Aeterna-Class Cognitive Intelligence" index={0}>
      <p>
        SSGPT is <Limitation>Aeterna-class cognitive intelligence</Limitation> engineered for
        high-stakes building, research, and creative architecture. It is not a chatbot — it is a
        thinking surface for operators, founders, and engineers who refuse to ship mediocrity.
      </p>
    </ClauseCard>

    <ClauseCard icon={Cpu} title="Aeterna Logic Engine" index={1}>
      <p>
        Powered by the proprietary <Limitation>Aeterna Logic Engine</Limitation>, SSGPT routes
        intent across multiple reasoning modes — Pulse, Deep Thinking, and Apex — to match the
        complexity of every request without compromise.
      </p>
    </ClauseCard>

    <ClauseCard icon={Scale} title="Built for Operators" index={2}>
      <p>
        Every surface of SSGPT — Vault memory, War Room collaboration, Chain Reaction pipelines,
        and the Style Transfer Depot — is built to compress weeks of work into hours, with
        zero tolerance for friction.
      </p>
    </ClauseCard>

    <ClauseCard icon={Sparkles} title="Architected by Sanpreet Singh" index={3}>
      <p>
        SSGPT is designed, engineered, and maintained by <Limitation>Sanpreet Singh</Limitation> as
        a single-author manifesto: one operator, one engine, one obsessive standard of quality.
      </p>
    </ClauseCard>
  </>
);

const TermsContent: React.FC = () => (
  <>
    <ClauseCard icon={Gavel} title="Acceptance of Terms" index={0}>
      <p>By accessing or using SSGPT you accept these Terms of Service in full. If you do not agree, discontinue use immediately.</p>
    </ClauseCard>

    <ClauseCard icon={KeyRound} title="Manual Clearance Keys" index={1}>
      <p>
        Pro and Aeterna access tiers are granted via <Limitation>Manual Clearance Keys</Limitation>{' '}
        — operator-reviewed approvals after UPI payment verification. Submitting fraudulent UTR
        references, recycled screenshots, or counterfeit transactions results in <Limitation>permanent
        clearance revocation</Limitation> and Hall-of-Shame exposure.
      </p>
    </ClauseCard>

    <ClauseCard icon={Lock} title="Aeterna Workspace Access" index={2}>
      <p>
        The <Limitation>Aeterna Workspace</Limitation> — including Vault Memory, War Room
        multiplayer, Chain Reaction pipelines, and unlimited Apex reasoning — is a privileged
        environment. Sharing credentials, scraping outputs, or reverse-engineering surfaces is a
        material breach of these Terms.
      </p>
    </ClauseCard>

    <ClauseCard icon={AlertTriangle} title="Acceptable Use" index={3}>
      <p>
        Users may not deploy SSGPT to break laws, generate harmful or abusive content, attempt
        intrusion, or impersonate any individual or entity. Violations result in immediate
        suspension without refund.
      </p>
    </ClauseCard>

    <ClauseCard icon={Cpu} title="Service Limitations" index={4}>
      <p>
        AI outputs may contain errors. <Limitation>Do not rely on SSGPT for medical, financial,
        or legal decisions.</Limitation> Service availability, models, and feature surfaces may
        change without notice as the engine evolves.
      </p>
    </ClauseCard>

    <ClauseCard icon={Scale} title="Contact" index={5}>
      <p>
        Operator contact: <a href="mailto:ssgptai@gmail.com" className="text-amber-400 underline-offset-4 hover:underline">ssgptai@gmail.com</a>
      </p>
    </ClauseCard>
  </>
);

const PrivacyContent: React.FC = () => (
  <>
    <ClauseCard icon={Shield} title="Privacy Mandate" index={0}>
      <p>
        SSGPT treats your data as <Limitation>operator-grade confidential</Limitation>. We collect
        only what is required to run the engine, and never sell, rent, or syndicate user data.
      </p>
    </ClauseCard>

    <ClauseCard icon={Database} title="Supabase Encrypted Vaults" index={1}>
      <p>
        All persistent data — conversations, Vault memories, payment submissions, and rank state —
        is stored inside <Limitation>Supabase encrypted vaults</Limitation> with row-level
        security policies enforced at the database layer. Every query is authenticated against
        your JWT identity.
      </p>
    </ClauseCard>

    <ClauseCard icon={Eye} title="What We Collect" index={2}>
      <ul className="list-disc pl-5 space-y-1.5 marker:text-amber-400/70">
        <li>Email address used to create your account</li>
        <li>Conversations you send to the engine</li>
        <li>Usage telemetry (timestamps, feature surface, tier)</li>
        <li>Device and browser fingerprint for security</li>
      </ul>
    </ClauseCard>

    <ClauseCard icon={Cpu} title="How We Use It" index={3}>
      <ul className="list-disc pl-5 space-y-1.5 marker:text-amber-400/70">
        <li>Generate AI responses and persist your chat history</li>
        <li>Enforce subscription tiers and abuse limits</li>
        <li>Improve engine routing and prompt strategy</li>
        <li>Detect fraudulent payments and protect the platform</li>
      </ul>
    </ClauseCard>

    <ClauseCard icon={Lock} title="Data Security" index={4}>
      <p>
        Beyond Supabase encryption, we apply <Limitation>defence-in-depth</Limitation>:
        JWT-validated edge functions, RLS-scoped queries, secret-managed API keys, and
        no client-side service-role exposure.
      </p>
    </ClauseCard>

    <ClauseCard icon={Scale} title="Children's Privacy" index={5}>
      <p>Users under 13 should only use SSGPT under verified parental supervision.</p>
    </ClauseCard>

    <ClauseCard icon={Shield} title="Contact" index={6}>
      <p>
        Privacy contact: <a href="mailto:ssgptai@gmail.com" className="text-amber-400 underline-offset-4 hover:underline">ssgptai@gmail.com</a>
      </p>
    </ClauseCard>
  </>
);

const AIUsageContent: React.FC = () => (
  <>
    <ClauseCard icon={Brain} title="Responsible Intelligence" index={0}>
      <p>
        SSGPT is engineered to amplify operators, not enable harm. Misuse triggers automatic
        rate-limiting and operator review.
      </p>
    </ClauseCard>

    <ClauseCard icon={AlertTriangle} title="Prohibited Generations" index={1}>
      <ul className="list-disc pl-5 space-y-1.5 marker:text-amber-400/70">
        <li><Limitation>Harmful or abusive content</Limitation> targeting individuals or groups</li>
        <li>Illegal instructions, weapons synthesis, or CSAM of any form</li>
        <li>Hate speech, harassment, or doxxing</li>
        <li>Coordinated misinformation intended to harm others</li>
        <li>Malware, phishing kits, or intrusion tooling</li>
      </ul>
    </ClauseCard>

    <ClauseCard icon={KeyRound} title="Enforcement" index={2}>
      <p>
        Violating accounts may be <Limitation>suspended without refund</Limitation>. Repeated or
        severe violations are routed to the Hall of Shame and may be reported to relevant
        authorities.
      </p>
    </ClauseCard>

    <ClauseCard icon={Cpu} title="Engine Honesty" index={3}>
      <p>
        SSGPT will refuse, redirect, or escalate requests that breach this policy. The engine is
        instructed to operate under a single mandate: <Limitation>build, don't burn.</Limitation>
      </p>
    </ClauseCard>
  </>
);

const DisclaimerContent: React.FC = () => (
  <>
    <ClauseCard icon={FileWarning} title="No Professional Advice" index={0}>
      <p>
        SSGPT outputs are AI-generated. They are not, and must not be treated as,{' '}
        <Limitation>medical, financial, legal, or psychiatric advice</Limitation>. Always
        consult a qualified human professional for high-stakes decisions.
      </p>
    </ClauseCard>

    <ClauseCard icon={Brain} title="Accuracy Limitation" index={1}>
      <p>
        AI responses can be incomplete, outdated, or wrong. Verify any factual claim before you
        act on it. The engine is a force multiplier, not an oracle.
      </p>
    </ClauseCard>

    <ClauseCard icon={Scale} title="User Responsibility" index={2}>
      <p>
        You are solely responsible for how you use, share, deploy, or redistribute content
        generated by SSGPT.
      </p>
    </ClauseCard>

    <ClauseCard icon={AlertTriangle} title="No Warranties" index={3}>
      <p>
        SSGPT is provided <Limitation>"as is"</Limitation> without warranty of any kind. The
        operator disclaims all liability for indirect or consequential damages arising from use.
      </p>
    </ClauseCard>
  </>
);

const SECTION_RENDERERS: Record<SectionId, React.FC> = {
  about: AboutContent,
  terms: TermsContent,
  privacy: PrivacyContent,
  'ai-usage': AIUsageContent,
  disclaimer: DisclaimerContent,
};

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

const LegalCenter: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const activeId: SectionId = useMemo(
    () => PATH_TO_ID[location.pathname] ?? 'about',
    [location.pathname]
  );

  const activeMeta = SECTIONS.find((s) => s.id === activeId)!;
  const ActiveContent = SECTION_RENDERERS[activeId];

  return (
    <div className="min-h-screen bg-black flex flex-col text-white relative overflow-hidden">
      {/* Ambient amber backdrop */}
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[120px]" />
        <div className="absolute top-1/2 -right-40 w-[480px] h-[480px] rounded-full bg-amber-400/[0.06] blur-[140px]" />
      </div>

      {/* Header — Exit Protocol */}
      <header className="relative z-10 border-b border-amber-400/10 bg-black/60 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate('/chat')}
            className="group flex items-center gap-2.5 px-4 py-2 rounded-full
                       bg-amber-400/5 border border-amber-400/20 text-amber-400
                       hover:bg-amber-400/10 hover:border-amber-400/50
                       hover:shadow-[0_0_20px_-4px_rgba(255,191,0,0.5)]
                       transition-all duration-300"
          >
            <ArrowLeft className="w-4 h-4 transition-transform duration-300 group-hover:-translate-x-1 drop-shadow-[0_0_6px_rgba(255,191,0,0.7)]" />
            <span className="text-xs sm:text-sm font-medium tracking-wide uppercase">Back to War Room</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-amber-400/70">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(255,191,0,0.8)] animate-pulse" />
            Aeterna Intelligence Directive
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Title block */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 sm:mb-10"
        >
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-400/70 mb-2">
            {activeMeta.tag}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-amber-400
                         drop-shadow-[0_0_30px_rgba(255,191,0,0.25)]">
            {activeMeta.label}
          </h1>
          <div className="mt-4 h-px bg-gradient-to-r from-amber-400/60 via-amber-400/20 to-transparent" />
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 lg:gap-10">
          {/* Vertical nav */}
          <aside className="lg:sticky lg:top-24 self-start">
            <nav className="rounded-2xl border border-amber-400/10 bg-[#070612]/80 backdrop-blur-xl p-2">
              <ul className="space-y-1">
                {SECTIONS.map((s) => {
                  const Icon = s.icon;
                  const active = s.id === activeId;
                  return (
                    <li key={s.id}>
                      <button
                        onClick={() => navigate(s.path)}
                        className={cn(
                          'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm transition-all duration-300 relative',
                          active
                            ? 'bg-amber-400/10 text-amber-400 border border-amber-400/30 shadow-[0_0_20px_-8px_rgba(255,191,0,0.6)]'
                            : 'text-white/70 border border-transparent hover:text-amber-300 hover:bg-amber-400/5 hover:border-amber-400/15'
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="legal-active-bar"
                            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-amber-400 shadow-[0_0_10px_rgba(255,191,0,0.8)]"
                          />
                        )}
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="flex flex-col leading-tight">
                          <span className="text-[10px] uppercase tracking-[0.18em] opacity-60">{s.tag}</span>
                          <span className="font-medium">{s.label}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeId}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-4 sm:space-y-5"
            >
              <ActiveContent />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="relative z-10"
      >
        <Footer />
      </motion.div>
    </div>
  );
};

export default LegalCenter;
