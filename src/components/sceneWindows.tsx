import { useEffect, useRef, useState } from 'react'
import { entryRef } from '../lib/combatEntry'
import { combatEntriesInScene } from '../lib/combatScene'
import { approveRollRequest, denyRollRequest } from '../lib/rollFlow'
import { listenRollRequests } from '../lib/store'
import { resolveTokenStatus } from '../lib/tokenStatus'
import { PlayerView } from '../pages/PlayerView'
import type { Character, GameTable, NPC, RollRequest, SceneToken } from '../types'
import { CombatTracker } from './CombatTracker'
import { FloatingWindow } from './FloatingWindow'
import { Icon } from './Icon'
import { NpcCard } from './NpcManager'
import { Button, Input } from './ui'

/**
 * Combate em janela flutuante na tela de jogo.
 *
 * O Mestre tem o rastreador inteiro. O jogador vê só a ordem, sem quem ele não
 * pode ver: criatura cuja peça não está na tela dele (oculta, na bandeja, no
 * escuro ou na névoa) não aparece — senão a lista entregava a emboscada.
 */
export function CombatWindow({
  table,
  isGM,
  characters,
  npcs,
  visibleTokens,
  onClose,
  onOpenSheet,
  onLocate,
}: {
  table: GameTable
  isGM: boolean
  characters: Character[]
  npcs: NPC[]
  /** As peças que quem está olhando enxerga (para o Mestre, todas, ocultas inclusive). */
  visibleTokens: readonly SceneToken[]
  onClose?: () => void
  onOpenSheet?: (entry: string) => void
  onLocate?: (entry: string) => void
}) {
  const title = table.combatActive ? (table.combatKind === 'boss' ? 'Batalha de chefe' : 'Combate') : 'Combate'
  return (
    <FloatingWindow id={isGM ? 'combate-mestre' : 'combate'} title={title} defaultPos={{ x: 12, y: 150 }} width={360} onClose={onClose}>
      {isGM ? (
        <CombatTracker
          table={table}
          characters={characters}
          npcs={npcs}
          inScene={combatEntriesInScene(visibleTokens)}
          bare
          onOpenSheet={onOpenSheet}
          onLocate={onLocate}
        />
      ) : (
        <PlayerCombatOrder table={table} characters={characters} npcs={npcs} visibleTokens={visibleTokens} onLocate={onLocate} />
      )}
    </FloatingWindow>
  )
}

