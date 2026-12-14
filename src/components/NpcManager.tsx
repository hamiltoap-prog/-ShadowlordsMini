import { useEffect, useState } from 'react'
import { BESTIARY, BESTIARY_CATEGORIES } from '../data/bestiary'
import { QuickCreature } from './QuickCreature'
import { creatureArtUrl, hasOfficialArt, resolveCreaturePortrait } from '../data/creatureArt'
import { roll, roll3d6 } from '../lib/dice'
import { newId } from '../lib/id'
import { addLogEntry, addSecretRoll, createNPC, deleteNPC, listenMonsterImages, moveToFolder, setMonsterImage, updateCharacter, updateNPC } from '../lib/store'
import { folderToSave, showPath } from '../lib/folders'
import { FolderSelect, FolderTree } from './Folders'
import { CREATURE_SIZES } from '../types'
import type { Character, GameTable, NPC, NPCAttack } from '../types'
import { Portrait } from './Portrait'
import { PortraitEditor } from './PortraitEditor'
import { SpecialCreatureForm } from './SpecialCreatureForm'
import { ConditionsBadges } from './ConditionsBadges'
import { ConditionsEditor } from './ConditionsEditor'
import { Badge, Button, Card, Input, Select, SectionTitle, NumberInput } from './ui'
import { ComIcone, Icone } from './Icone'

