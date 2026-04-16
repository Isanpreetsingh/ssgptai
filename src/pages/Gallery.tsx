import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, Trash2, X, Copy, Image, Video, Loader2, FolderOpen, Share2
} from 'lucide-react';
import { toast as sonnerToast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

interface Creation {
  id: string;
  type: 'image' | 'video';
  url: string;
  prompt: string;
  metadata: any;
  created_at: string;
}

const Gallery: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [creations, setCreations] = useState<Creation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Creation | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchCreations = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('user_creations')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (!error && data) setCreations(data as Creation[]);
    setLoading(false);
  };

  useEffect(() => { fetchCreations(); }, [user]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    const { error } = await supabase.from('user_creations').delete().eq('id', id);
    if (!error) {
      setCreations(prev => prev.filter(c => c.id !== id));
      toast({ title: '🗑️ Deleted', description: 'Creation removed from your depot.' });
    }
    setDeleting(null);
  };

  const copyPrompt = (prompt: string) => {
    navigator.clipboard.writeText(prompt);
    toast({ title: '📋 Copied!', description: 'Original prompt copied to clipboard.' });
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full blur-[150px] opacity-[0.07] dark:opacity-[0.12]" style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-15%', right: '-10%' }} />
        <div className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-[0.05] dark:opacity-[0.08]" style={{ background: 'radial-gradient(circle, hsl(270 80% 62%) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }} />
        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/chat')} className="rounded-xl h-9 w-9">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <FolderOpen className="w-4.5 h-4.5 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">My Depot</h1>
                <p className="text-[10px] text-muted-foreground">{creations.length} creations</p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 relative z-10">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : creations.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-20 space-y-4">
            <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mx-auto">
              <FolderOpen className="w-10 h-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-bold">Your Depot is Empty</h2>
            <p className="text-sm text-muted-foreground">Generated images and videos will appear here automatically.</p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => navigate('/chat')} className="rounded-full">Generate Images</Button>
              <Button onClick={() => navigate('/video-studio')} variant="outline" className="rounded-full">Video Studio</Button>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {creations.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.03 }}
                className="group relative rounded-2xl border border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl overflow-hidden cursor-pointer hover:border-primary/30 hover:shadow-[0_0_30px_hsl(var(--primary)/0.1)] transition-all duration-300"
                onClick={() => setSelectedItem(item)}
              >
                {item.type === 'image' ? (
                  <img src={item.url} alt={item.prompt} className="w-full aspect-square object-cover" />
                ) : (
                  <div className="relative w-full aspect-square bg-black flex items-center justify-center">
                    <Video className="w-10 h-10 text-white/40" />
                    <Badge className="absolute top-2 left-2 text-[9px] bg-purple-500/80">VIDEO</Badge>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                  <p className="text-white text-xs line-clamp-2">{item.prompt}</p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  {deleting === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      {/* Viewer Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4"
            onClick={() => setSelectedItem(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="max-w-3xl w-full bg-card rounded-3xl border border-border/30 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-border/30 flex items-center justify-between">
                <Badge variant="outline" className="text-[10px]">
                  {selectedItem.type === 'image' ? <Image className="w-3 h-3 mr-1" /> : <Video className="w-3 h-3 mr-1" />}
                  {selectedItem.type.toUpperCase()}
                </Badge>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" className="rounded-lg h-8 text-xs gap-1" onClick={() => copyPrompt(selectedItem.prompt)}>
                    <Copy className="w-3 h-3" /> Copy Original Prompt
                  </Button>
                  {selectedItem.type === 'image' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg h-8 text-xs gap-1 border-purple-500/30 text-purple-500 hover:bg-purple-500/10"
                      onClick={() => {
                        // Store as style reference for Video Studio
                        localStorage.setItem('style-transfer-ref', JSON.stringify({
                          url: selectedItem.url,
                          prompt: selectedItem.prompt,
                          addedAt: new Date().toISOString(),
                        }));
                        sonnerToast.success('Saved to Style Transfer Depot', {
                          description: 'This image will be available as a reference in Video Studio.',
                        });
                      }}
                    >
                      <Share2 className="w-3 h-3" /> Use as Style Ref
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSelectedItem(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="p-4">
                {selectedItem.type === 'image' ? (
                  <img src={selectedItem.url} alt={selectedItem.prompt} className="w-full rounded-xl max-h-[70vh] object-contain" />
                ) : (
                  <video src={selectedItem.url} controls autoPlay className="w-full rounded-xl max-h-[70vh] bg-black" />
                )}
              </div>
              <div className="p-4 border-t border-border/30">
                <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">Prompt:</span> {selectedItem.prompt}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Gallery;
