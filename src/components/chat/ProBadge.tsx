import React from 'react';
import { Crown, Diamond } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProBadgeProps {
  className?: string;
  size?: 'sm' | 'md';
  plan?: string;
}

export const ProBadge: React.FC<ProBadgeProps> = ({ className, size = 'sm', plan = 'pro' }) => {
  const isAeterna = plan === 'aeterna';

  if (isAeterna) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-bold uppercase tracking-wider relative",
          size === 'sm' ? 'text-[9px] gap-0.5' : 'text-[11px] gap-1',
          className
        )}
      >
        <span className="relative">
          <Diamond className={cn(
            "text-violet-400 animate-pulse",
            size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
          )} />
          <span className="absolute inset-0 animate-ping">
            <Diamond className={cn(
              "text-violet-300 opacity-30",
              size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
            )} />
          </span>
        </span>
        <span
          className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-violet-500 bg-clip-text text-transparent"
          style={{
            backgroundSize: '200% 100%',
            animation: 'shimmer-badge 2s linear infinite',
          }}
        >
          AETERNA
        </span>
        <style>{`
          @keyframes shimmer-badge {
            0% { background-position: 200% 0; }
            100% { background-position: -200% 0; }
          }
        `}</style>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-bold uppercase tracking-wider",
        size === 'sm' ? 'text-[9px] gap-0.5' : 'text-[11px] gap-1',
        className
      )}
    >
      <span className="relative">
        <Crown className={cn(
          "text-amber-500",
          size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
        )} />
        <span className="absolute inset-0 animate-ping opacity-30">
          <Crown className={cn(
            "text-amber-400",
            size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
          )} />
        </span>
      </span>
      <span
        className="bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 bg-clip-text text-transparent"
        style={{
          backgroundSize: '200% 100%',
          animation: 'shimmer-badge 2.5s linear infinite',
        }}
      >
        PRO
      </span>
      <style>{`
        @keyframes shimmer-badge {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </span>
  );
};
