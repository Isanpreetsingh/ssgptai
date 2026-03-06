import React from 'react';
import { LegalPageLayout } from '@/components/layout/LegalPageLayout';

const PrivacyPolicy: React.FC = () => (
  <LegalPageLayout title="Privacy Policy">
    <p>SSGPT values your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, and safeguard information when you use SSGPT.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Information We Collect</h2>
    <ul className="list-disc pl-6 space-y-1">
      <li>Email address used to create your account</li>
      <li>Messages and conversations with the AI</li>
      <li>Usage data such as login time and interaction activity</li>
      <li>Device and browser information for performance and security</li>
    </ul>

    <h2 className="text-xl font-semibold text-foreground mt-8">How We Use Information</h2>
    <ul className="list-disc pl-6 space-y-1">
      <li>Provide AI responses and services</li>
      <li>Store chat history for users</li>
      <li>Improve platform performance and features</li>
      <li>Prevent misuse and maintain security</li>
    </ul>

    <h2 className="text-xl font-semibold text-foreground mt-8">Chat Data</h2>
    <p>Messages sent to SSGPT may be stored to improve services and provide conversation history.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Third Party Services</h2>
    <p>SSGPT may use trusted services such as hosting providers, authentication systems, and AI infrastructure to operate the platform.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Data Security</h2>
    <p>We take reasonable security measures to protect user information, though no system is completely secure.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Children's Privacy</h2>
    <p>Users under 13 should only use SSGPT with parental guidance.</p>

    <h2 className="text-xl font-semibold text-foreground mt-8">Contact</h2>
    <p>Email: <a href="mailto:ssgptai@gmail.com" className="text-primary hover:underline">ssgptai@gmail.com</a></p>
  </LegalPageLayout>
);

export default PrivacyPolicy;
