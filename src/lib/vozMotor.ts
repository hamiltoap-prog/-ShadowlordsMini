import { apagarSinal, enviarSinal, type SinalDeVoz } from './store'
import { CadeiaDeEfeitos } from './cadeiaDeEfeitos'
import { EFEITOS_DESLIGADOS, temEfeito, type EfeitosDeVoz } from './efeitosDeVoz'
import {
  atualizarFala,
  comQuemConectar,
  destinosDaMinhaVoz,
  euChamo,
  nivelRms,
  restricoesDoMicrofone,
  type EstadoDeFala,
  type ParticipanteDeVoz,
  type TratamentoDoMicrofone,
} from './voz'

/**
 * O motor da call: o microfone, uma conexão WebRTC por pessoa, a reprodução
 * de cada voz e a medição de volume que acende o "está falando".
 *
 * Não sabe nada de React. Quem o usa (o `VozProvider`) passa a lista de quem
 * está na sala e os sinais que chegam; o motor avisa por `aoMudar` quando algo
 * que a tela mostra mudou.
 *
 * Decisões que valem explicar:
 *  - EM CADA PAR, UM SÓ CHAMA (`euChamo`): o de uid menor faz a oferta. O
 *    outro só responde. Sem isso os dois chamariam juntos e se atropelariam.
 *  - SEM "TRICKLE": a oferta só é enviada depois de juntar os caminhos de
 *    rede (ou de ~2,5 s). Um sinal por lado em vez de dezenas de documentos.
 *  - SÓ STUN, SEM RETRANSMISSÃO: por enquanto não há servidor de
 *    retransmissão (TURN). Numa rede muito fechada a conexão pode falhar; a
 *    tela mostra quem não conectou.
 *  - A FALA É MEDIDA AQUI, NÃO ENVIADA: cada navegador mede o volume do que
 *    recebe. Nada é gravado no banco a cada palavra.
 */

const ICE: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
}

/** Quanto esperar os caminhos de rede antes de mandar a oferta/resposta. */
const ESPERA_ICE_MS = 2500
/** Oferta sem resposta por este tempo é refeita (o outro pode ter perdido). */
const OFERTA_EXPIRA_MS = 15_000

export type EstadoDaConexao = 'conectando' | 'conectado' | 'falhou'

/**
 * Pede o microfone. Com um microfone escolhido que não está mais ligado
 * (desconectado, outro computador), cai para o padrão do sistema em vez de
 * deixar a pessoa sem voz.
 */
async function pedirMicrofone(t: TratamentoDoMicrofone, dispositivo?: string): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: restricoesDoMicrofone(t, dispositivo), video: false })
  } catch (e) {
    const nome = (e as { name?: string })?.name
    if (dispositivo && (nome === 'OverconstrainedError' || nome === 'NotFoundError' || nome === 'NotReadableError')) {
      return navigator.mediaDevices.getUserMedia({ audio: restricoesDoMicrofone(t), video: false })
    }
    throw e
  }
}

/** Os microfones do aparelho. Os nomes só aparecem depois que o site recebe permissão. */
export async function listarMicrofones(): Promise<{ id: string; nome: string }[]> {
  const todos = await navigator.mediaDevices.enumerateDevices().catch(() => [] as MediaDeviceInfo[])
  return todos
    .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d, i) => ({ id: d.deviceId, nome: d.label || `Microfone ${i + 1}` }))
}

interface Par {
  uid: string
  /** A sessão do outro com que esta conexão foi feita. */
  sessao: string
  pc: RTCPeerConnection
  audio: HTMLAudioElement
  analisador?: AnalyserNode
  receptor?: RTCRtpReceiver
  remetente?: RTCRtpSender
  estado: EstadoDaConexao
  ofertaEm?: number
  tentativas: number
}

function esperarCandidatos(pc: RTCPeerConnection, ms = ESPERA_ICE_MS): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const t = window.setTimeout(resolve, ms)
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(t)
        resolve()
      }
    })
  })
}