function PlayerCombatOrder({
  table,
  characters,
  npcs,
  visibleTokens,
  onLocate,
}: {
  table: GameTable
  characters: Character[]
  npcs: NPC[]
  visibleTokens: readonly SceneToken[]
  onLocate?: (entry: string) => void
}) {
  const order = table.combatOrder
  const active = order.length ? order[table.combatTurnIndex % order.length] : undefined
  const seen = (entry: string) => {
    const { refType, refId } = entryRef(entry)
    if (refType === 'character') return true
    return visibleTokens.some((t) => t.refType === 'npc' && t.refId === refId)
  }
  const rows = order.filter(seen)

  return (
    <div className="flex flex-col gap-1.5 p-3 text-sm" data-player-combat="">
      {rows.length === 0 && <p className="text-purple-300/60">Ninguém à vista na ordem de combate.</p>}
      {rows.map((entry) => {
        const { refType, refId } = entryRef(entry)
        const status = resolveTokenStatus(refType, refId, characters, npcs)
        if (!status) return null
        const char = refType === 'character' ? characters.find((c) => c.id === refId) : undefined
        const isTurn = entry === active
        return (
          <div
            key={entry}
            data-combat-row={status.name}
            className={`flex items-center justify-between gap-2 border px-2 py-1 ${
              isTurn ? 'border-[color:var(--gold)] bg-purple-900/30' : 'border-purple-900/40 bg-black/20'
            }`}
          >
            <span className="min-w-0">
              <span className="text-purple-100">
                {isTurn && '▶ '}
                {status.name}
              </span>{' '}
              <span className="text-xs text-purple-300/60">
                {char
                  ? `PV ${char.hp.current}/${char.hp.max}`
                  : status.tier === 'critical'
                    ? 'crítico'
                    : status.tier === 'hurt'
                      ? 'avariado'
                      : ''}
              </span>
              {status.conditions.length > 0 && (
                <span className="block text-[11px] text-purple-300/60">{status.conditions.join(', ')}</span>
              )}
            </span>
            {onLocate && (
              <button className="text-purple-400 hover:text-purple-200" title="Mostrar no mapa" onClick={() => onLocate(entry)}>
                <Icon name="crosshair" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )
      })}
      {!table.combatActive && <p className="text-xs text-purple-300/50">O combate ainda não começou.</p>}
    </div>
  )
}

/**
 * Pedidos de rolagem em pop-up, na tela do Mestre. Fica minimizado com um
 * contador e reabre sozinho quando chega um pedido novo (id que ainda não
 * tinha aparecido).
 */
export function RequestsPopup({ table, characters }: { table: GameTable; characters: Character[] }) {
  const [requests, setRequests] = useState<RollRequest[]>([])
  const [minimized, setMinimized] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [denying, setDenying] = useState<Record<string, string>>({})
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => listenRollRequests(table.id, setRequests), [table.id])

  const pending = requests.filter((r) => r.status === 'pending')

  useEffect(() => {
    const ids = new Set(pending.map((r) => r.id))
    // Na primeira leitura, o que já estava pendente não conta como novo —
    // mas a janela abre se houver algo esperando.
    if (seen.current === null) {
      seen.current = ids
      if (ids.size) setMinimized(false)
      return
    }
    const fresh = [...ids].some((id) => !seen.current!.has(id))
    seen.current = ids
    if (fresh) setMinimized(false)
  }, [pending])

  if (pending.length === 0) return null

  async function approve(req: RollRequest) {
    const character = characters.find((c) => c.id === req.characterId)
    if (!character) return
    setBusyId(req.id)
    try {
      await approveRollRequest(table, req, character)
    } finally {
      setBusyId(null)
    }
  }

  async function deny(req: RollRequest) {
    setBusyId(req.id)
    try {
      await denyRollRequest(table, req, denying[req.id]?.trim() || undefined)
      setDenying((d) => Object.fromEntries(Object.entries(d).filter(([id]) => id !== req.id)))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <FloatingWindow
      id="pedidos"
      title={`Pedidos (${pending.length})`}
      badge={pending.length}
      defaultPos={{ x: Math.max(12, window.innerWidth - 392), y: 150 }}
      width={380}
      minimized={minimized}
      onMinimizedChange={setMinimized}
    >
      <div className="flex flex-col gap-2 p-3" data-requests-popup="">
        {pending.map((req) => (
          <div key={req.id} data-request={req.characterName} className="border border-amber-700/50 bg-amber-950/20 p-2 text-sm">
            <p className="text-amber-100">
              <b>{req.characterName}</b> quer: {req.description}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={busyId === req.id} onClick={() => approve(req)} data-request-accept="">
                Aceitar
              </Button>
              {req.id in denying ? (
                <>
                  <Input
                    autoFocus
                    value={denying[req.id]}
                    placeholder="Motivo (opcional)"
                    onChange={(e) => setDenying((d) => ({ ...d, [req.id]: e.target.value }))}
                    className="w-40"
                  />
                  <Button variant="danger" disabled={busyId === req.id} onClick={() => deny(req)} data-request-confirm-deny="">
                    Negar
                  </Button>
                </>
              ) : (
                <Button variant="danger" onClick={() => setDenying((d) => ({ ...d, [req.id]: '' }))} data-request-deny="">
                  Negar…
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </FloatingWindow>
  )
}

/**
 * Ficha completa numa janela sobre o mapa, sem sair da tela de jogo. `place`
 * são as classes de posição (o controle do Mestre usa quase a tela inteira).
 */
export function FloatingSheet({
  table,
  entry,
  isGM,
  uid,
  characters,
  npcs,
  onClose,
  place = 'bottom-16 left-3 top-[9.5rem] w-[28rem] max-w-[calc(100vw-1.5rem)]',
}: {
  table: GameTable
  entry: string
  isGM: boolean
  uid: string
  characters: Character[]
  npcs: NPC[]
  onClose: () => void
  place?: string
}) {
  const { refType, refId } = entryRef(entry)
  const char = refType === 'character' ? characters.find((c) => c.id === refId) : undefined
  const npc = refType === 'npc' ? npcs.find((n) => n.id === refId) : undefined
  const name = char?.name ?? npc?.name ?? 'Ficha'

  return (
    <div
      data-floating-sheet={name}
      className={`fixed z-50 flex flex-col border border-[color:var(--gold-dark)] bg-[var(--surface-page)]/97 shadow-2xl backdrop-blur ${place}`}
    >
      <div className="flex items-center gap-2 border-b border-purple-900/50 px-3 py-1.5">
        <Icon name="sheet" className="h-4 w-4 text-[color:var(--gold)]" />
        <span className="flex-1 truncate text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--gold)]">{name}</span>
        <button title="Fechar a ficha" onClick={onClose} className="p-1 text-purple-300 hover:text-white" data-floating-sheet-close="">
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {char ? (
          <PlayerView table={table} characterId={char.id} uid={uid} asGM={isGM} compact />
        ) : npc && isGM ? (
          <div className="p-2">
            <NpcCard table={table} npc={npc} characters={characters} folders={[]} />
          </div>
        ) : (
          <p className="p-4 text-sm text-purple-300/60">Esta ficha não está disponível.</p>
        )}
      </div>
    </div>
  )
}
