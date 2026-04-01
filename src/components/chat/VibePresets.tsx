import React from 'react';
import { cn } from '@/lib/utils';

const VIBE_PRESETS = [
  { id: 'cyberpunk', label: 'Cyberpunk', prompt: 'in cyberpunk style with neon lights, futuristic cityscape, and holographic elements' },
  { id: 'anime', label: 'Anime', prompt: 'in anime art style with vibrant colors and expressive character design' },
  { id: 'hyperrealistic', label: 'Hyper-Realistic', prompt: 'in hyper-realistic photographic style with extreme detail and natural lighting' },
  { id: 'sketch', label: 'Sketch', prompt: 'as a pencil sketch with fine line work, shading, and artistic hatching' },
  { id: '3drender', label: '3D Render', prompt: 'as a 3D rendered scene with volumetric lighting, subsurface scattering, and cinematic composition' },
  { id: 'vaporwave', label: 'Vaporwave', prompt: 'in vaporwave aesthetic with pastel gradients, retro elements, Greek statues, and glitch effects' },
  { id: 'darkcinematic', label: 'Dark Cinematic', prompt: 'in dark cinematic style with dramatic shadows, moody atmosphere, and film grain' },
];

interface VibePresetsProps {
  selectedVibe: string | null;
  onSelectVibe: (vibeId: string | null, prompt: string) => void;
}

export const VibePresets: React.FC<VibePresetsProps> = ({ selectedVibe, onSelectVibe }) => {
  return (
    <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-1">
      {VIBE_PRESETS.map((vibe) => (
        <button
          key={vibe.id}
          onClick={() => {
            if (selectedVibe === vibe.id) {
              onSelectVibe(null, '');
            } else {
              onSelectVibe(vibe.id, vibe.prompt);
            }
          }}
          className={cn(
            "flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-medium transition-all duration-200",
            "border backdrop-blur-sm",
            selectedVibe === vibe.id
              ? "bg-primary/15 border-primary/30 text-primary shadow-[0_0_8px_hsl(var(--primary)/0.2)]"
              : "bg-muted/40 border-border/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          )}
        >
          {vibe.label}
        </button>
      ))}
    </div>
  );
};

export { VIBE_PRESETS };
