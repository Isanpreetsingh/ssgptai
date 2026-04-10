import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, Download, Loader2, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface RealityCheckModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const RealityCheckModal: React.FC<RealityCheckModalProps> = ({ open, onOpenChange }) => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [response, setResponse] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Max 10MB', variant: 'destructive' });
      return;
    }
    setMimeType(file.type || 'image/jpeg');
    setImagePreview(URL.createObjectURL(file));
    setResponse(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImageBase64(result.split(',')[1]);
    };
    reader.readAsDataURL(file);
  }, [toast]);

  const handleAnalyze = async () => {
    if (!imageBase64) return;
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('reality-check', {
        body: { imageBase64, mimeType },
      });
      if (error) throw error;
      setResponse(data.response);
    } catch (err) {
      toast({ title: 'Analysis Failed', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(cardRef.current, { backgroundColor: '#0a0a0a', scale: 2 });
      const link = document.createElement('a');
      link.download = `reality-check-${Date.now()}.png`;
      link.href = canvas.toDataURL();
      link.click();
    } catch {
      toast({ title: 'Download failed', description: 'Could not generate image', variant: 'destructive' });
    }
  };

  const handleReset = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setImageBase64(null);
    setResponse(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-background/95 backdrop-blur-2xl border-red-500/20">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center">
              <Camera className="w-4 h-4 text-white" />
            </div>
            Reality Check
            <span className="text-xs text-muted-foreground font-normal">Savage Lens</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {!imagePreview ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="border-2 border-dashed border-red-500/30 rounded-2xl p-12 text-center cursor-pointer hover:border-red-500/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="w-12 h-12 mx-auto text-red-500/50 mb-4" />
              <p className="text-sm font-medium text-foreground">Drop your screenshot here</p>
              <p className="text-xs text-muted-foreground mt-1">Bank accounts, screen time, texts — we'll roast it all</p>
            </motion.div>
          ) : (
            <div className="space-y-4">
              {/* Citation Card */}
              <div ref={cardRef} className="rounded-2xl overflow-hidden border border-border/40 bg-card/80">
                <div className="relative">
                  <img src={imagePreview} alt="Reality Check" className="w-full max-h-[300px] object-cover" />
                  <button onClick={handleReset} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {response && (
                  <div className="p-5 space-y-3">
                    <div className="whitespace-pre-wrap text-sm text-foreground leading-relaxed">{response}</div>
                    <div className="pt-3 border-t border-border/30 flex items-center justify-between">
                      <span className="text-[10px] text-muted-foreground">Powered by Sanpreet Singh</span>
                      <span className="text-[10px] text-red-500 font-medium">SSGPT Reality Check</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                {!response ? (
                  <Button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="flex-1 rounded-full bg-gradient-to-r from-red-500 to-orange-600 text-white font-semibold"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Judging you...
                      </>
                    ) : (
                      '🔥 Get Reality Checked'
                    )}
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" onClick={handleDownload} className="rounded-full gap-2">
                      <Download className="w-4 h-4" />
                      Save Card
                    </Button>
                    <Button variant="outline" onClick={handleReset} className="rounded-full gap-2">
                      <Camera className="w-4 h-4" />
                      New Check
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
      </DialogContent>
    </Dialog>
  );
};
