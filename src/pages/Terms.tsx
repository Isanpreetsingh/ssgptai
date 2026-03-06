import React from 'react';
import { LegalPageLayout } from '@/components/layout/LegalPageLayout';

const Terms: React.FC = () => (
  <LegalPageLayout title="Terms of Service">
    <p>By using SSGPT you agree to these Terms of Service.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Service Description</h2>
    <p>SSGPT is an AI-powered assistant designed to help users with questions, coding, explanations, creative tasks, and productivity.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">User Accounts</h2>
    <p>Users are responsible for maintaining the security of their accounts. Accounts may be suspended if misuse occurs.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Acceptable Use</h2>
    <p>Users may not use SSGPT to break laws, generate harmful or abusive content, attempt to hack the platform, or impersonate another individual.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">AI Limitations</h2>
    <p>AI responses may sometimes contain errors or outdated information. Do not rely on SSGPT for medical, financial, or legal decisions.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Service Availability</h2>
    <p>SSGPT may update or modify features without prior notice.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Contact</h2>
    <p>Email: <a href="mailto:ssgptai@gmail.com" className="text-primary hover:underline">ssgptai@gmail.com</a></p>
  </LegalPageLayout>
);

export default Terms;
