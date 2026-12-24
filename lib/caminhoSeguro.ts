// Um destino vindo de um formulário ou de um link só é aceite se for um
// caminho desta app ("/painel/…"). "//outro-site" e "https://…" levariam
// para fora (o chamado "redirecionamento aberto").
export function caminhoSeguro(valor: unknown, alternativa: string): string {
  const d = typeof valor === 'string' ? valor.trim() : ''
  if (!d.startsWith('/') || d.startsWith('//') || d.startsWith('/\\')) return alternativa
  return d
}
