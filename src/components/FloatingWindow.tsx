import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface Pos {
  x: number
  y: number
}

const storageKey = (key: string) => `shadowlords:janela:${key}`

function loadPos(key: string, fallback: Pos): Pos {
  try {
    const raw = localStorage.getItem(storageKey(key))
    if (raw) {
      const p = JSON.parse(raw) as Pos
      if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p
    }
  } catch {
    // sem localStorage: fica na posição padrão
  }
  return fallback
}

function savePos(key: string, p: Pos) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(p))
  } catch {
    // ignora
  }
}

/** Mantém pelo menos a barra de título dentro da janela do navegador. */
function clampPos(p: Pos, width: number): Pos {
  const maxX = Math.max(0, window.innerWidth - Math.min(width, window.innerWidth))
  const maxY = Math.max(0, window.innerHeight - 40)
  return { x: Math.min(Math.max(0, p.x), maxX), y: Math.min(Math.max(0, p.y), maxY) }
}

/**
 * Janela flutuante sobre a tela de jogo: arrasta pela barra de título,
 * minimiza para uma pílula e fecha. A posição fica guardada no navegador.
 *
 * `minimized` pode ser controlado de fora (o pop-up de pedidos reabre sozinho
 * quando chega pedido novo); sem ele, a janela cuida disso sozinha.
 */
export function FloatingWindow({
  id,
  title,
  badge,
  defaultPos,
  width = 360,
  minimized: minimizedProp,
  onMinimizedChange,
  onClose,
  children,
}: {
  /** Chave da posição guardada. */
  id: string
  title: ReactNode
  /** Número na pílula minimizada (pedidos pendentes, por exemplo). */
  badge?: number
  defaultPos: Pos
  width?: number
  minimized?: boolean
  onMinimizedChange?: (m: boolean) => void
  onClose?: () => void
  children: ReactNode
}) {
  const [pos, setPos] = useState<Pos>(() => clampPos(loadPos(id, defaultPos), width))
  const [ownMin, setOwnMin] = useState(false)
  const minimized = minimizedProp ?? ownMin
  const setMinimized = (m: boolean) => {
    if (minimizedProp === undefined) setOwnMin(m)
    onMinimizedChange?.(m)
  }
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  const posRef = useRef(pos)
  useEffect(() => {
    posRef.current = pos
  }, [pos])

  useEffect(() => {
    const onResize = () => setPos((p) => clampPos(p, width))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [width])

  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, moved: false }
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    d.moved = true
    setPos(clampPos({ x: e.clientX - d.dx, y: e.clientY - d.dy }, minimized ? 180 : width))
  }
  function onPointerUp() {
    if (drag.current?.moved) savePos(id, posRef.current)
    drag.current = null
  }

  const dragHandlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }

  if (minimized) {
    return (
      <div
        data-window={id}
        data-window-minimized=""
        className="fixed z-50 flex cursor-move touch-none items-center gap-2 rounded-full border border-[color:var(--gold-dark)] bg-[var(--surface-card)] py-1 pl-3 pr-1 text-xs text-purple-100 shadow-xl"
        style={{ left: pos.x, top: pos.y }}
        {...dragHandlers}
      >
        <span className="font-semibold uppercase tracking-[0.1em] text-[color:var(--gold)]">{title}</span>
        {badge ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {badge}
          </span>
        ) : null}
        <button title="Abrir" onClick={() => setMinimized(false)} className="p-1 text-purple-200 hover:text-white" data-window-restore="">
          <Icon name="maximize" className="h-3.5 w-3.5" />
        </button>
        {onClose && (
          <button title="Fechar" onClick={onClose} className="p-1 text-purple-300 hover:text-white">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      data-window={id}
      className="fixed z-50 flex max-h-[calc(100vh-1rem)] flex-col border border-[color:var(--gold-dark)] bg-[var(--surface-card)]/97 shadow-2xl backdrop-blur"
      style={{ left: pos.x, top: pos.y, width: `min(${width}px, calc(100vw - 0.5rem))` }}
    >
      <div
        className="flex cursor-move touch-none items-center gap-2 border-b border-purple-900/50 px-3 py-1.5 select-none"
        {...dragHandlers}
      >
        <span className="flex-1 truncate text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--gold)]">{title}</span>
        <button title="Minimizar" onClick={() => setMinimized(true)} className="p-1 text-purple-300 hover:text-white" data-window-minimize="">
          <Icon name="minimize" className="h-3.5 w-3.5" />
        </button>
        {onClose && (
          <button title="Fechar" onClick={onClose} className="p-1 text-purple-300 hover:text-white" data-window-close="">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="min-h-0 overflow-y-auto">{children}</div>
    </div>
  )
}
