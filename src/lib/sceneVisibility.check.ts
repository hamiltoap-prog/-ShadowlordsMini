import { hiddenInTheDark, sceneTargets, targetListReason } from './sceneVisibility'
import type { VisibilityContext } from './sceneVisibility'
import type { Scene, SceneToken } from '../types'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}
const tok = (id: string, extra: Partial<SceneToken> = {}): SceneToken => ({ id, label: id, kind: 'monster', x: 0.5, y: 0.5, size: 0.07, ...extra })
const ctx = (patch: Partial<VisibilityContext> = {}): VisibilityContext => ({
  locationLit: true, litTokens: [], aspect: 0.6, isMine: () => false, ...patch,
})
const scene = (patch: Partial<Scene> = {}) =>
  ({ tokens: [tok('a'), tok('b', { onBoard: false }), tok('c', { hidden: true })], revealed: true, ...patch }) as Scene

eq(sceneTargets(scene(), false, ctx()).map((t) => t.id), ['a'], 'jogador: sem bandeja nem ocultas')
eq(sceneTargets(scene(), true, ctx()).map((t) => t.id), ['a', 'c'], 'Mestre: tudo no tabuleiro')
eq(sceneTargets(scene({ revealed: false }), false, ctx()), [], 'cena fora do ar: nenhum alvo')
eq(targetListReason(scene({ revealed: false }), false, ctx())?.includes('não está no ar'), true, 'motivo: fora do ar')

// Escuridão: monstro longe da luz some; perto da luz aparece; NPC nunca some.
const dark = ctx({ locationLit: false, litTokens: [tok('luz', { kind: 'pc', x: 0.1, y: 0.1 })] })
eq(hiddenInTheDark(tok('m', { x: 0.9, y: 0.9 }), dark), true, 'monstro no escuro')
eq(hiddenInTheDark(tok('m', { x: 0.12, y: 0.1 }), dark), false, 'monstro perto da tocha')
eq(hiddenInTheDark(tok('n', { kind: 'npc', x: 0.9, y: 0.9 }), dark), false, 'NPC segue visível')
eq(targetListReason(scene(), false, dark), 'Há criaturas escondidas pela escuridão.', 'motivo: escuridão')
eq(sceneTargets(scene(), false, dark).length, 0, 'monstro no escuro não é alvo')

// Névoa: célula não revelada esconde, menos a própria peça.
const fog = { enabled: true, cols: 2, rows: 2, cells: '1000' }
const foggy = ctx({ fog, isMine: (t) => t.id === 'eu' })
eq(hiddenInTheDark(tok('x', { kind: 'npc', x: 0.9, y: 0.9 }), foggy), true, 'névoa esconde')
eq(hiddenInTheDark(tok('eu', { kind: 'pc', x: 0.9, y: 0.9 }), foggy), false, 'a própria peça não some')
eq(targetListReason(scene(), false, foggy), 'Há peças escondidas pela névoa.', 'motivo: névoa')
