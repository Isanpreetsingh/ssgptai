import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { PersonalityModeProvider } from "@/contexts/PersonalityModeContext";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import AdminRoute from "@/components/admin/AdminRoute";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import { FeatureErrorBoundary } from "./components/ui/FeatureErrorBoundary";
import Index from "./pages/Index";
import ResetPassword from "./pages/ResetPassword";
import AdminPanel from "./pages/AdminPanel";
import NotFound from "./pages/NotFound";
import SharedConversation from "./pages/SharedConversation";
import LegalCenter from "./pages/LegalCenter";
import Contact from "./pages/Contact";
import Profile from "./pages/Profile";
import Upgrade from "./pages/Upgrade";
import HallOfShame from "./pages/HallOfShame";
import Leaderboard from "./pages/Leaderboard";
import VideoStudio from "./pages/VideoStudio";
import Gallery from "./pages/Gallery";
import WarRoom from "./pages/WarRoom";
import WarRoomGateway from "./pages/WarRoomGateway";
import ChainReactionStudio from "./pages/ChainReactionStudio";
import SonicCore from "./pages/SonicCore";
import Vault from "./pages/Vault";
import AdminCommandCenter from "./pages/AdminCommandCenter";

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
          </BrowserRouter>
        </TooltipProvider>
        </PersonalityModeProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