export function NpcManager({
  table,
  npcs,
  characters,
  folders,
  onMoveFolder,
}: {
  table: GameTable
  /** As criaturas a mostrar (a aba já filtrou pela busca). */
  npcs: NPC[]
  characters: Character[]
  /** As pastas da aba inteira — NPCs de ficha completa e criaturas dividem as mesmas. */
  folders: readonly string[]
  onMoveFolder: (from: string, to: string) => Promise<void> | void
}) {
  const [category, setCategory] = useState(BESTIARY_CATEGORIES[0])
  const [bestiaryChoice, setBestiaryChoice] = useState(BESTIARY.find((b) => b.category === BESTIARY_CATEGORIES[0])?.name ?? '')
  const [customName, setCustomName] = useState('')
  const [creatingSpecial, setCreatingSpecial] = useState(false)
  const [monsterImages, setMonsterImages] = useState<Record<string, string>>({})
  // Pasta em que as criaturas novas entram — preparar um encontro inteiro numa
  // pasta só ("Arco 1 > Masmorra") sem mover uma por uma.
  const [newFolder, setNewFolder] = useState('')

  useEffect(() => listenMonsterImages(table.id, setMonsterImages), [table.id])

  const categoryOptions = BESTIARY.filter((b) => b.category === category)
  /** Criatura do Bestiário usa a arte oficial; só as de fora ficam com a foto do Mestre. */
  const officialArt = creatureArtUrl(bestiaryChoice)
  const defaultImageUrl = officialArt ?? monsterImages[bestiaryChoice.trim().toLowerCase()]

  async function addFromBestiary() {
    const entry = BESTIARY.find((b) => b.name === bestiaryChoice)
    if (!entry) return
    await createNPC(table.id, {
      tableId: table.id,
      name: entry.name,
      defense: entry.defense,
      hp: { current: entry.hp, max: entry.hp },
      attacks: entry.attacks.map((a) => ({ id: newId(), name: a.name, dano: a.dano, note: a.note })),
      sourceLabel: `${entry.category}${entry.special ? ' — ' + entry.special : ''}`,
      portraitUrl: resolveCreaturePortrait(entry.name, monsterImages[entry.name.trim().toLowerCase()]),
      folder: folderToSave(newFolder),
      visible: false,
      createdAt: Date.now(),
    })
  }

  async function addCustom() {
    if (!customName.trim()) return
    await createNPC(table.id, {
      tableId: table.id,
      name: customName.trim(),
      defense: 12,
      hp: { current: 10, max: 10 },
      attacks: [{ id: newId(), name: 'Ataque', dano: '1d6' }],
      sourceLabel: 'Personalizado',
      portraitUrl: monsterImages[customName.trim().toLowerCase()],
      folder: folderToSave(newFolder),
      visible: false,
      createdAt: Date.now(),
    })
    setCustomName('')
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle>
          <ComIcone nome="mascara">Outras Criaturas Personalizadas</ComIcone>
        </SectionTitle>
        <p className="mt-0.5 text-xs text-purple-300/50">
          Fichas resumidas (PV, Defesa, ataques) do bestiário ou criadas na hora — para NPCs com ficha completa,
          veja a seção NPCs acima.
        </p>
      </div>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              const first = BESTIARY.find((b) => b.category === e.target.value)
              setBestiaryChoice(first?.name ?? '')
            }}
            className="w-auto"
          >
            {BESTIARY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={bestiaryChoice} onChange={(e) => setBestiaryChoice(e.target.value)} className="w-auto min-w-[10rem]">
            {categoryOptions.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name} (Def {b.defense}, PV {b.hp})
              </option>
            ))}
          </Select>
          {officialArt ? (
            <Portrait url={officialArt} name={bestiaryChoice || '?'} size={32} />
          ) : (
            <PortraitEditor
              url={defaultImageUrl}
              name={bestiaryChoice || '?'}
              size={32}
              onSave={(url) => setMonsterImage(table.id, bestiaryChoice, url)}
            />
          )}
          <Button variant="primary" onClick={addFromBestiary}>
            Adicionar do Bestiário
          </Button>
        </div>
        <p className="text-[11px] text-purple-400/50">
          {officialArt
            ? 'A ilustração ao lado é a arte oficial desta criatura — ela vem sozinha, igual para toda mesa.'
            : 'A foto ao lado é a imagem padrão deste monstro — troque uma vez e toda futura adição já vem com ela.'}
        </p>
        <div className="flex flex-wrap items-center gap-2 border-t border-purple-900/30 pt-2">
          <Input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Nome da criatura personalizada"
            className="w-56"
          />
          <Button onClick={addCustom}>Adicionar Personalizada</Button>
          <span className="mx-1 h-5 w-px bg-[color:var(--gold-dark)]" />
          <Button variant="primary" onClick={() => setCreatingSpecial(true)}>
            <ComIcone nome="estrela">Criatura Especial (ficha livre)</ComIcone>
          </Button>
        </div>
        <p className="text-[11px] text-purple-400/50">
          Ficha livre é para o que foge das regras — dragões, entidades, titãs: você inventa os campos.
        </p>
        <label className="flex flex-wrap items-center gap-2 border-t border-purple-900/30 pt-2 text-xs text-purple-300/70">
          Criar dentro da pasta
          <Input
            value={newFolder}
            onChange={(e) => setNewFolder(e.target.value)}
            placeholder="Sem pasta — ou Arco 1 > Masmorra"
            list="npc-folders"
            style={{ width: '14rem' }}
            className="!py-1 text-xs"
            data-new-npc-folder=""
          />
          <datalist id="npc-folders">
            {folders.map((f) => (
              <option key={f} value={showPath(f)} />
            ))}
          </datalist>
        </label>
      </Card>

      <QuickCreature tableId={table.id} folder={newFolder} />

      {creatingSpecial && (
        <SpecialCreatureForm
          submitLabel="Criar criatura"
          onCancel={() => setCreatingSpecial(false)}
          onSubmit={async (draft) => {
            await createNPC(table.id, {
              tableId: table.id,
              flavor: 'special',
              sourceLabel: draft.title || 'Criatura especial',
              folder: folderToSave(newFolder),
              visible: false,
              createdAt: Date.now(),
              ...draft,
              // Criatura nova entra em cena com os PV cheios.
              hp: { current: draft.hp.max, max: draft.hp.max },
            })
            setCreatingSpecial(false)
          }}
        />
      )}

      {npcs.length === 0 ? (
        <p className="text-sm text-purple-300/50">Nenhuma criatura personalizada aqui.</p>
      ) : (
        <FolderTree
          items={npcs}
          folderOf={(n) => n.folder}
          label={(n) => n.name}
          itemKey={(n) => n.id}
          renderItem={(npc) => <NpcCard table={table} npc={npc} characters={characters} folders={folders} />}
          folders={folders}
          onMoveFolder={onMoveFolder}
          rememberKey={`shadowlords:pastas-criaturas:${table.id}`}
          itemsClassName="grid gap-3 sm:grid-cols-2"
        />
      )}
    </div>
  )
}

