import { useEffect, useRef, useState } from 'react'
import { imageLink, readTransfer, reduceImage } from '../lib/screenImage'
import { closeScreenImage, listenScreenImage, showScreenImage } from '../lib/store'
import type { ScreenImage } from '../types'
import { Icon } from './Icon'
import { Button, Input } from './ui'

/** Escuta a imagem na tela da mesa. */
export function useScreenImage(tableId: string, enabled = true) {
  const [image, setImage] = useState<ScreenImage | null>(null)
  useEffect(() => {
    if (!enabled) return
    return listenScreenImage(tableId, setImage)
  }, [tableId, enabled])
  return image
}

/**
 * A imagem que o Mestre está mostrando, em tela cheia por cima de tudo.
 * Fechar (ou clicar fora) esconde só nesta tela; uma imagem nova volta a abrir.
 * O Mestre tem ainda "Fechar para todos", que apaga o documento.
 */
export function ScreenImageOverlay({ image, tableId, isGM }: { image: ScreenImage | null; tableId: string; isGM: boolean }) {
  const [dismissed, setDismissed] = useState(0)
  if (!image || dismissed === image.updatedAt) return null
  const close = () => setDismissed(image.updatedAt)
  return (
    <div
      data-screen-image=""
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-4 backdrop-blur-sm"
      onClick={close}
    >
      <img
        src={image.src}
        alt={image.legenda || 'Imagem mostrada pelo Mestre'}
        className="max-h-[80vh] max-w-full object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
      {image.legenda && <p className="max-w-2xl text-center font-serif text-lg text-purple-50">{image.legenda}</p>}
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        <Button onClick={close}>Fechar</Button>
        {isGM && (
          <Button variant="danger" data-close-for-all="" onClick={() => void closeScreenImage(tableId)}>
            Fechar para todos
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * Controle do Mestre: escolher, colar (Ctrl+V) ou arrastar uma imagem — ou
 * colar um link — e mostrar para todos. Arquivos são reduzidos para caber no
 * documento (ver lib/screenImage).
 */
export function ScreenImageControl({ tableId, current }: { tableId: string; current: ScreenImage | null }) {
  const [src, setSrc] = useState('')
  const [legenda, setLegenda] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  async function take(input: { file?: File; url?: string } | null) {
    setError('')
    if (!input) {
      setError('Isso não parece uma imagem.')
      return
    }
    if (input.url) {
      setSrc(input.url)
      return
    }
    if (!input.file) return
    setBusy(true)
    try {
      setSrc(await reduceImage(input.file))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ler a imagem.')
    } finally {
      setBusy(false)
    }
  }

  async function show() {
    if (!src) return
    setBusy(true)
    setError('')
    try {
      await showScreenImage(tableId, { src, legenda: legenda.trim() || undefined })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível mostrar a imagem.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 text-xs text-purple-200" data-screen-image-control="">
      <div
        tabIndex={0}
        data-image-drop=""
        onPaste={(e) => {
          e.preventDefault()
          void take(readTransfer(e.clipboardData))
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void take(readTransfer(e.dataTransfer))
        }}
        onClick={() => fileRef.current?.click()}
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed p-3 text-center outline-none focus:border-purple-400 ${
          over ? 'border-[color:var(--gold)] bg-purple-900/30' : 'border-purple-800/60'
        }`}
      >
        {src ? (
          <img src={src} alt="" className="max-h-40 max-w-full object-contain" />
        ) : (
          <>
            <Icon name="image" className="h-6 w-6 text-purple-300/70" />
            <span>Clique para escolher, arraste uma imagem aqui ou clique e cole (Ctrl+V).</span>
          </>
        )}
        {busy && <span className="text-purple-300/60">Preparando…</span>}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        data-image-file=""
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void take({ file })
        }}
      />
      <Input
        placeholder="…ou cole um link de imagem"
        value={src.startsWith('data:') ? '' : src}
        onChange={(e) => {
          const link = imageLink(e.target.value)
          setSrc(link ?? '')
          setError(e.target.value.trim() && !link ? 'Link inválido (precisa começar com http).' : '')
        }}
      />
      <Input placeholder="Legenda (opcional)" value={legenda} maxLength={200} onChange={(e) => setLegenda(e.target.value)} />
      {error && <p className="text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={!src || busy} onClick={() => void show()} data-show-image="">
          Mostrar para todos
        </Button>
        {src && (
          <Button onClick={() => setSrc('')} disabled={busy}>
            Limpar
          </Button>
        )}
        {current && (
          <Button variant="danger" onClick={() => void closeScreenImage(tableId)}>
            Fechar para todos
          </Button>
        )}
      </div>
    </div>
  )
}
