import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ehContaFixa, permissoesDaConta, slugEstudioDoEmailPartilhado } from '@/lib/data/acessos'
import { NOME_COOKIE, chaveAtivoDispositivo } from '@/lib/data/dispositivo'

// Páginas que qualquer visitante pode ver sem ter sessão iniciada.
// Tudo o resto (ex.: /painel) exige login.
// (Não há registo público: as contas são criadas pela Administração.)
const PUBLIC_PATHS = ['/', '/login', '/recuperar-password']

// Endpoints chamados por serviços externos, sem sessão de utilizador
// nenhuma (cron de retenção, webhooks de leads) — cada um valida o seu
// próprio segredo lá dentro (CRON_SECRET / LEADS_WEBHOOK_SECRET /
// META_VERIFY_TOKEN), por isso não ficam à espera de login.
const PUBLIC_API_PATHS = [
  '/api/cron/retencao',
  '/api/cron/presencas-calendario',
  '/api/cron/presencas-agenda',
  '/api/cron/alertas',
  '/api/cron/kpi-snapshot',
  '/api/cron/estado-clientes',
  '/api/cron/agenda-series',
  '/api/cron/lembretes-sms',
  '/api/cron/lembretes-sms-meio-dia',
  '/api/cron/lembretes-sms-tarde',
  '/api/cron/lembretes-sms-noite',
  '/api/cron/aniversarios-sms',
  '/api/cron/sms-avulsos',
  '/api/app-clientes/aviso',
  '/api/cron/backup',
  '/api/cron/registos-instrutores',
  '/api/cron/app-clientes',
  '/api/leads/google-forms',
  '/api/webhooks/leads',
  '/api/webhooks/facebook',
]

function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    PUBLIC_API_PATHS.includes(pathname) ||
    pathname.startsWith('/auth') ||
    // Tablet de check-in dos clientes: sem login (a página só chama
    // registar_checkin, que valida o link secreto do tablet).
    pathname.startsWith('/checkin/')
  )
}

// A resposta fica em memória 30 segundos: ativar ou desativar a
// restrição por computador demora, no máximo, esse tempo a notar-se.
const VALIDADE_RESTRICAO_MS = 30_000
const restricaoEmMemoria = new Map<string, { ativa: boolean; ate: number }>()

async function restricaoPorDispositivoAtiva(
  supabase: ReturnType<typeof createServerClient>,
  chave: string
): Promise<boolean> {
  const guardada = restricaoEmMemoria.get(chave)
  if (guardada && guardada.ate > Date.now()) return guardada.ativa
  const { data, error } = await supabase.from('config').select('valor').eq('chave', chave).maybeSingle()
  const ativa = !!data?.valor
  // Só se guarda uma resposta fiável — se a consulta falhar, pergunta-se
  // outra vez no pedido seguinte.
  if (!error) restricaoEmMemoria.set(chave, { ativa, ate: Date.now() + VALIDADE_RESTRICAO_MS })
  return ativa
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getSession() lê a sessão da cookie sem ir à rede, e só contacta a
  // Supabase para renovar o token quando este já expirou (ou está perto
  // disso) — ao contrário de getUser(), que valida sempre no servidor,
  // em todos os pedidos. Isto é seguro aqui porque o proxy só decide se
  // mostra a página ou redireciona para /login; a verificação a sério
  // continua a acontecer sempre (lib/data/sessao.ts chama getUser(), e
  // a RLS de cada tabela nunca confia em nada que venha de aqui).
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session && !isPublicPath(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Contas partilhadas dos estúdios: se o computador deixar de estar
  // autorizado depois de a sessão já ter sido aberta (ou a restrição
  // for ativada só depois do login), corta aqui também — não chega
  // bloquear no login, ver lib/data/dispositivo.ts.
  if (session && !isPublicPath(request.nextUrl.pathname)) {
    const slugPartilhado = slugEstudioDoEmailPartilhado(session.user.email ?? null)
    const chaveAtivo = slugPartilhado ? chaveAtivoDispositivo(slugPartilhado) : undefined
    if (slugPartilhado && chaveAtivo) {
      const autorizado = request.cookies.get(NOME_COOKIE[slugPartilhado])?.value === '1'
      // Um computador já autorizado passa sempre, esteja a restrição
      // ativa ou não — só é preciso perguntar à base de dados se ela
      // está ativa quando o computador NÃO está autorizado. Poupa uma
      // consulta em cada página (e em cada pré-carregamento de link)
      // às contas dos estúdios, que são quem mais usa a app.
      const restricaoAtiva = autorizado ? false : await restricaoPorDispositivoAtiva(supabase, chaveAtivo)
      if (restricaoAtiva) {
        await supabase.auth.signOut()
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        url.searchParams.set(
          'error',
          'Este computador não está autorizado para a conta deste estúdio. Pede ao dono para o autorizar em Administração → Acessos e faturação.'
        )
        // signOut() só limpa as cookies de sessão em supabaseResponse (via
        // o setAll acima) — como aqui se devolve um redirect novo, é
        // preciso copiar essas cookies para ele, senão a sessão ficava
        // por fechar no browser.
        const redirectResponse = NextResponse.redirect(url)
        for (const cookie of supabaseResponse.cookies.getAll()) {
          redirectResponse.cookies.set(cookie)
        }
        return redirectResponse
      }
    }
  }

  // Uma conta pessoal (fora das 4 contas fixas do negócio) só abre os
  // módulos que lhe foram dados — feito aqui (não só a esconder o link
  // no menu, ver layout.tsx) para um pedido direto a outro URL nunca
  // passar. "admin"/"coordenacao" não são slugs de estúdio (são as suas
  // próprias áreas, já geridas à parte), por isso ficam de fora.
  if (session && !isPublicPath(request.nextUrl.pathname) && !ehContaFixa(session.user.email ?? null)) {
    const match = request.nextUrl.pathname.match(/^\/painel\/([^/]+)\/([^/]+)/)
    // Os módulos de cada conta pessoal vêm do próprio token (app_metadata,
    // definido pela Administração) — sem consulta à base de dados aqui.
    const { modulos } = permissoesDaConta(session.user.app_metadata)
    if (match && match[1] !== 'admin' && match[1] !== 'coordenacao' && !modulos.includes(match[2])) {
      const url = request.nextUrl.clone()
      // Sem nenhum módulo atribuído volta à escolha de estúdio (nunca
      // para um módulo que também seria recusado — dava um ciclo).
      url.pathname = modulos.length > 0 ? `/painel/${match[1]}/${modulos[0]}` : '/painel'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
