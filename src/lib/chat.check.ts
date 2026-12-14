import { displayNameInRoom, unreadCount } from './chat'
import type { ChatMessage } from '../types'

function eq<T>(a: T, b: T, msg: string) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
}

eq(displayNameInRoom(true, 'Gorlak', 'Ana'), 'Mestre', 'Mestre é sempre Mestre')
eq(displayNameInRoom(false, 'Aria', 'Ana'), 'Aria', 'jogador aparece pelo personagem')
eq(displayNameInRoom(false, undefined, 'Ana'), 'Ana', 'sem personagem, o apelido')
eq(displayNameInRoom(false, undefined, null), 'Jogador', 'sem nada, "Jogador"')

const m = (uid: string, em: number): ChatMessage => ({ id: `${uid}${em}`, uid, nome: uid, texto: 'oi', em })
const msgs = [m('eu', 10), m('ele', 5), m('ele', 20), m('ela', 30)]
eq(unreadCount(msgs, 'eu', 10), 2, 'conta só as dos outros depois da última lida')
eq(unreadCount(msgs, 'eu', 30), 0, 'tudo lido')
eq(unreadCount(msgs, 'eu', 0), 3, 'nunca abriu: todas dos outros')
