import { LOOSE_SCENE, defeatedEncounterIds, planSceneSwitch, withoutEncounterTokens } from './encounters'
import type { NPC, Scene, SceneToken } from '../types'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}
const tok = (id: string, refId?: string, extra: Partial<SceneToken> = {}): SceneToken => ({
  id, label: id, kind: 'monster', x: 0.5, y: 0.5, size: 0.05, ...(refId ? { refType: 'npc' as const, refId } : {}), ...extra,
})
const npc = (id: string, extra: Partial<NPC> = {}): NPC => ({
  id, tableId: 'T', name: id, defense: 10, hp: { current: 5, max: 5 }, attacks: [], visible: true, createdAt: 1, ...extra,
})
const scene = (fromLibraryId: string | undefined, tokens: SceneToken[]): Scene =>
  ({ backgroundUrl: '', tokens, revealed: true, updatedAt: 1, fromLibraryId }) as Scene

const npcs = [
  npc('goblin', { encounter: true, sceneKey: 'A' }),
  npc('lobo', { encounter: true, sceneKey: 'B', storedToken: tok('tl', 'lobo', { x: 0.2, hidden: true }) }),
  npc('vilao'), // NPC fixo: não é de encontro
]
const current = scene('A', [tok('tg', 'goblin', { x: 0.7 }), tok('tv', 'vilao'), tok('solta')])
const next = scene('B', [tok('arvore')])
const plan = planSceneSwitch(current, next, npcs)
eq(plan.scene.tokens.map((t) => t.id), ['arvore', 'tl'], 'lobo volta com a peça guardada (oculta), goblin sai')
eq(plan.scene.tokens[1].hidden, true, 'volta no mesmo estado')
eq(plan.npcPatches, [
  { id: 'goblin', patch: { storedToken: tok('tg', 'goblin', { x: 0.7 }), sceneKey: 'A' } },
  { id: 'lobo', patch: { storedToken: undefined } },
], 'fichas: goblin guarda, lobo devolve')

// Volta para A: o goblin reaparece onde estava.
const back = planSceneSwitch(plan.scene, scene('A', []), [
  npc('goblin', { encounter: true, sceneKey: 'A', storedToken: tok('tg', 'goblin', { x: 0.7 }) }),
  npc('lobo', { encounter: true, sceneKey: 'B' }),
])
eq(back.scene.tokens.map((t) => [t.id, t.x]), [['tg', 0.7]], 'goblin volta no lugar')

// Retrato da biblioteca sem as peças de encontro.
eq(withoutEncounterTokens(current.tokens, npcs).map((t) => t.id), ['tv', 'solta'], 'retrato sem encontro')
// Cena avulsa.
eq(planSceneSwitch(scene(undefined, [tok('tg', 'goblin')]), next, npcs).npcPatches[0].patch.sceneKey, LOOSE_SCENE, 'cena avulsa')
// Faxina.
eq(defeatedEncounterIds([npc('a', { encounter: true, hp: { current: 0, max: 5 } }), npc('b', { hp: { current: 0, max: 5 } })], new Set()), ['a'], 'só encontro a 0 PV')
eq(defeatedEncounterIds([npc('a', { encounter: true, hp: { current: 0, max: 5 } })], new Set(['a'])), [], 'não repete em andamento')
