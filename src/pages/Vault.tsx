import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  StickyNote,
  Bookmark,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Pencil,
  Copy,
  Check,
  Upload,
  ArrowLeft,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Loader2,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type VaultKind = 'memory' | 'snippet' | 'saved_message' | 'pinned_file';

interface VaultEntry {
  id: string;
  user_id: string;
  kind: VaultKind;
  title: string | null;
  content: string;
  tags: string[];
  is_active: boolean;
  file_url: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  source_conversation_id: string | null;
  metadata: any;
  created_at: string;
  updated_at: string;
}

const tabsMeta: Array<{
  value: VaultKind;
  label: string;
  icon: React.ComponentType<any>;
  hint: string;
}> = [
  {
    value: 'memory',
    label: 'Memories',
    icon: Brain,
    hint: 'Facts about you. Active memories are auto-injected into every chat.',
  },
  {
    value: 'snippet',
    label: 'Snippets',
    icon: StickyNote,
    hint: 'Reusable text and code snippets. Copy them anytime.',
  },
  {
    value: 'saved_message',
    label: 'Saved Replies',
    icon: Bookmark,
    hint: 'AI responses you bookmarked from chat.',
  },
  {
    value: 'pinned_file',
    label: 'Pinned Files',
    icon: Paperclip,
    hint: 'Documents pinned as context for every chat.',
  },
];

