import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { firebaseConfigured } from '../../firebase'
import { useAuthUid } from '../../hooks/useAuth'
import { ligarSomDaMesa } from '../../lib/ligarSom'
import {
  abrirConversaASos,
  atualizarMinhaVoz,
  cancelarPedidoDeConversa,
  entrarNaVoz,
  fecharConversaASos,
  listenConversasASos,
  listenEstadoDoMestreNaVoz,
  listenMeuPedidoDeConversa,
  listenMeusSinais,
  listenMinhaConversaASos,
  listenMinhaFicha,
  listenPedidosDeConversa,
  listenTable,
  listenVoz,
  pedirConversaASos,
  sairDaVoz,
  silenciarNaVoz,
  definirAmbienteDeVoz,
  type PedidoDeConversa,
} from '../../lib/store'
import { getNickname as getStoredName } from '../../lib/localMemory'
import { EFEITOS_DESLIGADOS, combinarComAmbiente, normalizarEfeitos, type AmbienteDeVoz, type EfeitosDeVoz } from '../../lib/efeitosDeVoz'
import {
  BATIDA_MS,
  MAXIMO_NA_SALA,
  SUMIU_MS,
  TRATAMENTO_PADRAO,
  nomeNaSala,
  ordenarParticipantes,
  privadoComQuem,
  silenciadoPeloMestre,
  vivos,
  type ConversaASos,
  type ParticipanteDeVoz,
  type TratamentoDoMicrofone,
} from '../../lib/voz'
import { MotorDeVoz, listarMicrofones, type EstadoDaConexao } from '../../lib/vozMotor'
import type { GameTable } from '../../types'

/**
 * A call de voz da mesa, ligada ACIMA das rotas.
 *
 * A pessoa entra pela tela de jogo, mas a call não pode cair quando ela abre a
 * própria ficha: as duas telas são rotas diferentes, e se a call morasse na
 * tela de jogo ela fecharia junto. Aqui ela vive enquanto a pessoa estiver em
 * qualquer tela da mesa (`/t/{código}…`) e termina ao sair da mesa.
 */

export interface Voz {
  /** A mesa da tela atual, se a pessoa está numa. */
  tableId: string | null
  /** Quem está na sala agora (vivos), mestre primeiro. */
  participantes: ParticipanteDeVoz[]
  naSala: boolean
  entrando: boolean
  eu: string | null
  ehMestre: boolean
  mudo: boolean
  /** uids de quem está falando agora. */
  falando: Set<string>
  /** ids das fichas de quem está falando — para a peça no mapa pulsar. */
  personagensFalando: Set<string>
  estadoDe: (uid: string) => EstadoDaConexao | null
  volumeDe: (uid: string) => number
  mudarVolume: (uid: string, v: number) => void
  tratamento: TratamentoDoMicrofone
  mudarTratamento: (t: TratamentoDoMicrofone) => Promise<void>
  /** Chame DE DENTRO do clique. */
  entrar: () => void
  sair: () => void
  alternarMudo: () => void
  erro: string
  salaCheia: boolean

  /* Microfone */
  microfones: { id: string; nome: string }[]
  /** O escolhido; vazio = o padrão do sistema. */
  microfone: string
  mudarMicrofone: (id: string) => Promise<void>

  /* Controles do mestre */
  /** Quem o mestre silenciou (todos veem). */
  silenciados: string[]
  silenciadoPeloMestre: boolean
  silenciar: (uid: string, sim: boolean) => void
  /** Conversa a sós: com quem EU estou falando a sós agora (só eu e o outro sabemos). */
  privadoCom: string | null
  abrirConversa: (uid: string) => void
  fecharConversa: () => void
  /** Mestre: os pedidos de conversa a sós. Jogador: o próprio pedido. */
  pedidos: PedidoDeConversa[]
  meuPedido: PedidoDeConversa | null
  pedirConversa: () => void
  cancelarPedido: () => void
  recusarPedido: (uid: string) => void

