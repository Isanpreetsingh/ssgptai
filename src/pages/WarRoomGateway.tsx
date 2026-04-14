import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import logoImg from '@/assets/logo.png';

const WarRoomGateway: React.FC = () => {
  const { roomCode } = useParams<{ roomCode: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  // If already logged in, go straight to the war room
  useEffect(() => {
    if (!loading && user) {
      navigate(`/war-room/${roomCode}`, { replace: true });
    }
  }, [user, loading, roomCode, navigate]);

  const handleEnter = () => {
    // Store the intended destination and redirect to auth
    sessionStorage.setItem('war_room_redirect', `/war-room/${roomCode}`);
    navigate('/auth');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#070612' }}>
        <img src={logoImg} alt="SSGPT" className="w-12 h-12 animate-[spin_12s_linear_infinite]" />
      </div>
    );
  }

  // Only show gateway for unauthenticated users
  if (user) return null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: '#070612' }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="flex flex-col items-center gap-8 max-w-md text-center"
      >
        {/* Spinning Logo Core */}
        <div className="relative">
          <div className="absolute inset-0 w-24 h-24 rounded-full bg-blue-500/20 blur-2xl animate-pulse" />
          <img
            src={logoImg}
            alt="SSGPT Aeterna Core"
            className="w-24 h-24 relative z-10 animate-[spin_12s_linear_infinite] drop-shadow-[0_0_30px_rgba(99,179,237,0.4)]"
          />
        </div>

        {/* Invitation Text */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="space-y-3"
        >
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: "'General Sans', sans-serif" }}>
            War Room Invitation
          </h1>
          <p className="text-white/60 text-sm leading-relaxed">
            You have been invited to an active <span className="text-blue-400 font-semibold">Aeterna War Room</span>. 
            Sign in to join the session.
          </p>
        </motion.div>

        {/* Enter Button */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.4 }}
        >
          <Button
            onClick={handleEnter}
            className="rounded-full px-8 py-3 bg-white text-black font-semibold hover:bg-white/90 shadow-[0_0_20px_rgba(255,255,255,0.15)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.25)]"
          >
            Enter War Room
          </Button>
        </motion.div>

        {/* Room Code Badge */}
        <div className="text-white/30 text-xs tracking-widest uppercase">
          Room Code: {roomCode}
        </div>
      </motion.div>
    </div>
  );
};

export default WarRoomGateway;
