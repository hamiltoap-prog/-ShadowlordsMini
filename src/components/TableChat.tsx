import { useEffect, useRef, useState } from 'react'
import { getChatLastRead, setChatLastRead, unreadCount } from '../lib/chat'
import { deleteChatMessage, listenChat, sendChatMessage } from '../lib/store'
import { CHAT_MAX_CHARS } from '../types'
import type { ChatMessage } from '../types'
import { Icon } from './Icon'

/**
 * Chat da mesa, escondido por padrão: um botão com o contador de mensagens
 * novas abre a gaveta. A conversa principal continua no Discord — isto é para
 * recados rápidos sem sair da tela.
 *
 * `place` posiciona o botão (classes de `fixed`); a gaveta abre acima dele.
 */
export function TableChat({
  tableId,
  uid,
  name,
  isGM,
  place = 'bottom-4 right-4',
}: {
  tableId: string
  uid: string | null | undefined
  /** Como esta pessoa aparece (ver `displayNameInRoom`). */
  name: string
  isGM: boolean
  place?: string
}) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [lastRead, setLastRead] = useState(() => getChatLastRead(tableId))
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => listenChat(tableId, setMsgs), [tableId])

  const newest = msgs.length ? msgs[msgs.length - 1].em : 0
  // Com a gaveta aberta, tudo o que chega já está lido.
  useEffect(() => {
    if (!open || newest <= lastRead) return
    setChatLastRead(tableId, newest)
    setLastRead(newest)
  }, [open, newest, lastRead, tableId])

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [open, msgs.length])

  const unread = open ? 0 : unreadCount(msgs, uid, lastRead)

  async function send() {
    if (!uid || !draft.trim()) return
    setError('')
    const texto = draft
    setDraft('')
    try {
      await sendChatMessage(tableId, { uid, nome: name, texto })
    } catch (err) {
      setDraft(texto)
      setError(err instanceof Error ? err.message : 'Não foi possível enviar.')
    }
  }

  return (
    <div className={`fixed z-40 flex flex-col items-end gap-2 ${place}`} data-chat="">
      {open && (
        <div
          data-chat-drawer=""
          className="flex h-[min(28rem,65vh)] w-80 max-w-[calc(100vw-1.5rem)] flex-col border border-purple-800/60 bg-[var(--surface-card)] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-purple-900/50 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--gold)]">Chat da mesa</span>
            <button onClick={() => setOpen(false)} className="text-purple-300 hover:text-purple-100" title="Fechar o chat">
              <Icon name="close" />
            </button>
          </div>
          <div ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-2 text-sm">
            {msgs.length === 0 && <p className="text-purple-300/50">Nenhuma mensagem ainda.</p>}
            {msgs.map((m) => {
              const mine = m.uid === uid
              return (
                <div key={m.id} data-chat-msg={m.texto} className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <span
                    className={`text-[10px] ${m.nome === 'Mestre' ? 'text-[color:var(--gold-bright)]' : 'text-purple-300/60'}`}
                  >
                    {m.nome} · {new Date(m.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div className="flex max-w-full items-start gap-1">
                    {(mine || isGM) && (
                      <button
                        title="Apagar mensagem"
                        data-chat-delete=""
                        onClick={() => void deleteChatMessage(tableId, m.id)}
                        className="mt-1 text-purple-400/40 opacity-60 hover:text-red-300 group-hover:opacity-100"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <p
                      className={`whitespace-pre-wrap break-words px-2 py-1 ${
                        mine ? 'bg-purple-900/50 text-purple-50' : 'bg-black/30 text-purple-100'
                      }`}
                    >
                      {m.texto}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
          <form
            className="flex items-end gap-1 border-t border-purple-900/50 p-2"
            onSubmit={(e) => {
              e.preventDefault()
              void send()
            }}
          >
            <textarea
              data-chat-input=""
              value={draft}
              maxLength={CHAT_MAX_CHARS}
              rows={2}
              placeholder="Mensagem para a mesa…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              className="min-w-0 flex-1 resize-none border border-purple-900/50 bg-[var(--surface-well)] px-2 py-1 text-sm text-purple-50 outline-none focus:border-purple-500"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              title="Enviar (Enter)"
              className="flex h-9 w-9 items-center justify-center border border-[color:var(--gold)] text-[color:var(--gold-bright)] disabled:opacity-35"
            >
              <Icon name="send" />
            </button>
          </form>
          {(error || draft.length > CHAT_MAX_CHARS - 50) && (
            <p className="px-2 pb-1 text-[10px] text-purple-300/60">
              {error || `${draft.length}/${CHAT_MAX_CHARS}`}
            </p>
          )}
        </div>
      )}
      <button
        data-chat-toggle=""
        onClick={() => setOpen((o) => !o)}
        title={open ? 'Fechar o chat' : 'Abrir o chat da mesa'}
        className="relative flex h-11 w-11 items-center justify-center rounded-full border border-purple-700/60 bg-[var(--surface-card)] text-purple-100 shadow-lg hover:border-purple-400"
      >
        <Icon name="chat" className="h-5 w-5" />
        {unread > 0 && (
          <span
            data-chat-unread={unread}
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
    </div>
  )
}
