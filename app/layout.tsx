import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GeoTimeline',
  description:
    'An interactive historical world map: scrub through 1900-1999 and explore landmark events.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
