import type { Metadata } from 'next';
import { Bricolage_Grotesque, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Keycraft — Touch Typing Games & Mastery Studio',
  description:
    'Master touch typing and boost typing speed through arcade defense, competitive racing, boss battles, adaptive weak-key drills, N-gram training, and calibrated AI coaching.',
  openGraph: {
    title: 'Keycraft — Touch Typing Games & Mastery Studio',
    description:
      'Master touch typing and boost typing speed through arcade defense, competitive racing, boss battles, adaptive weak-key drills, N-gram training, and calibrated AI coaching.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Keycraft — Touch Typing Games & Mastery Studio',
    description:
      'Master touch typing and boost typing speed through arcade defense, competitive racing, boss battles, adaptive weak-key drills, N-gram training, and calibrated AI coaching.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body
        data-state="title"
        suppressHydrationWarning
        className="bg-[#0F1116] text-[#F4F1EA] font-sans antialiased selection:bg-[#E08B3E]/30 selection:text-[#F4F1EA] overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
