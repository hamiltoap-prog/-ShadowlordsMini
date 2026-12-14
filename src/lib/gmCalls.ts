/**
 * "O Mestre manda rolar": busca e sabe-ou-não-sabe.
 *
 * O Mestre cria uma chamada para um jogador; o jogador só vê o título e o
 * botão "Rolar". Quem rola e calcula é o aparelho do Mestre, que lê os
 * segredos (Dificuldade, itens deixados no lugar, informação, textos) de um
 * documento que o jogador não consegue ler — assim nada estraga a surpresa.
 *
 * Adaptado às regras do Shadowlords Mini System:
 * - o teste é o Teste de Atributo do manual (pág. 36): 3d6 + Modificador
 *   (+1 da Habilidade que ajuda, + bônus de itens) contra a Dificuldade;
 * - o que se acha sai das tabelas do Apêndice: Achados (1d66, pág. 77) e
 *   Tesouros (pág. 76), e as moedas são as moedas do manual;
 * - "na sorte" usa o oráculo do manual: 1-3 em 1d6 é sim.
 *
 * Os números da casa estão todos nas constantes abaixo, para o Mestre ajustar.
 * Tudo aqui é função pura com `rng`, para a checagem repetir o sorteio.
 */
import {
  ACHADOS,
  TESOURO_ARTEFATOS,
  TESOURO_GEMAS,
  TESOURO_JOIAS,
  TESOURO_MOEDAS,
  TESOURO_OBJETOS_MAGICOS,
  TESOURO_PERGAMINHOS,
  TESOURO_TIPO,
} from '../data/tables'
import type { AttributeKey, Character, InventoryItem } from '../types'
import { ATTRIBUTE_LABELS } from '../types'
import { gearTestBonus } from './gear'

export type Rng = () => number

export type CallKind = 'busca' | 'saber'
export type SearchLevel = 'simples' | 'media' | 'avancada'
export type Band = 'falha' | 'pouco' | 'sucesso' | 'bom' | 'otimo'
export type KnowMode = 'sorte' | 'habilidades'
export type CallStatus = 'aguardando' | 'rolando' | 'resolvida' | 'distribuindo' | 'concluida' | 'cancelada'

export const BANDS: Band[] = ['falha', 'pouco', 'sucesso', 'bom', 'otimo']
export const BAND_LABEL: Record<Band, string> = {
  falha: 'Falha',
  pouco: 'Quase nada',
  sucesso: 'Sucesso',
  bom: 'Bom achado',
  otimo: 'Ótimo achado',
}
export const LEVEL_LABEL: Record<SearchLevel, string> = {
  simples: 'Busca simples',
  media: 'Busca cuidadosa',
  avancada: 'Busca difícil',
}

/** Dificuldade sugerida (o manual usa 13 como padrão). */
export const LEVEL_DIFFICULTY: Record<SearchLevel, number> = { simples: 10, media: 13, avancada: 16 }
export const KNOW_DIFFICULTY = 13

/** Faixa pela margem (total − Dificuldade). Em 3d6 a curva é estreita, então as faixas são de 3 em 3:
 *  ≤ −4 falha; −3 a −1 quase nada; 0 a 2 sucesso; 3 a 5 bom; 6 ou mais ótimo. */
export function bandOfMargin(margin: number): Band {
  if (margin <= -4) return 'falha'
  if (margin < 0) return 'pouco'
  if (margin < 3) return 'sucesso'
  if (margin < 6) return 'bom'
  return 'otimo'
}

/** Quantos Achados (1d66) cada faixa rende: [mínimo, máximo]. */
export const FINDS_PER_BAND: Record<Band, [number, number]> = {
  falha: [0, 0],
  pouco: [1, 1],
  sucesso: [1, 2],
  bom: [2, 2],
  otimo: [2, 3],
}

