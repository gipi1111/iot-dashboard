import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'IoT Smart Monitor',
  description: 'Real-time sensor dashboard for ATmega328P + ESP32',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-dark-900 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  )
}