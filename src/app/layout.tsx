import type { Metadata, Viewport } from 'next';
import { Literata, Schibsted_Grotesk } from 'next/font/google';
import { SITE_URL } from '@/lib/site';
import './globals.css';

const schibsted = Schibsted_Grotesk({
  variable: '--font-schibsted',
  subsets: ['latin'],
});

const literata = Literata({
  variable: '--font-literata',
  subsets: ['latin'],
  style: ['normal', 'italic'],
});

const description =
  'A real-time document editor. Everyone types in the same document at once, and Yjs merges the edits.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Collabspace', template: '%s — Collabspace' },
  description,
  openGraph: { title: 'Collabspace', description, siteName: 'Collabspace', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#ffd83d' };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${schibsted.variable} ${literata.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