/** Chance de um Tesouro (tabela da pág. 76), em "x em 1d6", por nível e faixa. */
export const TREASURE_CHANCE: Record<SearchLevel, Record<Band, number>> = {
  simples: { falha: 0, pouco: 0, sucesso: 0, bom: 0, otimo: 1 },
  media: { falha: 0, pouco: 0, sucesso: 0, bom: 1, otimo: 3 },
  avancada: { falha: 0, pouco: 0, sucesso: 1, bom: 3, otimo: 6 },
}

/** Moedas soltas: quantos d6 por faixa, vezes o multiplicador do nível. */
export const COIN_DICE: Record<Band, number> = { falha: 0, pouco: 1, sucesso: 2, bom: 3, otimo: 4 }
export const COIN_MULTIPLIER: Record<SearchLevel, number> = { simples: 1, media: 2, avancada: 5 }

/** Chance (0..1) de a informação escrita pelo Mestre aparecer, por faixa. */
export const INFO_CHANCE: Record<Band, number> = { falha: 0, pouco: 1 / 3, sucesso: 2 / 3, bom: 1, otimo: 1 }

/** Sabe-ou-não-sabe com habilidades: ajuste por quantas das pedidas a ficha tem. */
export const KNOW_SKILL_ADJUST = { todas: 2, parte: 1, nenhuma: -2 }

export interface FoundItem {
  id: string
  name: string
  qty: number
  note?: string
  /** Deixado no lugar pelo Mestre, e não sorteado. */
  special?: boolean
}

/** Item que o Mestre deixa no lugar; aparece a partir da faixa `quando`. */
export interface SpecialFind {
  id: string
  name: string
  qty: number
  note?: string
  quando: 'sucesso' | 'bom' | 'otimo'
}

export interface SearchResult {
  tipo: 'busca'
  dados: number[]
  modificador: number
  total: number
  faixa: Band
  itens: FoundItem[]
  moedas: number
  /** Só quando o Mestre escreveu e o sorteio deixou passar. Vai só para quem rolou. */
  informacao?: string
}

export interface KnowResult {
  tipo: 'saber'
  dados: number[]
  modificador: number
  total: number
  sabe: boolean
  modo: KnowMode
  /** Quantas das habilidades pedidas a ficha tem, de quantas. */
  acertos?: number
  de?: number
  /** Texto do Mestre — só para quem rolou. */
  texto?: string
}

export type CallResult = SearchResult | KnowResult

/** O que o jogador lê (só o dono e o Mestre). Nada de segredo mora aqui. */
export interface GmCall {
  id: string
  tableId: string
  tipo: CallKind
  characterId: string
  characterName: string
  ownerUid: string
  /** O que o jogador lê: "Vasculhar a cabana", "Você reconhece este símbolo?". */
  titulo: string
  status: CallStatus
  criadaEm: number
  pedidaEm?: number
  resolvidaEm?: number
  /** Atributo do teste (busca, e saber com habilidades). */
  atributo?: AttributeKey
  // Busca
  nivel?: SearchLevel
  /** Habilidade que soma +1 na busca (ex: Exploração, Rastreio, Ladinagem). */
  habilidade?: string
  // Saber
  modo?: KnowMode
  habilidades?: string[]
  resultado?: CallResult
  /** Busca: para quem vai cada item (id do item → id da ficha). */
  destinos?: Record<string, string>
  /** Busca: como ficou a entrega, para o jogador ver. */
  entregues?: { nome: string; para: string }[]
}

/** Segredos — só o Mestre lê (coleção `chamadasMestre`). */
export interface GmCallSecret {
  id: string
  dificuldade: number
  especiais?: SpecialFind[]
  informacao?: string
  textoSim?: string
  textoNao?: string
}

/** Só o que a conta precisa da ficha. */
export type Roller = Pick<Character, 'attributes' | 'skills' | 'weapons' | 'armor' | 'equipment'>

/* ------------------------------------------------------------------------- */

export function d6(rng: Rng = Math.random): number {
  return 1 + Math.min(5, Math.floor(rng() * 6))
}

export function roll3d6With(rng: Rng = Math.random): number[] {
  return [d6(rng), d6(rng), d6(rng)]
}

export function key(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
}