/**
 * Ajuste fino de uma criatura já colocada na mesa.
 *
 * O Bestiário dá o ponto de partida, não a sentença: a mesma aranha pode ser
 * uma cria fraca num encontro e uma matriarca no outro. Aqui o Mestre mexe em
 * Defesa, PV, tamanho no mapa e nos ataques da criatura *daquela* mesa, sem
 * tocar no Bestiário nem nas outras cópias dela.
 */
function CreatureStats({ table, npc, onClose }: { table: GameTable; npc: NPC; onClose: () => void }) {
  const [name, setName] = useState(npc.name)
  const [defense, setDefense] = useState(npc.defense)
  const [hpMax, setHpMax] = useState(npc.hp.max)
  const [hpCurrent, setHpCurrent] = useState(npc.hp.current)
  const [tokenSize, setTokenSize] = useState(npc.tokenSize ?? CREATURE_SIZES[0].size)
  const [attacks, setAttacks] = useState<NPCAttack[]>(
    npc.attacks.length ? npc.attacks : [{ id: newId(), name: 'Ataque', dano: '1d6' }],
  )
  const [busy, setBusy] = useState(false)

  function patchAttack(id: string, next: Partial<NPCAttack>) {
    setAttacks((list) => list.map((a) => (a.id === id ? { ...a, ...next } : a)))
  }

  async function save() {
    if (!name.trim()) return
    setBusy(true)
    try {
      const max = Math.max(1, hpMax)
      await updateNPC(table.id, npc.id, {
        name: name.trim(),
        defense: Math.max(0, defense),
        hp: { max, current: Math.max(0, Math.min(max, hpCurrent)) },
        tokenSize,
        attacks: attacks
          .filter((a) => a.name.trim())
          .map((a) => ({ ...a, name: a.name.trim(), dano: a.dano.trim() || '1d6', note: a.note?.trim() || undefined })),
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[color:var(--gold-dark)] bg-[var(--surface-well)] p-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-purple-200">
        <label className="flex items-center gap-1.5">
          Nome
          <Input value={name} onChange={(e) => setName(e.target.value)} className="w-36" />
        </label>
        <label className="flex items-center gap-1.5">
          Defesa
          <NumberInput
            min={0}
            value={defense}
            onChange={(n) => setDefense(n)}
            style={{ width: '4.5rem' }}
          />
        </label>
        <label className="flex items-center gap-1.5">
          PV
          <NumberInput
            min={0}
            value={hpCurrent}
            onChange={(n) => setHpCurrent(n)}
            style={{ width: '4.5rem' }}
          />
          /
          <NumberInput
            min={1}
            value={hpMax}
            onChange={(n) => setHpMax(n)}
            style={{ width: '4.5rem' }}
          />
        </label>
        <label className="flex items-center gap-1.5">
          Tamanho
          <Select value={tokenSize} onChange={(e) => setTokenSize(Number(e.target.value))} className="w-auto">
            {CREATURE_SIZES.map((c) => (
              <option key={c.key} value={c.size}>
                {c.label}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-purple-900/30 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-[0.14em] text-purple-400/60">Ataques</span>
          <Button
            className="text-xs"
            onClick={() => setAttacks((list) => [...list, { id: newId(), name: '', dano: '1d6', note: '' }])}
          >
            + Ataque
          </Button>
        </div>
        {attacks.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-1.5">
            <Input
              placeholder="Nome do ataque"
              value={a.name}
              onChange={(e) => patchAttack(a.id, { name: e.target.value })}
              className="w-32"
            />
            <Input
              placeholder="2d6"
              value={a.dano}
              onChange={(e) => patchAttack(a.id, { dano: e.target.value })}
              style={{ width: '5rem' }}
            />
            <Input
              placeholder="Efeito (opcional)"
              value={a.note ?? ''}
              onChange={(e) => patchAttack(a.id, { note: e.target.value })}
              className="min-w-[9rem] flex-1"
            />
            <button
              className="text-xs text-red-400 hover:text-red-200"
              onClick={() => setAttacks((list) => list.filter((x) => x.id !== a.id))}
            >
              remover
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-2 border-t border-purple-900/30 pt-2">
        <Button variant="primary" disabled={busy || !name.trim()} onClick={save}>
          Salvar status
        </Button>
        <Button onClick={onClose}>Cancelar</Button>
      </div>
    </div>
  )
}

export function NpcCard({ table, npc, characters, folders }: { table: GameTable; npc: NPC; characters: Character[]; folders: readonly string[] }) {
  const [hpDelta, setHpDelta] = useState(1)
  const [targetId, setTargetId] = useState(characters[0]?.id ?? '')
  const [attackIdx, setAttackIdx] = useState(0)
  const [bonus, setBonus] = useState(0)
  const [editing, setEditing] = useState(false)
  const [tuning, setTuning] = useState(false)
  /** Rolagem secreta: o dado vai só para o Mestre (o efeito no alvo continua valendo). */
  const [secret, setSecret] = useState(false)
  const [showConditions, setShowConditions] = useState(false)
  const [testDifficulty, setTestDifficulty] = useState(13)
  const record = secret ? addSecretRoll : addLogEntry

  /** Teste da criatura (fugir, resistir a veneno, perceber): 3d6 + bônus vs Dificuldade. */
  async function rollTest() {
    const r = roll3d6()
    const total = r.total + bonus
    const success = total >= testDifficulty
    await record(table.id, {
      actorName: npc.name,
      actorType: 'gm',
      kind: 'attribute_test',
      summary: `${npc.name} faz um teste: 3d6 [${r.rolls.join(', ')}]${bonus ? ` ${bonus >= 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = ${total} vs Dificuldade ${testDifficulty} → ${success ? 'Sucesso' : 'Fracasso'}`,
      rolls: r.rolls,
      total,
      success,
      dice: r.rolls,
      diceLabel: `${npc.name} · Teste`,
    })
  }

  const target = characters.find((c) => c.id === targetId)
  const attack = npc.attacks[attackIdx]

  async function applyHp(delta: number) {
    const newCurrent = Math.max(0, Math.min(npc.hp.max, npc.hp.current + delta))
    await updateNPC(table.id, npc.id, { hp: { ...npc.hp, current: newCurrent } })
  }

  async function savePortrait(url: string) {
    await updateNPC(table.id, npc.id, { portraitUrl: url || undefined })
    if (url.trim()) await setMonsterImage(table.id, npc.name, url.trim())
  }

  async function rollAttack() {
    if (!target || !attack) return
    const r = roll3d6()
    const total = r.total + bonus
    const success = total >= target.defense
    let summary = `${npc.name} ataca ${target.name} com ${attack.name}: 3d6 [${r.rolls.join(', ')}] ${bonus ? (bonus >= 0 ? '+' : '') + bonus : ''} = ${total} vs Defesa ${target.defense} → ${success ? 'Sucesso' : 'Fracasso'}`

    // Acerto: já rola o dano e aplica no alvo, narrando tudo numa só mensagem.
    if (success) {
      const d = roll(attack.dano)
      const dmgTotal = Math.max(1, d.total)
      summary += ` — causou ${dmgTotal} de dano${attack.note ? ` — ${attack.note}` : ''}`
      const newCurrent = Math.max(0, target.hp.current - dmgTotal)
      await updateCharacter(table.id, target.id, { hp: { ...target.hp, current: newCurrent }, isAlive: newCurrent > 0 })
    }

    await record(table.id, {
      actorName: npc.name,
      actorType: 'gm',
      kind: 'attack',
      summary,
      rolls: r.rolls,
      total,
      success,
      dice: r.rolls,
      diceLabel: `${npc.name} · ${attack.name}`,
    })
  }

  async function rollDamageOnTarget() {
    if (!attack) return
    const d = roll(attack.dano)
    const total = Math.max(1, d.total)
    await record(table.id, {
      actorName: npc.name,
      actorType: 'gm',
      kind: 'damage',
      summary: `Dano de ${npc.name} (${attack.name}): ${attack.dano} [${d.rolls.join(', ')}] = ${total}${target ? ' em ' + target.name : ''}`,
      rolls: d.rolls,
      total,
      dice: d.rolls,
      diceLabel: `Dano · ${attack.name}`,
    })
    if (target) {
      const newCurrent = Math.max(0, target.hp.current - total)
      await updateCharacter(table.id, target.id, { hp: { ...target.hp, current: newCurrent }, isAlive: newCurrent > 0 })
    }
  }

  const isSpecial = npc.flavor === 'special'

  if (editing) {
    return (
      <div className="sm:col-span-2">
        <SpecialCreatureForm
          initial={npc}
          submitLabel="Salvar ficha"
          onCancel={() => setEditing(false)}
          onSubmit={async (draft) => {
            await updateNPC(table.id, npc.id, {
              ...draft,
              // Mantém o PV atual dentro do novo máximo.
              hp: { current: Math.min(npc.hp.current, draft.hp.max), max: draft.hp.max },
              sourceLabel: draft.title || 'Criatura especial',
            })
            setEditing(false)
          }}
        />
      </div>
    )
  }

  return (
    <Card className={`flex flex-col gap-2 p-3 ${isSpecial ? 'sm:col-span-2 border-[color:var(--gold)]/60' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasOfficialArt(npc.name) ? (
            <Portrait url={creatureArtUrl(npc.name)} name={npc.name} size={isSpecial ? 52 : 40} />
          ) : (
            <PortraitEditor url={npc.portraitUrl} name={npc.name} size={isSpecial ? 52 : 40} onSave={savePortrait} />
          )}
          <div>
            <p className="flex items-center gap-1.5 font-semibold text-purple-100">
              {isSpecial && <Icone nome="estrela" className="text-[color:var(--gold)]" />}
              {npc.name}
            </p>
            {npc.title ? (
              <p className="font-serif text-xs uppercase tracking-[0.12em] text-[color:var(--gold)]">{npc.title}</p>
            ) : (
              npc.sourceLabel && <p className="text-xs text-purple-300/50">{npc.sourceLabel}</p>
            )}
            <FolderSelect
              value={npc.folder}
              folders={folders}
              onChange={(p) => void moveToFolder(table.id, 'npcs', npc.id, p)}
              className="mt-1"
            />
          </div>
        </div>
        <div className="flex items-center gap-1">
          {isSpecial && (
            <button className="text-xs text-purple-300 hover:text-[color:var(--gold)]" onClick={() => setEditing(true)}>
              editar ficha
            </button>
          )}
          <button
            className="text-xs text-purple-400 hover:text-purple-200"
            onClick={() => updateNPC(table.id, npc.id, { visible: !npc.visible })}
            title="Visível para jogadores"
          >
            {npc.visible ? <Badge tone="good">visível</Badge> : <Badge>oculto</Badge>}
          </button>
          <button className="text-xs text-red-400 hover:text-red-200" onClick={() => deleteNPC(table.id, npc.id)}>
            excluir
          </button>
        </div>
      </div>

      {npc.description && <p className="text-xs leading-relaxed text-purple-200">{npc.description}</p>}

      {(npc.customStats ?? []).length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[color:var(--gold-dark)] pt-2 text-xs">
          {(npc.customStats ?? []).map((s) => (
            <span key={s.id}>
              <span className="uppercase tracking-wider text-purple-400">{s.label}: </span>
              <span className="text-purple-100">{s.value}</span>
            </span>
          ))}
        </div>
      )}

      {(npc.traits ?? []).length > 0 && (
        <div className="flex flex-col gap-1 border-t border-[color:var(--gold-dark)] pt-2">
          {(npc.traits ?? []).map((t) => (
            <p key={t.id} className="text-xs text-purple-200">
              <b className="text-[color:var(--gold)]">{t.name}</b>
              {t.description ? ` — ${t.description}` : ''}
            </p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm text-purple-200">
        <span>Defesa {npc.defense}</span>
        <span>
          PV {npc.hp.current}/{npc.hp.max}
        </span>
        {!isSpecial && (
          <button
            className="text-xs text-purple-400 hover:text-[color:var(--gold-bright)]"
            title="Ajustar Defesa, PV, tamanho e ataques desta criatura"
            onClick={() => setTuning((v) => !v)}
          >
            {tuning ? 'fechar ajuste' : <ComIcone nome="lapis">ajustar status</ComIcone>}
          </button>
        )}
      </div>

      {tuning && !isSpecial && <CreatureStats table={table} npc={npc} onClose={() => setTuning(false)} />}
      <div className="h-2 overflow-hidden rounded-full bg-black/40">
        <div
          className={`h-full ${npc.hp.current / npc.hp.max > 0.5 ? 'bg-emerald-600' : npc.hp.current / npc.hp.max > 0.2 ? 'bg-amber-500' : 'bg-red-600'}`}
          style={{ width: `${Math.max(0, (npc.hp.current / npc.hp.max) * 100)}%` }}
        />
      </div>
      <div className="flex items-center gap-1">
        <NumberInput min={0} value={hpDelta} onChange={(n) => setHpDelta(n)} className="w-14" />
        <Button variant="danger" onClick={() => applyHp(-hpDelta)}>
          − PV
        </Button>
        <Button variant="secondary" onClick={() => applyHp(hpDelta)}>
          + PV
        </Button>
        <button
          className="ml-auto text-xs text-purple-400 hover:text-purple-200"
          onClick={() => setShowConditions((v) => !v)}
          data-npc-conditions-toggle=""
        >
          {showConditions ? 'fechar condições' : `condições${npc.conditions?.length ? ` (${npc.conditions.length})` : ''}`}
        </button>
      </div>
      {!showConditions && (npc.conditions ?? []).length > 0 && <ConditionsBadges conditions={npc.conditions ?? []} />}
      {showConditions && (
        <ConditionsEditor conditions={npc.conditions ?? []} onChange={(conditions) => updateNPC(table.id, npc.id, { conditions })} />
      )}

      {npc.attacks.length > 0 && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-purple-900/30 pt-2">
          <Select value={attackIdx} onChange={(e) => setAttackIdx(Number(e.target.value))} className="w-auto">
            {npc.attacks.map((a, i) => (
              <option key={a.id} value={i}>
                {a.name} ({a.dano})
              </option>
            ))}
          </Select>
          <Select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-auto">
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <span className="text-xs text-purple-300/60">bônus</span>
          <NumberInput value={bonus} onChange={(n) => setBonus(n)} className="w-14" />
          <Button onClick={rollAttack}>
            <ComIcone nome="dado">Atacar (dano automático se acertar)</ComIcone>
          </Button>
          <Button variant="danger" title="Rola dano extra, sem precisar de um novo ataque" onClick={rollDamageOnTarget}>
            <ComIcone nome="explosao">Dano Extra</ComIcone>
          </Button>
          <label className="flex items-center gap-1 text-xs text-purple-300/70" title="O dado vai só para você; o efeito no alvo continua valendo">
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} data-npc-secret="" />
            secreta
          </label>
        </div>
      )}
      {attack?.note && <p className="text-xs text-purple-300/50">{attack.note}</p>}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-purple-900/30 pt-2 text-xs text-purple-300/70">
        <span title="Fugir, resistir a veneno, perceber, forçar uma porta…">Teste: 3d6 {bonus ? `${bonus >= 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} vs</span>
        <NumberInput value={testDifficulty} min={3} max={30} onChange={setTestDifficulty} className="w-14" data-npc-test-difficulty="" />
        <Button onClick={rollTest} data-npc-test="">
          Rolar teste
        </Button>
        {npc.attacks.length === 0 && (
          <label className="flex items-center gap-1" title="O dado vai só para você">
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
            secreta
          </label>
        )}
      </div>
    </Card>
  )
}
