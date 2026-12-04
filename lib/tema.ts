import { cookies } from 'next/headers'

// Tema da gestão, escolhido por aparelho (fica num cookie deste browser):
// claro por omissão — fundo cinzento muito claro, caixas brancas, como no
// iPhone — ou escuro, para quem preferir. As cores de cada um estão em
// app/globals.css (classes "claro" e "contraste").
export const COOKIE_TEMA = 'rc_tema'
export type Tema = 'claro' | 'escuro'

export async function temaAtual(): Promise<Tema> {
  return (await cookies()).get(COOKIE_TEMA)?.value === 'escuro' ? 'escuro' : 'claro'
}

// A classe que o contentor de cada área leva.
export function classeDoTema(tema: Tema): string {
  return tema === 'escuro' ? 'contraste' : 'claro'
}
