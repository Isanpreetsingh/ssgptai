import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthProvider } from "@/contexts/AuthContext";
import { PersonalityModeProvider } from "@/contexts/PersonalityModeContext";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import AdminRoute from "@/components/admin/AdminRoute";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import { FeatureErrorBoundary } from "./components/ui/FeatureErrorBoundary";

// Lazy-loaded routes — split heavy pages into their own chunks for faster initial load
const Index = lazy(() => import("./pages/Index"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const NotFound = lazy(() => import("./pages/NotFound"));
const SharedConversation = lazy(() => import("./pages/SharedConversation"));
const LegalCenter = lazy(() => import("./pages/LegalCenter"));
const Contact = lazy(() => import("./pages/Contact"));
const Profile = lazy(() => import("./pages/Profile"));
const Upgrade = lazy(() => import("./pages/Upgrade"));
const HallOfShame = lazy(() => import("./pages/HallOfShame"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const VideoStudio = lazy(() => import("./pages/VideoStudio"));
const Gallery = lazy(() => import("./pages/Gallery"));
const WarRoom = lazy(() => import("./pages/WarRoom"));
const WarRoomGateway = lazy(() => import("./pages/WarRoomGateway"));
const ChainReactionStudio = lazy(() => import("./pages/ChainReactionStudio"));
const SonicCore = lazy(() => import("./pages/SonicCore"));
const Vault = lazy(() => import("./pages/Vault"));
const AdminCommandCenter = lazy(() => import("./pages/AdminCommandCenter"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RouteFallback = () => (
  <div className="flex h-screen w-full items-center justify-center bg-background">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={false}
    >
      <AuthProvider>
        <PersonalityModeProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/shared/:shareId" element={<SharedConversation />} />
              <Route path="/admin-panel" element={
                <AdminRoute>
                  <AdminPanel />
                </AdminRoute>
              } />
              <Route path="/admin" element={<AdminCommandCenter />} />
              <Route path="/landing" element={<Landing />} />
              <Route path="/" element={<Landing />} />
              <Route path="/chat" element={
                <ProtectedRoute>
                  <Index />
                </ProtectedRoute>
              } />
              <Route path="/privacy-policy" element={<LegalCenter />} />
              <Route path="/terms" element={<LegalCenter />} />
              <Route path="/disclaimer" element={<LegalCenter />} />
              <Route path="/ai-usage-policy" element={<LegalCenter />} />
              <Route path="/about" element={<LegalCenter />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/profile" element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              } />
              <Route path="/upgrade" element={
                <ProtectedRoute>
              <Upgrade />
                </ProtectedRoute>
              } />
              <Route path="/shame" element={
                <ProtectedRoute>
                  <HallOfShame />
                </ProtectedRoute>
              } />
              <Route path="/leaderboard" element={
                <ProtectedRoute>
                  <Leaderboard />
                </ProtectedRoute>
              } />
              <Route path="/video-studio" element={
                <ProtectedRoute>
                  <VideoStudio />
                </ProtectedRoute>
              } />
              <Route path="/gallery" element={
                <ProtectedRoute>
                  <Gallery />
                </ProtectedRoute>
              } />
              <Route path="/war-room/:roomCode" element={
                <ProtectedRoute>
                  <FeatureErrorBoundary name="WarRoom">
                    <WarRoom />
                  </FeatureErrorBoundary>
                </ProtectedRoute>
              } />
              <Route path="/war-room-invite/:roomCode" element={
                <FeatureErrorBoundary name="WarRoomGateway">
                  <WarRoomGateway />
                </FeatureErrorBoundary>
              } />
              <Route path="/chain-reaction" element={
                <ProtectedRoute>
                  <FeatureErrorBoundary name="ChainReaction">
                    <ChainReactionStudio />
                  </FeatureErrorBoundary>
                </ProtectedRoute>
              } />
              <Route path="/sonic-core" element={
                <ProtectedRoute>
                  <FeatureErrorBoundary name="SonicCore">
                    <SonicCore />
                  </FeatureErrorBoundary>
                </ProtectedRoute>
              } />
              <Route path="/vault" element={
                <ProtectedRoute>
                  <FeatureErrorBoundary name="Vault">
                    <Vault />
                  </FeatureErrorBoundary>
                </ProtectedRoute>
              } />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
        </PersonalityModeProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