export class MotorDeVoz {
  readonly sessao = Math.random().toString(36).slice(2) + Date.now().toString(36)
  private ctx: AudioContext | null = null
  private microfone: MediaStream | null = null
  private analisadorLocal: AnalyserNode | null = null
  private fonteLocal: MediaStreamAudioSourceNode | null = null
  private pares = new Map<string, Par>()
  private fala = new Map<string, EstadoDeFala>()
  private volumes = new Map<string, number>()
  private caixa: HTMLDivElement
  private relogio: number | null = null
  private privadoCom: string | null = null
  private mudo = false
  private ligado = false

  private readonly tableId: string
  private readonly uid: string
  private readonly aoMudar: () => void

  constructor(tableId: string, uid: string, aoMudar: () => void) {
    this.tableId = tableId
    this.uid = uid
    this.aoMudar = aoMudar
    this.caixa = document.createElement('div')
    this.caixa.style.display = 'none'
    this.caixa.dataset.vozAudios = ''
    document.body.appendChild(this.caixa)
  }

  /**
   * Liga o microfone. O `AudioContext` nasce aqui, de forma SÍNCRONA, porque
   * este método é chamado de dentro do clique em "Entrar na call" — é o gesto
   * que o navegador exige para tocar áudio.
   */
  async ligar(tratamento: TratamentoDoMicrofone, dispositivo?: string) {
    this.ctx = new AudioContext()
    void this.ctx.resume().catch(() => undefined)
    this.microfone = await pedirMicrofone(tratamento, dispositivo)
    this.ligarAnalisadorLocal()
    this.ligado = true
    this.relogio = window.setInterval(() => this.medir(), 100)
  }

  private ligarAnalisadorLocal() {
    if (!this.ctx || !this.microfone) return
    this.fonteLocal?.disconnect()
    this.fonteLocal = this.ctx.createMediaStreamSource(this.microfone)
    this.analisadorLocal = this.ctx.createAnalyser()
    this.analisadorLocal.fftSize = 512
    this.fonteLocal.connect(this.analisadorLocal)
  }

  /* --- Efeitos de voz (mestre) ------------------------------------------- */

  private cadeia: CadeiaDeEfeitos | null = null
  /** Para onde o pedal manda a voz: vira a trilha que vai para a mesa. */
  private destinoDoPedal: MediaStreamAudioDestinationNode | null = null
  private efeitos: EfeitosDeVoz = EFEITOS_DESLIGADOS

  /**
   * Liga, ajusta ou desliga os efeitos. Sem efeito nenhum, a voz sai crua,
   * direto do microfone — o pedal só entra no caminho quando há o que fazer.
   */
  async definirEfeitos(e: EfeitosDeVoz) {
    this.efeitos = e
    if (temEfeito(e) && !this.cadeia && this.ctx && this.microfone) {
      this.cadeia = new CadeiaDeEfeitos(this.ctx, this.ctx.createMediaStreamSource(this.microfone))
      this.destinoDoPedal = this.ctx.createMediaStreamDestination()
      this.cadeia.saida.connect(this.destinoDoPedal)
    }
    this.cadeia?.ajustar(e)
    for (const par of this.pares.values()) await this.aplicarDestino(par)
  }

  /** O que vai para a mesa: a voz com efeito, ou a crua. */
  private get trilhaEnviada(): MediaStreamTrack | null {
    const doPedal = this.destinoDoPedal?.stream.getAudioTracks()[0]
    return doPedal && temEfeito(this.efeitos) ? doPedal : this.trilhaDoMicrofone
  }

  get trilhaDoMicrofone(): MediaStreamTrack | null {
    return this.microfone?.getAudioTracks()[0] ?? null
  }

  /** O microfone em uso agora. */
  get microfoneEmUso(): string | undefined {
    return this.trilhaDoMicrofone?.getSettings().deviceId
  }

