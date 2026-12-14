import type { SceneToken } from '../types'

/**
 * Quem pode entrar no combate: só quem tem peça no mapa da cena que está
 * aberta agora — visível ou oculta. A peça na bandeja ainda não entrou na
 * cena, então fica de fora até o Mestre pôr no mapa. Trocou de cena, trocou
 * a lista.
 *
 * Devolve as entradas no formato da ordem de combate (`char:<id>` /
 * `npc:<id>`).
 */
export function combatEntriesInScene(tokens: readonly SceneToken[]): Set<string> {
  const out = new Set<string>()
  for (const t of tokens) {
    if (!t.refType || !t.refId || t.onBoard === false) continue
    out.add(`${t.refType === 'character' ? 'char' : 'npc'}:${t.refId}`)
  }
  return out
}

/**
 * Tira da ordem quem não está mais na cena, mantendo a vez de quem estava
 * jogando (se ele continua). Se quem jogava saiu, a vez passa para o próximo
 * que ficou.
 */
export function dropOutOfScene(
  order: readonly string[],
  turnIndex: number,
  inScene: ReadonlySet<string>,
): { order: string[]; turnIndex: number } {
  const kept = order.filter((e) => inScene.has(e))
  if (kept.length === 0) return { order: [], turnIndex: 0 }
  const n = order.length
  const start = n > 0 ? ((turnIndex % n) + n) % n : 0
  // A partir de quem tinha a vez, o primeiro que ficou herda a vez.
  for (let k = 0; k < n; k++) {
    const e = order[(start + k) % n]
    if (inScene.has(e)) return { order: kept, turnIndex: kept.indexOf(e) }
  }
  return { order: kept, turnIndex: 0 }
}
