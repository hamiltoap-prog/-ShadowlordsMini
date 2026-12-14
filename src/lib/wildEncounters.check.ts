import { BESTIARY } from '../data/bestiary'
import {
  REGION_FAUNA,
  bandSize,
  bumpDamage,
  creatureFromBestiary,
  creatureFromThreat,
  dangerOf,
  encounterDrafts,
  nameGroup,
  possibleFauna,
  rollEncounter,
  spotsNearParty,
} from './wildEncounters'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}
function ok(v: boolean, msg: string) {
  if (!v) throw new Error(msg)
}
let n = 0
const id = () => `a${n++}`
const seq = (...v: number[]) => {
  let i = 0
  return () => v[i++ % v.length]
}

// Toda criatura das regiões existe no Bestiário.
for (const [region, list] of Object.entries(REGION_FAUNA)) {
  for (const x of list) ok(BESTIARY.some((b) => b.name === x.name), `${region}: ${x.name} não está no Bestiário`)
}

eq(bumpDamage('2d6', 1), '2d6+1', 'soma no dano')
eq(bumpDamage('1d6+2', -2), '1d6', 'zera')
eq(bumpDamage('Especial', 2), 'Especial', 'texto fica')

const lobo = BESTIARY.find((b) => b.name === 'Lobo')!
const alfa = creatureFromBestiary(lobo, 'alfa', id)
eq([alfa.name, alfa.defense, alfa.hp.max, alfa.attacks[0].dano], ['Lobo alfa', 14, 12, '2d6+2'], 'alfa')
const fraco = creatureFromBestiary(lobo, 'fraca', id)
eq([fraco.defense, fraco.hp.max], [11, 3], 'fraco')
eq(creatureFromBestiary(BESTIARY.find((b) => b.name === 'Urso')!, 'normal', id).squares, 2, 'urso é grande')
const nova = creatureFromThreat('Sapo-boi', 'perigosa', 'normal', id)
eq([nova.defense, nova.hp.max, nova.attacks.map((a) => a.dano)], [13, 24, ['1d6', '2d6']], 'por ameaça')

eq(nameGroup([{ name: 'Lobo alfa' }, { name: 'Lobo' }, { name: 'Lobo' }, { name: 'Lobo' }]).map((x) => x.name), ['Lobo alfa', 'Lobo', 'Lobo 2', 'Lobo 3'], 'nomes')

eq(dangerOf({ hp: 6 }), 1, 'perigo fraco')
eq(dangerOf({ hp: 48 }), 4, 'perigo mortal')
ok(possibleFauna('montanha', 2).every((x) => dangerOf(BESTIARY.find((b) => b.name === x.name)!) <= 2), 'só até o perigo pedido')
ok(!possibleFauna('montanha', 3).some((x) => x.name === 'Gelruth'), 'Gelruth fica fora do forte')
eq(bandSize([2, 6], 8, 1, () => 0), 4, 'grupo de 8 dobra o bando')
eq(bandSize([2, 6], 4, 4, () => 0.9), 1, 'mortal vem sozinho')

eq(rollEncounter({ region: 'floresta', danger: 4, party: 4, chance: 50, rng: () => 0.6 }), null, 'chance não bateu')
const e = rollEncounter({ region: 'planicie', danger: 1, party: 4, force: true, rng: seq(0.01, 0.99, 0.1, 0.5, 0.5, 0.5, 0.5, 0.5) })
ok(e !== null && e.members.length >= 2, 'sorteou um bando')
const drafts = encounterDrafts(e!, id)
eq(drafts.length, e!.members.length, 'uma ficha por criatura')
ok(new Set(drafts.map((d) => d.name)).size === drafts.length, 'nomes únicos')

// Perto do grupo, sem sobrepor ninguém.
const spots = spotsNearParty([{ x: 0.5, y: 0.5 }], [{ x: 0.5, y: 0.5 }], [1, 1, 2], 20, 0.6)
eq(spots.length, 3, 'uma casa por criatura')
for (let i = 0; i < spots.length; i++)
  for (let j = i + 1; j < spots.length; j++)
    ok(Math.abs(spots[i].x - spots[j].x) > 0.01 || Math.abs(spots[i].y - spots[j].y) > 0.01, 'casas diferentes')
ok(spots.every((s) => Math.abs(s.x - 0.5) * 20 >= 1.5 || Math.abs(s.y - 0.5) * (20 / 0.6) >= 1.5), 'longe do grupo')

console.log('wildEncounters ok')
