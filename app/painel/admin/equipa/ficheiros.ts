'use client'

import { createClient } from '@/lib/supabase/client'
import { BALDE_EQUIPA, TAMANHO_MAXIMO, TIPOS_ACEITES, caminhoDoFicheiro } from '@/lib/data/equipaRH'

// Envio direto do browser para o balde privado "equipa" (só o papel
// admin pode escrever lá). O ficheiro não passa pelo servidor da app.
export async function enviarFicheiro(
  perfilId: string,
  tipo: 'documentos' | 'foto',
  ficheiro: File | Blob,
  nome: string
): Promise<{ caminho: string; tamanho: number; tipo: string | null } | { error: string }> {
  if (ficheiro.size > TAMANHO_MAXIMO) return { error: 'O ficheiro passa dos 10 MB.' }
  const mime = ficheiro.type || null
  if (mime && !TIPOS_ACEITES.includes(mime)) return { error: 'Só fotos, PDF ou Word.' }
  const caminho = caminhoDoFicheiro(perfilId, tipo, nome)
  const { error } = await createClient().storage.from(BALDE_EQUIPA).upload(caminho, ficheiro, {
    contentType: mime ?? undefined,
    upsert: false,
  })
  if (error) return { error: 'Não foi possível enviar o ficheiro. Tente outra vez.' }
  return { caminho, tamanho: ficheiro.size, tipo: mime }
}

// Foto da ficha: reduzida a 512 px (JPEG), para abrir depressa.
export async function reduzirFoto(ficheiro: File): Promise<Blob> {
  const imagem = await createImageBitmap(ficheiro)
  const lado = 512
  const escala = Math.min(1, lado / Math.min(imagem.width, imagem.height))
  const w = Math.round(imagem.width * escala)
  const h = Math.round(imagem.height * escala)
  // Corta ao centro num quadrado.
  const q = Math.min(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = q
  canvas.height = q
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('sem canvas')
  ctx.drawImage(imagem, (q - w) / 2, (q - h) / 2, w, h)
  imagem.close()
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('sem imagem'))), 'image/jpeg', 0.86)
  )
}
