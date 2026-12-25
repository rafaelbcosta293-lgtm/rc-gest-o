import { cookies } from 'next/headers'

// Tema da gestão, por aparelho. Como na app do cliente, segue o telemóvel
// ou o computador (modo claro ou escuro do sistema) até alguém escolher no
// botão do sol/lua; essa escolha fica num cookie deste browser e passa à
// frente do sistema. As cores de cada tema estão em app/globals.css
// (classes "claro" e "contraste").
export const COOKIE_TEMA = 'rc_tema'
// O que o sistema do aparelho pede, posto pelo components/TemaDoSistema.tsx.
export const COOKIE_SISTEMA = 'rc_sistema'
export type Tema = 'claro' | 'escuro'

export async function temaAtual(): Promise<Tema> {
  const lista = await cookies()
  const valor = lista.get(COOKIE_TEMA)?.value ?? lista.get(COOKIE_SISTEMA)?.value
  return valor === 'escuro' ? 'escuro' : 'claro'
}

// A classe que o contentor de cada área leva.
export function classeDoTema(tema: Tema): string {
  return tema === 'escuro' ? 'contraste' : 'claro'
}

// A barra de cima segue o tema (pedido do Rafael, 25 dez 2026: aspeto
// "clean", claro e leve): no claro é clara, com o logótipo preto; no
// escuro continua escura, com o logótipo dourado.
export function classeCabecalho(tema: Tema): string {
  return tema === 'escuro' ? 'dark' : 'cabecalho-claro'
}
export function logotipoDoTema(tema: Tema): string {
  return tema === 'escuro' ? '/logo.png' : '/logo-preto.png'
}
