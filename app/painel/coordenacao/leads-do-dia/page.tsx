import Link from '@/components/LinkRapido'
import { PhoneCall } from 'lucide-react'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios, filtrarPorEstudio, getEquipaDoEstudio } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { corEstudio } from '@/lib/data/constantes'
import { Barra, BarraOpcoes, BarraSeparador } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import { ACOES_LEADS, carregarLeadsDoDia, type ItemLeadsDoDia } from '@/lib/data/leadsDoDia'
import { GrupoLeads } from '@/components/leadsDoDia/LinhasLeads'
import { desbloquearCoordenacao } from '../actions'

// Leads do dia: o que fazer hoje com cada lead (as mesmas regras do
// relatório da manhã do dono), para a coordenadora tratar ou passar aos
// instrutores.

const VISTAS = [
  { id: 'fazer', rotulo: 'Por fazer', curto: 'A fazer' },
  { id: 'instrutores', rotulo: 'Com instrutores', curto: 'Instrutores' },
  { id: 'feitas', rotulo: 'Feitas hoje', curto: 'Feitas' },
] as const

function nomeDoDia(iso: string) {
  const s = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1).replace('-feira', '')
}

export default async function LeadsDoDiaPage({
  searchParams,
}: {
  searchParams: Promise<{ estudio?: string; ver?: string; erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'coordenacao')) {
    return <PortaSenha titulo="Coordenação — Leads do dia" destino="/painel/coordenacao/leads-do-dia" action={desbloquearCoordenacao} erro={sp.erroSenha} />
  }

  const hoje = hojeEmLisboa()
  const ver = VISTAS.find((v) => v.id === sp.ver)?.id ?? 'fazer'
  const todos = await getEstudios(supabase)
  const estudios = filtrarPorEstudio(todos, sp.estudio)
  const [dados, ...equipas] = await Promise.all([
    carregarLeadsDoDia(supabase, estudios.map((e) => ({ id: e.id, slug: e.slug, nome: e.nome })), hoje),
    ...estudios.map((e) => getEquipaDoEstudio(supabase, e.id)),
  ])
  const equipaPorEstudio = Object.fromEntries(estudios.map((e, i) => [e.id, equipas[i].map((p) => ({ id: p.id, nome: p.nome }))]))

  const link = (mudar: { estudio?: string | null; ver?: string }) => {
    const q = new URLSearchParams()
    const estudio = mudar.estudio === undefined ? sp.estudio : mudar.estudio
    const v = mudar.ver ?? ver
    if (estudio) q.set('estudio', estudio)
    if (v !== 'fazer') q.set('ver', v)
    const s = q.toString()
    return `/painel/coordenacao/leads-do-dia${s ? `?${s}` : ''}`
  }
  const contagem = { fazer: dados.porFazer.length, instrutores: dados.comInstrutores.length, feitas: dados.feitasHoje.length }
  const lista: ItemLeadsDoDia[] = ver === 'instrutores' ? dados.comInstrutores : dados.porFazer

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina
        titulo="Leads do dia"
        voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }}
        dados={`${nomeDoDia(hoje)} · ${estudios.map((e) => e.nome).join(' e ')}`}
      />

      <Barra className="mt-5 w-fit max-w-full" rotulo="Leads do dia">
        <BarraOpcoes
          segmentado
          opcoes={[
            ...todos.map((e) => ({ href: link({ estudio: e.slug }), rotulo: e.nome, ativo: sp.estudio === e.slug })),
            { href: link({ estudio: null }), rotulo: 'Os dois', ativo: !sp.estudio },
          ]}
        />
        <BarraSeparador />
        <BarraOpcoes segmentado opcoes={VISTAS.map((v) => ({ href: link({ ver: v.id }), rotulo: (
              <>
                <span className="sm:hidden">{v.curto}</span>
                <span className="max-sm:hidden">{v.rotulo}</span> · {contagem[v.id]}
              </>
            ), ativo: ver === v.id }))} />
      </Barra>

      {ver === 'feitas' ? (
        dados.feitasHoje.length === 0 ? (
          <Vazio texto="Ainda não há contactos registados hoje." />
        ) : (
          <section className="cartao mt-4 overflow-hidden p-0 sm:p-0">
            <ul className="divide-y divide-border-subtle">
              {dados.feitasHoje.map((f) => (
                <li key={f.leadId} className="linha-lista flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                  <Link href={`/painel/${f.estudioSlug}/leads/${f.leadId}`} className="font-semibold text-foreground hover:underline">
                    <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: corEstudio(f.estudioSlug).cor }} />
                    {f.nome}
                  </Link>
                  <span className="text-sm text-muted">
                    {f.resultado}
                    {f.quem ? ` · ${f.quem}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      ) : lista.length === 0 ? (
        <Vazio texto={ver === 'instrutores' ? 'Hoje ainda não se passou nenhuma lead a instrutores.' : 'Não há leads a tratar hoje.'} />
      ) : (
        <div className="mt-4 flex flex-col gap-3.5">
          {ACOES_LEADS.map((acao) => {
            const itens = lista.filter((i) => i.acao === acao.id)
            if (itens.length === 0) return null
            return (
              <section key={acao.id} className="cartao overflow-hidden p-0 sm:p-0">
                <header className="flex flex-wrap items-baseline gap-x-2.5 border-b border-border-subtle px-4 py-3">
                  <h2 className="text-[15px] font-semibold text-foreground">{acao.titulo}</h2>
                  <span className="text-sm text-muted">{itens.length}</span>
                  <span className={`ml-auto text-xs ${acao.id === 'ultima' ? 'font-medium text-erro' : 'text-muted'}`}>{acao.dica}</span>
                </header>
                <GrupoLeads itens={itens} equipaPorEstudio={equipaPorEstudio} tituloAcao={acao.titulo} mostrar={acao.id === 'remarcar' || acao.id === 'parada' ? 2 : 3} />
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Vazio({ texto }: { texto: string }) {
  return (
    <p className="vazio mt-4">
      <PhoneCall aria-hidden />
      {texto}
    </p>
  )
}
