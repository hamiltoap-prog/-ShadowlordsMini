/**
 * Criação rápida de criatura (item 22) e sorteio de encontros (item 23),
 * adaptados ao Shadowlords Mini System.
 *
 * O manual não tem rank nem nível de criatura: a ficha é Defesa, PV e
 * ataques. Então:
 * - a criação rápida parte de uma criatura do Bestiário e aplica uma **força**
 *   (fraca, normal, forte, alfa), ou monta uma do zero pela **ameaça**, com os
 *   números tirados da própria curva do Bestiário (Defesa 11–15, PV 6–60,
 *   dano 1d6–3d6);
 * - o perigo de cada criatura do Bestiário sai dos PV dela (até 9 fraca, até
 *   18 média, até 36 forte, acima disso mortal), e o Mestre escolhe até que
 *   perigo o sorteio pode ir;
 * - as regiões são genéricas, a partir dos terrenos dos Ermos do manual
 *   (pág. 78), mais ruínas, estradas e terra amaldiçoada.
 *
 * Os pesos, bandos e regiões abaixo são da casa — ajuste à vontade. Tudo é
 * função pura com `rng`, para a checagem repetir o sorteio.
 */
import { BESTIARY, type BestiaryEntry } from '../data/bestiary'
import type { NPC, NPCAttack } from '../types'
import { CREATURE_SIZES } from '../types'
import { snapToGrid } from './sceneGeometry'

export type Rng = () => number

/* ---------------------------------------------------------------- força -- */

export type Strength = 'fraca' | 'normal' | 'forte' | 'alfa'
export const STRENGTHS: Strength[] = ['fraca', 'normal', 'forte', 'alfa']

export const STRENGTH_RULES: Record<Strength, { label: string; defense: number; hp: number; damage: number }> = {
  fraca: { label: 'Fraca', defense: -1, hp: 0.5, damage: 0 },
  normal: { label: 'Normal', defense: 0, hp: 1, damage: 0 },
  forte: { label: 'Forte', defense: 1, hp: 1.5, damage: 1 },
  alfa: { label: 'Alfa', defense: 2, hp: 2, damage: 2 },
}

/** "2d6" + 1 → "2d6+1"; o que não é dado ("Especial", "0", "Dano +3") fica como está. */
export function bumpDamage(dano: string, plus: number): string {
  if (!plus) return dano
  const m = dano.trim().match(/^(\d+)d(\d+)([+-]\d+)?$/i)
  if (!m) return dano
  const mod = (m[3] ? Number(m[3]) : 0) + plus
  return `${m[1]}d${m[2]}${mod === 0 ? '' : mod > 0 ? `+${mod}` : mod}`
}

/** Criaturas grandes no mapa (2 quadrados) e enormes (3). */
const BIG: Record<string, number> = {
  'Lagarto Gigante': 2,
  Urso: 2,
  'Fera Ciclópica': 2,
  'Verme Branco': 2,
  'Aberração Aracnoide': 2,
  Galgur: 2,
  Vortrax: 2,
  Arthax: 3,
  Druggur: 3,
  Gelruth: 3,
  Zozar: 3,
}

export function tokenSizeFor(squares: number): number | undefined {
  if (squares <= 1) return undefined
  return CREATURE_SIZES.find((s) => s.squares === squares)?.size
}

export type CreatureDraft = Pick<NPC, 'name' | 'defense' | 'hp' | 'attacks' | 'sourceLabel'> & { tokenSize?: number; squares: number }

export function bestiaryEntry(name: string): BestiaryEntry | undefined {
  return BESTIARY.find((b) => b.name === name)
}