export function hasSkill(who: Pick<Character, 'skills'>, skill: string): boolean {
  const k = key(skill)
  return (who.skills ?? []).some((s) => key(s.name) === k)
}

/** Modificador do atributo + bônus dos itens nos testes daquele atributo. */
export function attributeBonus(who: Roller, attr: AttributeKey): number {
  return (who.attributes?.[attr]?.mod ?? 0) + gearTestBonus(who, attr)
}

const allSame = (dice: readonly number[], v: number) => dice.length > 0 && dice.every((d) => d === v)

/** 6-6-6 sobe uma faixa (no mínimo Sucesso); 1-1-1 é sempre Falha. */
export function bandOf(dice: readonly number[], total: number, difficulty: number): Band {
  if (allSame(dice, 1)) return 'falha'
  const band = bandOfMargin(total - difficulty)
  if (allSame(dice, 6)) {
    const up = BANDS[Math.min(BANDS.length - 1, BANDS.indexOf(band) + 1)]
    return BANDS.indexOf(up) < BANDS.indexOf('sucesso') ? 'sucesso' : up
  }
  return band
}

export function bandReaches(band: Band, min: Band): boolean {
  return BANDS.indexOf(band) >= BANDS.indexOf(min)
}

/** Resultado de 1d66 na tabela (dezena e unidade, cada uma de 1 a 6). */
export function rollD66Entry(entries: readonly string[], rng: Rng = Math.random): string {
  const tens = d6(rng)
  const units = d6(rng)
  return entries[(tens - 1) * 6 + (units - 1)] ?? entries[0]
}

function rollD6Entry(entries: readonly string[], rng: Rng): string {
  return entries[d6(rng) - 1] ?? entries[0]
}

/** "3d6x10 moedas" → soma rolada. */
export function rollCoinNotation(text: string, rng: Rng = Math.random): number {
  const m = text.match(/(\d+)d6(?:x(\d+))?/i)
  if (!m) return 0
  let sum = 0
  for (let i = 0; i < Number(m[1]); i++) sum += d6(rng)
  return sum * (m[2] ? Number(m[2]) : 1)
}

/** Um Tesouro da pág. 76: um item com nome, ou moedas. */
export function rollTreasure(rng: Rng = Math.random): { name?: string; coins?: number } {
  const type = rollD6Entry(TESOURO_TIPO.entries, rng)
  switch (type) {
    case 'Moedas':
      return { coins: rollCoinNotation(rollD6Entry(TESOURO_MOEDAS.entries, rng), rng) }
    case 'Gemas':
      return { name: `Gema: ${rollD6Entry(TESOURO_GEMAS.entries, rng)}` }
    case 'Joias':
      return { name: `Joia: ${rollD6Entry(TESOURO_JOIAS.entries, rng)}` }
    case 'Pergaminhos':
      return { name: `Pergaminho: ${rollD6Entry(TESOURO_PERGAMINHOS.entries, rng)}` }
    case 'Objetos Mágicos':
      return { name: rollD6Entry(TESOURO_OBJETOS_MAGICOS.entries, rng) }
    default:
      return { name: rollD6Entry(TESOURO_ARTEFATOS.entries, rng) }
  }
}

/** Mesmo nome sorteado duas vezes vira uma linha só. */
function merge(items: FoundItem[]): FoundItem[] {
  const out: FoundItem[] = []
  for (const i of items) {
    const same = out.find((o) => key(o.name) === key(i.name) && !o.special && !i.special)
    if (same) same.qty += i.qty
    else out.push({ ...i })
  }
  return out
}

let seq = 0
const defaultId = () => `a${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`

