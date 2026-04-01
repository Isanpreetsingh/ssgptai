export interface RankInfo {
  title: string;
  emoji: string;
  minPoints: number;
  maxPoints: number;
  isGodLevel: boolean;
}

export const RANKS: RankInfo[] = [
  { title: 'Noob Architect', emoji: '🐣', minPoints: 0, maxPoints: 100, isGodLevel: false },
  { title: 'Prompt Engineer', emoji: '🛠️', minPoints: 101, maxPoints: 500, isGodLevel: false },
  { title: 'SSGPT Elite', emoji: '🔥', minPoints: 501, maxPoints: 1500, isGodLevel: false },
  { title: 'Cinematic Legend', emoji: '🎬', minPoints: 1501, maxPoints: 4000, isGodLevel: false },
  { title: 'Master Architect', emoji: '🏗️', minPoints: 4001, maxPoints: 8000, isGodLevel: false },
  { title: 'AI Overlord', emoji: '🛸', minPoints: 8001, maxPoints: 15000, isGodLevel: false },
  { title: 'God-Level Creator', emoji: '👑', minPoints: 15001, maxPoints: Infinity, isGodLevel: true },
];

export const getRank = (points: number): RankInfo => {
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (points >= RANKS[i].minPoints) return RANKS[i];
  }
  return RANKS[0];
};

export const getProgressToNextRank = (points: number): number => {
  const current = getRank(points);
  if (current.isGodLevel) return 100;
  const nextRank = RANKS[RANKS.indexOf(current) + 1];
  if (!nextRank) return 100;
  const progress = ((points - current.minPoints) / (nextRank.minPoints - current.minPoints)) * 100;
  return Math.min(Math.max(progress, 0), 100);
};
