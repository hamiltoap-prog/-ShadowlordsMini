import type { ChatMessage } from '../types'

/**
 * Como alguém aparece para a mesa (chat, marcações no mapa): o Mestre é sempre
 * "Mestre", nunca o nome da conta ou de um NPC; o jogador, pelo personagem.
 */
export function displayNameInRoom(isGM: boolean, characterName?: string, typedName?: string | null): string {
  if (isGM) return 'Mestre'
  return (characterName || typedName || 'Jogador').trim().slice(0, 60) || 'Jogador'
}

/** Mensagens novas: de outras pessoas e mais recentes que a última lida. */
export function unreadCount(msgs: readonly ChatMessage[], myUid: string | null | undefined, lastRead: number): number {
  return msgs.filter((m) => m.uid !== myUid && m.em > lastRead).length
}

const readKey = (tableId: string) => `shadowlords:chatLido:${tableId}`

export function getChatLastRead(tableId: string): number {
  try {
    return Number(localStorage.getItem(readKey(tableId))) || 0
  } catch {
    return 0
  }
}

export function setChatLastRead(tableId: string, at: number) {
  try {
    localStorage.setItem(readKey(tableId), String(at))
  } catch {
    // localStorage indisponível (modo privado) — o contador só volta a zero ao abrir
  }
}
