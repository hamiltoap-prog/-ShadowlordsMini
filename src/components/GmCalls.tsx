import { useEffect, useRef, useState } from 'react'
import {
  BAND_LABEL,
  KNOW_DIFFICULTY,
  LEVEL_DIFFICULTY,
  LEVEL_LABEL,
  deliveryPatch,
  describeFinds,
  publicSummary,
  resolveKnow,
  resolveSearch,
  sheetsOnScreen,
  signed,
  statusAfter,
  validDestination,
  type CallKind,
  type FoundItem,
  type GmCall,
  type GmCallSecret,
  type KnowMode,
  type SearchLevel,
  type SpecialFind,
} from '../lib/gmCalls'
import {
  addLogEntry,
  askToRollGmCall,
  cancelGmCall,
  chooseGmCallDestinations,
  claimGmCallDelivery,
  createGmCall,
  deleteGmCall,
  listenCharacters,
  listenGmCallSecrets,
  listenGmCalls,
  listenMyGmCalls,
  listenScene,
  resolveGmCall,
  updateCharacter,
} from '../lib/store'
import { SKILLS } from '../data/skills'
import { newId } from '../lib/id'
import { ATTRIBUTE_KEYS, ATTRIBUTE_LABELS, type AttributeKey, type Character, type GameTable, type SceneToken } from '../types'
import { Button, Card, Input, NumberInput, SectionTitle, Select, Textarea } from './ui'
import { ComIcone, Icone } from './Icone'

const STATUS_LABEL: Record<GmCall['status'], string> = {
  aguardando: 'esperando o jogador',
  rolando: 'rolando…',
  resolvida: 'resolvida',
  distribuindo: 'entregando…',
  concluida: 'concluída',
  cancelada: 'cancelada',
}

const SKILL_NAMES = SKILLS.map((s) => s.name)

/* ========================================================================= *
 * Resolvedor — só no aparelho do Mestre, sem tela.
 * ========================================================================= */

/**
 * Quando um jogador aperta "Rolar", é aqui que o dado cai; quando ele diz com
 * quem fica cada item achado, é aqui que as fichas mudam (jogador não escreve
 * na ficha dos outros). Pode estar montado em várias abas do Mestre: as
 * transações garantem que só uma rola e só uma entrega.
 */
