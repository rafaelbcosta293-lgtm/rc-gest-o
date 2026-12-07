import type { SupabaseClient } from '@supabase/supabase-js'
import { sincronizarAppClientes, type RelatorioSync } from './sincronizar'

// Corre uma volta da sincronização com a app do cliente, com o trinco que
// impede duas voltas ao mesmo tempo (app_clientes_reclamar_sync). Usado
// pela volta de minuto a minuto (pg_cron) e pela volta rápida (aviso de
// pedido novo).
//
// `esperarMs`: se já houver uma volta em curso, espera por ela até este
// tempo em vez de desistir — a volta em curso pode ter lido os pedidos
// antes de o novo entrar, e sem esperar ele só seria tratado um minuto
// depois.
export type ResultadoVolta =
  | { correu: true; rel: RelatorioSync }
  | { correu: false; motivo: 'em_curso' }
  | { correu: false; motivo: 'erro'; erro: string }

const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

export async function correrSincronizacao(
  admin: SupabaseClient,
  opcoes: { soPedidos?: boolean; esperarMs?: number; segundosTrinco?: number } = {}
): Promise<ResultadoVolta> {
  const ate = Date.now() + (opcoes.esperarMs ?? 0)
  for (;;) {
    const { data, error } = await admin.rpc('app_clientes_reclamar_sync', { p_segundos: opcoes.segundosTrinco ?? 55 })
    if (error) return { correu: false, motivo: 'erro', erro: error.message }
    if (data) break
    if (Date.now() >= ate) return { correu: false, motivo: 'em_curso' }
    await pausa(400)
  }

  try {
    const rel = await sincronizarAppClientes(admin, new Date(), { soPedidos: opcoes.soPedidos })
    await admin
      .from('app_clientes_sync')
      .update({ em_curso_ate: null, ultimo_fim: new Date().toISOString(), ultimo_erro: rel.erros.length ? rel.erros.join(' | ').slice(0, 1000) : null })
      .eq('id', 1)
    return { correu: true, rel }
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e)
    console.error('[app-clientes] sincronização falhou:', erro)
    await admin.from('app_clientes_sync').update({ em_curso_ate: null, ultimo_erro: erro.slice(0, 1000) }).eq('id', 1)
    return { correu: false, motivo: 'erro', erro }
  }
}
