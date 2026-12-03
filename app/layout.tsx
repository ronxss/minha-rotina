import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './globals.css';
import { ColorSchemeScript, mantineHtmlProps } from '@mantine/core';
import Providers from '@/components/Providers';

export const metadata = {
  title: 'Minha Rotina',
  description: 'Rotina, agenda, dieta e marmitas, finanças e vendas Claro, com clima de Uberlândia e Alexa.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Rotina', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' }
};

export const viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f8f9fa' }, { media: '(prefers-color-scheme: dark)', color: '#1f1f1f' }]
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
