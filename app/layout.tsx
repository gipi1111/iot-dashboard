import './globals.css'
import type { Metadata, Viewport } from 'next'
import { ThemeProvider } from './ThemeProvider'
import { LoginGate } from './LoginGate'

export const metadata: Metadata = {
  title: 'IoT Smart Monitor',
  description: 'Real-time sensor dashboard for ATmega328P + ESP32',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Smart Monitor',
  },
}

export const viewport: Viewport = {
  themeColor: '#6366f1',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').then(
                    reg => console.log('SW registered:', reg),
                    err => console.log('SW registration failed:', err)
                  );
                });
              }
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-base-100 text-base-content antialiased">
        <ThemeProvider>
          <LoginGate>{children}</LoginGate>
        </ThemeProvider>
      </body>
    </html>
  )
}
