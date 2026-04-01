import React from 'react';
import { getRank } from '@/lib/ranks';
import { cn } from '@/lib/utils';

interface RankBadgeProps {
  points: number;
  showTitle?: boolean;
  className?: string;
}

export const RankBadge: React.FC<RankBadgeProps> = ({ points, showTitle = true, className }) => {
  const rank = getRank(points);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full",
        rank.isGodLevel
          ? "bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.3)] animate-pulse"
          : "bg-muted text-muted-foreground",
        className
      )}
    >
      <span>{rank.emoji}</span>
      {showTitle && <span>{rank.title}</span>}
    </span>
  );
};
