import { useEffect, useState } from 'react'
import { SPELLS } from '../data/spells'
import { gearBonus, gearTestBonus } from '../lib/gear'
import { ancestryAttackBonus, ancestryDamageBonus, ancestrySpellBonus } from '../lib/ancestry'
import { MAX_HP_ON_ROLL, affordableHpBoost, hpNeededForSuccess, requestRoll, spendHpOnRoll } from '../lib/rollFlow'
import { sceneTargets, targetListReason, visibilityContext } from '../lib/sceneVisibility'
import { listenCharacters, listenMyRollRequests, listenNPCs, listenScene } from '../lib/store'
import { ATTRIBUTE_KEYS, ATTRIBUTE_LABELS } from '../types'
import type { AttributeKey, Character, GameTable, NPC, RollRequest, Scene, SceneToken } from '../types'
import { Badge, Button, Select, TabButton, NumberInput } from './ui'
import { ComIcone, Icone, type NomeDoIcone } from './Icone'

type Tab = 'teste' | 'ataque' | 'dano' | 'feitico'

interface Combatant {
  id: string
  name: string
  defense: number
  kind: 'char' | 'npc'
}

/**
 * A quem o personagem pode mirar: só as criaturas que estão *dentro* do combate
 * em andamento — e nunca ele mesmo. Fora do combate a lista é vazia e a Defesa
 * do alvo volta a ser digitada à mão, como antes.
 *
 * Criaturas (NPCs) ainda precisam estar à vista na cena no ar: com a peça no
 * tabuleiro, sem estar oculta, na névoa ou no escuro — a lista não pode
 * entregar a emboscada que a tela de jogo esconde. Os personagens do grupo
 * seguem na lista: o grupo sabe onde os seus estão.
 */
function combatantsFor(
  table: GameTable,
  character: Character,
  characters: Character[],
  npcs: NPC[],
  seen: readonly SceneToken[],
): Combatant[] {
  const list: Combatant[] = []
  for (const entry of table.combatOrder) {
    const [kind, refId] = entry.split(':')
    if (kind === 'char') {
      if (refId === character.id) continue
      const c = characters.find((x) => x.id === refId)
      if (c) list.push({ id: entry, name: c.name, defense: c.defense, kind: 'char' })
    } else {
      const n = npcs.find((x) => x.id === refId)
      const inSight = seen.some((t) => t.refType === 'npc' && t.refId === refId)
      if (n && inSight) list.push({ id: entry, name: n.name, defense: n.defense, kind: 'npc' })
    }
  }
  return list
}

/**
 * Escolha do alvo. Só aparece com o combate em andamento e com o personagem
 * dentro dele — é a condição da regra: fora do combate não há a quem mirar.
 */
function TargetPicker({
  inCombat,
  combatants,
  targetId,
  onChange,
  reason,
}: {
  inCombat: boolean
  combatants: Combatant[]
  targetId: string
  onChange: (id: string) => void
  /** Por que a lista está vazia ou curta (cena fora do ar, névoa, escuridão). */
  reason: string | null
}) {
  if (!inCombat) {
    return (
      <p className="text-xs text-purple-300/50">
        <Icone nome="alvo" /> Para escolher um alvo, o combate precisa estar em andamento e você precisa estar nele. Até lá, informe a
        Defesa à mão.
      </p>
    )
  }
  if (combatants.length === 0) {
    return (
      <p className="text-xs text-purple-300/50" data-target-reason="">
        <Icone nome="alvo" /> Nenhuma outra criatura à vista no combate para mirar.{reason ? ` ${reason}` : ''}
      </p>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-purple-300/70">Alvo:</span>
      <Select value={targetId} onChange={(e) => onChange(e.target.value)} className="w-auto min-w-[11rem]">
        <option value="">Sem alvo (Defesa à mão)</option>
        {combatants.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} — Def {t.defense} ({t.kind === 'char' ? 'PJ' : 'NPC'})
          </option>
        ))}
      </Select>
      {reason && (
        <span className="text-[11px] text-purple-300/50" data-target-reason="">
          {reason}
        </span>
      )}
    </div>
  )
}

