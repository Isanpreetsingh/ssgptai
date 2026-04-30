import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor, { OnMount } from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import { X, Copy, Check, Download, Code2, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    rust: 'rs', go: 'go', java: 'java', cpp: 'cpp', c: 'c',
    php: 'php', ruby: 'rb', swift: 'swift', kotlin: 'kt',
  };
  return map[language.toLowerCase()] || 'txt';
};

// Map our language tokens to Monaco's language IDs
const monacoLanguageFor = (language: string): string => {
  const lang = language.toLowerCase();
  const map: Record<string, string> = {
    js: 'javascript', jsx: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', sh: 'shell', bash: 'shell',
    md: 'markdown', svg: 'xml',
    rs: 'rust', kt: 'kotlin', rb: 'ruby',
    'c++': 'cpp', 'objective-c': 'objective-c',
  };
  return map[lang] || lang || 'plaintext';
};

export const ArtifactPanel: React.FC = () => {
  const { artifact, isOpen, closeArtifact, updateContent } = useArtifact();
  const { toast } = useToast();
  const [view, setView] = useState<ViewMode>('code');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (artifact) {
      setView(artifact.kind === 'code' ? 'code' : 'preview');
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

  // Configure the Aeterna Obsidian Slab Monaco theme on mount
  const handleEditorMount: OnMount = (_editor, monaco) => {
    monaco.editor.defineTheme('aeterna-obsidian', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'e8e8f0', background: '070612' },
        { token: 'comment', foreground: '5a5a78', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'ffbf00' },
        { token: 'string', foreground: 'ffd966' },
        { token: 'number', foreground: 'ffe599' },
        { token: 'type', foreground: 'a8c5ff' },
        { token: 'function', foreground: 'ffbf00' },
        { token: 'variable', foreground: 'e8e8f0' },
      ],
      colors: {
        'editor.background': '#070612',
        'editor.foreground': '#e8e8f0',
        'editor.lineHighlightBackground': '#10101f',
        'editor.lineHighlightBorder': '#10101f',
        'editorLineNumber.foreground': '#3a3a55',
        'editorLineNumber.activeForeground': '#FFBF00',
        'editorCursor.foreground': '#FFBF00',
        'editor.selectionBackground': '#FFBF0033',
        'editor.inactiveSelectionBackground': '#FFBF0022',
        'editor.findMatchBackground': '#FFBF0055',
        'editor.findMatchHighlightBackground': '#FFBF0033',
        'editorIndentGuide.background': '#1a1a2e',
        'editorIndentGuide.activeBackground': '#FFBF0044',
        'editorWidget.background': '#070612',
        'editorWidget.border': '#ffffff14',
        'editorSuggestWidget.background': '#070612',
        'editorSuggestWidget.border': '#ffffff14',
        'editorSuggestWidget.selectedBackground': '#FFBF0022',
        'scrollbarSlider.background': '#FFBF0022',
        'scrollbarSlider.hoverBackground': '#FFBF0044',
        'scrollbarSlider.activeBackground': '#FFBF0066',
      },
    });
    _editor.updateOptions({ theme: 'aeterna-obsidian' } as any);
    monaco.editor.setTheme('aeterna-obsidian');
  };

  const canPreview = artifact.kind !== 'code';

  const renderPreview = () => {
    if (artifact.kind === 'html') {
      return (
        <iframe
          title="HTML Preview"
          srcDoc={artifact.content}
          sandbox="allow-scripts"
          className="w-full h-full bg-white rounded-lg border border-white/10"
        />
      );
    }
    if (artifact.kind === 'svg') {
      return (
        <div
          className="w-full h-full flex items-center justify-center bg-white rounded-lg border border-white/10 p-6 overflow-auto"
          dangerouslySetInnerHTML={{ __html: artifact.content }}
        />
      );
    }
    if (artifact.kind === 'markdown') {
      return (
        <div className="prose prose-sm prose-invert max-w-none p-6 bg-[#070612] rounded-lg border border-white/[0.05] h-full overflow-auto">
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
            className="fixed inset-0 bg-black/70 backdrop-blur-md z-40 lg:hidden"
          />
          <motion.aside
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 260 }}
            className={cn(
              'fixed right-0 top-0 h-full z-50 flex flex-col shadow-2xl',
              'bg-[#070612]/95 backdrop-blur-2xl',
              'border-l border-white/[0.05]',
              'w-full sm:w-[90%] md:w-[600px]',
              // On lg+, AppLayout shifts the chat to make room — panel takes 60% of viewport
              'lg:w-[60vw] lg:max-w-[60vw]'
            )}
            style={{
              boxShadow: '-30px 0 60px -20px rgba(0,0,0,0.8), inset 1px 0 0 rgba(255,191,0,0.08)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-white/[0.05] bg-black/40 backdrop-blur-xl">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #FFBF00 0%, #b88600 100%)',
                    boxShadow: '0 0 20px rgba(255,191,0,0.4)',
                  }}
                >
                  <Code2 className="w-4 h-4 text-black" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold truncate text-white">{artifact.title}</h2>
                  <p className="text-[10px] text-[#FFBF00]/80 uppercase tracking-[0.18em] font-mono">
                    Aeterna Code Canvas · {artifact.language}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleCopy}
                  title="Copy code"
                  className="h-8 w-8 text-white/70 hover:text-[#FFBF00] hover:bg-[#FFBF00]/10"
                >
                  {copied ? <Check className="w-4 h-4 text-[#FFBF00]" /> : <Copy className="w-4 h-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDownload}
                  title="Download"
                  className="h-8 w-8 text-white/70 hover:text-[#FFBF00] hover:bg-[#FFBF00]/10"
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={closeArtifact}
                  title="Close canvas"
                  className="h-8 w-8 text-white/70 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Toolbar */}
            {canPreview && (
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.05] bg-black/30">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setView('preview')}
                    className={cn(
                      'h-7 text-xs gap-1.5 transition-all',
                      view === 'preview'
                        ? 'bg-[#FFBF00]/15 text-[#FFBF00] hover:bg-[#FFBF00]/20'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    )}
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setView('code')}
                    className={cn(
                      'h-7 text-xs gap-1.5 transition-all',
                      view === 'code'
                        ? 'bg-[#FFBF00]/15 text-[#FFBF00] hover:bg-[#FFBF00]/20'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    )}
                  >
                    <Code2 className="w-3.5 h-3.5" /> Code
                  </Button>
                </div>
                <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">
                  Editable
                </div>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-hidden bg-[#070612]">
              {view === 'preview' && canPreview ? (
                <div className="w-full h-full p-3">{renderPreview()}</div>
              ) : (
                <div className="w-full h-full">
                  <Editor
                    height="100%"
                    language={monacoLanguageFor(artifact.language)}
                    value={artifact.content}
                    onChange={(val) => updateContent(val ?? '')}
                    onMount={handleEditorMount}
                    theme="vs-dark"
                    options={{
                      fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 13,
                      lineHeight: 1.65,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      smoothScrolling: true,
                      cursorBlinking: 'smooth',
                      cursorSmoothCaretAnimation: 'on',
                      renderLineHighlight: 'all',
                      padding: { top: 16, bottom: 16 },
                      fontLigatures: true,
                      tabSize: 2,
                      wordWrap: 'on',
                      automaticLayout: true,
                      scrollbar: {
                        verticalScrollbarSize: 10,
                        horizontalScrollbarSize: 10,
                      },
                    }}
                    loading={
                      <div className="w-full h-full flex items-center justify-center bg-[#070612]">
                        <div className="text-[#FFBF00]/60 text-xs font-mono uppercase tracking-[0.2em] animate-pulse">
                          Loading Aeterna Engine…
                        </div>
                      </div>
                    }
                  />
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
