import React from 'react';
import { Link } from 'react-router-dom';
import { Separator } from '@/components/ui/separator';

export const Footer: React.FC = () => {
  const links = [
    { label: 'Privacy Policy', to: '/privacy-policy' },
    { label: 'Terms of Service', to: '/terms' },
    { label: 'Disclaimer', to: '/disclaimer' },
    { label: 'AI Usage Policy', to: '/ai-usage-policy' },
    { label: 'About', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  return (
    <footer className="border-t border-border bg-background/80 backdrop-blur-sm mt-auto">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
          {links.map((link, i) => (
            <React.Fragment key={link.to}>
              {i > 0 && <span className="hidden sm:inline text-border">|</span>}
              <Link to={link.to} className="hover:text-primary transition-colors">
                {link.label}
              </Link>
            </React.Fragment>
          ))}
        </div>
        <p className="text-center text-xs text-muted-foreground mt-4">
          © 2026 SSGPT. All rights reserved.
        </p>
      </div>
    </footer>
  );
};
