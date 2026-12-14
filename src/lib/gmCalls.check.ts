import {
  bandOf,
  deliveryPatch,
  describeFinds,
  knowMath,
  resolveKnow,
  resolveSearch,
  rollFinds,
  sheetsOnScreen,
  statusAfter,
  validDestination,
  type Roller,
} from './gmCalls'
import type { Attributes } from '../types'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}
function ok(v: boolean, msg: string) {
  if (!v) throw new Error(msg)
}

/** rng que devolve, em ordem, os valores de d6 pedidos (1..6) — e 0 depois. */
function dice(...vals: number[]) {
  let i = 0
  return () => (i < vals.length ? (vals[i++] - 1) / 6 + 0.01 : 0)
}
let n = 0
const id = () => `i${n++}`

// Faixas pela margem.
eq(bandOf([4, 4, 4], 12, 13), 'pouco', 'margem −1')
eq(bandOf([4, 4, 4], 9, 13), 'falha', 'margem −4')
eq(bandOf([4, 4, 4], 13, 13), 'sucesso', 'margem 0')
eq(bandOf([4, 4, 4], 16, 13), 'bom', 'margem 3')
eq(bandOf([4, 4, 4], 19, 13), 'otimo', 'margem 6')
eq(bandOf([1, 1, 1], 30, 13), 'falha', '1-1-1 é sempre falha')
eq(bandOf([6, 6, 6], 5, 13), 'sucesso', '6-6-6 vale no mínimo sucesso')
eq(bandOf([6, 6, 6], 16, 13), 'otimo', '6-6-6 sobe uma faixa')

// Achados: falha não rende nada; especial só a partir da faixa pedida.
const nothing = rollFinds('simples', 'falha', { especiais: [{ id: 'e', name: 'Chave', qty: 1, quando: 'sucesso' }] }, dice(), id)
eq(nothing, { itens: [], moedas: 0 }, 'falha não acha nada (nem o especial)')
const good = rollFinds('media', 'bom', { especiais: [{ id: 'e', name: 'Chave de bronze', qty: 1, quando: 'bom' }], informacao: 'Há uma porta' }, dice(1, 1, 1, 2, 3, 3, 3, 6), id)
ok(good.itens.some((i) => i.special && i.name === 'Chave de bronze'), 'especial entra no bom')
eq(good.informacao, 'Há uma porta', 'informação no bom sempre aparece')
ok(good.moedas > 0, 'bom rende moedas')

// Busca completa: modificador = atributo + habilidade + itens.
const attrs = { for: { score: 10, mod: 0 }, agi: { score: 10, mod: 0 }, sau: { score: 10, mod: 0 }, int: { score: 14, mod: 1 }, sab: { score: 16, mod: 2 }, per: { score: 10, mod: 0 } } as Attributes
const who: Roller = {
  attributes: attrs,
  skills: [{ name: 'Exploração' }, { name: 'Ocultismo' }],
  weapons: [],
  armor: [],
  equipment: [{ id: 'x', name: 'Lente', qty: 1, bonuses: [{ target: 'teste:sab', value: 1 }] }],
}
const s = resolveSearch({ nivel: 'simples', atributo: 'sab', habilidade: 'exploracao' }, { dificuldade: 10 }, who, dice(3, 3, 3), id)
eq(s.modificador, 4, 'Sab +2, Exploração +1, Lente +1')
eq(s.total, 13, '9 + 4')
eq(s.faixa, 'bom', 'margem 3')

// Sabe ou não sabe.
eq(knowMath(who, ['Ocultismo', 'Religião']), { acertos: 1, de: 2, ajuste: 1 }, 'tem parte')
eq(knowMath(who, ['Religião']).ajuste, -2, 'não tem nenhuma')
const luck = resolveKnow({ modo: 'sorte' }, { dificuldade: 13, textoSim: 'Sim!', textoNao: 'Não.' }, who, dice(3))
eq([luck.sabe, luck.texto, luck.modo], [true, 'Sim!', 'sorte'], 'oráculo 1-3 é sim')
const k = resolveKnow({ modo: 'habilidades', habilidades: ['Ocultismo'], atributo: 'int' }, { dificuldade: 13, textoNao: 'Nada' }, who, dice(3, 3, 3))
eq([k.total, k.sabe, k.texto], [12, false, 'Nada'], '9 + Int 1 + todas 2 = 12 < 13')

eq(statusAfter({ ...s, itens: [] }), 'concluida', 'busca sem itens termina')

// Entrega: empilha pelo nome e soma moedas.
const patch = deliveryPatch({ equipment: [{ id: 'a', name: 'Corda de crina trançada', qty: 1 }], gold: 5 }, [
  { id: '1', name: 'corda de crina trancada', qty: 2 },
  { id: '2', name: 'Gema: Rubi', qty: 1, note: 'Tesouro' },
], 7, id)
eq(patch.equipment?.map((e) => [e.name, e.qty]), [['Corda de crina trançada', 3], ['Gema: Rubi', 1]], 'empilha')
eq(patch.gold, 12, 'moedas')
eq(describeFinds([{ id: '1', name: 'Faca', qty: 2 }], 3), 'Faca ×2, 3 moedas', 'descrição')

// Destino: só fichas à vista no mapa.
const onScreen = sheetsOnScreen([
  { refType: 'character', refId: 'A' },
  { refType: 'character', refId: 'B', hidden: true },
  { refType: 'character', refId: 'C', onBoard: false },
  { refType: 'npc', refId: 'N' },
])
eq([...onScreen], ['A'], 'só A está à vista')
eq(validDestination('B', 'Z', onScreen), 'Z', 'oculto volta para quem achou')
eq(validDestination('A', 'Z', onScreen), 'A', 'à vista vale')

console.log('gmCalls ok')