export function rollFinds(
  level: SearchLevel,
  band: Band,
  secret: Pick<GmCallSecret, 'especiais' | 'informacao'>,
  rng: Rng = Math.random,
  makeId: () => string = defaultId,
): Pick<SearchResult, 'itens' | 'moedas' | 'informacao'> {
  const items: FoundItem[] = []
  const [min, max] = FINDS_PER_BAND[band]
  const howMany = min + Math.floor(rng() * (max - min + 1))
  for (let i = 0; i < howMany; i++) items.push({ id: makeId(), name: rollD66Entry(ACHADOS.entries, rng), qty: 1 })

  let coins = 0
  for (let i = 0; i < COIN_DICE[band]; i++) coins += d6(rng)
  coins *= COIN_MULTIPLIER[level]

  const chance = TREASURE_CHANCE[level][band]
  if (chance > 0 && d6(rng) <= chance) {
    const t = rollTreasure(rng)
    if (t.coins) coins += t.coins
    if (t.name) items.push({ id: makeId(), name: t.name, qty: 1, note: 'Tesouro' })
  }

  for (const s of secret.especiais ?? []) {
    if (!s.name.trim() || !bandReaches(band, s.quando)) continue
    items.push({
      id: makeId(),
      name: s.name.trim(),
      qty: Math.max(1, Math.floor(s.qty || 1)),
      special: true,
      ...(s.note?.trim() ? { note: s.note.trim() } : {}),
    })
  }

  const text = secret.informacao?.trim()
  const informacao = text && rng() < INFO_CHANCE[band] ? text : undefined
  return { itens: merge(items), moedas: coins, ...(informacao ? { informacao } : {}) }
}

export function resolveSearch(
  call: Pick<GmCall, 'nivel' | 'atributo' | 'habilidade'>,
  secret: Pick<GmCallSecret, 'dificuldade' | 'especiais' | 'informacao'>,
  who: Roller,
  rng: Rng = Math.random,
  makeId?: () => string,
): SearchResult {
  const level = call.nivel ?? 'simples'
  const attr = call.atributo ?? 'sab'
  const skill = call.habilidade && hasSkill(who, call.habilidade) ? 1 : 0
  const modificador = attributeBonus(who, attr) + skill
  const dados = roll3d6With(rng)
  const total = dados.reduce((s, d) => s + d, 0) + modificador
  const faixa = bandOf(dados, total, secret.dificuldade)
  return { tipo: 'busca', dados, modificador, total, faixa, ...rollFinds(level, faixa, secret, rng, makeId) }
}

export interface KnowMath {
  acertos: number
  de: number
  ajuste: number
}

export function knowMath(who: Pick<Character, 'skills'>, skills: readonly string[]): KnowMath {
  const de = skills.length
  const acertos = skills.filter((s) => hasSkill(who, s)).length
  const ajuste =
    acertos === de ? KNOW_SKILL_ADJUST.todas : acertos > 0 ? KNOW_SKILL_ADJUST.parte : KNOW_SKILL_ADJUST.nenhuma
  return { acertos, de, ajuste }
}

export function resolveKnow(
  call: Pick<GmCall, 'modo' | 'habilidades' | 'atributo'>,
  secret: Pick<GmCallSecret, 'dificuldade' | 'textoSim' | 'textoNao'>,
  who: Roller,
  rng: Rng = Math.random,
): KnowResult {
  const skills = (call.habilidades ?? []).filter((s) => s.trim())
  const text = (sabe: boolean) => (sabe ? secret.textoSim : secret.textoNao)?.trim() || undefined
  if (call.modo !== 'habilidades' || skills.length === 0) {
    // Oráculo do manual: 1-3 em 1d6 é sim.
    const d = d6(rng)
    const sabe = d <= 3
    const texto = text(sabe)
    return { tipo: 'saber', dados: [d], modificador: 0, total: d, sabe, modo: 'sorte', ...(texto ? { texto } : {}) }
  }
  const m = knowMath(who, skills)
  const attr = call.atributo ?? 'int'
  const modificador = attributeBonus(who, attr) + m.ajuste
  const dados = roll3d6With(rng)
  const total = dados.reduce((s, d) => s + d, 0) + modificador
  const sabe = allSame(dados, 6) ? true : allSame(dados, 1) ? false : total >= secret.dificuldade
  const texto = text(sabe)
  return {
    tipo: 'saber',
    dados,
    modificador,
    total,
    sabe,
    modo: 'habilidades',
    acertos: m.acertos,
    de: m.de,
    ...(texto ? { texto } : {}),
  }
}

