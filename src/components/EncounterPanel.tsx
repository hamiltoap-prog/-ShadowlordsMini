import { useState } from 'react'
import { resolveCreaturePortrait } from '../data/creatureArt'
import { ENCOUNTER_FOLDER, sceneKeyOf } from '../lib/encounters'
import { newId } from '../lib/id'
import { createNPC } from '../lib/store'
import {
  DANGER_LABEL,
  REGIONS,
  describeEncounter,
  encounterDrafts,
  rollEncounter,
  spotsNearParty,
  type Danger,
  type RegionId,
  type RolledEncounter,
} from '../lib/wildEncounters'
import type { Character, Scene, SceneToken } from '../types'
import { Button, NumberInput, Select } from './ui'

/**
 * Sorteio de encontros (tela de jogo do Mestre): escolhe a região e o perigo,
 * sorteia, e manda o bando para o mapa — peças **ocultas**, perto do grupo,
 * com fichas temporárias de encontro desta cena (somem a 0 PV ou ao
 * dispensar). O Mestre revela quando quiser.
 */
export function EncounterPanel({
  tableId,
  scene,
  columns,
  aspect,
  players,
  onPlace,
  onReveal,
  onDismiss,
}: {
  tableId: string
  scene: Scene
  columns: number
  aspect: number
  players: Character[]
  onPlace: (tokens: SceneToken[]) => void
  onReveal: (npcIds: string[]) => void
  onDismiss: (npcIds: string[]) => void
}) {
  const partyTokens = scene.tokens.filter((t) => t.refType === 'character' && t.onBoard !== false && players.some((p) => p.id === t.refId))
  const [region, setRegion] = useState<RegionId>('floresta')
  const [danger, setDanger] = useState<Danger>(2)
  const [chance, setChance] = useState(50)
  const [party, setParty] = useState<number | null>(null)
  const [rolled, setRolled] = useState<RolledEncounter | null | undefined>(undefined)
  const [placed, setPlaced] = useState<{ label: string; ids: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const partySize = party ?? Math.max(1, partyTokens.length || players.length)

  function roll(force: boolean) {
    setRolled(rollEncounter({ region, danger, party: partySize, chance, force }))
  }

  async function place() {
    if (!rolled) return
    setBusy(true)
    try {
      const drafts = encounterDrafts(rolled, newId)
      const occupied = scene.tokens.filter((t) => t.onBoard !== false)
      const spots = spotsNearParty(partyTokens, occupied, drafts.map((d) => d.squares), columns, aspect)
      const sceneKey = sceneKeyOf(scene)
      const portrait = resolveCreaturePortrait(rolled.name, undefined)
      const tokens: SceneToken[] = []
      const ids: string[] = []
      for (let i = 0; i < drafts.length; i++) {
        const { squares, ...d } = drafts[i]
        const npc = await createNPC(tableId, {
          ...d,
          tableId,
          portraitUrl: portrait,
          folder: ENCOUNTER_FOLDER,
          encounter: true,
          sceneKey,
          visible: false,
          createdAt: Date.now(),
        })
        ids.push(npc.id)
        tokens.push({
          id: newId(),
          label: npc.name,
          imageUrl: portrait,
          kind: 'monster',
          refType: 'npc',
          refId: npc.id,
          x: spots[i].x,
          y: spots[i].y,
          squares,
          size: Math.min(1, squares / columns),
          onBoard: true,
          hidden: true,
        })
      }
      onPlace(tokens)
      setPlaced({ label: describeEncounter(rolled), ids })
      setRolled(undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 text-xs text-purple-200" data-encounter-panel="">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-0.5">
          Região
          <Select className="!w-auto" value={region} onChange={(e) => setRegion(e.target.value as RegionId)} data-encounter-region="">
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-0.5">
          Perigo até
          <Select className="!w-auto" value={danger} onChange={(e) => setDanger(Number(e.target.value) as Danger)}>
            {([1, 2, 3, 4] as Danger[]).map((d) => (
              <option key={d} value={d}>
                {DANGER_LABEL[d]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-0.5">
          Chance (%)
          <NumberInput className="!w-20" value={chance} min={0} max={100} onChange={setChance} />
        </label>
        <label className="flex flex-col gap-0.5" title="O bando do manual é pensado para 4 personagens">
          Grupo
          <NumberInput className="!w-16" value={partySize} min={1} max={12} onChange={setParty} />
        </label>
        <Button variant="primary" onClick={() => roll(false)} data-encounter-roll="">
          Sortear
        </Button>
        <Button onClick={() => roll(true)} title="Ignora a chance: sempre vem alguma coisa" data-encounter-force="">
          Forçar encontro
        </Button>
      </div>

      {rolled === null && <p data-encounter-result="nada">Nada desta vez — o caminho segue tranquilo.</p>}
      {rolled && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-[color:var(--gold-dark)] bg-black/20 p-2" data-encounter-result="">
          <span className="flex-1 text-sm text-purple-100">{describeEncounter(rolled)}</span>
          <Button variant="primary" disabled={busy} onClick={() => void place()} data-encounter-place="">
            Pôr no mapa (oculto)
          </Button>
          <Button variant="ghost" onClick={() => setRolled(undefined)}>
            Descartar
          </Button>
        </div>
      )}

      {placed && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-purple-800/50 p-2" data-encounter-placed="">
          <span className="flex-1">No mapa, oculto: {placed.label}</span>
          <Button onClick={() => onReveal(placed.ids)} data-encounter-reveal="">
            Revelar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onDismiss(placed.ids)
              setPlaced(null)
            }}
            data-encounter-dismiss=""
          >
            Dispensar encontro
          </Button>
        </div>
      )}
      <p className="text-[11px] text-purple-400/60">
        O bando vem perto das peças dos jogadores, oculto. Fichas na pasta “{ENCOUNTER_FOLDER}”: somem a 0 PV, ao dispensar,
        e viajam com a cena.
      </p>
    </div>
  )
}
