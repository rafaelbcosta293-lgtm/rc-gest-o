import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RC Private Fitness Studio',
    short_name: 'RC Studio',
    description: 'As suas aulas, treinos e avaliações.',
    start_url: '/',
    display: 'standalone',
    // Preto, como o fundo do ícone: no ecrã de arranque do Android o
    // logótipo dourado fica a flutuar, sem o quadrado à volta, e liga com
    // a abertura em vidro da app (layout.tsx).
    background_color: '#000000',
    theme_color: '#f5f3ef',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      // Com margem larga para o Android recortar em círculo sem cortar o RC.
      { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