/** Depois de rolar: o saber e a busca sem nada para repartir já terminam. */
export function statusAfter(r: CallResult): CallStatus {
  return r.tipo === 'busca' && r.itens.length > 0 ? 'resolvida' : 'concluida'
}

/* ------------------------------------------------------------------------- */

/** Põe os itens no equipamento (empilhando pelo nome) e as moedas na bolsa. */
export function deliveryPatch(
  sheet: Pick<Character, 'equipment' | 'gold'>,
  items: readonly FoundItem[],
  coins = 0,
  makeId: () => string = defaultId,
): Partial<Pick<Character, 'equipment' | 'gold'>> {
  const patch: Partial<Pick<Character, 'equipment' | 'gold'>> = {}
  if (items.length > 0) {
    const equipment: InventoryItem[] = (sheet.equipment ?? []).map((i) => ({ ...i }))
    for (const it of items) {
      const same = equipment.find((e) => key(e.name) === key(it.name) && !e.bonuses?.length)
      if (same) same.qty = (same.qty || 0) + it.qty
      else equipment.push({ id: makeId(), name: it.name, qty: it.qty, ...(it.note ? { note: it.note } : {}) })
    }
    patch.equipment = equipment
  }
  if (coins > 0) patch.gold = (sheet.gold || 0) + coins
  return patch
}

export function describeFinds(items: readonly FoundItem[], coins: number): string {
  const parts = items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name))
  if (coins > 0) parts.push(`${coins} ${coins === 1 ? 'moeda' : 'moedas'}`)
  return parts.length > 0 ? parts.join(', ') : 'nada'
}

/** Fichas de personagem com peça no mapa e à vista: é para esses que dá para passar um item. */
export function sheetsOnScreen(
  tokens: readonly { refType?: string; refId?: string; onBoard?: boolean; hidden?: boolean }[],
): Set<string> {
  return new Set(
    tokens
      .filter((t) => t.refType === 'character' && t.refId && t.onBoard !== false && !t.hidden)
      .map((t) => t.refId as string),
  )
}

/** Para quem vai cada item: o escolhido, se estiver na tela; senão, quem achou. */
export function validDestination(dest: string | undefined, finder: string, onScreen: ReadonlySet<string>): string {
  return dest && (dest === finder || onScreen.has(dest)) ? dest : finder
}

export function signed(n: number): string {
  return n >= 0 ? `+ ${n}` : `− ${Math.abs(n)}`
}

/** Linha do registro público: o dado e a faixa, sem segredo nenhum. */
export function publicSummary(call: Pick<GmCall, 'nivel' | 'atributo' | 'habilidade'>, r: CallResult): string {
  if (r.tipo === 'saber') {
    if (r.modo === 'sorte') return `Sabe ou não sabe (na sorte): 1d6 [${r.dados[0]}] — ${r.sabe ? 'SABE' : 'NÃO SABE'}`
    return `Sabe ou não sabe: 3d6 [${r.dados.join(', ')}] ${signed(r.modificador)} = ${r.total} — ${r.sabe ? 'SABE' : 'NÃO SABE'}`
  }
  const level = LEVEL_LABEL[call.nivel ?? 'simples']
  const attr = ATTRIBUTE_LABELS[call.atributo ?? 'sab']
  const found =
    r.itens.length === 0 && r.moedas === 0
      ? 'não achou nada'
      : `achou ${r.itens.length > 0 ? `${r.itens.length} ${r.itens.length === 1 ? 'coisa' : 'coisas'}` : ''}${
          r.itens.length > 0 && r.moedas > 0 ? ' e ' : ''
        }${r.moedas > 0 ? `${r.moedas} moedas` : ''}`
  return `${level} (${attr}${call.habilidade ? ` · ${call.habilidade}` : ''}): 3d6 [${r.dados.join(', ')}] ${signed(r.modificador)} = ${r.total} — ${BAND_LABEL[r.faixa]}, ${found}`
}
