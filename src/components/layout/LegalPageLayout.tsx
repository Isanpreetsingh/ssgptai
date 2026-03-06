import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';

interface LegalPageLayoutProps {
  title: string;
  children: React.ReactNode;
}

export const LegalPageLayout: React.FC<LegalPageLayoutProps> = ({ title, children }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <img
              src="/lovable-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png"
              alt="SSGPT Logo"
              className="w-7 h-7 rounded-full"
            />
            <span className="font-semibold bg-gradient-primary bg-clip-text text-transparent">SSGPT</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 sm:py-12">
        <h1 className="text-3xl sm:text-4xl font-bold mb-8 bg-gradient-primary bg-clip-text text-transparent">
          {title}
        </h1>
        <div className="prose prose-sm sm:prose-base dark:prose-invert max-w-none space-y-6 text-foreground/90">
          {children}
        </div>
      </main>

      <Footer />
    </div>
  );
};