const Vault: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<VaultKind>('memory');
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<VaultEntry> | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const loadEntries = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('vault_entries')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });
    if (error) {
      toast.error('Failed to load vault');
    } else {
      setEntries((data as VaultEntry[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const filtered = useMemo(() => {
    return entries
      .filter((e) => e.kind === activeTab)
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          (e.title || '').toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          (e.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [entries, activeTab, search]);

  const counts = useMemo(() => {
    const c: Record<VaultKind, number> = {
      memory: 0,
      snippet: 0,
      saved_message: 0,
      pinned_file: 0,
    };
    for (const e of entries) c[e.kind] = (c[e.kind] || 0) + 1;
    return c;
  }, [entries]);

  const openNewEditor = () => {
    setEditing({
      kind: activeTab,
      title: '',
      content: '',
      tags: [],
      is_active: true,
    });
    setEditorOpen(true);
  };

  const openEdit = (entry: VaultEntry) => {
    setEditing({ ...entry });
    setEditorOpen(true);
  };

  const handleSave = async () => {
    if (!user || !editing) return;
    const content = (editing.content || '').trim();
    if (!content && editing.kind !== 'pinned_file') {
      toast.error('Content cannot be empty');
      return;
    }
    setSaving(true);
    try {
      if (editing.id) {
        const { error } = await supabase
          .from('vault_entries')
          .update({
            title: editing.title || null,
            content,
            tags: editing.tags || [],
            is_active: editing.is_active ?? true,
          })
          .eq('id', editing.id);
        if (error) throw error;
        toast.success('Saved');
      } else {
        const { error } = await supabase.from('vault_entries').insert({
          user_id: user.id,
          kind: editing.kind as VaultKind,
          title: editing.title || null,
          content,
          tags: editing.tags || [],
          is_active: editing.is_active ?? true,
        });
        if (error) throw error;
        toast.success('Added to Vault');
      }
      setEditorOpen(false);
      setEditing(null);
      await loadEntries();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: VaultEntry) => {
    if (!confirm('Delete this entry?')) return;
    const { error } = await supabase.from('vault_entries').delete().eq('id', entry.id);
    if (error) {
      toast.error('Failed to delete');
      return;
    }
    if (entry.file_url && entry.kind === 'pinned_file' && user) {
      // best-effort: extract storage path after bucket name
      const marker = '/vault-files/';
      const idx = entry.file_url.indexOf(marker);
      if (idx >= 0) {
        const path = entry.file_url.slice(idx + marker.length).split('?')[0];
        await supabase.storage.from('vault-files').remove([decodeURIComponent(path)]).catch(() => {});
      }
    }
    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    toast.success('Deleted');
  };

  const toggleActive = async (entry: VaultEntry) => {
    const next = !entry.is_active;
    setEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, is_active: next } : e))
    );
    const { error } = await supabase
      .from('vault_entries')
      .update({ is_active: next })
      .eq('id', entry.id);
    if (error) {
      toast.error('Failed to update');
      // revert
      setEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, is_active: !next } : e))
      );
    }
  };

  const copyContent = async (entry: VaultEntry) => {
    await navigator.clipboard.writeText(entry.content);
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleFileUpload = async (file: File) => {
    if (!user) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File too large (max 10MB)');
      return;
    }
    setUploadingFile(true);
    try {
      // Parse to text via existing edge function
      const fileContent = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          resolve(base64);
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const { data: parsed, error: parseErr } = await supabase.functions.invoke(
        'parse-document',
        {
          body: { fileContent, fileName: file.name, fileType: file.type },
        }
      );
      if (parseErr) throw parseErr;
      const text = (parsed?.text || parsed?.content || '').toString();
      if (!text.trim()) throw new Error('Could not extract text from file');

      // Upload original file to storage
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await supabase.storage
        .from('vault-files')
        .upload(path, file, { upsert: false, contentType: file.type });
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage
        .from('vault-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365);

      const { error: insErr } = await supabase.from('vault_entries').insert({
        user_id: user.id,
        kind: 'pinned_file',
        title: file.name,
        content: text.substring(0, 50000),
        file_url: signed?.signedUrl || null,
        file_name: file.name,
        file_mime: file.type,
        file_size: file.size,
        is_active: true,
        tags: [],
      });
      if (insErr) throw insErr;
      toast.success('File pinned to Vault');
      await loadEntries();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to pin file');
    } finally {
      setUploadingFile(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/chat')}
              className="rounded-xl"
              aria-label="Back to chat"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Memory Vault
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Persistent knowledge SSGPT remembers across every conversation.
              </p>
            </div>
          </div>
          <Button onClick={openNewEditor} className="gap-2 rounded-xl">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add</span>
          </Button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as VaultKind)}>
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full h-auto p-1 rounded-xl">
            {tabsMeta.map((t) => {
              const Icon = t.icon;
              return (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="flex items-center gap-2 py-2.5 rounded-lg data-[state=active]:shadow-sm"
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-xs sm:text-sm">{t.label}</span>
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
                    {counts[t.value]}
                  </Badge>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {tabsMeta.map((t) => (
            <TabsContent key={t.value} value={t.value} className="mt-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <p className="text-xs sm:text-sm text-muted-foreground">{t.hint}</p>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Search ${t.label.toLowerCase()}...`}
                    className="pl-9 rounded-xl"
                  />
                </div>
              </div>

              {t.value === 'pinned_file' && (
                <Card className="p-4 border-dashed border-2 rounded-xl">
                  <label className="flex flex-col sm:flex-row items-center gap-3 cursor-pointer">
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.txt,.md,.json,.csv,.docx,.doc"
                      disabled={uploadingFile}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      {uploadingFile ? (
                        <Loader2 className="h-5 w-5 text-primary animate-spin" />
                      ) : (
                        <Upload className="h-5 w-5 text-primary" />
                      )}
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                      <p className="font-medium text-sm">
                        {uploadingFile ? 'Pinning...' : 'Pin a document'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        PDF, DOCX, TXT, MD, JSON, CSV up to 10MB. Available in every chat.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-xl"
                      disabled={uploadingFile}
                      asChild={false}
                      onClick={(e) => {
                        (e.currentTarget.previousElementSibling?.parentElement?.querySelector(
                          'input[type="file"]'
                        ) as HTMLInputElement | null)?.click();
                      }}
                    >
                      Choose
                    </Button>
                  </label>
                </Card>
              )}

              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filtered.length === 0 ? (
                <Card className="p-10 rounded-xl text-center border-dashed">
                  <div className="w-12 h-12 rounded-2xl bg-muted/60 flex items-center justify-center mx-auto mb-3">
                    <t.icon className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <p className="font-medium text-sm">No {t.label.toLowerCase()} yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t.value === 'memory' &&
                      'Add facts like "I prefer concise answers" or "I run a SaaS startup".'}
                    {t.value === 'snippet' && 'Save reusable text or code blocks.'}
                    {t.value === 'saved_message' &&
                      'Use the bookmark icon on any AI reply to save it here.'}
                    {t.value === 'pinned_file' &&
                      'Pin documents to make them available as context in every chat.'}
                  </p>
                  {t.value !== 'pinned_file' && (
                    <Button onClick={openNewEditor} variant="outline" className="mt-4 rounded-xl">
                      <Plus className="h-4 w-4 mr-2" /> Add your first
                    </Button>
                  )}
                </Card>
              ) : (
                <div className="grid gap-3">
                  <AnimatePresence initial={false}>
                    {filtered.map((entry) => (
                      <motion.div
                        key={entry.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                      >
                        <Card
                          className={cn(
                            'p-4 rounded-xl transition-all hover:shadow-md',
                            (entry.kind === 'memory' || entry.kind === 'pinned_file') &&
                              !entry.is_active &&
                              'opacity-60'
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                                {entry.title && (
                                  <h3 className="font-semibold text-sm truncate">
                                    {entry.title}
                                  </h3>
                                )}
                                {entry.kind === 'pinned_file' && (
                                  <Badge variant="outline" className="gap-1 text-[10px]">
                                    <FileText className="h-3 w-3" />
                                    {entry.file_mime?.split('/')[1] || 'file'}
                                  </Badge>
                                )}
                                {(entry.tags || []).map((tag) => (
                                  <Badge
                                    key={tag}
                                    variant="secondary"
                                    className="text-[10px]"
                                  >
                                    #{tag}
                                  </Badge>
                                ))}
                              </div>
                              <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-4">
                                {entry.content || (entry.file_name ?? '')}
                              </p>
                              <p className="text-[10px] text-muted-foreground mt-2">
                                Updated {new Date(entry.updated_at).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {(entry.kind === 'memory' ||
                                entry.kind === 'pinned_file') && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg"
                                  onClick={() => toggleActive(entry)}
                                  title={
                                    entry.is_active
                                      ? 'Active in chats — click to disable'
                                      : 'Disabled — click to enable'
                                  }
                                >
                                  {entry.is_active ? (
                                    <ToggleRight className="h-4 w-4 text-primary" />
                                  ) : (
                                    <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                                  )}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg"
                                onClick={() => copyContent(entry)}
                                title="Copy content"
                              >
                                {copiedId === entry.id ? (
                                  <Check className="h-4 w-4 text-primary" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                              {entry.kind !== 'pinned_file' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg"
                                  onClick={() => openEdit(entry)}
                                  title="Edit"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
                                onClick={() => handleDelete(entry)}
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing?.id ? 'Edit' : 'Add'}{' '}
              {tabsMeta.find((t) => t.value === editing?.kind)?.label.replace(/s$/, '') ||
                'Entry'}
            </DialogTitle>
            <DialogDescription>
              {editing?.kind === 'memory' &&
                'This will be remembered and sent as context in every chat while active.'}
              {editing?.kind === 'snippet' && 'A reusable note or code snippet.'}
              {editing?.kind === 'saved_message' && 'Bookmarked AI response.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Title (optional)
              </label>
              <Input
                value={editing?.title || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, title: e.target.value } : p))
                }
                placeholder={
                  editing?.kind === 'memory' ? 'e.g. My role' : 'Short label'
                }
                className="rounded-xl mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Content
              </label>
              <Textarea
                value={editing?.content || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, content: e.target.value } : p))
                }
                placeholder={
                  editing?.kind === 'memory'
                    ? 'I am a founder building SSGPT. I prefer terse answers and code in TypeScript.'
                    : 'Paste content...'
                }
                rows={6}
                className="rounded-xl mt-1 resize-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Tags (comma separated)
              </label>
              <Input
                value={(editing?.tags || []).join(', ')}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          tags: e.target.value
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean),
                        }
                      : p
                  )
                }
                placeholder="work, preferences"
                className="rounded-xl mt-1"
              />
            </div>
            {(editing?.kind === 'memory' || editing?.kind === 'pinned_file') && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing?.is_active ?? true}
                  onChange={(e) =>
                    setEditing((p) =>
                      p ? { ...p, is_active: e.target.checked } : p
                    )
                  }
                  className="rounded"
                />
                <span className="text-sm">Active (inject into AI context)</span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing?.id ? 'Save' : 'Add to Vault'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Vault;