  /** O que o navegador realmente aplicou no microfone (alguns ignoram pedidos). */
  get configuracaoAplicada(): MediaTrackSettings | null {
    return this.trilhaDoMicrofone?.getSettings() ?? null
  }

  mutar(mudo: boolean) {
    this.mudo = mudo
    const t = this.trilhaDoMicrofone
    if (t) t.enabled = !mudo
    this.aoMudar()
  }

  /**
   * Troca o tratamento do microfone. Primeiro tenta ajustar a trilha que já
   * está no ar; se o navegador não aceitar, pede o microfone de novo e troca
   * a trilha em todas as conexões, sem derrubar ninguém.
   */
  async mudarTratamento(t: TratamentoDoMicrofone, dispositivo?: string) {
    const atual = this.trilhaDoMicrofone
    const pedido = restricoesDoMicrofone(t, dispositivo)
    if (atual && !dispositivo) {
      try {
        await atual.applyConstraints(pedido)
        const s = atual.getSettings()
        const aplicou =
          (s.noiseSuppression === undefined || s.noiseSuppression === t.reducaoDeRuido) &&
          (s.echoCancellation === undefined || s.echoCancellation === t.cancelamentoDeEco) &&
          (s.autoGainControl === undefined || s.autoGainControl === t.ganhoAutomatico)
        if (aplicou) {
          this.aoMudar()
          return
        }
      } catch {
        // cai para pedir o microfone de novo
      }
    }
    const novo = await pedirMicrofone(t, dispositivo)
    const trilha = novo.getAudioTracks()[0]
    trilha.enabled = !this.mudo
    const antigo = this.microfone
    this.microfone = novo
    this.ligarAnalisadorLocal()
    if (this.cadeia && this.ctx) this.cadeia.trocarEntrada(this.ctx.createMediaStreamSource(novo))
    for (const par of this.pares.values()) await this.aplicarDestino(par)
    antigo?.getTracks().forEach((x) => x.stop())
    this.aoMudar()
  }

  /**
   * Quem o mestre silenciou: além de a própria pessoa calar o microfone, o meu
   * navegador para de tocar a voz dela — ninguém escapa do mute mexendo no
   * próprio navegador.
   */
  private silenciados = new Set<string>()
  definirSilenciados(uids: readonly string[]) {
    this.silenciados = new Set(uids)
    for (const par of this.pares.values()) par.audio.muted = this.silenciados.has(par.uid)
  }

  /** Volume de uma pessoa, só na minha tela (0..1). */
  mudarVolume(uid: string, v: number) {
    this.volumes.set(uid, v)
    const par = this.pares.get(uid)
    if (par) par.audio.volume = v
    this.aoMudar()
  }

  volumeDe(uid: string) {
    return this.volumes.get(uid) ?? 1
  }

  /** Conversa a sós: com quem (ou `null` para voltar à mesa). */
  async definirPrivado(com: string | null) {
    if (this.privadoCom === com) return
    this.privadoCom = com
    for (const par of this.pares.values()) await this.aplicarDestino(par)
  }

  /** Manda (ou deixa de mandar) a minha voz para esta pessoa, conforme a conversa a sós. */
  private async aplicarDestino(par: Par) {
    if (!par.remetente) return
    const destinos = destinosDaMinhaVoz(this.uid, [...this.pares.keys()], this.privadoCom)
    const trilha = destinos.has(par.uid) ? this.trilhaEnviada : null
    if (par.remetente.track !== trilha) await par.remetente.replaceTrack(trilha).catch(() => undefined)
  }

  /* --- Conexões ---------------------------------------------------------- */

