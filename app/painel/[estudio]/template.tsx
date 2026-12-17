import TransicaoDePagina from '@/components/TransicaoDePagina'

// Um "template" é recriado sempre que se muda de página dentro desta
// área (ao contrário do layout, que fica). Já não anima: trocar de
// separador é instantâneo, como no iPhone (entrar num detalhe e voltar
// desliza de lado — ver components/TransicaoDePagina.tsx).
export default function Template({ children }: { children: React.ReactNode }) {
  return <TransicaoDePagina>{children}</TransicaoDePagina>
}
