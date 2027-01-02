import type { Metadata, Viewport } from 'next';
import ServiceWorkerRegister from '@/components/pwa/ServiceWorkerRegister';
import PwaInstallButton from '@/components/pwa/PwaInstallButton';
import SiteConstructionBanner from '@/components/layout/SiteConstructionBanner';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0F3833',
};

export const metadata: Metadata = {
  title: "Téranga S'cool · Plateforme d'apprentissage",
  description: "Plateforme éducative d'excellence au Sénégal et en Afrique de l'Ouest",
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: "Téranga S'cool",
  },
  icons: {
    icon: '/icons/icon-192.png',
    shortcut: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className="h-full">
      <head>
        <link rel="icon" href="/icons/icon-192.png" type="image/png" />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="min-h-full bg-[#F8F5EE] text-stone-900 antialiased font-sans overflow-x-clip">
        <ServiceWorkerRegister />
        <SiteConstructionBanner />
        {children}
        <PwaInstallButton variant="floating" />
      </body>
    </html>
  );
}
