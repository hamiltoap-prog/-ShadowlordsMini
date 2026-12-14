import { frameOf, isRevealed, viewFog } from './fog'
import { stageAspect } from './sceneGeometry'
import type { Character, Scene, SceneFog, SceneToken } from '../types'

/**
 * Quem cada um enxerga na cena — a mesma conta para a tela de jogo e para a
 * lista de alvos da ficha, senão a lista entregaria o que a tela esconde.
 */

/** Alcance da luz como fração da largura do palco (o vertical sai da proporção). */
export const LIGHT_RX = 0.24
/** Até onde a luz ainda revela uma criatura para os jogadores. */
export const LIGHT_REVEAL = 0.62

export interface VisibilityContext {
  /** A névoa já no enquadramento de agora (`viewFog`). */
  fog?: SceneFog
  locationLit: boolean
  /** Peças de personagens com luz acesa. */
  litTokens: readonly SceneToken[]
  aspect: number
  /** A peça é do personagem de quem está olhando. */
  isMine: (t: SceneToken) => boolean
}

/** Peças de personagem com uma fonte de luz ativa agora. */
export function litTokensOf(tokens: readonly SceneToken[], characters: readonly Character[], now: number): SceneToken[] {
  return tokens.filter((t) => {
    if (t.onBoard === false || t.refType !== 'character') return false
    const c = characters.find((x) => x.id === t.refId)
    return Boolean(c?.lightUntil && c.lightUntil > now)
  })
}

/** Monta o contexto a partir da cena (fora da tela de jogo, onde a névoa ainda não foi calculada). */
export function visibilityContext(
  scene: Scene,
  characters: readonly Character[],
  now: number,
  myCharacterId?: string,
): VisibilityContext {
  const aspect = stageAspect(scene)
  return {
    fog: viewFog(scene.fog, frameOf(scene.map), aspect),
    locationLit: scene.locationLit ?? true,
    litTokens: litTokensOf(scene.tokens ?? [], characters, now),
    aspect,
    isMine: (t) => t.refType === 'character' && Boolean(myCharacterId) && t.refId === myCharacterId,
  }
}

/**
 * A peça está escondida dos jogadores pela névoa (terreno não explorado — menos
 * a própria peça) ou pela escuridão (monstros e chefes fora do alcance de
 * qualquer luz). Personagens e NPCs seguem visíveis no escuro.
 */
export function hiddenInTheDark(t: SceneToken, ctx: VisibilityContext): boolean {
  if (ctx.fog?.enabled && !ctx.isMine(t) && !isRevealed(ctx.fog, t.x, t.y)) return true
  if (t.kind !== 'monster' && t.kind !== 'boss') return false
  if (ctx.locationLit) return false
  const ry = LIGHT_RX * ctx.aspect
  return !ctx.litTokens.some((l) => {
    const dx = (t.x - l.x) / (LIGHT_RX * LIGHT_REVEAL)
    const dy = (t.y - l.y) / (ry * LIGHT_REVEAL)
    return dx * dx + dy * dy <= 1
  })
}

/**
 * Peças que podem ser alvo: só da cena no ar, só no tabuleiro (bandeja não
 * conta) e, para o jogador, nem ocultas nem escondidas pela névoa/escuridão.
 */
export function sceneTargets(scene: Scene | null | undefined, isGM: boolean, ctx: VisibilityContext | null): SceneToken[] {
  if (!scene) return []
  if (!isGM && !scene.revealed) return []
  return (scene.tokens ?? []).filter(
    (t) => t.onBoard !== false && (isGM || (!t.hidden && !(ctx && hiddenInTheDark(t, ctx)))),
  )
}

/** Por que a lista de alvos está vazia ou menor do que o jogador espera. */
export function targetListReason(
  scene: Scene | null | undefined,
  isGM: boolean,
  ctx: VisibilityContext | null,
): string | null {
  if (!scene) return 'Não há cena aberta na tela de jogo.'
  if (!isGM && !scene.revealed) return 'A cena não está no ar — as criaturas aparecem quando o Mestre revelar.'
  if (isGM || !ctx) return null
  const tucked = (scene.tokens ?? []).filter((t) => t.onBoard !== false && !t.hidden && hiddenInTheDark(t, ctx))
  if (tucked.length === 0) return null
  return ctx.fog?.enabled && tucked.some((t) => !isRevealed(ctx.fog!, t.x, t.y))
    ? 'Há peças escondidas pela névoa.'
    : 'Há criaturas escondidas pela escuridão.'
}
