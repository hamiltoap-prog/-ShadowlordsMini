// Checagens das peças secretas. Rode com `npm run check`.
import { isSecretToken, mergeTokens, splitTokens } from './hiddenTokens'
import type { SceneToken } from '../types'

function eq(actual: unknown, expected: unknown, what: string) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) throw new Error(`${what}: esperado ${e}, veio ${a}`)
}

const t = (id: string, extra: Partial<SceneToken> = {}): SceneToken => ({ id, label: id, kind: 'monster', x: 0.5, y: 0.5, size: 0.07, ...extra })

eq(isSecretToken(t('a')), false, 'peça comum não é secreta')
eq(isSecretToken(t('a', { hidden: true })), true, 'oculta é secreta')
eq(isSecretToken(t('a', { onBoard: false })), true, 'bandeja é secreta')
eq(isSecretToken(t('a', { onBoard: true, hidden: false })), false, 'no mapa e revelada não é secreta')

const { visible, secret } = splitTokens([t('a'), t('b', { hidden: true }), t('c', { onBoard: false }), t('d')])
eq(visible.map((x) => x.id), ['a', 'd'], 'separa as visíveis na ordem')
eq(secret.map((x) => x.id), ['b', 'c'], 'separa as secretas na ordem')

// Revelada no meio do caminho: está nas duas listas — aparece uma vez só, a da cena.
const merged = mergeTokens([t('a'), t('b', { x: 0.1 })], [t('b', { hidden: true, x: 0.9 }), t('c', { onBoard: false })])
eq(merged.map((x) => x.id), ['a', 'b', 'c'], 'junta sem duplicar')
eq(merged.find((x) => x.id === 'b')?.x, 0.1, 'a versão da cena vence')
