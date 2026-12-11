import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'NEXUS — Autonomous 30-Day Social Media Agent',
  description: 'Connect Facebook & LinkedIn, enter one 30-day topic, and let AI publish unique daily posts automatically.',
};

export const viewport: Viewport = {
  themeColor: '#09090B',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans bg-[#09090B] text-zinc-100 min-h-screen selection:bg-white selection:text-black">
        {children}
      </body>
    </html>
  );
}
