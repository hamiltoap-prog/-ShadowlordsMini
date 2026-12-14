import type { SceneToken } from '../types'

/**
 * Peças que os jogadores não podem nem saber que existem.
 *
 * Esconder na tela não basta: o jogador recebe o documento da cena inteiro e
 * pode abri-lo no console do navegador. Por isso as peças secretas moram num
 * documento à parte, `scene/ocultas`, que a regra do banco só deixa o Mestre
 * ler. São secretas:
 *  - as **ocultas** (`hidden`): estão no mapa, mas só o Mestre as vê;
 *  - as da **bandeja** (`onBoard: false`): preparadas, ainda fora do mapa.
 *
 * Na tela do Mestre tudo vira uma lista só (`mergeTokens`); ao gravar, a lista
 * é separada de novo (`splitTokens`).
 */

export function isSecretToken(t: SceneToken): boolean {
  return t.hidden === true || t.onBoard === false
}

export function splitTokens(tokens: readonly SceneToken[]): { visible: SceneToken[]; secret: SceneToken[] } {
  const visible: SceneToken[] = []
  const secret: SceneToken[] = []
  for (const t of tokens) (isSecretToken(t) ? secret : visible).push(t)
  return { visible, secret }
}

/**
 * Junta as peças da cena com as secretas. As duas chegam por escutas
 * separadas; no instante em que uma peça é revelada ela pode aparecer nas duas
 * listas — fica a da cena, para não aparecer em dobro.
 */
export function mergeTokens(visible: readonly SceneToken[], secret: readonly SceneToken[]): SceneToken[] {
  const ids = new Set(visible.map((t) => t.id))
  return [...visible, ...secret.filter((t) => !ids.has(t.id))]
}
