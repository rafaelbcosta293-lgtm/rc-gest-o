import { getImageProps } from 'next/image'

// Logótipo (626×245 no ficheiro, sem margens). No modo escuro do telemóvel
// troca sozinho para a versão dourada; `claro` força sempre a dourada.
export default function Marca({ largura = 150, claro = false }: { largura?: number; claro?: boolean }) {
  const comum = { alt: 'RC Private Fitness Studio', width: largura, height: Math.round((largura * 245) / 626), priority: true }
  const {
    props: { srcSet: dourado },
  } = getImageProps({ ...comum, src: '/logo-dourado.png' })
  const { props } = getImageProps({ ...comum, src: claro ? '/logo-dourado.png' : '/logo-preto.png' })
  return (
    <picture>
      {!claro && <source media="(prefers-color-scheme: dark)" srcSet={dourado} />}
      <img {...props} alt={comum.alt} />
    </picture>
  )
}