  /** Acerta as conexões com quem está na sala agora. */
  sincronizar(presentes: readonly ParticipanteDeVoz[]) {
    if (!this.ligado) return
    const outros = comQuemConectar(this.uid, presentes)
    const vivos = new Set(outros.map((p) => p.uid))
    for (const [uid, par] of this.pares) if (!vivos.has(uid)) this.fechar(uid, par)
    for (const p of outros) {
      const par = this.pares.get(p.uid)
      // Sessão nova do outro (recarregou a página): a conexão antiga não serve.
      if (par && par.sessao !== p.sessao) this.fechar(p.uid, par)
      if (!euChamo(this.uid, p.uid)) continue
      const atual = this.pares.get(p.uid)
      // Refaz a chamada que falhou (logo) ou que ficou sem resposta (depois de
      // um tempo), com espera crescente a cada tentativa.
      const espera = (atual?.estado === 'falhou' ? 3000 : OFERTA_EXPIRA_MS) * Math.min(4, atual?.tentativas ?? 1)
      const refazer = atual && atual.estado !== 'conectado' && Date.now() - (atual.ofertaEm ?? 0) > espera
      if (!atual || refazer) void this.chamar(p, (atual?.tentativas ?? 0) + 1)
    }
  }

  private criarPar(uid: string, sessao: string, tentativas: number): Par {
    const antigo = this.pares.get(uid)
    if (antigo) this.fechar(uid, antigo)
    const pc = new RTCPeerConnection(ICE)
    const audio = document.createElement('audio')
    audio.autoplay = true
    audio.dataset.vozDe = uid
    audio.volume = this.volumeDe(uid)
    audio.muted = this.silenciados.has(uid)
    this.caixa.appendChild(audio)
    const par: Par = { uid, sessao, pc, audio, estado: 'conectando', tentativas }

    const trilha = this.trilhaDoMicrofone
    if (trilha && this.microfone) par.remetente = pc.addTrack(trilha, this.microfone)
    // A conexão entra na lista ANTES de decidir para quem a minha voz vai:
    // fora dela, este par seria tratado como "não é destino" e a voz não sairia.
    this.pares.set(uid, par)
    void this.aplicarDestino(par)

    pc.ontrack = (ev) => {
      par.receptor = ev.receiver
      const stream = ev.streams[0] ?? new MediaStream([ev.track])
      audio.srcObject = stream
      void audio.play().catch(() => undefined)
      if (this.ctx) {
        const fonte = this.ctx.createMediaStreamSource(stream)
        const a = this.ctx.createAnalyser()
        a.fftSize = 512
        fonte.connect(a)
        par.analisador = a
      }
    }
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState
      if (s === 'connected') par.estado = 'conectado'
      else if (s === 'failed' || s === 'closed') par.estado = 'falhou'
      this.aoMudar()
    }
    this.aoMudar()
    return par
  }

  private async chamar(p: ParticipanteDeVoz, tentativas: number) {
    const par = this.criarPar(p.uid, p.sessao, tentativas)
    par.ofertaEm = Date.now()
    try {
      await par.pc.setLocalDescription(await par.pc.createOffer())
      await esperarCandidatos(par.pc)
      if (this.pares.get(p.uid) !== par) return
      await enviarSinal(this.tableId, {
        de: this.uid,
        para: p.uid,
        sessaoDe: this.sessao,
        sessaoPara: p.sessao,
        tipo: 'oferta',
        sdp: par.pc.localDescription?.sdp ?? '',
        criadoEm: Date.now(),
      })
    } catch {
      par.estado = 'falhou'
      this.aoMudar()
    }
  }

  /** Um sinal chegou para mim. */
  async receber(s: SinalDeVoz) {
    // Sinal para uma entrada minha que já acabou: lixo.
    if (s.sessaoPara !== this.sessao || !this.ligado) {
      if (s.sessaoPara !== this.sessao) void apagarSinal(this.tableId, s.id)
      return
    }
    void apagarSinal(this.tableId, s.id)
    try {
      if (s.tipo === 'oferta') {
        const par = this.criarPar(s.de, s.sessaoDe, 1)
        await par.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp })
        await par.pc.setLocalDescription(await par.pc.createAnswer())
        await esperarCandidatos(par.pc)
        if (this.pares.get(s.de) !== par) return
        await enviarSinal(this.tableId, {
          de: this.uid,
          para: s.de,
          sessaoDe: this.sessao,
          sessaoPara: s.sessaoDe,
          tipo: 'resposta',
          sdp: par.pc.localDescription?.sdp ?? '',
          criadoEm: Date.now(),
        })
      } else {
        const par = this.pares.get(s.de)
        if (!par || par.sessao !== s.sessaoDe || par.pc.signalingState !== 'have-local-offer') return
        await par.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp })
      }
    } catch {
      const par = this.pares.get(s.de)
      if (par) par.estado = 'falhou'
      this.aoMudar()
    }
  }

  private fechar(uid: string, par: Par) {
    par.pc.onconnectionstatechange = null
    par.pc.ontrack = null
    par.pc.close()
    par.audio.srcObject = null
    par.audio.remove()
    this.pares.delete(uid)
    this.fala.delete(uid)
    this.aoMudar()
  }

  estadoDe(uid: string): EstadoDaConexao | null {
    return this.pares.get(uid)?.estado ?? null
  }

  /* --- Quem está falando --------------------------------------------------- */

  private buffer = new Float32Array(512)

  private nivel(a: AnalyserNode | null | undefined): number {
    if (!a) return 0
    if (this.buffer.length !== a.fftSize) this.buffer = new Float32Array(a.fftSize)
    a.getFloatTimeDomainData(this.buffer)
    return nivelRms(this.buffer)
  }

  /**
   * O nível da voz de quem está do outro lado. Vem do próprio WebRTC — o nível
   * de cada pacote recebido —, que não depende de o som estar tocando numa
   * caixa: ler o áudio remoto pelo Web Audio sai mudo em alguns navegadores
   * enquanto nada o reproduz. O analisador fica como plano B.
   */
  private nivelRecebido(par: Par): number {
    const fontes = par.receptor?.getSynchronizationSources?.() ?? []
    if (fontes.length > 0) {
      let max = 0
      for (const f of fontes) {
        // Fonte sem pacote recente (pessoa mutada ou caiu) conta como silêncio.
        // O relógio do `timestamp` varia entre navegadores (época ou
        // performance.now()); compara com o que for da mesma escala.
        const agora = f.timestamp > 1e12 ? Date.now() : performance.now()
        if (agora - f.timestamp < 500 && typeof f.audioLevel === 'number') max = Math.max(max, f.audioLevel)
      }
      return max
    }
    return this.nivel(par.analisador)
  }

  private medir() {
    const agora = Date.now()
    let mudou = false
    const medir = (uid: string, nivel: number) => {
      const antes = this.fala.get(uid) ?? { falando: false, ultimoSom: 0 }
      const depois = atualizarFala(antes, nivel, agora)
      if (depois.falando !== antes.falando) mudou = true
      this.fala.set(uid, depois)
    }
    medir(this.uid, this.mudo ? 0 : this.nivel(this.analisadorLocal))
    for (const par of this.pares.values()) medir(par.uid, this.silenciados.has(par.uid) ? 0 : this.nivelRecebido(par))
    if (mudou) this.aoMudar()
  }

  /** Nível atual da voz de alguém, como este navegador recebe (0..1). */
  nivelDe(uid: string): number {
    if (uid === this.uid) return this.nivel(this.analisadorLocal)
    const par = this.pares.get(uid)
    return par ? this.nivelRecebido(par) : 0
  }

  quemFala(): Set<string> {
    const s = new Set<string>()
    for (const [uid, f] of this.fala) if (f.falando) s.add(uid)
    return s
  }

  desligar() {
    this.ligado = false
    this.cadeia?.desligar()
    this.cadeia = null
    this.destinoDoPedal?.stream.getTracks().forEach((t) => t.stop())
    this.destinoDoPedal = null
    if (this.relogio) window.clearInterval(this.relogio)
    for (const [uid, par] of this.pares) this.fechar(uid, par)
    this.microfone?.getTracks().forEach((t) => t.stop())
    this.microfone = null
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
    this.caixa.remove()
  }
}
