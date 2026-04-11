import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const VIDEO_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260217_030345_246c0224-10a4-422c-b324-070b7c0eceda.mp4';

const navLinks = [
  { label: 'Capabilities' },
  { label: 'Motion Vault' },
  { label: 'Pro Tier' },
  { label: 'Resources' },
];

const Landing: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleStartCreating = () => {
    if (user) {
      navigate('/');
    } else {
      toast('Access the Aeterna Core. Please log in to start creating.', {
        style: {
          background: 'rgba(0,0,0,0.9)',
          border: '1px solid rgba(168,85,247,0.4)',
          color: '#fff',
          boxShadow: '0 0 30px rgba(168,85,247,0.3)',
        },
      });
      setTimeout(() => navigate('/auth'), 1200);
    }
  };

  const handleLogin = () => {
    navigate('/auth');
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#000000]" style={{ fontFamily: "'General Sans', sans-serif" }}>
      {/* Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
        src={VIDEO_URL}
      />

      {/* Black overlay 50% */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Content layer */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Navbar */}
        <nav className="flex items-center justify-between px-6 sm:px-8 lg:px-[120px] py-5">
          {/* Left */}
          <div className="flex items-center gap-3">
            <span className="text-white font-semibold" style={{ fontSize: 25 }}>SSGPT</span>
            <span className="hidden md:inline text-white/40 text-xs font-medium">Powered by Sanpreet Singh</span>
            
            {/* Nav links */}
            <div className="hidden lg:flex items-center ml-8 gap-[30px]">
              {navLinks.map((link) => (
                <button
                  key={link.label}
                  className="flex items-center gap-[14px] text-white text-sm font-medium hover:text-white/80 transition-colors"
                >
                  {link.label}
                  <ChevronDown className="w-3.5 h-3.5 text-white" />
                </button>
              ))}
            </div>
          </div>

          {/* Right - Login button */}
          <button
            onClick={user ? () => navigate('/') : handleLogin}
            className="relative rounded-full"
            style={{ border: '0.6px solid rgba(255,255,255,0.3)' }}
          >
            {/* Inner glow streak */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[1px] rounded-full"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.6), transparent)',
                filter: 'blur(1px)',
              }}
            />
            <div
              className="rounded-full bg-black text-white text-sm font-medium"
              style={{ padding: '11px 29px' }}
            >
              {user ? 'Enter SSGPT' : 'Login / Join SSGPT'}
            </div>
          </button>
        </nav>

        {/* Hero Content */}
        <div
          className="flex-1 flex flex-col items-center justify-start text-center"
          style={{ paddingTop: 'clamp(200px, 25vh, 280px)', paddingBottom: 102 }}
        >
          <div className="flex flex-col items-center gap-10 px-4">
            {/* Aeterna Badge */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="flex items-center gap-2 px-4 py-2 rounded-[20px]"
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              <div
                className="w-1 h-1 rounded-full bg-amber-500"
                style={{ boxShadow: '0 0 6px rgba(245,158,11,0.8), 0 0 12px rgba(245,158,11,0.4)' }}
              />
              <span className="text-white/60 font-medium" style={{ fontSize: 13 }}>
                Aeterna Intelligence Engine Live
              </span>
              <span className="text-white font-medium" style={{ fontSize: 13 }}>
                &nbsp;Since May 2026
              </span>
            </motion.div>

            {/* Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.7 }}
              className="font-medium"
              style={{
                fontSize: 'clamp(36px, 5vw, 56px)',
                lineHeight: 1.28,
                maxWidth: 613,
                background: 'linear-gradient(144.5deg, #FFFFFF 28%, rgba(0,0,0,0) 115%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              AI at the Speed of Thought
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className="text-white/70 font-normal max-w-[680px]"
              style={{ fontSize: 15 }}
            >
              Experience next-gen AI — seamlessly blending cinematic video generation, dynamic code, and deep reasoning in real time. Built for creators who move with purpose.
            </motion.p>

            {/* CTA Button */}
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8, type: 'spring', stiffness: 300 }}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleStartCreating}
              className="relative rounded-full"
              style={{ border: '0.6px solid rgba(255,255,255,0.5)' }}
            >
              {/* Top glow streak */}
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[2px] rounded-full"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)',
                  filter: 'blur(2px)',
                }}
              />
              <div
                className="rounded-full bg-white text-black font-bold"
                style={{ fontSize: 16, padding: '14px 36px' }}
              >
                Start Creating
              </div>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Landing;
