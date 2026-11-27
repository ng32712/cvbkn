import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: "Noor — Learn Qur'an. Build Consistency. Grow with Noor.",
  description: "Noor — Your personal Qur'an learning journey. Read, memorize, practice, and grow with AI-powered recitation tracking.",
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Noor',
  },
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon.svg',
  },
  openGraph: {
    title: "Noor — Learn Qur'an. Build Consistency. Grow with Noor.",
    description: "Noor — Your personal Qur'an learning journey. Read, memorize, practice, and grow with AI-powered recitation tracking.",
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "Noor — Learn Qur'an. Build Consistency. Grow with Noor.",
    description: "Noor — Your personal Qur'an learning journey. Read, memorize, practice, and grow with AI-powered recitation tracking.",
  },
};

export const viewport: Viewport = {
  themeColor: '#16352A',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Space+Grotesk:wght@400;500;600;700&family=Amiri+Quran&family=Amiri:wght@400;700&family=Inter:wght@300..700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
