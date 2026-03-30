import React from 'react';
import { Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProBadgeProps {
  className?: string;
  size?: 'sm' | 'md';
}

export const ProBadge: React.FC<ProBadgeProps> = ({ className, size = 'sm' }) => {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-bold uppercase tracking-wider",
        "bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 bg-clip-text text-transparent",
        size === 'sm' ? 'text-[9px] gap-0.5' : 'text-[11px] gap-1',
        className
      )}
    >
      <Crown className={cn(
        "text-amber-500",
        size === 'sm' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
      )} />
      PRO
    </span>
  );
};
