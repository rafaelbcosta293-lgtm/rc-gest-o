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

// Abertura em vidro (pedido do dono, 22 dez 2026): só quando a app abre
// a partir do ecrã principal (modo "standalone") e uma vez por sessão.
// Corre antes de a página aparecer: decide se mostra a abertura e, se
// sim, marca a saída (transição suave) e o fim (some de vez). Usa um
// atributo data- no <html>, que o React não gere, e transições (que
// guardam o estado final) em vez de animações com "forwards".
const SCRIPT_ABERTURA = `(function(){var h=document.documentElement;try{if(!matchMedia('(display-mode: standalone)').matches||sessionStorage.getItem('rc-abertura')){h.dataset.abertura='fim';return}sessionStorage.setItem('rc-abertura','1')}catch(e){h.dataset.abertura='fim';return}var r=matchMedia('(prefers-reduced-motion: reduce)').matches;setTimeout(function(){h.dataset.abertura='sai'},r?250:1150);setTimeout(function(){h.dataset.abertura='fim'},r?600:1800)})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: o script da abertura põe data-abertura no
    // <html> antes de o React arrancar (é de propósito).
    <html lang="pt-PT" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_ABERTURA }} />
      </head>
      <body className="min-h-full">
        <div className="rc-abertura" aria-hidden="true">
          <div className="rc-abertura-vidro">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-dourado.png" alt="" width={626} height={245} className="rc-abertura-logo" />
          </div>
        </div>
        {children}
      </body>
    </html>
  )
}
