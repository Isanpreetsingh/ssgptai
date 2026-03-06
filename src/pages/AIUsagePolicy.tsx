import React from 'react';
import { LegalPageLayout } from '@/components/layout/LegalPageLayout';

const AIUsagePolicy: React.FC = () => (
  <LegalPageLayout title="AI Usage Policy">
    <p>SSGPT is designed to assist users responsibly. Users agree not to use the platform to generate:</p>
    <ul className="list-disc pl-6 space-y-1">
      <li>Harmful or abusive content</li>
      <li>Illegal instructions</li>
      <li>Hate speech or harassment</li>
      <li>Misinformation intended to harm others</li>
    </ul>
    <p className="mt-4">SSGPT may restrict or suspend accounts that violate this policy. The platform aims to promote responsible and ethical AI usage.</p>
  </LegalPageLayout>
);

export default AIUsagePolicy;