/** Uma criatura do Bestiário com a força pedida. */
export function creatureFromBestiary(entry: BestiaryEntry, strength: Strength, makeId: () => string): CreatureDraft {
  const r = STRENGTH_RULES[strength]
  const hp = Math.max(1, Math.ceil(entry.hp * r.hp))
  const squares = BIG[entry.name] ?? 1
  return {
    name: strength === 'alfa' ? `${entry.name} alfa` : entry.name,
    defense: entry.defense + r.defense,
    hp: { current: hp, max: hp },
    attacks: entry.attacks.map((a): NPCAttack => ({
      id: makeId(),
      name: a.name,
      dano: bumpDamage(a.dano, r.damage),
      ...(a.note ? { note: a.note } : {}),
    })),
    sourceLabel: `${entry.category}${strength === 'normal' ? '' : ` · ${r.label}`}${entry.special ? ` — ${entry.special}` : ''}`,
    squares,
    ...(tokenSizeFor(squares) ? { tokenSize: tokenSizeFor(squares) } : {}),
  }
}

/* --------------------------------------------- criatura nova pela ameaça -- */

export type Threat = 'menor' | 'comum' | 'perigosa' | 'terrivel' | 'lendaria'
export const THREATS: { key: Threat; label: string; defense: number; hp: number; attacks: string[] }[] = [
  { key: 'menor', label: 'Menor (como Lobo, Grime)', defense: 11, hp: 6, attacks: ['1d6'] },
  { key: 'comum', label: 'Comum (como Povo Abutre, Esqueleto)', defense: 12, hp: 12, attacks: ['2d6'] },
  { key: 'perigosa', label: 'Perigosa (como Serpente Gigante, Varogue)', defense: 13, hp: 24, attacks: ['1d6', '2d6'] },
  { key: 'terrivel', label: 'Terrível (como Vortrax, Demônio de Cinzas)', defense: 14, hp: 36, attacks: ['2d6', '3d6'] },
  { key: 'lendaria', label: 'Lendária (como os Lagartos Alados)', defense: 15, hp: 60, attacks: ['2d6', '2d6', '3d6'] },
]

const ATTACK_NAMES = ['Golpe', 'Mordida', 'Garras']

export function creatureFromThreat(
  name: string,
  threat: Threat,
  strength: Strength,
  makeId: () => string,
  squares = 1,
): CreatureDraft {
  const t = THREATS.find((x) => x.key === threat) ?? THREATS[1]
  const r = STRENGTH_RULES[strength]
  const hp = Math.max(1, Math.ceil(t.hp * r.hp))
  const base = name.trim() || 'Criatura'
  return {
    name: strength === 'alfa' ? `${base} alfa` : base,
    defense: t.defense + r.defense,
    hp: { current: hp, max: hp },
    attacks: t.attacks.map((d, i): NPCAttack => ({ id: makeId(), name: ATTACK_NAMES[i] ?? 'Ataque', dano: bumpDamage(d, r.damage) })),
    sourceLabel: `Criação rápida · ${t.label.split(' (')[0]}${strength === 'normal' ? '' : ` · ${r.label}`}`,
    squares,
    ...(tokenSizeFor(squares) ? { tokenSize: tokenSizeFor(squares) } : {}),
  }
}

/** Nomes num grupo: "Lobo", "Lobo 2", "Lobo 3"; o alfa fica "Lobo alfa". */
export function nameGroup<T extends { name: string }>(drafts: T[]): T[] {
  const seen = new Map<string, number>()
  return drafts.map((d) => {
    const n = (seen.get(d.name) ?? 0) + 1
    seen.set(d.name, n)
    return n === 1 ? d : { ...d, name: `${d.name} ${n}` }
  })
}

/* ------------------------------------------------------------- perigo -- */

export type Danger = 1 | 2 | 3 | 4
export const DANGER_LABEL: Record<Danger, string> = { 1: 'Fraco', 2: 'Médio', 3: 'Forte', 4: 'Mortal' }

/** Perigo de uma criatura do Bestiário, pelos PV. */
export function dangerOf(entry: Pick<BestiaryEntry, 'hp'>): Danger {
  if (entry.hp <= 9) return 1
  if (entry.hp <= 18) return 2
  if (entry.hp <= 36) return 3
  return 4
}

