'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Search } from 'lucide-react'
import ExercicioPicker from '@/app/painel/[estudio]/treinos/ExercicioPicker'
import type { CatalogoExercicios, ItemCatalogo } from '@/lib/data/catalogo'
import { BLOCOS, BLOCO_COR, type BlocoTipo } from '@/lib/data/constantes'
import { confirmar } from '@/components/confirmar'
import { apagarPlanoExperimental, guardarPlanoExperimental, type LinhaExperimental } from './actions'

type Linha = LinhaExperimental & { key: string }

const novaLinha = (bloco: BlocoTipo): Linha => ({
  key: crypto.randomUUID(),
  bloco,
  exercicio_id: null,
  exercicio_nome: '',
  series: '',
  reps: '',
  carga: '',
  nota: '',
})

// Plano novo: 1 linha de aquecimento e 4 de principal, como nos planos dos
// clientes. Só se guardam as linhas com exercício.
const LINHAS_NOVAS: BlocoTipo[] = ['Aquecimento', 'Principal', 'Principal', 'Principal', 'Principal']

export default function PlanoExperimentalForm({
  estudioSlug,
  eventoId,
  equipa,
  catalogo: catalogoInicial,
  existe,
  inicial,
}: {
  estudioSlug: string
  eventoId: string
  equipa: { id: string; nome: string }[]
  catalogo: CatalogoExercicios
  existe: boolean
  inicial: { ptId: string; nota: string; linhas: LinhaExperimental[] }
}) {
  const router = useRouter()
  const [catalogo, setCatalogo] = useState(catalogoInicial)
  const [ptId, setPtId] = useState(inicial.ptId)
  const [nota, setNota] = useState(inicial.nota)
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    inicial.linhas.length
      ? inicial.linhas.map((l) => ({ ...l, key: crypto.randomUUID() }))
      : LINHAS_NOVAS.map(novaLinha)
  )
  const [seletorPara, setSeletorPara] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [aGuardar, iniciar] = useTransition()

  const mudar = (key: string, campos: Partial<Linha>) => {
    setMensagem(null)
    setLinhas((atual) => atual.map((l) => (l.key === key ? { ...l, ...campos } : l)))
  }
  const tirar = (key: string) => {
    setMensagem(null)
    setLinhas((atual) => atual.filter((l) => l.key !== key))
  }
  const juntar = (bloco: BlocoTipo) => {
    setMensagem(null)
    setLinhas((atual) => {
      // Fica a seguir à última linha do mesmo bloco (ou no fim).
      const ultima = atual.map((l) => l.bloco).lastIndexOf(bloco)
      const nova = novaLinha(bloco)
      if (ultima < 0) return [...atual, nova]
      return [...atual.slice(0, ultima + 1), nova, ...atual.slice(ultima + 1)]
    })
  }

  const guardar = () =>
    iniciar(async () => {
      const r = await guardarPlanoExperimental({
        estudioSlug,
        eventoId,
        ptId: ptId || null,
        nota,
        linhas: linhas.map((l) => ({ ...l, key: undefined })),
      })
      setMensagem('erro' in r ? { tipo: 'erro', texto: r.erro } : { tipo: 'ok', texto: 'Plano guardado.' })
      if (!('erro' in r)) router.refresh()
    })

  const apagar = async () => {
    if (!(await confirmar('Apagar o plano desta sessão experimental?'))) return
    iniciar(async () => {
      const r = await apagarPlanoExperimental({ estudioSlug, eventoId })
      if ('erro' in r) {
        setMensagem({ tipo: 'erro', texto: r.erro })
        return
      }
      setLinhas(LINHAS_NOVAS.map(novaLinha))
      setNota('')
      setMensagem({ tipo: 'ok', texto: 'Plano apagado.' })
      router.refresh()
    })
  }

  const porNome = (a: ItemCatalogo, b: ItemCatalogo) => a.nome.localeCompare(b.nome)
  const atualizarCatalogo = (fn: (itens: ItemCatalogo[]) => ItemCatalogo[]) =>
    setCatalogo((atual) => ({
      ...atual,
      todos: fn(atual.todos).sort(porNome),
      porCategoria: Object.fromEntries(Object.entries(atual.porCategoria).map(([id, itens]) => [id, fn(itens).sort(porNome)])),
    }))
  // Exercício novo: entra na lista toda e só na categoria escolhida.
  const aoCriar = (item: ItemCatalogo, categoriaId: string | null) =>
    setCatalogo((atual) => ({
      ...atual,
      todos: [...atual.todos, item].sort(porNome),
      porCategoria: categoriaId
        ? { ...atual.porCategoria, [categoriaId]: [...(atual.porCategoria[categoriaId] ?? []), item].sort(porNome) }
        : atual.porCategoria,
    }))

  return (
    <div className="flex flex-col gap-4">
      <div className="cartao flex flex-col gap-3 p-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Quem fez o plano</span>
          <select value={ptId} onChange={(e) => setPtId(e.target.value)} className="campo">
            <option value="">—</option>
            {equipa.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      {BLOCOS.map((bloco) => {
        const doBloco = linhas.filter((l) => l.bloco === bloco)
        return (
          <section key={bloco} className="cartao flex flex-col gap-2 p-4">
            <h2 className="text-sm font-semibold" style={{ color: BLOCO_COR[bloco] }}>
              {bloco}
            </h2>
            {doBloco.map((l) => (
              <div key={l.key} className="flex flex-col gap-2 border-b border-foreground/[.06] pb-3 last:border-0 last:pb-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSeletorPara(l.key)}
                    className="campo flex flex-1 items-center gap-2 text-left"
                  >
                    <Search className="h-4 w-4 shrink-0 text-muted" />
                    <span className={l.exercicio_nome ? '' : 'text-muted'}>{l.exercicio_nome || 'Escolher exercício'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => tirar(l.key)}
                    className="botao-icone botao-icone-perigo"
                    aria-label="Tirar exercício"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input value={l.series} onChange={(e) => mudar(l.key, { series: e.target.value })} placeholder="Séries" className="campo" inputMode="numeric" />
                  <input value={l.reps} onChange={(e) => mudar(l.key, { reps: e.target.value })} placeholder="Reps" className="campo" />
                  <input value={l.carga} onChange={(e) => mudar(l.key, { carga: e.target.value })} placeholder="Carga" className="campo" />
                </div>
                <input value={l.nota} onChange={(e) => mudar(l.key, { nota: e.target.value })} placeholder="Nota (opcional)" className="campo" />
              </div>
            ))}
            <button type="button" onClick={() => juntar(bloco)} className="botao botao-fantasma botao-pequeno w-fit">
              <Plus className="h-4 w-4" />
              Exercício
            </button>
          </section>
        )
      })}

      <div className="cartao p-4">
        <textarea
          value={nota}
          onChange={(e) => {
            setMensagem(null)
            setNota(e.target.value)
          }}
          rows={3}
          placeholder="Nota sobre a sessão (opcional)"
          className="campo w-full"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={guardar} disabled={aGuardar} className="botao botao-primario">
          {aGuardar ? 'A guardar…' : 'Guardar plano'}
        </button>
        {existe && (
          <button type="button" onClick={apagar} disabled={aGuardar} className="botao botao-perigo-suave">
            Apagar plano
          </button>
        )}
        {mensagem && (
          <p role={mensagem.tipo === 'erro' ? 'alert' : 'status'} className={`text-sm ${mensagem.tipo === 'erro' ? 'text-erro' : 'text-muted'}`}>
            {mensagem.texto}
          </p>
        )}
      </div>

      <ExercicioPicker
        aberto={seletorPara !== null}
        fechar={() => setSeletorPara(null)}
        catalogo={catalogo}
        criado={aoCriar}
        editado={(item) => atualizarCatalogo((itens) => itens.map((e) => (e.id === item.id ? item : e)))}
        eliminado={(id) => atualizarCatalogo((itens) => itens.filter((e) => e.id !== id))}
        escolher={(item) => {
          if (seletorPara) mudar(seletorPara, { exercicio_id: item.id, exercicio_nome: item.nome })
          setSeletorPara(null)
        }}
      />
    </div>
  )
}
