import type { Metadata } from 'next';
import React from 'react';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'Informes Finales SENA',
  description: 'Gestión de informes finales para instructores y coordinación académica del SENA.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
