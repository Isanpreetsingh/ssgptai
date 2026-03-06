import React from 'react';
import { LegalPageLayout } from '@/components/layout/LegalPageLayout';
import { Mail } from 'lucide-react';

const Contact: React.FC = () => (
  <LegalPageLayout title="Contact">
    <p>If you have questions, suggestions, or need support, contact us:</p>
    <div className="flex items-center gap-2 mt-4 p-4 rounded-lg bg-muted">
      <Mail className="h-5 w-5 text-primary" />
      <a href="mailto:ssgptai@gmail.com" className="text-primary hover:underline font-medium">
        ssgptai@gmail.com
      </a>
    </div>
    <p className="mt-4 text-muted-foreground">We aim to respond within 24–48 hours.</p>
  </LegalPageLayout>
);

export default Contact;
