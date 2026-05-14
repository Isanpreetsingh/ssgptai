import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  Users,
  KeyRound,
  ShieldAlert,
  Crown,
  Ban,
  MoreHorizontal,
  Sparkles,
  Copy,
  Check,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Tab = "telemetry" | "fleet" | "keys";

interface FleetUser {
  id: string;
  email: string;
  joined: string;
  status: "Free" | "Pro" | "Aeterna" | "Revoked";
}

interface ClearanceKey {
  id: string;
  key: string;
  createdAt: string;
  status: "Available" | "Used";
}

const dummyUsers: FleetUser[] = [
  { id: "1", email: "sanpreetjaanu@gmail.com", joined: "2025-09-12", status: "Aeterna" },
  { id: "2", email: "creator.alpha@ssgpt.ai", joined: "2025-10-04", status: "Pro" },
  { id: "3", email: "neon.dreamer@ssgpt.ai", joined: "2025-11-21", status: "Free" },
  { id: "4", email: "vortex.architect@ssgpt.ai", joined: "2026-01-08", status: "Pro" },
  { id: "5", email: "ghost.protocol@ssgpt.ai", joined: "2026-02-19", status: "Free" },
  { id: "6", email: "aeterna.king@ssgpt.ai", joined: "2026-03-02", status: "Aeterna" },
];

const generateKey = () =>
  "SSGPT-" +
  Array.from({ length: 4 })
    .map(() =>
      Math.random().toString(36).slice(2, 6).toUpperCase()
    )
    .join("-");

const GlassCard = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => (
  <div
    className={cn(
      "relative rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl",
      "shadow-[0_8px_32px_-8px_rgba(120,80,255,0.25)]",
      "before:absolute before:inset-0 before:rounded-2xl before:bg-gradient-to-br before:from-white/[0.06] before:to-transparent before:pointer-events-none",
      className
    )}
  >
    {children}
  </div>
);

