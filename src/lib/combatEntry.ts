/** `char:<id>` / `npc:<id>` (como a ordem de combate guarda) → o par da peça. */
export function entryRef(entry: string): { refType: 'character' | 'npc'; refId: string } {
  const [kind, refId] = entry.split(':')
  return { refType: kind === 'char' ? 'character' : 'npc', refId }
}