/**
 * Painel de ações do jogador. Toda rolagem vira um pedido ao Mestre quando a
 * mesa exige aprovação — evitando rolagens duplas ou fora de hora.
 */
export function ActionPanel({ table, character, uid }: { table: GameTable; character: Character; uid: string }) {
  const [tab, setTab] = useState<Tab>('teste')
  const [attrKey, setAttrKey] = useState<AttributeKey>('for')
  const [skillName, setSkillName] = useState('')
  const [difficulty, setDifficulty] = useState(13)
  const [targetDefense, setTargetDefense] = useState(10)
  const [spellName, setSpellName] = useState(SPELLS[0].name)
  const [weaponIdx, setWeaponIdx] = useState(0)
  const [damageAttr, setDamageAttr] = useState<AttributeKey | ''>('for')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [myRequests, setMyRequests] = useState<RollRequest[]>([])
  const [tableChars, setTableChars] = useState<Character[]>([])
  const [tableNpcs, setTableNpcs] = useState<NPC[]>([])
  const [targetId, setTargetId] = useState('')
  const [scene, setScene] = useState<Scene | null>(null)
  // Relógio da luz: uma tocha que se apaga tira da lista quem estava no escuro.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => listenMyRollRequests(table.id, character.id, setMyRequests), [table.id, character.id])
  useEffect(() => listenCharacters(table.id, setTableChars), [table.id])
  useEffect(() => listenNPCs(table.id, setTableNpcs), [table.id])
  useEffect(() => listenScene(table.id, setScene), [table.id])

  const skillBonus = skillName ? 1 : 0
  const attrMod = character.attributes[attrKey].mod
  const equipped = character.weapons.filter((w) => w.equipped)
  const weapon = equipped[weaponIdx] ?? equipped[0]
  const spell = SPELLS.find((s) => s.name === spellName) ?? SPELLS[0]
  const raceAttackBonus = ancestryAttackBonus(character, weapon?.habilidade)
  const raceDamageBonus = ancestryDamageBonus(character, weapon?.habilidade)
  // Bônus de uma arma mágica forjada pelo Mestre — somam ao ataque e ao dano.
  const magicAttackBonus = weapon?.attackBonus ?? 0
  const magicDamageBonus = weapon?.damageBonus ?? 0
  const raceSpellBonus = ancestrySpellBonus(character)
  // Bônus dos itens equipados (anel, amuleto, armadura encantada...). Entram
  // sozinhos, como os de raça — o jogador não precisa lembrar de somar.
  const gearTest = gearTestBonus(character, attrKey)
  const gearAttack = gearBonus(character, 'ataque')
  const gearDamage = gearBonus(character, 'dano')
  const gearSpell = gearBonus(character, 'feiticaria')
  const inCombat = table.combatActive && table.combatOrder.includes(`char:${character.id}`)
  const isGM = uid === table.gmUid
  const sightCtx = scene ? visibilityContext(scene, tableChars, now, character.id) : null
  const seen = sceneTargets(scene, isGM, sightCtx)
  const targetReason = inCombat ? targetListReason(scene, isGM, sightCtx) : null
  const combatants = inCombat ? combatantsFor(table, character, tableChars, tableNpcs, seen) : []
  // Se o alvo saiu do combate (ou o combate acabou), a escolha se desfaz sozinha.
  const target = combatants.find((t) => t.id === targetId) ?? null
  const effectiveDefense = target ? target.defense : targetDefense
  const pending = myRequests.find((r) => r.status === 'pending')
  const lastResolved = myRequests.find((r) => r.status === 'approved' || r.status === 'denied')

  async function send(kind: 'attribute_test' | 'attack' | 'spell' | 'damage') {
    setBusy(true)
    setFeedback('')
    try {
      const skillLabel = skillName ? ` + ${skillName}` : ''
      const raceLabel = (bonus: number) => (bonus ? ' + raça' : '')
      const magicLabel = (bonus: number) => (bonus ? ' + mágico' : '')
      const gearLabel = (bonus: number) => (bonus ? ` ${bonus > 0 ? '+' : '−'} equipamento` : '')
      const intent =
        kind === 'attribute_test'
          ? {
              kind,
              description: `Teste de ${ATTRIBUTE_LABELS[attrKey]}${skillLabel}${gearLabel(gearTest)} (dif. ${difficulty})`,
              attrKey,
              attrMod: attrMod + gearTest,
              skillBonus,
              skillName,
              target: difficulty,
            }
          : kind === 'attack'
            ? {
                kind,
                description: `Ataque com ${weapon?.name ?? 'desarmado'}${skillLabel}${raceLabel(raceAttackBonus)}${magicLabel(magicAttackBonus)}${gearLabel(gearAttack)}${target ? ` contra ${target.name}` : ''} (Defesa ${effectiveDefense})`,
                attrKey,
                attrMod: attrMod + raceAttackBonus + magicAttackBonus + gearAttack,
                skillBonus,
                skillName,
                target: effectiveDefense,
                weaponLabel: weapon?.name ?? 'Desarmado',
                weaponDano: weapon?.dano ?? '1d3',
                damageAttrMod:
                  (damageAttr ? character.attributes[damageAttr].mod : 0) + raceDamageBonus + magicDamageBonus + gearDamage,
                weaponEffect: weapon?.effectNote,
                targetName: target?.name,
              }
            : kind === 'spell'
              ? {
                  kind,
                  description: `Conjurar ${spell.name}${target ? ` em ${target.name}` : ''} (-${spell.custo} PV, ${ATTRIBUTE_LABELS[attrKey]}${raceLabel(raceSpellBonus)}${gearLabel(gearSpell)})`,
                  attrKey,
                  attrMod: attrMod + raceSpellBonus + gearSpell,
                  skillBonus,
                  skillName,
                  target: 13,
                  spellName: spell.name,
                  spellCost: spell.custo,
                  spellEffect: spell.efeito,
                  targetName: target?.name,
                }
              : {
                  kind,
                  description: `Dano com ${weapon?.name ?? 'desarmado'}${raceLabel(raceDamageBonus)}${magicLabel(magicDamageBonus)}${gearLabel(gearDamage)}${target ? ` em ${target.name}` : ''}`,
                  weaponLabel: weapon?.name ?? 'Desarmado',
                  weaponDano: weapon?.dano ?? '1d3',
                  damageAttrMod:
                    (damageAttr ? character.attributes[damageAttr].mod : 0) + raceDamageBonus + magicDamageBonus + gearDamage,
                  targetName: target?.name,
                }
      const { pendingId } = await requestRoll(table, character, uid, intent)
      setFeedback(pendingId ? 'Pedido enviado ao Mestre — aguardando liberação.' : 'Rolagem feita!')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao enviar o pedido.')
    } finally {
      setBusy(false)
    }
  }

  const canCastSpell = character.hp.current > spell.custo

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1 border-b border-[color:var(--gold-dark)]">
        {(
          [
            ['teste', 'dado', 'Teste'],
            ['ataque', 'espadas', 'Ataque'],
            ['dano', 'explosao', 'Dano'],
            ['feitico', 'estrela', 'Feitiçaria'],
          ] as [Tab, NomeDoIcone, string][]
        ).map(([key, icon, label]) => (
          <TabButton key={key} active={tab === key} onClick={() => setTab(key)}>
            <ComIcone nome={icon}>{label}</ComIcone>
          </TabButton>
        ))}
      </div>

      <div className="flex flex-col gap-2 rounded-lg border border-purple-900/40 bg-black/20 p-3">
        {(tab === 'teste' || tab === 'ataque' || tab === 'feitico') && (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={attrKey} onChange={(e) => setAttrKey(e.target.value as AttributeKey)} className="w-auto">
              {ATTRIBUTE_KEYS.map((k) => (
                <option key={k} value={k}>
                  {ATTRIBUTE_LABELS[k]} ({character.attributes[k].mod >= 0 ? '+' : ''}
                  {character.attributes[k].mod})
                </option>
              ))}
            </Select>
            <Select value={skillName} onChange={(e) => setSkillName(e.target.value)} className="w-auto">
              <option value="">Sem Habilidade</option>
              {character.skills.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} (+1)
                </option>
              ))}
            </Select>
          </div>
        )}

        {tab === 'teste' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-purple-300/70">Dificuldade:</span>
            <Select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))} className="w-auto">
              <option value={13}>13 — Difícil</option>
              <option value={14}>14 — Dificuldade elevada</option>
              <option value={15}>15 — Muito difícil</option>
              <option value={16}>16 — Dificuldade muito elevada</option>
              <option value={17}>17 — Extremamente difícil</option>
              <option value={18}>18 — Dificuldade extremamente elevada</option>
            </Select>
            <Button variant="primary" disabled={busy} onClick={() => send('attribute_test')}>
              Pedir rolagem
            </Button>
          </div>
        )}

        {tab === 'ataque' && (
          <div className="flex flex-col gap-2">
            <TargetPicker inCombat={inCombat} combatants={combatants} targetId={targetId} onChange={setTargetId} reason={targetReason} />
            <div className="flex flex-wrap items-center gap-2">
              <Select value={weaponIdx} onChange={(e) => setWeaponIdx(Number(e.target.value))} className="w-auto">
                {equipped.length === 0 && <option value={0}>Desarmado</option>}
                {equipped.map((w, i) => (
                  <option key={w.id} value={i}>
                    {w.magical ? '✦ ' : ''}
                    {w.name} ({w.dano}
                    {w.damageBonus ? `${w.damageBonus > 0 ? '+' : ''}${w.damageBonus}` : ''})
                  </option>
                ))}
              </Select>
              <span className="text-sm text-purple-300/70">Defesa do alvo:</span>
              {target ? (
                <Badge tone="good">
                  {target.defense} · {target.name}
                </Badge>
              ) : (
                <NumberInput min={0}
                  value={targetDefense}
                  onChange={(n) => setTargetDefense(n)}
                  className="w-16"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-purple-300/70">Modificador de dano:</span>
              <Select
                value={damageAttr}
                onChange={(e) => setDamageAttr(e.target.value as AttributeKey | '')}
                className="w-auto"
              >
                <option value="">Sem Modificador</option>
                {ATTRIBUTE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ATTRIBUTE_LABELS[k]} ({character.attributes[k].mod >= 0 ? '+' : ''}
                    {character.attributes[k].mod})
                  </option>
                ))}
              </Select>
              <Button variant="primary" disabled={busy} onClick={() => send('attack')}>
                Pedir ataque
              </Button>
            </div>
            <p className="text-xs text-purple-300/50">
              Se acertar, o dano já é rolado e narrado junto com o resultado.
            </p>
          </div>
        )}

        {tab === 'dano' && (
          <div className="flex flex-col gap-2">
            <TargetPicker inCombat={inCombat} combatants={combatants} targetId={targetId} onChange={setTargetId} reason={targetReason} />
            <div className="flex flex-wrap items-center gap-2">
              <Select value={weaponIdx} onChange={(e) => setWeaponIdx(Number(e.target.value))} className="w-auto">
                {equipped.length === 0 && <option value={0}>Desarmado (1d3)</option>}
                {equipped.map((w, i) => (
                  <option key={w.id} value={i}>
                    {w.name} ({w.dano})
                  </option>
                ))}
              </Select>
              <Select
                value={damageAttr}
                onChange={(e) => setDamageAttr(e.target.value as AttributeKey | '')}
                className="w-auto"
              >
                <option value="">Sem Modificador</option>
                {ATTRIBUTE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ATTRIBUTE_LABELS[k]} ({character.attributes[k].mod >= 0 ? '+' : ''}
                    {character.attributes[k].mod})
                  </option>
                ))}
              </Select>
              <Button variant="danger" disabled={busy} onClick={() => send('damage')}>
                Pedir dano
              </Button>
            </div>
          </div>
        )}

        {tab === 'feitico' && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={spellName} onChange={(e) => setSpellName(e.target.value)} className="w-auto min-w-[12rem]">
                {SPELLS.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} (-{s.custo} PV)
                  </option>
                ))}
              </Select>
              <Button variant="primary" disabled={busy || !canCastSpell} onClick={() => send('spell')}>
                Pedir conjuração
              </Button>
            </div>
            <TargetPicker inCombat={inCombat} combatants={combatants} targetId={targetId} onChange={setTargetId} reason={targetReason} />
            <p className="text-xs text-purple-300/60">{spell.efeito}</p>
            {target && (
              <p className="text-xs text-purple-300/50">
                A conjuração continua sendo um Teste contra Dificuldade 13 (pág. 57) — o alvo entra na narração do
                efeito, não na dificuldade.
              </p>
            )}
            {!canCastSpell && <p className="text-xs text-red-400">PV insuficiente para conjurar este feitiço.</p>}
          </div>
        )}

        {feedback && <p className="text-xs text-purple-300/70">{feedback}</p>}
      </div>

      {pending && (
        <div className="animate-pulse-ring rounded-lg border border-amber-700/50 bg-amber-950/20 px-3 py-2 text-sm text-amber-200">
          <Icone nome="ampulheta" /> Aguardando o Mestre liberar: {pending.description}
        </div>
      )}

      {lastResolved && lastResolved.status === 'denied' && (
        <div className="rounded-lg border border-red-800/50 bg-red-950/20 px-3 py-2 text-sm text-red-200">
          <Icone nome="mao" /> O Mestre não liberou: {lastResolved.description}
          {lastResolved.deniedReason ? ` — ${lastResolved.deniedReason}` : ''}
        </div>
      )}

      {lastResolved &&
        lastResolved.status === 'approved' &&
        lastResolved.success === false &&
        lastResolved.hpSpentAfter === undefined &&
        lastResolved.kind !== 'damage' && (
          <HpBoost table={table} character={character} request={lastResolved} />
        )}
    </div>
  )
}