const AdminCommandCenter = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const [tab, setTab] = useState<Tab>("telemetry");
  const [users, setUsers] = useState<FleetUser[]>(dummyUsers);
  const [keys, setKeys] = useState<ClearanceKey[]>([
    {
      id: "k1",
      key: "SSGPT-AETR-N4XK-9PLM-Q72V",
      createdAt: "2026-05-01",
      status: "Used",
    },
    {
      id: "k2",
      key: "SSGPT-VRTX-88KK-LQP3-ZN4M",
      createdAt: "2026-05-08",
      status: "Available",
    },
  ]);
  const [showUnauthorized, setShowUnauthorized] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const loading = authLoading || roleLoading;

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdmin) {
      setShowUnauthorized(true);
      const t = setTimeout(() => navigate("/", { replace: true }), 2800);
      return () => clearTimeout(t);
    }
  }, [loading, user, isAdmin, navigate]);

  useEffect(() => {
    document.title = "Command Center · SSGPT Admin";
  }, []);

  const handleGrantPro = (id: string) => {
    setUsers((u) =>
      u.map((x) => (x.id === id ? { ...x, status: "Pro" } : x))
    );
    toast.success("Pro status granted");
  };

  const handleRevoke = (id: string) => {
    setUsers((u) =>
      u.map((x) => (x.id === id ? { ...x, status: "Revoked" } : x))
    );
    toast.error("Access revoked");
  };

  const handleGenerateKey = () => {
    const k: ClearanceKey = {
      id: crypto.randomUUID(),
      key: generateKey(),
      createdAt: new Date().toISOString().slice(0, 10),
      status: "Available",
    };
    setKeys((prev) => [k, ...prev]);
    toast.success("New clearance key generated");
  };

  const handleCopy = async (k: string) => {
    await navigator.clipboard.writeText(k);
    setCopied(k);
    setTimeout(() => setCopied(null), 1500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-black relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(139,92,246,0.15),_transparent_60%)]" />
        <Dialog open={showUnauthorized}>
          <DialogContent className="bg-black/40 backdrop-blur-2xl border border-red-500/30 shadow-[0_0_60px_rgba(239,68,68,0.35)] text-white max-w-md">
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <div className="h-16 w-16 rounded-full bg-red-500/10 border border-red-500/40 flex items-center justify-center">
                <ShieldAlert className="h-8 w-8 text-red-400" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                UNAUTHORIZED ACCESS
              </h2>
              <p className="text-sm text-white/60">
                You do not have clearance to enter the Command Center.
                Redirecting you home…
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const navItems: { id: Tab; label: string; icon: typeof Activity }[] = [
    { id: "telemetry", label: "Telemetry", icon: Activity },
    { id: "fleet", label: "User Fleet", icon: Users },
    { id: "keys", label: "Clearance Keys", icon: KeyRound },
  ];

  return (
    <div className="min-h-screen bg-black text-white relative overflow-hidden">
      {/* Ambient mesh gradient */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 h-[500px] w-[500px] rounded-full bg-purple-600/20 blur-[120px]" />
        <div className="absolute top-1/3 -right-40 h-[500px] w-[500px] rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[400px] w-[400px] rounded-full bg-fuchsia-600/10 blur-[120px]" />
      </div>

      <div className="relative z-10 flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden md:flex w-64 flex-col border-r border-white/5 bg-white/[0.02] backdrop-blur-2xl p-5">
          <div className="mb-8">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.5)]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Command Center</p>
                <p className="text-[10px] uppercase tracking-widest text-white/40">
                  SSGPT Admin
                </p>
              </div>
            </div>
          </div>

          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all border border-transparent",
                    active
                      ? "bg-white/10 border-white/15 text-white shadow-[0_0_20px_rgba(139,92,246,0.25)]"
                      : "text-white/55 hover:text-white hover:bg-white/[0.04]"
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4",
                      active ? "text-purple-300" : ""
                    )}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto">
            <GlassCard className="p-3">
              <p className="text-[10px] uppercase tracking-widest text-white/40">
                Operator
              </p>
              <p className="mt-1 text-xs truncate">{user?.email}</p>
            </GlassCard>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 p-6 md:p-10 overflow-y-auto">
          {/* Mobile tab bar */}
          <div className="md:hidden mb-6 flex gap-2 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs border whitespace-nowrap",
                  tab === item.id
                    ? "bg-white/10 border-white/20"
                    : "border-white/10 text-white/60"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {tab === "telemetry" && (
                <section>
                  <header className="mb-8">
                    <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
                      Telemetry
                    </h1>
                    <p className="text-sm text-white/50 mt-1">
                      Real-time pulse of the SSGPT fleet.
                    </p>
                  </header>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {[
                      {
                        label: "Total Users",
                        value: "12,481",
                        delta: "+248 today",
                        icon: Users,
                        glow: "rgba(139,92,246,0.4)",
                      },
                      {
                        label: "Active Pro Members",
                        value: "1,304",
                        delta: "+37 this week",
                        icon: Crown,
                        glow: "rgba(59,130,246,0.4)",
                      },
                      {
                        label: "System Health",
                        value: "99.98%",
                        delta: "All systems nominal",
                        icon: Activity,
                        glow: "rgba(34,197,94,0.4)",
                      },
                    ].map((m) => (
                      <GlassCard key={m.label} className="p-6">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs uppercase tracking-widest text-white/40">
                              {m.label}
                            </p>
                            <p className="mt-3 text-3xl font-semibold">
                              {m.value}
                            </p>
                            <p className="mt-1 text-xs text-white/50">
                              {m.delta}
                            </p>
                          </div>
                          <div
                            className="h-10 w-10 rounded-xl border border-white/10 flex items-center justify-center"
                            style={{ boxShadow: `0 0 25px ${m.glow}` }}
                          >
                            <m.icon className="h-4 w-4" />
                          </div>
                        </div>
                      </GlassCard>
                    ))}
                  </div>
                </section>
              )}

              {tab === "fleet" && (
                <section>
                  <header className="mb-8">
                    <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
                      User Fleet
                    </h1>
                    <p className="text-sm text-white/50 mt-1">
                      Manage operator clearance and tier access.
                    </p>
                  </header>

                  <GlassCard className="p-2 md:p-4">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-white/5 hover:bg-transparent">
                          <TableHead className="text-white/50">Email</TableHead>
                          <TableHead className="text-white/50">Join Date</TableHead>
                          <TableHead className="text-white/50">Status</TableHead>
                          <TableHead className="text-white/50 text-right">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {users.map((u) => (
                          <TableRow
                            key={u.id}
                            className="border-white/5 hover:bg-white/[0.03]"
                          >
                            <TableCell className="font-medium">
                              {u.email}
                            </TableCell>
                            <TableCell className="text-white/60">
                              {u.joined}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={cn(
                                  "border",
                                  u.status === "Aeterna" &&
                                    "bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/30",
                                  u.status === "Pro" &&
                                    "bg-purple-500/10 text-purple-300 border-purple-500/30",
                                  u.status === "Free" &&
                                    "bg-white/5 text-white/60 border-white/10",
                                  u.status === "Revoked" &&
                                    "bg-red-500/10 text-red-300 border-red-500/30"
                                )}
                              >
                                {u.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-white/60 hover:text-white hover:bg-white/10"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="bg-black/80 backdrop-blur-xl border-white/10 text-white"
                                >
                                  <DropdownMenuItem
                                    onClick={() => handleGrantPro(u.id)}
                                    className="focus:bg-white/10 focus:text-white"
                                  >
                                    <Crown className="h-4 w-4 mr-2 text-purple-300" />
                                    Grant Pro Status
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleRevoke(u.id)}
                                    className="focus:bg-white/10 text-red-300 focus:text-red-200"
                                  >
                                    <Ban className="h-4 w-4 mr-2" />
                                    Revoke Access
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </GlassCard>
                </section>
              )}

              {tab === "keys" && (
                <section>
                  <header className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                    <div>
                      <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
                        Clearance Keys
                      </h1>
                      <p className="text-sm text-white/50 mt-1">
                        Issue and audit single-use access keys.
                      </p>
                    </div>
                    <Button
                      onClick={handleGenerateKey}
                      className={cn(
                        "relative bg-gradient-to-r from-purple-500 via-fuchsia-500 to-blue-500 text-white border-0",
                        "shadow-[0_0_30px_rgba(168,85,247,0.55)] hover:shadow-[0_0_45px_rgba(168,85,247,0.75)]",
                        "transition-all duration-300 hover:scale-[1.02]"
                      )}
                    >
                      <Sparkles className="h-4 w-4" />
                      Generate New Key
                    </Button>
                  </header>

                  <GlassCard className="p-2 md:p-4">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-white/5 hover:bg-transparent">
                          <TableHead className="text-white/50">Key</TableHead>
                          <TableHead className="text-white/50">Issued</TableHead>
                          <TableHead className="text-white/50">Status</TableHead>
                          <TableHead className="text-white/50 text-right">
                            Copy
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {keys.map((k) => (
                          <TableRow
                            key={k.id}
                            className="border-white/5 hover:bg-white/[0.03]"
                          >
                            <TableCell className="font-mono text-sm">
                              {k.key}
                            </TableCell>
                            <TableCell className="text-white/60">
                              {k.createdAt}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={cn(
                                  "border",
                                  k.status === "Available"
                                    ? "bg-green-500/10 text-green-300 border-green-500/30"
                                    : "bg-red-500/10 text-red-300 border-red-500/30"
                                )}
                              >
                                <span
                                  className={cn(
                                    "mr-1.5 h-1.5 w-1.5 rounded-full inline-block",
                                    k.status === "Available"
                                      ? "bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.8)]"
                                      : "bg-red-400"
                                  )}
                                />
                                {k.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleCopy(k.key)}
                                className="h-8 w-8 text-white/60 hover:text-white hover:bg-white/10"
                              >
                                {copied === k.key ? (
                                  <Check className="h-4 w-4 text-green-400" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </GlassCard>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export default AdminCommandCenter;