  /* Efeitos de voz (só o mestre) */
  efeitos: EfeitosDeVoz
  mudarEfeitos: (e: EfeitosDeVoz) => void
  /** Ambiente da cena, escolhido pelo mestre: vale para a voz de todos. */
  ambiente: AmbienteDeVoz | null
  definirAmbiente: (a: AmbienteDeVoz | null) => void
}

const VozContext = createContext<Voz | null>(null)

export function useVoz(): Voz {
  const v = useContext(VozContext)
  if (!v) throw new Error('useVoz fora do VozProvider')
  return v
}

const CHAVE_TRATAMENTO = 'shadowlords:voz-tratamento'

function lerTratamento(): TratamentoDoMicrofone {
  try {
    const bruto = window.localStorage.getItem(CHAVE_TRATAMENTO)
    return bruto ? { ...TRATAMENTO_PADRAO, ...(JSON.parse(bruto) as Partial<TratamentoDoMicrofone>) } : TRATAMENTO_PADRAO
  } catch {
    return TRATAMENTO_PADRAO
  }
}

function gravarTratamento(t: TratamentoDoMicrofone) {
  try {
    window.localStorage.setItem(CHAVE_TRATAMENTO, JSON.stringify(t))
  } catch {
    // aba anônima: vale só agora
  }
}

const CHAVE_EFEITOS = 'shadowlords:voz-efeitos'

function lerEfeitos(): EfeitosDeVoz {
  try {
    const bruto = window.localStorage.getItem(CHAVE_EFEITOS)
    return bruto ? normalizarEfeitos(JSON.parse(bruto) as Partial<EfeitosDeVoz>) : EFEITOS_DESLIGADOS
  } catch {
    return EFEITOS_DESLIGADOS
  }
}

const CHAVE_MICROFONE = 'shadowlords:voz-microfone'

function lerMicrofone(): string {
  try {
    return window.localStorage.getItem(CHAVE_MICROFONE) ?? ''
  } catch {
    return ''
  }
}

function gravarMicrofone(id: string) {
  try {
    if (id) window.localStorage.setItem(CHAVE_MICROFONE, id)
    else window.localStorage.removeItem(CHAVE_MICROFONE)
  } catch {
    // aba anônima: vale só agora
  }
}

/** A mensagem que a pessoa entende quando o microfone não liga. */
function mensagemDoMicrofone(e: unknown): string {
  const nome = (e as { name?: string })?.name
  if (nome === 'NotAllowedError' || nome === 'SecurityError')
    return 'O navegador não deixou usar o microfone. Libere o microfone para este site (ícone do cadeado na barra de endereço) e tente de novo.'
  if (nome === 'NotFoundError') return 'Nenhum microfone encontrado neste aparelho.'
  if (nome === 'NotReadableError') return 'O microfone está ocupado por outro programa. Feche-o e tente de novo.'
  // Erro do banco, não do microfone: a sala não aceitou a entrada.
  if ((e as { code?: string })?.code) return 'Não foi possível entrar na sala agora. Confira a internet e tente de novo.'
  return 'Não foi possível ligar o microfone.'
}

