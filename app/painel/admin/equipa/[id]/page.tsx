import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, FileText, Image as IconeImagem, Paperclip, Phone } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { carregarEquipa, carregarFichaPessoa } from '@/lib/data/equipaDados'
import { CATEGORIAS_DOCUMENTO, DIAS_FERIAS_ANO, NOMES_PAPEIS, rotuloFalta, tamanhoLegivel } from '@/lib/data/equipaRH'
import { TIPOS_CONTRATO } from '@/lib/data/equipaAssiduidade'
import { Barra, BarraPeriodo } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import { desbloquearAdmin } from '../../actions'
import BarraFerias from '../BarraFerias'
import FotoPessoa from '../FotoPessoa'
import NovaFalta from '../NovaFalta'
import NovoDocumento from '../NovoDocumento'
import BotaoApagar from '../BotaoApagar'

export const metadata = { title: 'Equipa' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const cartao = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5'
const titulo = 'text-[11px] font-semibold uppercase tracking-wider text-muted'
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const dataCurta = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`
const intervalo = (de: string, ate: string) => (de === ate ? dataCurta(de) : `${dataCurta(de)} a ${dataCurta(ate)}`)

// Dias de um pedido de férias em blocos seguidos ("3 a 7 ago, 24 dez").
function blocosDeDias(dias: string[]): string {
  const ord = [...dias].sort()
  const blocos: [string, string][] = []
  for (const d of ord) {
    const ultimo = blocos[blocos.length - 1]
    const seguinte = ultimo && new Date(Date.parse(`${ultimo[1]}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    if (ultimo && seguinte === d) ultimo[1] = d
    else blocos.push([d, d])
  }
  return blocos.map(([a, b]) => intervalo(a, b)).join(', ')
}

