import type { Metadata } from 'next';
import { Goldman, DM_Sans, DM_Mono } from 'next/font/google';
import './globals.css';

const goldman = Goldman({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-goldman' });
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' });
const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-mono' });

export const metadata: Metadata = {
  title: 'Paralelo Hub',
  description: 'CRM y control de proyectos de Paralelo Studio',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={`${goldman.variable} ${dmSans.variable} ${dmMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
