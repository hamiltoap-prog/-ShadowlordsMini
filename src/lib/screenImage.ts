/**
 * Imagem na tela: o Mestre mostra uma imagem para todos.
 *
 * Sem Firebase Storage: a imagem vai reduzida, em `data:`, dentro do próprio
 * documento `scene/telao`. Um documento aceita até 1 MiB, então o limite fica
 * em ~750 KB, com folga para a legenda.
 */

export const IMAGE_LIMIT = 750_000

/** Lado maior e qualidade do JPEG, tentados em ordem até caber no limite. */
export const REDUCE_STEPS: readonly (readonly [number, number])[] = [
  [1920, 0.86],
  [1600, 0.82],
  [1280, 0.78],
  [1024, 0.72],
  [800, 0.66],
  [640, 0.6],
]

/** Um texto que é um link de imagem (http/https ou data:image). */
export function imageLink(text: string | null | undefined): string | null {
  const t = (text ?? '').trim()
  if (/^data:image\/[a-z+.-]+;base64,/i.test(t)) return t
  if (/^https?:\/\/\S+$/i.test(t)) return t
  return null
}

/** O `src` da primeira `<img>` de um trecho de HTML (imagem arrastada de outro site). */
export function linkFromHtml(html: string | null | undefined): string | null {
  const m = /<img[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(html ?? '')
  return m ? imageLink(m[1].replace(/&amp;/g, '&')) : null
}

/** Primeiro link de uma `text/uri-list` (linhas com `#` são comentários). */
export function linkFromUriList(list: string | null | undefined): string | null {
  for (const line of (list ?? '').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    return imageLink(t)
  }
  return null
}

/** O que veio num colar ou arrastar: um arquivo de imagem ou um link. */
export function readTransfer(dt: DataTransfer | null): { file?: File; url?: string } | null {
  if (!dt) return null
  const file = Array.from(dt.files ?? []).find((f) => f.type.startsWith('image/'))
  if (file) return { file }
  const url =
    linkFromHtml(dt.getData('text/html')) ?? linkFromUriList(dt.getData('text/uri-list')) ?? imageLink(dt.getData('text/plain'))
  return url ? { url } : null
}

/** Tamanho que cabe num quadrado de lado `max`, sem aumentar. */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/**
 * Reduz a imagem até caber no limite: desenha num canvas e exporta JPEG,
 * tentando cada passo de `REDUCE_STEPS`; fica o primeiro que couber.
 */
export async function reduceImage(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Este navegador não consegue reduzir a imagem.')
    for (const [max, quality] of REDUCE_STEPS) {
      const { w, h } = fitSize(bitmap.width, bitmap.height, max)
      canvas.width = w
      canvas.height = h
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(bitmap, 0, 0, w, h)
      const url = canvas.toDataURL('image/jpeg', quality)
      if (url.length <= IMAGE_LIMIT) return url
    }
    throw new Error('A imagem é grande demais, mesmo reduzida. Tente uma menor ou use um link.')
  } finally {
    bitmap.close()
  }
}
