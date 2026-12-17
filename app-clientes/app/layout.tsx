import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'RC Private Fitness Studio', template: '%s · RC Private Fitness Studio' },
  description: 'As suas aulas, treinos e avaliações.',
  robots: { index: false, follow: false },
  appleWebApp: { title: 'RC Studio', statusBarStyle: 'default', capable: true },
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  formatDetection: { telephone: false, date: false, address: false, email: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ef' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  )
}
