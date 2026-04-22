import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { X, Copy, Check, Download, Code2, Eye, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useArtifact } from '@/contexts/ArtifactContext';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type ViewMode = 'preview' | 'code';

const extensionFor = (language: string): string => {
  const map: Record<string, string> = {
    html: 'html', svg: 'svg', xml: 'xml', markdown: 'md', md: 'md',
    javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts',
    tsx: 'tsx', jsx: 'jsx', python: 'py', py: 'py',
    json: 'json', css: 'css', bash: 'sh', sh: 'sh', sql: 'sql',
  };
  return map[language.toLowerCase()] || 'txt';
};

export const ArtifactPanel: React.FC = () => {
  const { artifact, isOpen, closeArtifact, updateContent } = useArtifact();
  const { toast } = useToast();
  const [view, setView] = useState<ViewMode>('preview');
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Reset to preview when a new artifact opens
  useEffect(() => {
    if (artifact) {
      setView(artifact.kind === 'code' ? 'code' : 'preview');
      setEditing(false);
    }
  }, [artifact?.id]);

  if (!artifact) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(artifact.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    toast({ title: 'Copied to clipboard' });
  };

  const handleDownload = () => {
    const ext = extensionFor(artifact.language);
    const blob = new Blob([artifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 40) || 'canvas'}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const canPreview = artifact.kind !== 'code';

  const renderPreview = () => {
    if (artifact.kind === 'html') {
      return (
        <iframe
          title="HTML Preview"
          srcDoc={artifact.content}
          sandbox="allow-scripts"
          className="w-full h-full bg-white rounded-md border border-border"
        />
      );
    }
    if (artifact.kind === 'svg') {
      return (
        <div
          className="w-full h-full flex items-center justify-center bg-white rounded-md border border-border p-6 overflow-auto"
          dangerouslySetInnerHTML={{ __html: artifact.content }}
        />
      );
    }
    if (artifact.kind === 'markdown') {
      return (
        <div className="prose prose-sm dark:prose-invert max-w-none p-6 bg-card rounded-md border border-border h-full overflow-auto">
          <ReactMarkdown>{artifact.content}</ReactMarkdown>
        </div>
      );
    }
    return null;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Mobile backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeArtifact}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 lg:hidden"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 240 }}
            className={cn(
              'fixed right-0 top-0 h-full z-50 bg-card border-l border-border flex flex-col shadow-2xl',
              'w-full sm:w-[90%] md:w-[600px] lg:w-[55%] xl:w-[60%]'
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-border bg-background/50 backdrop-blur-sm">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-md bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
                  <Code2 className="w-4 h-4 text-primary-foreground" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold truncate">{artifact.title}</h2>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">{artifact.language}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Button variant="ghost" size="icon" onClick={handleCopy} title="Copy" className="h-8 w-8">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
                <Button variant="ghost" size="icon" onClick={handleDownload} title="Download" className="h-8 w-8">
                  <Download className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={closeArtifact} title="Close" className="h-8 w-8">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/30">
              <div className="flex items-center gap-1">
                {canPreview && (
                  <Button
                    variant={view === 'preview' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setView('preview')}
                    className="h-7 text-xs gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                )}
                <Button
                  variant={view === 'code' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setView('code')}
                  className="h-7 text-xs gap-1"
                >
                  <Code2 className="w-3.5 h-3.5" /> Code
                </Button>
              </div>
              {view === 'code' && (
                <Button
                  variant={editing ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setEditing(e => !e)}
                  className="h-7 text-xs gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" /> {editing ? 'Done' : 'Edit'}
                </Button>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-hidden p-3 bg-background">
              {view === 'preview' && canPreview ? (
                <div className="w-full h-full">{renderPreview()}</div>
              ) : (
                <div className="w-full h-full overflow-auto rounded-md border border-border">
                  {editing ? (
                    <Textarea
                      value={artifact.content}
                      onChange={e => updateContent(e.target.value)}
                      className="w-full h-full min-h-full font-mono text-xs resize-none border-0 rounded-none bg-card focus-visible:ring-0"
                      spellCheck={false}
                    />
                  ) : (
                    <SyntaxHighlighter
                      language={artifact.language}
                      style={oneDark}
                      customStyle={{ margin: 0, padding: '1rem', fontSize: '0.8rem', height: '100%', background: 'hsl(var(--card))' }}
                      wrapLongLines
                    >
                      {artifact.content}
                    </SyntaxHighlighter>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
