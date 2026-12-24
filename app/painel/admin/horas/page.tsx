import SeparadoresEquipa from '@/components/SeparadoresEquipa'
import { ESTILO_PAGO, ESTILO_POR_PAGAR } from '@/lib/estiloEstado'
import Link from '@/components/LinkRapido'
import { Barra, BarraEspaco, BarraPeriodo } from '@/components/Barra'
import { Clock, FileCheck, FileDown, TreePalm, TrendingUp } from 'lucide-react'
import CartaoNumero from '@/components/painel/CartaoNumero'
import BarrasPessoas from '@/components/painel/BarrasPessoas'
import AnelProgresso from '@/components/AnelProgresso'
import NumeroQueConta from '@/components/NumeroQueConta'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { formatarHoras, hojeLisboa, listarDiasDoMes, textoParaContabilista } from '@/lib/data/assiduidade'
import { TIPOS_CONTRATO } from '@/lib/data/equipaAssiduidade'
import { carregarHorasDoMes, type EstadoFecho } from '@/lib/data/horasEquipa'
import { somarMesesISO } from '@/lib/data/despesas'
import PortaSenha from '@/components/PortaSenha'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import { desbloquearAdmin } from '../actions'
import { botaoCls, botaoSecCls, nomeMes } from '../despesas/partes'
import { listarArquivo } from '@/lib/data/arquivoRegistos'
import { arquivarMes, reverHorasDoMes } from './actions'
import CopiarResumo from './CopiarResumo'
import Ajuda from '@/components/Ajuda'

const ROTA = '/painel/admin/horas'

const ROTULO_ESTADO: Record<EstadoFecho, string> = {
  Rascunho: 'Por submeter',
  Submetido: 'Submetido',
  Aprovado: 'Aprovado',
}
const COR_ESTADO: Record<EstadoFecho, string> = {
  // Proposta B (24/12/2026, lib/estiloEstado.ts): aprovado a verde, à
  // espera de aprovação com contorno dourado.
  Rascunho: 'bg-foreground/[.07] text-muted',
  Submetido: ESTILO_POR_PAGAR,
  Aprovado: ESTILO_PAGO,
}
const MENSAGENS_OK: Record<string, string> = {
  aprovado: 'Horas do mês aprovadas.',
  reaberto: 'Mês reaberto — o instrutor pode corrigir e submeter de novo.',
  arquivado: 'PDF guardado no arquivo.',
}

