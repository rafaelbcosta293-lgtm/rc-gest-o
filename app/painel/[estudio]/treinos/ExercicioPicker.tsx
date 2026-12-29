'use client'

import { useState, useTransition } from 'react'
import { X, Pencil, Trash2, Check } from 'lucide-react'
import type { CatalogoExercicios, ItemCatalogo } from '@/lib/data/catalogo'
import { criarExercicioRapido, editarExercicioRapido, eliminarExercicioRapido } from './actions'
import { categoriasDoTipo, exerciciosDoTipo, primeiroOsDoTipo } from '@/lib/data/tiposTreino'
import { confirmar } from '@/components/confirmar'
import MolduraJanela from '@/components/janela/MolduraJanela'

export default function ExercicioPicker({
  aberto,
  fechar,
  escolher,
  criado,
  editado,
  eliminado,
  catalogo,
  maisUsados = [],
  tipoTreino = null,
}: {
  aberto: boolean
  fechar: () => void
  escolher: (item: ItemCatalogo) => void
  criado: (item: ItemCatalogo, categoriaId: string | null) => void
  editado: (item: ItemCatalogo) => void
  eliminado: (id: string) => void
  catalogo: CatalogoExercicios
  maisUsados?: ItemCatalogo[]
  // Tipo de treino escolhido no plano: os exercícios desse tipo aparecem
  // primeiro (na lista inicial, nos mais usados e nas pesquisas).
  tipoTreino?: string | null
}) {
  const [catId, setCatId] = useState<string | null>(null)
  const [grupo, setGrupo] = useState<'A' | 'B'>('A')
  const [q, setQ] = useState('')
  // Com um tipo de treino escolhido, as categorias ficam recolhidas (a
  // lista abre logo com os exercícios do tipo) até se pedirem.
  const [verCategorias, setVerCategorias] = useState(false)
  const [erroNovo, setErroNovo] = useState<string | null>(null)
  const [aGuardar, iniciarGuardar] = useTransition()

  const [editId, setEditId] = useState<string | null>(null)
  const [editNome, setEditNome] = useState('')
  const [erroGestao, setErroGestao] = useState<string | null>(null)
  const [aGuardarEdit, iniciarGuardarEdit] = useTransition()
  const [idAEliminar, setIdAEliminar] = useState<string | null>(null)
  const [aEliminar, iniciarEliminar] = useTransition()

  const iniciarEdicao = (item: ItemCatalogo) => {
    setEditId(item.id)
    setEditNome(item.nome)
    setErroGestao(null)
  }

  const confirmarEdicao = () => {
    if (!editId) return
    const nome = editNome.trim()
    if (!nome) return
    setErroGestao(null)
    iniciarGuardarEdit(async () => {
      const resultado = await editarExercicioRapido(editId, nome)
      if ('error' in resultado) {
        setErroGestao(resultado.error)
        return
      }
      editado(resultado.exercicio)
      setEditId(null)
    })
  }

  const confirmarEliminacao = async (item: ItemCatalogo) => {
    if (
      !(await confirmar(
        `Eliminar "${item.nome}" do catálogo de exercícios? Não apaga o histórico de treinos já registado.`
      ))
    ) {
      return
    }
    setErroGestao(null)
    setIdAEliminar(item.id)
    iniciarEliminar(async () => {
      const resultado = await eliminarExercicioRapido(item.id)
      setIdAEliminar(null)
      if ('error' in resultado) {
        setErroGestao(resultado.error)
        return
      }
      eliminado(item.id)
    })
  }

  if (!aberto) return null

  // Ecrãs de toque: a pesquisa não fica logo com o cursor — o teclado
  // abria por cima dos "mais usados" e das categorias, que é por onde
  // quase sempre se escolhe. (Só corre no browser: a janela só abre
  // depois de um toque.)
  const ecraDeToque = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

  const jaExiste = (nome: string) =>
    catalogo.todos.some((e) => e.nome.toLowerCase() === nome.trim().toLowerCase())

  // A pesquisa serve também para criar — não há um segundo campo "nome
  // do exercício novo" à parte: o que se escreveu para procurar passa a
  // ser o nome, se não existir já nenhum exercício igual.
  const adicionarNovo = () => {
    const nome = q.trim()
    if (!nome || jaExiste(nome)) return
    setErroNovo(null)
    iniciarGuardar(async () => {
      const resultado = await criarExercicioRapido(nome, catId)
      if ('error' in resultado) {
        setErroNovo(resultado.error)
        return
      }
      criado(resultado.exercicio, catId)
      escolher(resultado.exercicio)
      setQ('')
      fechar()
    })
  }

  const emPesquisa = q.trim() !== ''
  // Com um tipo de treino escolhido, a lista abre logo com os exercícios
  // desse tipo (sem ser preciso escolher categoria), e os resultados de
  // uma pesquisa e os "mais usados" trazem esses à frente.
  const doTipo = exerciciosDoTipo(catalogo, tipoTreino)
  const categoriasTipo = new Set(categoriasDoTipo(catalogo, tipoTreino))
  const aMostrarTipo = !emPesquisa && !catId && doTipo.length > 0
  const lista: ItemCatalogo[] = emPesquisa
    ? primeiroOsDoTipo(
        catalogo.todos.filter((e) => e.nome.toLowerCase().includes(q.toLowerCase())),
        doTipo
      )
    : catId
      ? (catalogo.porCategoria[catId] ?? [])
      : doTipo
  const usados = primeiroOsDoTipo(maisUsados, doTipo)
  const mostrarCategorias = doTipo.length === 0 || verCategorias || !!catId

  return (
    <MolduraJanela titulo="Escolher exercício" aoFechar={fechar}>
        <div className="flex items-center justify-between">
          <strong className="text-foreground">Escolher exercício</strong>
          <button
            type="button"
            onClick={fechar}
            className="botao-icone"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          autoFocus={!ecraDeToque}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setErroNovo(null)
          }}
          placeholder="Pesquisar, ou escrever o nome de um exercício novo…"
          className="campo mt-4"
        />

        {!emPesquisa && (
          <>
            {maisUsados.length > 0 && (
              <>
                <div className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Mais usados com este cliente
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 pointer-coarse:gap-2">
                  {usados.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => {
                        escolher(e)
                        fechar()
                      }}
                      className="truncate rounded-md border border-brand/40 bg-brand/10 px-2.5 py-1.5 text-left text-xs font-medium pointer-coarse:rounded-lg pointer-coarse:py-2.5 pointer-coarse:text-sm text-foreground"
                    >
                      {e.nome}
                    </button>
                  ))}
                </div>
              </>
            )}

            {mostrarCategorias && (
            <>
            <div className="mt-4 flex items-center gap-1.5 rounded-lg bg-foreground/[.06] p-1">
              {(['A', 'B'] as const).map((parte) => (
                <button
                  key={parte}
                  type="button"
                  onClick={() => {
                    setGrupo(parte)
                    setCatId(null)
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors pointer-coarse:py-2.5 pointer-coarse:text-sm ${
                    grupo === parte
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted'
                  }`}
                >
                  {parte === 'A' ? 'Grupos musculares' : 'Tipo de treino'}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 pointer-coarse:gap-2">
              {[...catalogo.categorias.filter((c) => c.parte === grupo)]
                .sort((a, b) => Number(categoriasTipo.has(b.id)) - Number(categoriasTipo.has(a.id)))
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatId(catId === c.id ? null : c.id)}
                    className={`truncate rounded-md border px-2.5 py-1.5 text-left text-xs pointer-coarse:rounded-lg pointer-coarse:py-2.5 pointer-coarse:text-sm pointer-coarse:leading-tight pointer-coarse:whitespace-normal ${
                      catId === c.id
                        ? 'border-brand bg-brand text-black'
                        : categoriasTipo.has(c.id)
                          ? 'border-brand/60 bg-brand/[.10] font-semibold'
                          : 'border-border-subtle bg-surface'
                    }`}
                  >
                    {c.nome}
                  </button>
                ))}
            </div>
            </>
            )}
          </>
        )}

        <div className="mt-4 flex flex-col gap-1">
          {aMostrarTipo && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {tipoTreino} · {lista.length} exercícios
              </span>
              {!verCategorias && (
                <button
                  type="button"
                  onClick={() => setVerCategorias(true)}
                  className="rounded-full border border-border-subtle px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.06] pointer-coarse:py-2 pointer-coarse:text-sm"
                >
                  Outras categorias
                </button>
              )}
            </div>
          )}
          {lista.length === 0 && (
            <p className="py-4 text-center text-sm text-muted">
              {emPesquisa ? 'Nenhum exercício com esse nome.' : 'Escolhe uma categoria acima ou pesquisa pelo nome.'}
            </p>
          )}
          {lista.map((e) =>
            editId === e.id ? (
              <div
                key={e.id}
                className="flex items-center gap-1 rounded-md border border-brand bg-surface px-2 py-1"
              >
                <input
                  autoFocus
                  value={editNome}
                  data-esc-proprio
                  onChange={(ev) => setEditNome(ev.target.value)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter') {
                      ev.preventDefault()
                      confirmarEdicao()
                    }
                    if (ev.key === 'Escape') setEditId(null)
                  }}
                  className="min-w-0 flex-1 rounded bg-transparent px-1 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                />
                <button
                  type="button"
                  onClick={confirmarEdicao}
                  disabled={aGuardarEdit}
                  aria-label="Guardar nome"
                  className="rounded p-1 text-sucesso hover:bg-sucesso-fundo disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditId(null)}
                  aria-label="Cancelar"
                  className="rounded p-1 text-fraco hover:bg-foreground/[.06] hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                key={e.id}
                className="group flex items-center rounded-md border border-border-subtle bg-surface hover:border-brand/60 hover:bg-brand/[.06]"
              >
                <button
                  type="button"
                  onClick={() => {
                    escolher(e)
                    fechar()
                  }}
                  className="min-w-0 flex-1 truncate px-3 py-2.5 text-left text-sm pointer-coarse:py-3 pointer-coarse:text-base"
                >
                  {e.nome}
                </button>
                <button
                  type="button"
                  onClick={() => iniciarEdicao(e)}
                  aria-label={`Editar ${e.nome}`}
                  className="rounded p-1.5 text-fraco hover:text-foreground pointer-coarse:p-3"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => confirmarEliminacao(e)}
                  disabled={aEliminar && idAEliminar === e.id}
                  aria-label={`Eliminar ${e.nome}`}
                  className="mr-1 rounded p-1.5 text-fraco hover:text-erro disabled:opacity-50 pointer-coarse:p-3"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          )}
          {erroGestao && <p role="alert" className="text-xs text-erro">{erroGestao}</p>}

          {/* Só aparece quando faz sentido: a pesquisar e sem já existir
              um exercício exatamente com este nome — em vez de uma
              caixa "criar novo" sempre visível, mesmo a navegar por
              categoria. */}
          {emPesquisa && !jaExiste(q) && (
            <button
              type="button"
              disabled={aGuardar}
              onClick={adicionarNovo}
              className="rounded-md border border-dashed border-brand/60 bg-brand/10 px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-brand/20 disabled:opacity-50"
            >
              {aGuardar ? 'A adicionar…' : `+ Criar "${q.trim()}"`}
            </button>
          )}
          {erroNovo && <p role="alert" className="text-xs text-erro">{erroNovo}</p>}
        </div>
    </MolduraJanela>
  )
}
