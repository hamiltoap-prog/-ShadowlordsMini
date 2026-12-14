import type { NPC, Scene, SceneToken } from '../types'

/**
 * Encontros por cena.
 *
 * As criaturas de um encontro são fichas temporárias (`encounter`) que
 * pertencem a uma cena da biblioteca. Trocar de cena guarda as peças delas na
 * própria ficha (`storedToken`) e traz de volta as da cena que entra, no mesmo
 * lugar e do mesmo jeito (oculta ou não). Por isso o retrato da cena guardado
 * na biblioteca NÃO leva essas peças: elas moram nas fichas, e duplicariam.
 */

/** Cena que não veio da biblioteca. */
export const LOOSE_SCENE = 'avulsa'
export const ENCOUNTER_FOLDER = 'Encontros'

export function sceneKeyOf(scene: Pick<Scene, 'fromLibraryId'>): string {
  return scene.fromLibraryId || LOOSE_SCENE
}

/** Ids das fichas de encontro. */
export function encounterIds(npcs: readonly NPC[]): Set<string> {
  return new Set(npcs.filter((n) => n.encounter).map((n) => n.id))
}

export function isEncounterToken(t: SceneToken, ids: ReadonlySet<string>): boolean {
  return t.refType === 'npc' && Boolean(t.refId) && ids.has(t.refId!)
}

/** As peças sem as de encontro — o que vai para o retrato da biblioteca. */
export function withoutEncounterTokens(tokens: readonly SceneToken[], npcs: readonly NPC[]): SceneToken[] {
  const ids = encounterIds(npcs)
  return tokens.filter((t) => !isEncounterToken(t, ids))
}

export interface NpcPatch {
  id: string
  patch: Partial<NPC>
}

/**
 * Troca `current` por `next` levando os encontros junto:
 * 1. as peças de encontro de agora vão para a ficha (`storedToken`), com a
 *    cena de onde saíram;
 * 2. as criaturas da cena que entra voltam com a peça guardada.
 *
 * Devolve a cena pronta para gravar e o que mudar em cada ficha.
 */
export function planSceneSwitch(current: Scene, next: Scene, npcs: readonly NPC[]): { scene: Scene; npcPatches: NpcPatch[] } {
  const ids = encounterIds(npcs)
  const leavingKey = sceneKeyOf(current)
  const enteringKey = sceneKeyOf(next)
  const npcPatches: NpcPatch[] = []
  const stored = new Set<string>()

  for (const t of current.tokens) {
    if (!isEncounterToken(t, ids) || stored.has(t.refId!)) continue
    stored.add(t.refId!)
    npcPatches.push({ id: t.refId!, patch: { storedToken: t, sceneKey: leavingKey } })
  }

  // Um retrato antigo pode ter guardado peças de encontro: a ficha manda.
  const tokens = next.tokens.filter((t) => !isEncounterToken(t, ids))
  for (const n of npcs) {
    if (!n.encounter || n.sceneKey !== enteringKey || stored.has(n.id)) continue
    if (!n.storedToken) continue
    tokens.push(n.storedToken)
    npcPatches.push({ id: n.id, patch: { storedToken: undefined } })
  }
  return { scene: { ...next, tokens }, npcPatches }
}

/** Criaturas de encontro derrotadas (0 PV), prontas para sair de cena. */
export function defeatedEncounterIds(npcs: readonly NPC[], busy: ReadonlySet<string>): string[] {
  return npcs.filter((n) => n.encounter && n.hp.current <= 0 && !busy.has(n.id)).map((n) => n.id)
}
