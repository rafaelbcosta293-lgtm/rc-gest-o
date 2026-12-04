// Um "template" é recriado sempre que se muda de página dentro desta
// área (ao contrário do layout, que fica): serve só para a página nova
// entrar com um movimento curto, como nas apps do iPhone (a animação
// está em app/globals.css, "pagina-entra"). Mudar de semana, de filtro
// ou de vista — que só mexem no endereço depois do "?" — não o recria.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pagina-entra">{children}</div>
}