export default async function FichaEquipaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ano?: string; erroSenha?: string }>
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const rota = `/painel/admin/equipa/${id}`
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Equipa" destino={rota} action={desbloquearAdmin} erro={sp.erroSenha} />
  }
  if (!UUID.test(id)) notFound()

  const hoje = hojeEmLisboa()
  const anoAtual = Number(hoje.slice(0, 4))
  const ano = /^\d{4}$/.test(sp.ano ?? '') ? Number(sp.ano) : anoAtual
  const estudios = await getEstudios(supabase)
  const [[pessoa], ficha] = await Promise.all([carregarEquipa(supabase, ano, estudios, id), carregarFichaPessoa(supabase, id, ano)])
  if (!pessoa) notFound()

  const f = pessoa.ferias
  const pedidosAno = ficha.pedidos.filter((p) => p.estado !== 'Recusado' && p.dias.some((d) => d.startsWith(`${ano}-`)))
  const faltasAno = ficha.faltas.filter((x) => x.inicio <= `${ano}-12-31` && x.fim >= `${ano}-01-01`)
  const docPorId = new Map(ficha.documentos.map((d) => [d.id, d]))
  const nomesEstudios = pessoa.estudioIds.map((e) => estudios.find((x) => x.id === e)?.nome).filter(Boolean)
  const slugFerias = estudios.find((e) => e.id === pessoa.estudioIds[0])?.slug ?? estudios[0]?.slug
  const link = (a: number) => (a === anoAtual ? rota : `${rota}?ano=${a}`)

  const grupos = CATEGORIAS_DOCUMENTO.map((c) => ({ categoria: c, docs: ficha.documentos.filter((d) => d.categoria === c) })).filter((g) => g.docs.length > 0)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <Link href={`/painel/admin/equipa${ano !== anoAtual ? `?ano=${ano}` : ''}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Equipa
      </Link>

      {/* Cabeçalho da ficha */}
      <div className={`${cartao} mt-3 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left`}>
        <FotoPessoa perfilId={pessoa.id} nome={pessoa.nome} foto={pessoa.foto} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.022em] text-foreground sm:text-[28px]">{pessoa.nome}</h1>
          <p className="mt-1 text-sm text-muted">
            {NOMES_PAPEIS[pessoa.papel] ?? pessoa.papel}
            {nomesEstudios.length > 0 && ` · ${nomesEstudios.join(' e ')}`}
            {pessoa.tipoContrato && ` · ${TIPOS_CONTRATO[pessoa.tipoContrato]}`}
            {pessoa.horasDiarias ? ` · ${String(pessoa.horasDiarias).replace('.', ',')} h por dia` : ''}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
            {pessoa.telefone && (
              <a href={`tel:${pessoa.telefone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 rounded-full bg-areia px-3 py-1 text-xs font-medium text-foreground">
                <Phone className="h-3.5 w-3.5" /> {pessoa.telefone}
              </a>
            )}
            {!pessoa.ativo && (
              <span className="rounded-full bg-areia px-3 py-1 text-xs font-medium text-muted">
                {pessoa.saiuEm ? `Saiu a ${pessoa.saiuEm.slice(8, 10)}/${pessoa.saiuEm.slice(5, 7)}/${pessoa.saiuEm.slice(0, 4)}` : 'Inativo'}
              </span>
            )}
          </div>
        </div>
        <Barra rotulo="Ano">
          <BarraPeriodo anterior={link(ano - 1)} seguinte={link(ano + 1)} titulo={ano} largura="6ch" />
        </Barra>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Férias */}
        <section className={cartao}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className={titulo}>Férias {ano}</h2>
            {slugFerias && (
              <Link href={`/painel/${slugFerias}/ferias?ano=${ano}`} className="text-xs font-semibold text-accent">
                Mapa de férias
              </Link>
            )}
          </div>
          <div className="mt-3 flex items-end gap-2">
            <p className="text-[30px] font-medium leading-none tracking-[-0.025em] tabular-nums text-foreground">{f.aprovados}</p>
            <p className="pb-0.5 text-sm text-muted">de {DIAS_FERIAS_ANO} dias úteis gozados ou marcados</p>
          </div>
          <div className="mt-3">
            <BarraFerias aprovados={f.aprovados} pendentes={f.pendentes} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: 'var(--brand-strong)' }} /> Aprovados {f.aprovados}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: 'color-mix(in srgb, var(--brand) 45%, transparent)' }} /> Por aprovar {f.pendentes}
            </span>
            {f.aMais > 0 ? (
              <span className="font-semibold text-erro">{f.aMais} acima dos {DIAS_FERIAS_ANO}</span>
            ) : (
              <span>Por marcar {f.porMarcar}</span>
            )}
          </div>
          {pedidosAno.length > 0 ? (
            <ul className="mt-4 divide-y divide-border-subtle border-t border-border-subtle">
              {pedidosAno.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 text-foreground">{blocosDeDias(p.dias.filter((d) => d.startsWith(`${ano}-`)))}</span>
                  <span className="tabular-nums text-muted">{p.dias_uteis} úteis</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.estado === 'Aprovado' ? 'bg-areia text-foreground' : 'text-accent'}`}
                    style={p.estado === 'Pendente' ? { background: 'color-mix(in srgb, var(--brand) 22%, transparent)' } : undefined}
                  >
                    {p.estado === 'Aprovado' ? 'Aprovado' : 'Por aprovar'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 border-t border-border-subtle pt-3 text-sm text-muted">Sem férias pedidas em {ano}.</p>
          )}
        </section>

        {/* Faltas */}
        <section className={cartao}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={titulo}>Faltas {ano}</h2>
            <NovaFalta perfilId={pessoa.id} hoje={hoje} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-areia px-3 py-2.5">
              <p className="text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums text-foreground">{pessoa.faltas.justificadas}</p>
              <p className="mt-1 text-xs text-muted">dias justificados</p>
            </div>
            <div className={`rounded-xl px-3 py-2.5 ${pessoa.faltas.injustificadas > 0 ? 'bg-erro-fundo' : 'bg-areia'}`}>
              <p className={`text-[26px] font-medium leading-none tracking-[-0.025em] tabular-nums ${pessoa.faltas.injustificadas > 0 ? 'text-erro' : 'text-foreground'}`}>
                {pessoa.faltas.injustificadas}
              </p>
              <p className="mt-1 text-xs text-muted">dias injustificados</p>
            </div>
          </div>
          {faltasAno.length > 0 ? (
            <ul className="mt-4 divide-y divide-border-subtle border-t border-border-subtle">
              {faltasAno.map((x) => {
                const doc = x.documento_id ? docPorId.get(x.documento_id) : null
                return (
                  <li key={x.id} className="flex items-center gap-3 py-2.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${x.justificada ? 'bg-atencao-cheio' : 'bg-erro-cheio'}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-foreground">
                        {intervalo(x.inicio, x.fim)}
                        <span className="text-muted">
                          {' '}
                          · {x.dias_uteis} {x.dias_uteis === 1 ? 'dia útil' : 'dias úteis'}
                        </span>
                      </span>
                      <span className={`block text-xs ${x.justificada ? 'text-muted' : 'font-medium text-erro'}`}>
                        {rotuloFalta(x)}
                        {x.nota && <span className="font-normal text-muted"> · {x.nota}</span>}
                      </span>
                    </span>
                    {doc?.link && (
                      <a href={doc.link} target="_blank" rel="noreferrer" aria-label="Abrir a justificação" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-foreground/[.06] hover:text-foreground">
                        <Paperclip className="h-4 w-4" />
                      </a>
                    )}
                    <BotaoApagar perfilId={pessoa.id} id={x.id} tipo="falta" pergunta={`Apagar a falta de ${intervalo(x.inicio, x.fim)}?`} />
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-4 border-t border-border-subtle pt-3 text-sm text-muted">Sem faltas em {ano}.</p>
          )}
        </section>
      </div>

      {/* Documentos */}
      <section className={`${cartao} mt-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={titulo}>Documentos</h2>
          <NovoDocumento perfilId={pessoa.id} />
        </div>
        {grupos.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Sem documentos. Contrato, cartão de cidadão, certificados ou atestados ficam aqui, só visíveis na Administração.</p>
        ) : (
          <div className="mt-3 space-y-4">
            {grupos.map((g) => (
              <div key={g.categoria}>
                <p className="text-xs font-semibold text-muted">{g.categoria}</p>
                <ul className="mt-1 divide-y divide-border-subtle">
                  {g.docs.map((d) => {
                    const imagem = d.tipo_mime?.startsWith('image/')
                    const Icone = imagem ? IconeImagem : FileText
                    return (
                      <li key={d.id} className="flex items-center gap-3 py-2">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-areia text-muted">
                          <Icone className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{d.nome}</span>
                          <span className="block text-xs text-muted">
                            {dataCurta(d.criado_em.slice(0, 10))} {d.criado_em.slice(0, 4)} · {tamanhoLegivel(d.tamanho)}
                          </span>
                        </span>
                        {d.link && (
                          <a href={d.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-foreground/[.05]">
                            Abrir <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <BotaoApagar perfilId={pessoa.id} id={d.id} tipo="documento" pergunta={`Apagar "${d.nome}"? O ficheiro deixa de existir.`} />
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