/* ------------------------------------------------------------ regiões -- */

export const REGIONS = [
  { id: 'deserto', name: 'Deserto e areal' },
  { id: 'planicie', name: 'Campo e planície' },
  { id: 'pantano', name: 'Pântano e alagado' },
  { id: 'colina', name: 'Região pedregosa e colinas' },
  { id: 'floresta', name: 'Floresta' },
  { id: 'montanha', name: 'Montanha e neve' },
  { id: 'ruinas', name: 'Ruínas, túmulos e masmorras' },
  { id: 'estrada', name: 'Estrada e trilha' },
  { id: 'arrasadas', name: 'Terra devastada e amaldiçoada' },
] as const
export type RegionId = (typeof REGIONS)[number]['id']

export interface RegionCreature {
  name: string
  /** Quanto maior, mais comum. */
  weight: number
  /** Tamanho do bando para um grupo de 4 personagens. */
  band: [number, number]
}

const c = (name: string, weight: number, min: number, max: number): RegionCreature => ({ name, weight, band: [min, max] })

export const REGION_FAUNA: Record<RegionId, RegionCreature[]> = {
  deserto: [
    c('Vulto de Areia', 4, 1, 2),
    c('Serpente Gigante', 3, 1, 1),
    c('Abutre Gigante', 4, 1, 3),
    c('Povo Abutre', 4, 2, 5),
    c('Reptiliano', 3, 2, 4),
    c('Chossora', 2, 1, 2),
    c('Galgur', 1, 1, 1),
  ],
  planicie: [
    c('Lobo', 5, 2, 6),
    c('Cão Selvagem', 5, 3, 6),
    c('Dorode', 3, 1, 3),
    c('Opaque', 3, 2, 5),
    c('Grime', 4, 3, 6),
    c('Vordaque', 3, 2, 5),
    c('Abutre Gigante', 2, 1, 2),
    c('Varogue', 1, 1, 2),
  ],
  pantano: [
    c('Serpente Gigante', 4, 1, 2),
    c('Lagarto Gigante', 3, 1, 1),
    c('Reptiliano', 5, 2, 5),
    c('Corpo Seco', 3, 1, 4),
    c('Verme Branco', 2, 1, 1),
    c('Aranha Gigante', 3, 1, 3),
    c('Cadáver Decrépito', 3, 2, 6),
  ],
  colina: [
    c('Lobo', 4, 2, 5),
    c('Grime', 4, 3, 6),
    c('Vordaque', 4, 2, 5),
    c('Varogue', 2, 1, 3),
    c('Urso', 3, 1, 1),
    c('Opaque', 3, 2, 5),
    c('Criatura Simiesca', 2, 1, 3),
    c('Abutre Gigante', 2, 1, 2),
  ],
  floresta: [
    c('Lobo', 5, 2, 6),
    c('Urso', 4, 1, 1),
    c('Aranha Gigante', 4, 1, 4),
    c('Cão Selvagem', 3, 3, 6),
    c('Dorode', 3, 1, 3),
    c('Criatura Simiesca', 3, 2, 4),
    c('Morcego Gigante', 2, 2, 5),
    c('Aberração Aracnoide', 1, 1, 1),
    c('Povo Cinzento', 1, 2, 4),
  ],
  montanha: [
    c('Urso', 3, 1, 1),
    c('Lobo', 3, 2, 5),
    c('Cadáver Congelado', 3, 2, 5),
    c('Abutre Gigante', 3, 1, 3),
    c('Varogue', 2, 1, 3),
    c('Voskur', 1, 1, 1),
    c('Aroque', 1, 1, 2),
    c('Fera Ciclópica', 1, 1, 1),
    c('Arthax', 1, 1, 1),
    c('Gelruth', 1, 1, 1),
  ],
  ruinas: [
    c('Esqueleto Guerreiro', 5, 2, 5),
    c('Cadáver Decrépito', 5, 3, 6),
    c('Corpo Seco', 3, 2, 4),
    c('Morcego Gigante', 3, 3, 6),
    c('Aranha Gigante', 3, 1, 3),
    c('Quinute Zelador', 2, 2, 5),
    c('Quinute Guerreiro', 2, 2, 4),
    c('Crânio Sentinela', 1, 1, 1),
    c('Espírito Maligno', 1, 1, 1),
    c('Sombra Dominadora', 1, 1, 1),
    c('Verme Branco', 1, 1, 1),
    c('Nebelor', 1, 1, 2),
    c('Demônio de Cinzas', 1, 1, 1),
  ],
  estrada: [
    c('Grime', 4, 3, 6),
    c('Vordaque', 4, 2, 5),
    c('Varogue', 2, 1, 3),
    c('Cão Selvagem', 3, 3, 6),
    c('Lobo', 3, 2, 5),
    c('Povo Abutre', 2, 2, 4),
    c('Corpo Seco', 1, 1, 3),
  ],
  arrasadas: [
    c('Nebelor', 3, 1, 3),
    c('Aroque', 3, 1, 2),
    c('Chossora', 2, 1, 2),
    c('Vortrax', 1, 1, 1),
    c('Demônio de Cinzas', 2, 1, 1),
    c('Espírito Demoníaco', 1, 1, 1),
    c('Sombra Dominadora', 2, 1, 2),
    c('Espírito Maligno', 2, 1, 2),
    c('Voskur', 2, 1, 2),
    c('Druggur', 1, 1, 1),
    c('Zozar', 1, 1, 1),
  ],
}

