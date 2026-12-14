import { useState } from 'react'
import { BESTIARY, BESTIARY_CATEGORIES } from '../data/bestiary'
import { resolveCreaturePortrait } from '../data/creatureArt'
import { folderToSave } from '../lib/folders'
import { newId } from '../lib/id'
import { createNPC } from '../lib/store'
import {
  STRENGTHS,
  STRENGTH_RULES,
  THREATS,
  bestiaryEntry,
  creatureFromBestiary,
  creatureFromThreat,
  nameGroup,
  type Strength,
  type Threat,
} from '../lib/wildEncounters'
import { CREATURE_SIZES } from '../types'
import { Button, Card, Input, NumberInput, SectionTitle, Select } from './ui'

/**
 * Criação rápida: uma ou várias fichas num clique — de uma criatura do
 * Bestiário com a força escolhida (fraca, normal, forte, alfa), ou uma
 * criatura nova montada pela ameaça.
 */
export function QuickCreature({ tableId, folder }: { tableId: string; folder: string }) {
  const [mode, setMode] = useState<'bestiario' | 'ameaca'>('bestiario')
  const [category, setCategory] = useState(BESTIARY_CATEGORIES[0])
  const [species, setSpecies] = useState(BESTIARY.find((b) => b.category === BESTIARY_CATEGORIES[0])?.name ?? '')
  const [threat, setThreat] = useState<Threat>('comum')
  const [name, setName] = useState('')
  const [squares, setSquares] = useState(1)
  const [strength, setStrength] = useState<Strength>('normal')
  const [count, setCount] = useState(1)
  const [busy, setBusy] = useState(false)

  const entry = bestiaryEntry(species)
  const preview =
    mode === 'bestiario'
      ? entry && creatureFromBestiary(entry, strength, () => '')
      : creatureFromThreat(name, threat, strength, () => '', squares)

  async function create() {
    setBusy(true)
    try {
      const one = () =>
        mode === 'bestiario' && entry
          ? creatureFromBestiary(entry, strength, newId)
          : creatureFromThreat(name, threat, strength, newId, squares)
      const drafts = nameGroup(Array.from({ length: Math.max(1, Math.min(20, count)) }, one))
      for (const { squares: _sq, ...d } of drafts) {
        void _sq
        await createNPC(tableId, {
          ...d,
          tableId,
          portraitUrl: mode === 'bestiario' ? resolveCreaturePortrait(species, undefined) : undefined,
          folder: folderToSave(folder),
          visible: false,
          createdAt: Date.now(),
        })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-quick-creature="">
    <Card className="flex flex-col gap-3 p-4">
      <SectionTitle>Criação rápida</SectionTitle>
      <div className="flex gap-2">
        <Button variant={mode === 'bestiario' ? 'primary' : 'secondary'} onClick={() => setMode('bestiario')}>
          Do Bestiário
        </Button>
        <Button variant={mode === 'ameaca' ? 'primary' : 'secondary'} onClick={() => setMode('ameaca')} data-quick-mode="ameaca">
          Nova, pela ameaça
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-2 text-xs text-purple-300/70">
        {mode === 'bestiario' ? (
          <>
            <Select
              className="!w-auto"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setSpecies(BESTIARY.find((b) => b.category === e.target.value)?.name ?? '')
              }}
            >
              {BESTIARY_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select className="!w-auto" value={species} onChange={(e) => setSpecies(e.target.value)} data-quick-species="">
              {BESTIARY.filter((b) => b.category === category).map((b) => (
                <option key={b.name}>{b.name}</option>
              ))}
            </Select>
          </>
        ) : (
          <>
            <Input className="!w-48" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (ex: Sapo-boi)" data-quick-name="" />
            <Select className="!w-auto" value={threat} onChange={(e) => setThreat(e.target.value as Threat)}>
              {THREATS.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Select className="!w-auto" value={squares} onChange={(e) => setSquares(Number(e.target.value))}>
              {CREATURE_SIZES.map((s) => (
                <option key={s.key} value={s.squares}>
                  {s.label}
                </option>
              ))}
            </Select>
          </>
        )}
        <Select className="!w-auto" value={strength} onChange={(e) => setStrength(e.target.value as Strength)} data-quick-strength="">
          {STRENGTHS.map((s) => (
            <option key={s} value={s}>
              {STRENGTH_RULES[s].label}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-1">
          Quantas
          <NumberInput className="!w-16" value={count} min={1} max={20} onChange={setCount} data-quick-count="" />
        </label>
        <Button variant="primary" disabled={busy || (mode === 'bestiario' && !entry)} onClick={() => void create()} data-quick-create="">
          Criar
        </Button>
      </div>
      {preview && (
        <p className="text-xs text-purple-200/80" data-quick-preview="">
          {preview.name} · Defesa {preview.defense} · PV {preview.hp.max} · {preview.attacks.map((a) => `${a.name} ${a.dano}`).join(', ')}
          {count > 1 ? ` · ${count} fichas: ${preview.name}, ${preview.name} 2…` : ''}
        </p>
      )}
      <p className="text-[11px] text-purple-400/50">
        Fraca: Defesa −1, metade dos PV · Forte: Defesa +1, PV ×1,5, dano +1 · Alfa: Defesa +2, PV ×2, dano +2.
      </p>
    </Card>
    </div>
  )
}
