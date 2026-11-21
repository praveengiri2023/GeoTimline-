import type { Metadata } from 'next';
import { Newsreader, Noto_Sans_Devanagari, Source_Sans_3 } from 'next/font/google';
import './globals.css';

// Self-hosted at build time by next/font (no request to Google at runtime).
const serif = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
});
const sans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-source-sans',
  display: 'swap',
});
// Hindi titles and stories: the Latin faces have no Devanagari glyphs.
const devanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600'],
  variable: '--font-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GeoTimeline',
  description:
    'An interactive historical world map: scrub through 1900-1999 and explore landmark events.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${devanagari.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