/* ------------------------------------------------------------ sorteio -- */

export interface EncounterRequest {
  region: RegionId
  /** Até que perigo o sorteio vai. */
  danger: Danger
  /** Quantos personagens no grupo (o bando é pensado para 4). */
  party: number
  /** 0 a 100 (padrão 50: 1-3 em 1d6). */
  chance?: number
  /** Ignora a chance: sorteia de qualquer jeito. */
  force?: boolean
  rng?: Rng
}

export interface RolledEncounter {
  name: string
  region: RegionId
  danger: Danger
  members: Strength[]
}

function pickWeighted<T extends { weight: number }>(rng: Rng, items: readonly T[]): T | undefined {
  const total = items.reduce((s, x) => s + x.weight, 0)
  if (total <= 0) return undefined
  let r = rng() * total
  for (const x of items) {
    r -= x.weight
    if (r < 0) return x
  }
  return items[items.length - 1]
}

/** A fauna possível: só até o perigo pedido, e o perigo exato vale o dobro. */
export function possibleFauna(region: RegionId, danger: Danger): RegionCreature[] {
  return (REGION_FAUNA[region] ?? []).flatMap((x) => {
    const e = bestiaryEntry(x.name)
    if (!e) return []
    const d = dangerOf(e)
    if (d > danger) return []
    return [{ ...x, weight: d === danger ? x.weight * 2 : x.weight }]
  })
}

/** Quantos vêm: o bando é para 4; criatura mortal vem sempre sozinha. */
export function bandSize(band: [number, number], party: number, danger: Danger, rng: Rng): number {
  if (danger === 4) return 1
  const [min, max] = band
  const base = min + Math.floor(rng() * (max - min + 1))
  return Math.max(1, Math.round((base * Math.max(1, party)) / 4))
}

/** A força de cada um: com 3 ou mais, 35% de vir um alfa; os outros têm 30% de vir fracos. */
export function bandStrengths(rng: Rng, count: number, danger: Danger): Strength[] {
  const list: Strength[] = []
  const alpha = count >= 3 && danger < 4 && rng() < 0.35
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      list.push(alpha ? 'alfa' : 'normal')
      continue
    }
    list.push(rng() < 0.3 ? 'fraca' : 'normal')
  }
  return list
}