/** Depois de ver o resultado, o jogador pode gastar PV para alcançar a dificuldade. */
function HpBoost({ table, character, request }: { table: GameTable; character: Character; request: RollRequest }) {
  const [busy, setBusy] = useState(false)
  // Quanto falta é conta fechada: a dificuldade menos o que os dados deram.
  // Já vem preenchido com exatamente isso, limitado pelo teto de 10 PV da regra
  // e por não poder deixar o personagem abaixo de 1 PV.
  const missing = hpNeededForSuccess(request)
  const suggested = affordableHpBoost(request, character)
  const maxSpend = Math.min(MAX_HP_ON_ROLL, Math.max(0, character.hp.current - 1))

  // O valor mostrado é o sugerido, a menos que a pessoa tenha mexido *nesta*
  // rolagem. Guardar o id junto faz a conta se refazer sozinha quando chega uma
  // rolagem nova, sem precisar de um efeito para limpar o estado antigo.
  const [edited, setEdited] = useState<{ requestId: string; value: number } | null>(null)
  const amount = edited?.requestId === request.id ? edited.value : suggested
  const setAmount = (value: number) => setEdited({ requestId: request.id, value })

  if (maxSpend <= 0 || missing <= 0) return null

  const enough = amount >= missing

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-purple-800/50 bg-purple-950/20 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-purple-200">
          Faltaram <b className="text-[color:var(--gold-bright)]">{missing}</b> ponto{missing > 1 ? 's' : ''}. Gastar PV
          para virar sucesso?
        </span>
        <NumberInput
          min={1}
          max={maxSpend}
          value={amount}
          onChange={(n) => setAmount(Math.max(1, Math.min(maxSpend, n)))}
          className="w-16"
        />
        <Button
          variant={enough ? 'primary' : 'secondary'}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await spendHpOnRoll(table, request, character, amount)
            } finally {
              setBusy(false)
            }
          }}
        >
          Gastar {amount} PV
        </Button>
        <Badge>máx. {maxSpend}</Badge>
      </div>
      {!enough && (
        <p className="text-xs text-amber-300/80">
          {missing > MAX_HP_ON_ROLL
            ? `Uma rolagem aceita no máximo ${MAX_HP_ON_ROLL} PV — não dá para cobrir os ${missing} que faltam.`
            : `Você só pode gastar ${maxSpend} PV agora; ainda faltariam ${missing - amount}.`}
        </p>
      )}
    </div>
  )
}