export function GmCallResolver({ tableId }: { tableId: string }) {
  const sheets = useRef<Character[]>([])
  const tokens = useRef<SceneToken[]>([])
  const busy = useRef(new Set<string>())
  const queue = useRef<GmCall[]>([])
  const ready = useRef(false)

  useEffect(
    () =>
      listenCharacters(tableId, (list) => {
        sheets.current = list
        ready.current = true
        void work()
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tableId],
  )
  useEffect(() => listenScene(tableId, (scene) => (tokens.current = scene?.tokens ?? [])), [tableId])
  useEffect(
    () =>
      listenGmCalls(tableId, (list) => {
        queue.current = list.filter((c) => c.status === 'rolando' || c.status === 'distribuindo')
        void work()
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tableId],
  )

  async function work() {
    if (!ready.current) return
    for (const c of queue.current) {
      const mark = `${c.id}:${c.status}`
      if (busy.current.has(mark)) continue
      busy.current.add(mark)
      try {
        if (c.status === 'rolando') await rollIt(c)
        else await deliver(c)
      } catch (e) {
        console.error('[testes do Mestre] não deu para resolver', c.id, e)
        busy.current.delete(mark)
      }
    }
  }

  async function rollIt(c: GmCall) {
    const sheet = sheets.current.find((s) => s.id === c.characterId)
    const who = sheet ?? { attributes: {} as Character['attributes'], skills: [], weapons: [], armor: [], equipment: [] }
    const done = await resolveGmCall(
      tableId,
      c.id,
      (call, secret) => (call.tipo === 'busca' ? resolveSearch(call, secret, who) : resolveKnow(call, secret, who)),
      statusAfter,
    )
    if (!done) return
    const { result } = done
    // As moedas achadas vão direto para quem achou.
    if (result.tipo === 'busca' && sheet && result.moedas > 0) {
      await updateCharacter(tableId, sheet.id, deliveryPatch(sheet, [], result.moedas))
    }
    await addLogEntry(tableId, {
      actorName: c.characterName,
      actorType: 'player',
      characterId: c.characterId,
      kind: 'attribute_test',
      summary: `${c.titulo} — ${publicSummary(c, result)}`,
      rolls: result.dados,
      total: result.total,
      ...(result.tipo === 'saber' ? { success: result.sabe } : { success: result.faixa !== 'falha' && result.faixa !== 'pouco' }),
      dice: result.dados,
      diceLabel: result.tipo === 'saber' ? (result.sabe ? 'Sabe!' : 'Não sabe') : BAND_LABEL[result.faixa],
    })
  }

  async function deliver(c: GmCall) {
    const r = c.resultado
    if (!r || r.tipo !== 'busca') return
    const onScreen = sheetsOnScreen(tokens.current)
    const byCharacter = new Map<string, FoundItem[]>()
    for (const item of r.itens) {
      const to = validDestination(c.destinos?.[item.id], c.characterId, onScreen)
      byCharacter.set(to, [...(byCharacter.get(to) ?? []), item])
    }
    const nameOf = (id: string) => sheets.current.find((s) => s.id === id)?.name ?? 'alguém'
    const delivered = [...byCharacter.entries()].flatMap(([to, items]) =>
      items.map((i) => ({ nome: i.qty > 1 ? `${i.name} ×${i.qty}` : i.name, para: nameOf(to) })),
    )
    if (!(await claimGmCallDelivery(tableId, c.id, delivered))) return
    const passed: string[] = []
    for (const [to, items] of byCharacter) {
      const sheet = sheets.current.find((s) => s.id === to)
      if (!sheet) continue
      await updateCharacter(tableId, sheet.id, deliveryPatch(sheet, items, 0, newId))
      if (to !== c.characterId) passed.push(`${describeFinds(items, 0)} para ${sheet.name}`)
    }
    await addLogEntry(tableId, {
      actorName: 'Mestre',
      actorType: 'system',
      characterId: c.characterId,
      kind: 'note',
      summary:
        passed.length > 0 ? `${c.characterName} repartiu o que achou: ${passed.join('; ')}` : `${c.characterName} guardou o que achou`,
    })
  }

  return null
}

/* ========================================================================= *
 * Painel do Mestre: cria a chamada e acompanha.
 * ========================================================================= */

export function GmCallsPanel({ table, characters }: { table: GameTable; characters: Character[] }) {
  const players = characters.filter((c) => c.ownerUid !== table.gmUid)
  const [calls, setCalls] = useState<GmCall[]>([])
  const [secrets, setSecrets] = useState<GmCallSecret[]>([])
  useEffect(() => listenGmCalls(table.id, setCalls), [table.id])
  useEffect(() => listenGmCallSecrets(table.id, setSecrets), [table.id])

  const [kind, setKind] = useState<CallKind>('busca')
  const [targets, setTargets] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [level, setLevel] = useState<SearchLevel>('simples')
  const [difficulty, setDifficulty] = useState(LEVEL_DIFFICULTY.simples)
  const [attr, setAttr] = useState<AttributeKey>('sab')
  const [skill, setSkill] = useState('Exploração')
  const [specials, setSpecials] = useState<SpecialFind[]>([])
  const [info, setInfo] = useState('')
  const [mode, setMode] = useState<KnowMode>('sorte')
  const [skills, setSkills] = useState<string[]>([])
  const [textYes, setTextYes] = useState('')
  const [textNo, setTextNo] = useState('')
  const [sending, setSending] = useState(false)

  function pickKind(k: CallKind) {
    setKind(k)
    if (k === 'busca') {
      setAttr('sab')
      setDifficulty(LEVEL_DIFFICULTY[level])
    } else {
      setAttr('int')
      setDifficulty(KNOW_DIFFICULTY)
    }
  }

  async function send() {
    const chosen = players.filter((p) => targets.includes(p.id))
    if (chosen.length === 0) return
    setSending(true)
    try {
      for (const p of chosen) {
        const base = {
          tipo: kind,
          characterId: p.id,
          characterName: p.name,
          ownerUid: p.ownerUid,
          titulo: title.trim() || (kind === 'busca' ? 'Procurar' : 'Você sabe algo sobre isso?'),
        }
        if (kind === 'busca') {
          await createGmCall(
            table.id,
            { ...base, nivel: level, atributo: attr, habilidade: skill || undefined },
            {
              dificuldade: difficulty,
              especiais: specials.filter((s) => s.name.trim()).map((s) => ({ ...s, id: newId() })),
              informacao: info.trim() || undefined,
            },
          )
        } else {
          await createGmCall(
            table.id,
            { ...base, modo: mode, ...(mode === 'habilidades' ? { habilidades: skills, atributo: attr } : {}) },
            { dificuldade: difficulty, textoSim: textYes.trim() || undefined, textoNao: textNo.trim() || undefined },
          )
        }
      }
      setTitle('')
      setSpecials([])
      setInfo('')
      setTextYes('')
      setTextNo('')
    } finally {
      setSending(false)
    }
  }

  const secretOf = (id: string) => secrets.find((s) => s.id === id)

  return (
    <div className="flex flex-col gap-3" data-gm-calls="">
      <Card className="flex flex-col gap-3 p-4">
        <SectionTitle>Mandar rolar</SectionTitle>
        <p className="text-xs text-purple-300/60">
          O jogador só vê o título e o botão “Rolar”. A Dificuldade, os itens deixados no lugar e os textos ficam guardados
          só com você — o dado cai no seu aparelho.
        </p>
        <div className="flex gap-2">
          <Button variant={kind === 'busca' ? 'primary' : 'secondary'} onClick={() => pickKind('busca')} data-call-kind="busca">
            Busca
          </Button>
          <Button variant={kind === 'saber' ? 'primary' : 'secondary'} onClick={() => pickKind('saber')} data-call-kind="saber">
            Sabe ou não sabe
          </Button>
        </div>

        <div>
          <p className="mb-1 text-xs text-purple-300/70">Quem rola</p>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 text-sm text-purple-100">
                <input
                  type="checkbox"
                  data-call-target={p.name}
                  checked={targets.includes(p.id)}
                  onChange={(e) => setTargets((t) => (e.target.checked ? [...t, p.id] : t.filter((x) => x !== p.id)))}
                />
                {p.name}
              </label>
            ))}
            {players.length === 0 && <span className="text-sm text-purple-300/50">Nenhum jogador na mesa ainda.</span>}
          </div>
        </div>

        <label className="text-xs text-purple-300/70">
          Título (o jogador lê)
          <Input
            data-call-title=""
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'busca' ? 'Vasculhar a cabana' : 'Você reconhece este símbolo?'}
          />
        </label>

        {kind === 'busca' ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-purple-300/70">
              Nível
              <Select
                value={level}
                onChange={(e) => {
                  const l = e.target.value as SearchLevel
                  setLevel(l)
                  setDifficulty(LEVEL_DIFFICULTY[l])
                }}
              >
                {(Object.keys(LEVEL_LABEL) as SearchLevel[]).map((l) => (
                  <option key={l} value={l}>
                    {LEVEL_LABEL[l]} (Dif. {LEVEL_DIFFICULTY[l]})
                  </option>
                ))}
              </Select>
            </label>
            <label className="text-xs text-purple-300/70">
              Dificuldade (segredo)
              <NumberInput data-call-difficulty="" value={difficulty} min={3} max={30} onChange={setDifficulty} />
            </label>
            <label className="text-xs text-purple-300/70">
              Atributo
              <Select value={attr} onChange={(e) => setAttr(e.target.value as AttributeKey)}>
                {ATTRIBUTE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ATTRIBUTE_LABELS[k]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="text-xs text-purple-300/70">
              Habilidade que ajuda (+1)
              <Select value={skill} onChange={(e) => setSkill(e.target.value)}>
                <option value="">— nenhuma —</option>
                {SKILL_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </label>
            <div className="sm:col-span-2">
              <p className="mb-1 text-xs text-purple-300/70">
                Itens deixados no lugar (segredo) — além do sorteio de Achados e Tesouros
              </p>
              {specials.map((s, i) => (
                <div key={s.id} className="mb-1 flex flex-wrap items-center gap-1">
                  <Input
                    className="!w-auto flex-1"
                    value={s.name}
                    placeholder="Chave de bronze"
                    onChange={(e) => setSpecials((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <NumberInput
                    className="!w-16"
                    value={s.qty}
                    min={1}
                    onChange={(v) => setSpecials((l) => l.map((x, j) => (j === i ? { ...x, qty: v } : x)))}
                  />
                  <Select
                    className="!w-auto"
                    value={s.quando}
                    onChange={(e) =>
                      setSpecials((l) => l.map((x, j) => (j === i ? { ...x, quando: e.target.value as SpecialFind['quando'] } : x)))
                    }
                  >
                    <option value="sucesso">a partir de Sucesso</option>
                    <option value="bom">a partir de Bom</option>
                    <option value="otimo">só no Ótimo</option>
                  </Select>
                  <Button variant="ghost" onClick={() => setSpecials((l) => l.filter((_, j) => j !== i))} title="Tirar">
                    <Icone nome="fechar" />
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                onClick={() => setSpecials((l) => [...l, { id: newId(), name: '', qty: 1, quando: 'sucesso' }])}
              >
                + item
              </Button>
            </div>
            <label className="text-xs text-purple-300/70 sm:col-span-2">
              Informação (segredo; aparece conforme a faixa, só para quem rolou)
              <Textarea rows={2} value={info} onChange={(e) => setInfo(e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-purple-300/70 sm:col-span-2">
              Como decide
              <Select value={mode} onChange={(e) => setMode(e.target.value as KnowMode)} data-call-mode="">
                <option value="sorte">Na sorte (oráculo: 1-3 em 1d6 sabe)</option>
                <option value="habilidades">Teste com habilidades (3d6 + atributo)</option>
              </Select>
            </label>
            {mode === 'habilidades' && (
              <>
                <label className="text-xs text-purple-300/70">
                  Atributo
                  <Select value={attr} onChange={(e) => setAttr(e.target.value as AttributeKey)}>
                    {ATTRIBUTE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {ATTRIBUTE_LABELS[k]}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="text-xs text-purple-300/70">
                  Dificuldade (segredo)
                  <NumberInput value={difficulty} min={3} max={30} onChange={setDifficulty} />
                </label>
                <div className="sm:col-span-2">
                  <p className="mb-1 text-xs text-purple-300/70">
                    Habilidades que contam — tem todas: +2 · parte: +1 · nenhuma: −2
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {['Conhecimento', 'Ocultismo', 'Religião', 'Tradição', 'Lei', 'Erudição', 'Herbalismo', 'Idioma', 'Manha'].map((s) => (
                      <button
                        key={s}
                        onClick={() => setSkills((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))}
                        className={`rounded border px-2 py-0.5 text-xs ${
                          skills.includes(s)
                            ? 'border-[color:var(--gold)] text-[color:var(--gold-bright)]'
                            : 'border-purple-800/60 text-purple-300'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <label className="text-xs text-purple-300/70">
              Se souber (segredo)
              <Textarea data-call-yes="" rows={2} value={textYes} onChange={(e) => setTextYes(e.target.value)} />
            </label>
            <label className="text-xs text-purple-300/70">
              Se não souber (segredo)
              <Textarea rows={2} value={textNo} onChange={(e) => setTextNo(e.target.value)} />
            </label>
          </div>
        )}

        <Button variant="primary" disabled={sending || targets.length === 0} onClick={() => void send()} data-call-send="">
          Mandar rolar{targets.length > 1 ? ` (${targets.length})` : ''}
        </Button>
      </Card>

      <Card className="flex flex-col gap-2 p-4">
        <SectionTitle>Testes pedidos</SectionTitle>
        {calls.length === 0 && <p className="text-sm text-purple-300/50">Nenhum ainda.</p>}
        {calls.map((c) => {
          const r = c.resultado
          const sec = secretOf(c.id)
          return (
            <div key={c.id} data-call-row={c.status} className="rounded border border-purple-900/40 bg-black/20 p-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-purple-100">
                  <b>{c.characterName}</b> · {c.titulo}{' '}
                  <span className="text-xs text-purple-300/60">
                    ({c.tipo === 'busca' ? LEVEL_LABEL[c.nivel ?? 'simples'] : 'sabe ou não sabe'}
                    {sec && (c.tipo === 'busca' || c.modo === 'habilidades') ? ` · Dif. ${sec.dificuldade}` : ''}) — {STATUS_LABEL[c.status]}
                  </span>
                </p>
                <div className="flex gap-1">
                  {(c.status === 'aguardando' || c.status === 'resolvida') && (
                    <Button variant="ghost" onClick={() => void cancelGmCall(table.id, c.id)}>
                      Cancelar
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => void deleteGmCall(table.id, c.id)} title="Apagar">
                    <Icone nome="lixeira" />
                  </Button>
                </div>
              </div>
              {r && (
                <p className="mt-1 text-xs text-purple-200/80">
                  {publicSummary(c, r)}
                  {r.tipo === 'busca' && (r.itens.length > 0 || r.moedas > 0) && <> — {describeFinds(r.itens, r.moedas)}</>}
                  {r.tipo === 'busca' && r.informacao && <> — informação revelada</>}
                </p>
              )}
              {c.entregues && c.entregues.length > 0 && (
                <p className="mt-1 text-xs text-purple-300/60">
                  Entregue: {c.entregues.map((e) => `${e.nome} → ${e.para}`).join('; ')}
                </p>
              )}
            </div>
          )
        })}
      </Card>
    </div>
  )
}

/* ========================================================================= *
 * Jogador: o botão Rolar, o resultado e a partilha dos achados.
 * ========================================================================= */

export function PlayerGmCalls({ table, character, uid }: { table: GameTable; character: Character; uid: string }) {
  const [calls, setCalls] = useState<GmCall[]>([])
  const [party, setParty] = useState<Character[]>([])
  const [tokens, setTokens] = useState<SceneToken[]>([])
  const [dests, setDests] = useState<Record<string, Record<string, string>>>({})
  const seenKey = `shadowlords:testesVistos:${table.id}`
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(seenKey) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  function dismiss(id: string) {
    const next = [...hiddenIds, id].slice(-100)
    setHiddenIds(next)
    try {
      localStorage.setItem(seenKey, JSON.stringify(next))
    } catch {
      /* sem armazenamento: some só nesta visita */
    }
  }
  useEffect(() => listenMyGmCalls(table.id, uid, setCalls), [table.id, uid])
  useEffect(() => listenCharacters(table.id, setParty), [table.id])
  useEffect(() => listenScene(table.id, (s) => setTokens(s?.tokens ?? [])), [table.id])

  const mine = calls.filter(
    (c) => c.characterId === character.id && c.status !== 'cancelada' && !hiddenIds.includes(c.id),
  )
  if (mine.length === 0) return null
  const onScreen = sheetsOnScreen(tokens)
  const partners = party.filter((p) => p.id !== character.id && onScreen.has(p.id))

  return (
    <div data-player-calls="">
    <Card className="flex flex-col gap-2 p-3">
      <SectionTitle>O Mestre pediu</SectionTitle>
      {mine.slice(0, 5).map((c) => {
        const r = c.resultado
        return (
          <div key={c.id} data-player-call={c.status} className="rounded border border-[color:var(--gold-dark)] bg-black/20 p-2">
            <p className="text-sm font-semibold text-purple-100">{c.titulo}</p>
            {c.status === 'aguardando' && (
              <Button variant="primary" className="mt-1 controle-grande" onClick={() => void askToRollGmCall(table.id, c.id)} data-call-roll="">
                <ComIcone nome="dado">Rolar</ComIcone>
              </Button>
            )}
            {c.status === 'rolando' && <p className="text-xs text-purple-300/70">Rolando…</p>}
            {r && r.tipo === 'saber' && (
              <div className="mt-1 text-sm" data-call-result="">
                <p className={r.sabe ? 'text-emerald-300' : 'text-red-300'}>
                  {r.modo === 'sorte' ? `1d6 [${r.dados[0]}]` : `3d6 [${r.dados.join(', ')}] ${signed(r.modificador)} = ${r.total}`} —{' '}
                  {r.sabe ? 'Você sabe!' : 'Você não sabe.'}
                </p>
                {r.texto && <p className="mt-1 whitespace-pre-wrap text-purple-100">{r.texto}</p>}
              </div>
            )}
            {r && r.tipo === 'busca' && (
              <div className="mt-1 text-sm" data-call-result="">
                <p className="text-purple-200">
                  3d6 [{r.dados.join(', ')}] {signed(r.modificador)} = {r.total} — <b>{BAND_LABEL[r.faixa]}</b>
                </p>
                <p className="text-purple-100">
                  {r.itens.length === 0 && r.moedas === 0 ? 'Nada de útil por aqui.' : `Achou: ${describeFinds(r.itens, r.moedas)}`}
                </p>
                {r.moedas > 0 && <p className="text-xs text-purple-300/60">As moedas já foram para a sua bolsa.</p>}
                {r.informacao && <p className="mt-1 whitespace-pre-wrap italic text-[color:var(--gold-bright)]">{r.informacao}</p>}
                {c.status === 'resolvida' && r.itens.length > 0 && (
                  <div className="mt-2 flex flex-col gap-1">
                    <p className="text-xs text-purple-300/70">Com quem fica cada item?</p>
                    {r.itens.map((it) => (
                      <label key={it.id} className="flex items-center gap-2 text-xs text-purple-100">
                        <span className="min-w-0 flex-1 truncate">
                          {it.qty > 1 ? `${it.name} ×${it.qty}` : it.name}
                        </span>
                        <Select
                          className="!w-auto"
                          value={dests[c.id]?.[it.id] ?? character.id}
                          onChange={(e) => setDests((d) => ({ ...d, [c.id]: { ...(d[c.id] ?? {}), [it.id]: e.target.value } }))}
                        >
                          <option value={character.id}>{character.name} (eu)</option>
                          {partners.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ))}
                    <Button variant="primary" onClick={() => void chooseGmCallDestinations(table.id, c.id, dests[c.id] ?? {})} data-call-keep="">
                      Confirmar
                    </Button>
                  </div>
                )}
                {c.status === 'distribuindo' && <p className="text-xs text-purple-300/70">Entregando…</p>}
                {c.entregues && c.entregues.length > 0 && (
                  <p className="text-xs text-purple-300/60">{c.entregues.map((e) => `${e.nome} → ${e.para}`).join('; ')}</p>
                )}
              </div>
            )}
            {c.status === 'concluida' && (
              <button className="mt-1 text-xs text-purple-400 hover:text-purple-200" onClick={() => dismiss(c.id)} data-call-dismiss="">
                dispensar
              </button>
            )}
          </div>
        )
      })}
    </Card>
    </div>
  )
}