/** `null` = não houve encontro (a chance não bateu ou a região ficou sem criatura). */
export function rollEncounter(req: EncounterRequest): RolledEncounter | null {
  const rng = req.rng ?? Math.random
  const chance = Math.max(0, Math.min(100, req.chance ?? 50))
  if (!req.force && rng() * 100 >= chance) return null
  const pick = pickWeighted(rng, possibleFauna(req.region, req.danger))
  if (!pick) return null
  const entry = bestiaryEntry(pick.name)
  if (!entry) return null
  const danger = dangerOf(entry)
  const count = bandSize(pick.band, req.party, danger, rng)
  return { name: pick.name, region: req.region, danger, members: bandStrengths(rng, count, danger) }
}

/** "3 Lobos: 1 alfa, 2 normais" */
export function describeEncounter(e: RolledEncounter): string {
  const counts = new Map<Strength, number>()
  for (const s of e.members) counts.set(s, (counts.get(s) ?? 0) + 1)
  const parts = STRENGTHS.filter((s) => counts.has(s)).map((s) => `${counts.get(s)} ${STRENGTH_RULES[s].label.toLowerCase()}`)
  return `${e.members.length}× ${e.name} (${parts.join(', ')}) · perigo ${DANGER_LABEL[e.danger].toLowerCase()}`
}

/** As fichas do encontro, já com os nomes do bando. */
export function encounterDrafts(e: RolledEncounter, makeId: () => string): CreatureDraft[] {
  const entry = bestiaryEntry(e.name)
  if (!entry) return []
  // O alfa primeiro, depois os normais, depois os fracos — fica fácil de ler na lista.
  const order: Strength[] = ['alfa', 'forte', 'normal', 'fraca']
  const sorted = [...e.members].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  return nameGroup(sorted.map((s) => creatureFromBestiary(entry, s, makeId)))
}

/* ----------------------------------------------------- perto do grupo -- */

interface Pt {
  x: number
  y: number
}

/**
 * Casas livres perto do grupo: em anéis ao redor do centro das peças dos
 * jogadores, a partir de 2 quadrados de distância, sem cair em cima de
 * ninguém. Sem jogadores no mapa, usa o centro do palco.
 */
export function spotsNearParty(
  party: readonly Pt[],
  occupied: readonly Pt[],
  sizes: readonly number[],
  columns: number,
  aspect: number,
): Pt[] {
  const cellX = 1 / columns
  const cellY = aspect / columns
  const center = party.length
    ? { x: party.reduce((s, p) => s + p.x, 0) / party.length, y: party.reduce((s, p) => s + p.y, 0) / party.length }
    : { x: 0.5, y: 0.5 }
  const taken: { x: number; y: number; squares: number }[] = occupied.map((p) => ({ ...p, squares: 1 }))
  const out: Pt[] = []
  for (const squares of sizes) {
    let found: Pt | null = null
    for (let ring = 2; ring <= 14 && !found; ring++) {
      // Os quadrados do anel, começando de cima e girando — espalha o bando.
      const cells: [number, number][] = []
      for (let dx = -ring; dx <= ring; dx++) cells.push([dx, -ring], [dx, ring])
      for (let dy = -ring + 1; dy <= ring - 1; dy++) cells.push([-ring, dy], [ring, dy])
      for (const [dx, dy] of cells) {
        const p = snapToGrid(center.x + dx * cellX, center.y + dy * cellY, squares, columns, aspect)
        if (p.x <= 0 || p.x >= 1 || p.y <= 0 || p.y >= 1) continue
        const clear = taken.every(
          (t) =>
            Math.abs(t.x - p.x) >= ((t.squares + squares) / 2) * cellX - 1e-9 ||
            Math.abs(t.y - p.y) >= ((t.squares + squares) / 2) * cellY - 1e-9,
        )
        if (clear) {
          found = p
          break
        }
      }
    }
    const spot = found ?? snapToGrid(center.x, center.y, squares, columns, aspect)
    taken.push({ ...spot, squares })
    out.push(spot)
  }
  return out
}
