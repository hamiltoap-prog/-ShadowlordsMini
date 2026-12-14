import { combatEntriesInScene, dropOutOfScene } from './combatScene'
import type { SceneToken } from '../types'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}
const tok = (id: string, extra: Partial<SceneToken> = {}): SceneToken => ({
  id, label: id, kind: 'monster', x: 0.5, y: 0.5, size: 0.05, ...extra,
})

const tokens = [
  tok('a', { refType: 'character', refId: 'aria' }),
  tok('b', { refType: 'npc', refId: 'orc', hidden: true }), // oculta: conta
  tok('c', { refType: 'npc', refId: 'lobo', onBoard: false }), // bandeja: não conta
  tok('d'), // peça solta, sem ficha
  tok('e', { refType: 'npc', refId: 'orc' }), // duas peças da mesma ficha
]
eq([...combatEntriesInScene(tokens)].sort(), ['char:aria', 'npc:orc'], 'só quem tem peça no mapa (oculta ou não)')
eq([...combatEntriesInScene([])], [], 'cena vazia')

const inScene = new Set(['char:aria', 'npc:orc'])
eq(dropOutOfScene(['char:aria', 'npc:lobo', 'npc:orc'], 2, inScene), { order: ['char:aria', 'npc:orc'], turnIndex: 1 }, 'vez fica com o orc')
eq(dropOutOfScene(['char:aria', 'npc:lobo', 'npc:orc'], 1, inScene), { order: ['char:aria', 'npc:orc'], turnIndex: 1 }, 'lobo saiu na vez dele: passa ao orc')
eq(dropOutOfScene(['npc:orc', 'npc:lobo'], 1, inScene), { order: ['npc:orc'], turnIndex: 0 }, 'dá a volta na ordem')
eq(dropOutOfScene(['npc:lobo'], 0, inScene), { order: [], turnIndex: 0 }, 'ninguém ficou')

console.log('combatScene ok')