export function VozProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const tableId = pathname.match(/^\/t\/([^/]+)/)?.[1]?.toUpperCase() ?? null
  const uid = useAuthUid()

  const [table, setTable] = useState<GameTable | null>(null)
  const [lista, setLista] = useState<ParticipanteDeVoz[]>([])
  const [agora, setAgora] = useState(() => Date.now())
  const vistoLocal = useRef(new Map<string, number>())
  const anterior = useRef(new Map<string, string>())

  const [naSala, setNaSala] = useState(false)
  const [entrando, setEntrando] = useState(false)
  const [mudo, setMudo] = useState(false)
  const [erro, setErro] = useState('')
  const [tratamento, setTratamento] = useState<TratamentoDoMicrofone>(lerTratamento)
  const [, setVersao] = useState(0)
  const motor = useRef<MotorDeVoz | null>(null)
  const minhaPresenca = useRef<ParticipanteDeVoz | null>(null)
  const meuNome = useRef<{ nome: string; characterId?: string } | null>(null)
  const [microfone, setMicrofone] = useState(lerMicrofone)
  const [microfones, setMicrofones] = useState<{ id: string; nome: string }[]>([])
  const [silenciados, setSilenciados] = useState<string[]>([])
  const [conversas, setConversas] = useState<ConversaASos[]>([])
  const [pedidos, setPedidos] = useState<PedidoDeConversa[]>([])
  const [meuPedido, setMeuPedido] = useState<PedidoDeConversa | null>(null)
  const [efeitos, setEfeitos] = useState<EfeitosDeVoz>(lerEfeitos)
  const [ambiente, setAmbiente] = useState<AmbienteDeVoz | null>(null)

  const ehMestre = Boolean(uid && table && table.gmUid === uid)

  useEffect(() => {
    if (!firebaseConfigured || !tableId) return
    return listenTable(tableId, setTable)
  }, [tableId])

  // Presença: todos veem quem está na sala, mesmo antes de entrar.
  useEffect(() => {
    if (!firebaseConfigured || !tableId || !uid) return
    vistoLocal.current = new Map()
    anterior.current = new Map()
    return listenVoz(tableId, (l) => {
      const t = Date.now()
      for (const p of l) {
        const assinatura = JSON.stringify(p)
        if (anterior.current.get(p.uid) !== assinatura) {
          anterior.current.set(p.uid, assinatura)
          vistoLocal.current.set(p.uid, t)
        }
      }
      setLista(l)
      setAgora(t)
    })
  }, [tableId, uid])

  // Relógio grosso: reavalia quem sumiu.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 5000)
    return () => window.clearInterval(t)
  }, [])

  const presentes = useMemo(() => {
    const v = vivos(lista, vistoLocal.current, agora)
    // Eu estou na sala pelo meu próprio estado, sem esperar o banco.
    if (naSala && minhaPresenca.current && !v.some((p) => p.uid === uid)) v.push(minhaPresenca.current)
    return ordenarParticipantes(v)
  }, [lista, agora, naSala, uid])

  // O nome com que eu entro: o do meu personagem (o mestre entra como
  // Mestre). Escutado AO VIVO, e não buscado uma vez: num aparelho novo a
  // ficha só passa a ser "minha" depois que a pessoa digita o nome na mesa —
  // antes, a busca única voltava vazia e ela entrava como "Aventureiro sem nome".
  // Ficha renomeada também atualiza o nome na sala.
  const gmUid = table?.gmUid
  useEffect(() => {
    if (!tableId || !uid || !gmUid) return
    if (gmUid === uid) {
      meuNome.current = { nome: nomeNaSala(true) }
      return
    }
    return listenMinhaFicha(tableId, uid, (c) => {
      const novo = { nome: nomeNaSala(false, c?.name, getStoredName(tableId) ?? undefined), characterId: c?.id }
      meuNome.current = novo
      const p = minhaPresenca.current
      if (p && (p.nome !== novo.nome || p.characterId !== novo.characterId)) {
        minhaPresenca.current = { ...p, ...novo }
        void entrarNaVoz(tableId, { ...minhaPresenca.current, vistoEm: Date.now() }).catch(() => undefined)
      }
    })
  }, [tableId, uid, gmUid])

  const sair = useCallback(() => {
    const m = motor.current
    motor.current = null
    m?.desligar()
    if (tableId && uid && minhaPresenca.current) void sairDaVoz(tableId, uid).catch(() => undefined)
    minhaPresenca.current = null
    setNaSala(false)
    setMudo(false)
  }, [tableId, uid])

  const entrar = useCallback(() => {
    if (!tableId || !uid || motor.current) return
    setErro('')
    // No mesmo clique: o som da mesa liga junto, e o áudio da call nasce aqui.
    ligarSomDaMesa()
    const m = new MotorDeVoz(tableId, uid, () => setVersao((v) => v + 1))
    motor.current = m
    // Só no desenvolvimento: os testes de navegador medem o áudio por aqui.
    if (import.meta.env.DEV) (window as unknown as { __vozMotor?: MotorDeVoz }).__vozMotor = m
    setEntrando(true)
    m.ligar(tratamento, microfone || undefined)
      .then(async () => {
        void listarMicrofones().then(setMicrofones)
        const quem = meuNome.current ?? {
          nome: nomeNaSala(Boolean(table && table.gmUid === uid), undefined, getStoredName(tableId) ?? undefined),
        }
        const agoraMs = Date.now()
        const p: ParticipanteDeVoz = {
          uid,
          nome: quem.nome,
          characterId: quem.characterId,
          ehMestre: Boolean(table && table.gmUid === uid),
          mudo: false,
          sessao: m.sessao,
          vistoEm: agoraMs,
          entrouEm: agoraMs,
        }
        minhaPresenca.current = p
        await entrarNaVoz(tableId, p)
        setNaSala(true)
      })
      .catch((e) => {
        setErro(mensagemDoMicrofone(e))
        motor.current = null
        m.desligar()
      })
      .finally(() => setEntrando(false))
  }, [tableId, uid, table, tratamento, microfone])

  // Batida de coração enquanto está na sala. Regrava a presença inteira (e
  // não só a hora): se ela foi apagada — por outra aba minha, pela faxina do
  // mestre —, volta sozinha.
  useEffect(() => {
    if (!naSala || !tableId || !uid) return
    const t = window.setInterval(() => {
      const p = minhaPresenca.current
      if (p) void entrarNaVoz(tableId, { ...p, vistoEm: Date.now() }).catch(() => undefined)
    }, BATIDA_MS)
    return () => window.clearInterval(t)
  }, [naSala, tableId, uid])

  // Presença minha que sobrou de uma página anterior (recarregou, a aba
  // fechou sem avisar): esta página não está na sala, então tira — senão os
  // outros veem um "fantasma" por até um minuto e ficam tentando conectar.
  const faxinaFeita = useRef(false)
  useEffect(() => {
    if (faxinaFeita.current || !tableId || !uid || motor.current) return
    if (lista.some((p) => p.uid === uid)) {
      faxinaFeita.current = true
      void sairDaVoz(tableId, uid).catch(() => undefined)
    }
  }, [lista, tableId, uid])

  // Sinais de conexão endereçados a mim.
  useEffect(() => {
    if (!naSala || !tableId || !uid) return
    return listenMeusSinais(tableId, uid, (sinais) => {
      for (const s of sinais) void motor.current?.receber(s)
    })
  }, [naSala, tableId, uid])

  // Conexões acompanham quem está na sala.
  useEffect(() => {
    if (naSala) motor.current?.sincronizar(presentes)
  }, [naSala, presentes])

  // O mestre faz a faxina de quem ficou preso na sala (aba fechada sem avisar).
  useEffect(() => {
    if (!ehMestre || !tableId) return
    for (const p of lista) {
      const visto = vistoLocal.current.get(p.uid) ?? 0
      if (p.uid !== uid && agora - visto > SUMIU_MS * 2) void sairDaVoz(tableId, p.uid).catch(() => undefined)
    }
  }, [ehMestre, tableId, lista, agora, uid])

  // Saiu da mesa (voltou para o início): sai da call.
  useEffect(() => {
    if (!tableId && motor.current) sair()
  }, [tableId, sair])

  // Fechar a aba: tenta avisar que saiu (os outros também percebem pela batida).
  useEffect(() => {
    const aoFechar = () => {
      if (tableId && uid && motor.current) void sairDaVoz(tableId, uid)
    }
    window.addEventListener('pagehide', aoFechar)
    return () => window.removeEventListener('pagehide', aoFechar)
  }, [tableId, uid])

  const alternarMudo = useCallback(() => {
    const m = motor.current
    if (!m || !tableId || !uid || (uid && silenciadoPeloMestre(uid, silenciados))) return
    const novo = !mudo
    m.mutar(novo)
    setMudo(novo)
    if (minhaPresenca.current) minhaPresenca.current = { ...minhaPresenca.current, mudo: novo }
    void atualizarMinhaVoz(tableId, uid, { mudo: novo, vistoEm: Date.now() }).catch(() => undefined)
  }, [mudo, tableId, uid, silenciados])

  const mudarTratamento = useCallback(
    async (t: TratamentoDoMicrofone) => {
      setTratamento(t)
      gravarTratamento(t)
      await motor.current?.mudarTratamento(t)
    },
    [],
  )

  const mudarMicrofone = useCallback(
    async (id: string) => {
      setMicrofone(id)
      gravarMicrofone(id)
      // Pede o microfone escolhido e troca nas conexões, sem derrubar ninguém.
      await motor.current?.mudarTratamento(tratamento, id || undefined)
    },
    [tratamento],
  )

  // A lista de microfones acompanha o que se pluga e despluga.
  useEffect(() => {
    if (!naSala) return
    const atualizar = () => void listarMicrofones().then(setMicrofones)
    navigator.mediaDevices?.addEventListener?.('devicechange', atualizar)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', atualizar)
  }, [naSala])

  /* --- Controles do mestre ------------------------------------------------- */

  // Quem o mestre silenciou: todos leem.
  useEffect(() => {
    if (!firebaseConfigured || !tableId || !uid) return
    return listenEstadoDoMestreNaVoz(tableId, (e) => {
      setSilenciados(e.silenciados ?? [])
      setAmbiente(e.ambiente ?? null)
    })
  }, [tableId, uid])

  // Conversa a sós e pedidos: o mestre lê todos; o jogador, só os seus.
  useEffect(() => {
    if (!firebaseConfigured || !tableId || !uid || !gmUid) return
    if (gmUid === uid) {
      const a = listenConversasASos(tableId, setConversas)
      const b = listenPedidosDeConversa(tableId, setPedidos)
      return () => {
        a()
        b()
      }
    }
    setPedidos([])
    const a = listenMinhaConversaASos(tableId, uid, setConversas)
    const b = listenMeuPedidoDeConversa(tableId, uid, setMeuPedido)
    return () => {
      a()
      b()
    }
  }, [tableId, uid, gmUid])

  // A pessoa da conversa a sós saiu da sala: a conversa acaba sozinha (senão o
  // mestre ficaria falando para ninguém).
  useEffect(() => {
    // Só com o mestre na sala e a lista já carregada, e com folga para a
    // presença chegar: senão uma página recém-aberta fecharia a conversa.
    if (!ehMestre || !tableId || !naSala) return
    const presentesUids = new Set(presentes.map((p) => p.uid))
    for (const c of conversas) {
      if (!presentesUids.has(c.uid) && Date.now() - c.desde > 15_000) void fecharConversaASos(tableId, c.uid)
    }
  }, [ehMestre, tableId, naSala, conversas, presentes])

  // A voz que cada um envia: os efeitos próprios (só o mestre tem) por cima
  // do ambiente da cena, que vale para todos.
  useEffect(() => {
    if (!naSala) return
    void motor.current?.definirEfeitos(combinarComAmbiente(ehMestre ? efeitos : EFEITOS_DESLIGADOS, ambiente))
  }, [naSala, ehMestre, efeitos, ambiente])

  const definirAmbiente = useCallback(
    (a: AmbienteDeVoz | null) => {
      if (ehMestre && tableId) void definirAmbienteDeVoz(tableId, a)
    },
    [ehMestre, tableId],
  )

  const mudarEfeitos = useCallback((e: EfeitosDeVoz) => {
    const n = normalizarEfeitos(e)
    setEfeitos(n)
    try {
      window.localStorage.setItem(CHAVE_EFEITOS, JSON.stringify(n))
    } catch {
      // aba anônima: vale só agora
    }
  }, [])

  const eSilenciado = Boolean(uid && silenciadoPeloMestre(uid, silenciados))
  const privadoCom = uid ? privadoComQuem(uid, ehMestre, gmUid, conversas) : null

  // O motor obedece: para quem a minha voz vai, e de quem eu não toco a voz.
  useEffect(() => {
    void motor.current?.definirPrivado(privadoCom)
  }, [privadoCom, naSala])
  useEffect(() => {
    motor.current?.definirSilenciados(silenciados)
  }, [silenciados, naSala])

  // Silenciado pelo mestre: o meu microfone cala de verdade, e eu não destravo.
  useEffect(() => {
    const m = motor.current
    if (!m || !naSala || !tableId || !uid) return
    if (eSilenciado) {
      m.mutar(true)
    } else {
      m.mutar(mudo)
    }
  }, [eSilenciado, naSala, mudo, tableId, uid])

  const silenciar = useCallback(
    (alvo: string, sim: boolean) => {
      if (!ehMestre || !tableId) return
      void silenciarNaVoz(tableId, alvo, sim)
    },
    [ehMestre, tableId],
  )

  const abrirConversa = useCallback(
    (alvo: string) => {
      if (!ehMestre || !tableId) return
      void abrirConversaASos(tableId, alvo, conversas)
    },
    [ehMestre, tableId, conversas],
  )

  const fecharConversa = useCallback(() => {
    if (!tableId) return
    if (ehMestre) for (const c of conversas) void fecharConversaASos(tableId, c.uid)
  }, [ehMestre, tableId, conversas])

  const pedirConversa = useCallback(() => {
    if (!tableId || !uid || ehMestre) return
    void pedirConversaASos(tableId, { uid, nome: minhaPresenca.current?.nome ?? meuNome.current?.nome ?? 'Jogador', em: Date.now() })
  }, [tableId, uid, ehMestre])

  const cancelarPedido = useCallback(() => {
    if (tableId && uid) void cancelarPedidoDeConversa(tableId, uid)
  }, [tableId, uid])

  const recusarPedido = useCallback(
    (alvo: string) => {
      if (ehMestre && tableId) void cancelarPedidoDeConversa(tableId, alvo)
    },
    [ehMestre, tableId],
  )

  const falando = motor.current?.quemFala() ?? new Set<string>()
  for (const u of silenciados) falando.delete(u)
  const personagensFalando = new Set<string>()
  for (const p of presentes) if (p.characterId && falando.has(p.uid)) personagensFalando.add(p.characterId)

  const valor: Voz = {
    tableId,
    participantes: presentes,
    naSala,
    entrando,
    eu: uid,
    ehMestre,
    mudo,
    falando,
    personagensFalando,
    estadoDe: (u) => motor.current?.estadoDe(u) ?? null,
    volumeDe: (u) => motor.current?.volumeDe(u) ?? 1,
    mudarVolume: (u, v) => motor.current?.mudarVolume(u, v),
    tratamento,
    mudarTratamento,
    entrar,
    sair,
    alternarMudo,
    erro,
    salaCheia: !naSala && presentes.length >= MAXIMO_NA_SALA,
    microfones,
    microfone,
    mudarMicrofone,
    silenciados,
    silenciadoPeloMestre: eSilenciado,
    silenciar,
    privadoCom,
    abrirConversa,
    fecharConversa,
    pedidos,
    meuPedido,
    pedirConversa,
    cancelarPedido,
    recusarPedido,
    efeitos,
    mudarEfeitos,
    ambiente,
    definirAmbiente,
  }

  return <VozContext.Provider value={valor}>{children}</VozContext.Provider>
}
