'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { atualizarClienteRapido } from './actions'
import type { EstadoCliente, GeneroCliente } from '@/lib/supabase/database.types'
import { useAvisoSairSemGuardar } from '@/hooks/useAvisoSairSemGuardar'
import { nifValido } from '@/lib/data/faturas'
import { confirmar } from '@/components/confirmar'
import MolduraJanela from '@/components/janela/MolduraJanela'

export type ClienteEdicao = {
  id: string
  nome: string
  nomePreferido: string | null
  numeroSocio: string | null
  telefone: string | null
  email: string | null
  nif: string | null
  nascimento: string | null
  frequenciaSemanal: number | null
  estado: EstadoCliente
  genero: GeneroCliente | null
}

const inputCls = 'campo'
const labelCls = 'text-sm font-medium text-foreground'

// Edição rápida, aberta com o botão direito do rato em cima do nome, na
// lista de Clientes — guarda sem sair da página (ao contrário da "Editar
// ficha" completa, que continua a existir para os campos mais raros:
// alerta, objetivo, evento, notas).
export default function EditarClienteModal({
  slug,
  cliente,
  onFechar,
}: {
  slug: string
  cliente: ClienteEdicao
  onFechar: () => void
}) {
  const router = useRouter()
  const [aPendente, iniciarTransicao] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const { sujo, marcarSujo, limparSujo } = useAvisoSairSemGuardar()

  // Fechar pelo fundo ou pelo "X" (ao contrário de guardar com sucesso,
  // que fecha sempre direto) pergunta primeiro se há alterações por
  // guardar — o mesmo cuidado do resto da app, aplicado aqui porque o
  // hook só interceta cliques em links, não o fundo/botão deste modal.
  async function podeFechar() {
    return !sujo || (await confirmar('Tens alterações por guardar. Fechar sem guardar?', { botao: 'Fechar sem guardar', perigo: true }))
  }

  function aoSubmeter(formData: FormData) {
    const nome = (formData.get('nome') as string).trim()
    const nomePreferido = (formData.get('nome_preferido') as string)?.trim() || null
    const numeroSocio = (formData.get('numero_socio') as string)?.trim() || null
    const telefone = (formData.get('telefone') as string)?.trim() || null
    const email = (formData.get('email') as string)?.trim() || null
    const nifBruto = (formData.get('nif') as string)?.replace(/[^\d]/g, '') || null
    const nascimento = (formData.get('nascimento') as string) || null
    const frequenciaSemanal = formData.get('frequencia_semanal')
      ? Number(formData.get('frequencia_semanal'))
      : null
    const estado = formData.get('estado') as string
    const genero = (formData.get('genero') as string) || null

    if (nifBruto && !nifValido(nifBruto)) {
      setErro(`O NIF ${nifBruto} não é válido.`)
      return
    }

    iniciarTransicao(async () => {
      const resultado = await atualizarClienteRapido({
        estudioSlug: slug,
        id: cliente.id,
        nome,
        nomePreferido,
        numeroSocio,
        telefone,
        email,
        nif: nifBruto,
        nascimento,
        frequenciaSemanal,
        estado,
        genero,
      })
      if ('error' in resultado) {
        setErro(resultado.error)
      } else {
        limparSujo()
        onFechar()
        router.refresh()
      }
    })
  }

  return (
    <MolduraJanela titulo="Editar cliente" largura="max-w-md" aoFechar={onFechar} podeFechar={podeFechar}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Editar cliente</h2>
          <button type="button" aria-label="Fechar" className="botao-icone">
            <X />
          </button>
        </div>

        {erro && (
          <p role="alert" className="aviso aviso-erro mt-2 text-xs">
            {erro}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            aoSubmeter(new FormData(e.currentTarget))
          }}
          onChange={marcarSujo}
          className="mt-3 flex flex-col gap-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="nome" className={labelCls}>
                Nome
              </label>
              <input id="nome" name="nome" required defaultValue={cliente.nome} className={inputCls} />
            </div>

            <div className="col-span-2 flex flex-col gap-1.5">
              <label htmlFor="nome_preferido" className={labelCls}>
                Nome preferido
              </label>
              <input
                id="nome_preferido"
                name="nome_preferido"
                defaultValue={cliente.nomePreferido ?? ''}
                placeholder="ex.: prefere ser chamado de Pedro"
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="numero_socio" className={labelCls}>
                Nº de sócio
              </label>
              <input
                id="numero_socio"
                name="numero_socio"
                defaultValue={cliente.numeroSocio ?? ''}
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="estado" className={labelCls}>
                Estado
              </label>
              <select id="estado" name="estado" defaultValue={cliente.estado} className={inputCls}>
                <option value="Ativo">Ativo</option>
                <option value="Pendente">Pendente</option>
                <option value="Suspenso">Suspenso</option>
                <option value="Inativo">Inativo</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="telefone" className={labelCls}>
                Telefone
              </label>
              <input id="telefone" name="telefone" defaultValue={cliente.telefone ?? ''} className={inputCls} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className={labelCls}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                defaultValue={cliente.email ?? ''}
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nif" className={labelCls}>
                NIF
              </label>
              <input
                id="nif"
                name="nif"
                inputMode="numeric"
                maxLength={11}
                defaultValue={cliente.nif ?? ''}
                placeholder="Em branco = consumidor final"
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nascimento" className={labelCls}>
                Data de nascimento
              </label>
              <input
                id="nascimento"
                name="nascimento"
                type="date"
                defaultValue={cliente.nascimento ?? ''}
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frequencia_semanal" className={labelCls}>
                Treinos / semana
              </label>
              <select
                id="frequencia_semanal"
                name="frequencia_semanal"
                defaultValue={cliente.frequenciaSemanal ?? ''}
                className={inputCls}
              >
                <option value="">—</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}× por semana
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="genero" className={labelCls}>
                Género
              </label>
              <select id="genero" name="genero" defaultValue={cliente.genero ?? ''} className={inputCls}>
                <option value="">—</option>
                <option value="Masculino">Masculino</option>
                <option value="Feminino">Feminino</option>
              </select>
            </div>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2">
            <a
              href={`/painel/${slug}/treinos/${cliente.id}/editar?voltar=clientes`}
              className="text-xs text-muted underline hover:text-foreground"
            >
              Editar ficha completa
            </a>
            <button
              type="submit"
              disabled={aPendente}
              aria-busy={aPendente || undefined}
              className="botao botao-principal"
            >
              {aPendente ? 'A guardar…' : 'Guardar'}
            </button>
          </div>
        </form>
    </MolduraJanela>
  )
}