const diaMes = (iso: string) => {
  const d = hojeLisboa(new Date(iso))
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`
}

export default async function HorasDaEquipaPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ok?: string; error?: string; erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Horas da equipa" destino={ROTA} action={desbloquearAdmin} erro={sp.erroSenha} />
  }

  const hoje = hojeEmLisboa()
  const mesISO = /^\d{4}-\d{2}$/.test(sp.mes ?? '') ? sp.mes! : hoje.slice(0, 7)
  const [ano, mes] = mesISO.split('-').map(Number)
  const [linhas, arquivo] = await Promise.all([carregarHorasDoMes(supabase, ano, mes, hoje), listarArquivo('registos-instrutores')])
  const noArquivo = arquivo.find((a) => a.mes === mesISO)

  const porAprovar = linhas.filter((l) => l.estado === 'Submetido').length
  const porSubmeter = linhas.filter((l) => l.estado === 'Rascunho').length
  const totalFeitas = linhas.reduce((s, l) => s + l.resumo.horasRealizadas, 0)
  const totalExtra = linhas.reduce((s, l) => s + l.resumo.horasExtra, 0)
  const totalEsperadas = linhas.reduce((s, l) => s + l.resumo.horasEsperadas, 0)
  const pctCumprido = totalEsperadas > 0 ? Math.min(100, Math.round((totalFeitas / totalEsperadas) * 100)) : 0
  const totalFerias = linhas.reduce((s, l) => s + l.resumo.diasFerias.length, 0)
  // Com o mês ainda a decorrer, o que falta são horas por fazer — só é
  // "em falta" quando o mês já acabou.
  const mesEmCurso = mesISO === hoje.slice(0, 7)
  const texto = textoParaContabilista(linhas, ano, mes, mesEmCurso ? hoje : undefined)

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <SeparadoresEquipa ativo="horas" />

      {sp.ok && MENSAGENS_OK[sp.ok] && <p className="mt-4 rounded-md bg-teal-50 dark:bg-teal-950 px-3 py-2 text-sm text-teal-700 dark:text-teal-300">{MENSAGENS_OK[sp.ok]}</p>}
      {sp.error && <p className="mt-4 rounded-md bg-red-50 dark:bg-red-950 px-3 py-2 text-sm text-red-700 dark:text-red-300">{sp.error}</p>}

      <Barra rotulo="Mês" className="mt-4">
        <BarraPeriodo
          anterior={`${ROTA}?mes=${somarMesesISO(mesISO, -1)}`}
          seguinte={`${ROTA}?mes=${somarMesesISO(mesISO, 1)}`}
          titulo={<span className="inline-block first-letter:uppercase">{nomeMes(mesISO)}</span>}
          largura="18ch"
          hoje={ROTA}
          noPeriodoDeHoje={mesISO === hoje.slice(0, 7)}
          rotuloHoje="Este mês"
        />
        <BarraEspaco />
        {/* <a> simples (e não Link): é um ficheiro para descarregar, não uma página. */}
        <a href={`${ROTA}/pdf?mes=${mesISO}`} download className="barra-item barra-primario">
          <FileDown className="h-4 w-4" /> PDF de {nomeMes(mesISO)}
        </a>
      </Barra>

      <div className="rc-cascata mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <CartaoNumero destaque icone={Clock} rotulo="Horas feitas" valor={formatarHoras(totalFeitas)} nota={`de ${formatarHoras(totalEsperadas)} do mês · equipa toda`} />
        <CartaoNumero icone={TrendingUp} rotulo="Horas extra" valor={formatarHoras(totalExtra)} nota={totalExtra > 0 ? 'acima das horas do mês' : 'sem horas extra'} />
        <CartaoNumero icone={FileCheck} rotulo="Por aprovar" valor={String(porAprovar)} nota={porAprovar ? 'meses submetidos à espera' : `nada à espera · ${porSubmeter} por submeter`} />
        <CartaoNumero icone={TreePalm} rotulo="Dias de férias" valor={String(totalFerias)} nota="neste mês" />
      </div>

      {linhas.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5 lg:col-span-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Horas por pessoa</h2>
            <BarrasPessoas
              legenda={{ valor: 'Horas feitas', meta: 'Horas do mês' }}
              linhas={[...linhas]
                .sort((x, y) => y.resumo.horasRealizadas - x.resumo.horasRealizadas)
                .map((l) => ({
                  id: l.id,
                  rotulo: l.nome,
                  detalhe: l.estudioNome,
                  valor: l.resumo.horasRealizadas,
                  meta: l.resumo.horasEsperadas,
                  texto: `${formatarHoras(l.resumo.horasRealizadas)} / ${formatarHoras(l.resumo.horasEsperadas)}`,
                }))}
            />
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5 lg:col-span-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Horas do mês cumpridas</h2>
            <div className="mt-4 flex items-center gap-4">
              <AnelProgresso percent={pctCumprido} size={104} strokeWidth={10} color="var(--brand-strong)" trackColor="rgb(24 24 27 / .07)">
                <span className="text-2xl font-light tabular-nums text-foreground">
                  <NumeroQueConta valor={`${pctCumprido}`} />
                  <span className="text-sm text-muted">%</span>
                </span>
              </AnelProgresso>
              <ul className="space-y-1.5 text-sm text-muted">
                <li><strong className="font-semibold text-foreground">{linhas.length - porSubmeter - porAprovar}</strong> aprovados</li>
                <li><strong className="font-semibold text-foreground">{porAprovar}</strong> por aprovar</li>
                <li><strong className="font-semibold text-foreground">{porSubmeter}</strong> por submeter</li>
              </ul>
            </div>
            {mesEmCurso && <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted">O mês ainda está a decorrer.</p>}
          </div>
        </div>
      )}

      {linhas.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          Ainda não há instrutores — cria-os em Definições → Contas.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-border-subtle bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-subtle text-left text-[11px] uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5 font-semibold">Instrutor</th>
                <th className="px-4 py-2.5 text-right font-semibold">Horas feitas</th>
                <th className="px-4 py-2.5 text-right font-semibold">Horas do mês</th>
                <th className="px-4 py-2.5 text-right font-semibold">Extra</th>
                <th className="px-4 py-2.5 text-right font-semibold">{mesEmCurso ? 'Por fazer' : 'Em falta'}</th>
                <th className="px-4 py-2.5 font-semibold">Férias</th>
                <th className="px-4 py-2.5 text-right font-semibold">Sem registo</th>
                <th className="px-4 py-2.5 font-semibold">Estado</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const r = l.resumo
                return (
                  <tr key={l.id} className="border-b border-border-subtle/60 align-top last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{l.nome}</p>
                      <p className="text-xs text-muted">
                        {l.estudioNome} · {TIPOS_CONTRATO[l.tipoContrato]} · {formatarHoras(r.horasDiarias)}/dia
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-foreground">{formatarHoras(r.horasRealizadas)}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted">{formatarHoras(r.horasEsperadas)}</td>
                    <td className={`px-4 py-3 text-right font-mono font-semibold ${r.horasExtra > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted'}`}>
                      {formatarHoras(r.horasExtra)}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono ${r.saldo < 0 && !mesEmCurso ? 'font-semibold text-red-700 dark:text-red-300' : 'text-muted'}`}>
                      {r.saldo < 0 ? formatarHoras(-r.saldo) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {r.diasFerias.length ? (
                        <>
                          <span className="font-mono font-semibold text-foreground">{r.diasFerias.length}</span>
                          <span className="ml-1.5 text-xs text-muted">dia{r.diasFerias.length === 1 ? '' : 's'} {listarDiasDoMes(r.diasFerias)}</span>
                        </>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono ${r.diasSemRegisto.length ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-muted'}`}>
                      {r.diasSemRegisto.length || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${COR_ESTADO[l.estado]}`}>{ROTULO_ESTADO[l.estado]}</span>
                      {l.estado !== 'Rascunho' && l.submetidoEm && <p className="mt-1 text-[11px] text-muted">a {diaMes(l.submetidoEm)}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {l.estado === 'Submetido' && (
                          <form action={reverHorasDoMes}>
                            <input type="hidden" name="mes" value={mesISO} />
                            <input type="hidden" name="perfil_id" value={l.id} />
                            <input type="hidden" name="decisao" value="aprovar" />
                            <SubmitButton pendingText="…" className={botaoCls}>
                              Aprovar
                            </SubmitButton>
                          </form>
                        )}
                        {l.estado !== 'Rascunho' && (
                          <ConfirmarAcao
                            action={reverHorasDoMes}
                            confirmacao={`Reabrir ${nomeMes(mesISO)} de ${l.nome}? Volta a poder alterar os dias e tem de submeter o mês outra vez.`}
                          >
                            <input type="hidden" name="mes" value={mesISO} />
                            <input type="hidden" name="perfil_id" value={l.id} />
                            <input type="hidden" name="decisao" value="reabrir" />
                            <button type="submit" className={botaoSecCls}>
                              Reabrir
                            </button>
                          </ConfirmarAcao>
                        )}
                        {l.estudioSlug && (
                          <Link
                            href={`/painel/${l.estudioSlug}/assiduidade?mes=${mesISO}&pessoa=${l.id}`}
                            className="text-xs text-muted underline hover:text-foreground"
                          >
                            Ver dias
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {linhas.length > 0 && (
        <section className="mt-8 rounded-xl border border-border-subtle bg-surface p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Para o contabilista</h2>
          <p className="mt-1 text-sm text-muted">
            O mesmo resumo em texto, pronto a colar num email.
            {porSubmeter > 0 && ` Atenção: ${porSubmeter} instrutor${porSubmeter === 1 ? ' ainda não submeteu' : 'es ainda não submeteram'} o mês — os números podem mudar.`}
          </p>
          <div className="mt-3">
            <CopiarResumo texto={texto} />
          </div>
        </section>
      )}
      <section className="mt-8 rounded-xl border border-border-subtle bg-surface p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Arquivo mensal em PDF</h2>
        <Ajuda className="mt-1">
          Um documento por mês com os registos de cada instrutor — horas dia a dia, férias, ausências e escala — para guardar fora da aplicação. O PDF do
          mês anterior é guardado sozinho nos dias 1, 6 e 12 de cada mês (para apanhar o que ainda for submetido ou corrigido). Inclui quem entretanto
          saiu da equipa.
        </Ajuda>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <form action={arquivarMes}>
            <input type="hidden" name="mes" value={mesISO} />
            <SubmitButton pendingText="A guardar…" className={botaoSecCls}>
              {noArquivo ? `Refazer o PDF de ${nomeMes(mesISO)} no arquivo` : `Guardar já ${nomeMes(mesISO)} no arquivo`}
            </SubmitButton>
          </form>
          {noArquivo && <span className="text-xs text-muted">guardado a {diaMes(noArquivo.guardadoEm)}</span>}
        </div>
        {arquivo.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Ainda não há meses guardados.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {arquivo.map((a) => (
              <li key={a.mes}>
                <a
                  href={`${ROTA}/pdf?mes=${a.mes}&arquivo=1`}
                  download
                  className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle px-3 py-2 text-sm hover:border-border-strong hover:bg-foreground/[.05]"
                >
                  <span className="flex items-center gap-2 font-semibold text-foreground first-letter:uppercase">
                    <FileDown className="h-4 w-4 text-muted" /> {nomeMes(a.mes)}
                  </span>
                  <span className="text-xs text-muted">
                    guardado a {diaMes(a.guardadoEm)} · {Math.max(1, Math.round(a.bytes / 1024))} KB
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
