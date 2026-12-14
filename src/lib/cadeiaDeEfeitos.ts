import { bufferDeEstalos, razaoDoTom, respostaDoAmbiente, tomEfetivo, type EfeitosDeVoz } from './efeitosDeVoz'

/**
 * O "pedal de efeitos" da voz, montado com o Web Audio do navegador.
 *
 *   entrada ─┬─ direto ─────────────────────┐
 *            └─ tom (acima/abaixo) → EQ ────┤
 *                                           base ─┬─ direto ───────────┐
 *                                                 └─ anel (marionete) ─┤ corpo ─┬─ seco ──┐
 *                                 estalos (seguem a fala) ─────────────┘        ├─ eco ───┤ saída
 *                                                                               └─ reverb ┘
 *
 * Tudo é montado uma vez; ligar, desligar e mexer nos controles só muda
 * volumes e tempos, com rampas curtas — nada estala no ouvido de quem ouve.
 *
 * O pedal recebe um nó de áudio qualquer (e não o microfone): assim o motor
 * liga o microfone nele, e os testes ligam um som gerado e medem o que sai.
 *
 * Troca de tom: o método clássico de duas linhas de atraso moduladas que se
 * cruzam (o "Jungle", de Chris Wilson). Atraso crescendo = tom abaixo; atraso
 * diminuindo = tom acima. Acrescenta uns 0,1 s à voz, só quando ligado.
 */

const ATRASO = 0.1
const CRUZAMENTO = 0.05
const JANELA = 0.1

function bufferDeCruzamento(ctx: BaseAudioContext): AudioBuffer {
  const taxa = ctx.sampleRate
  const ativo = Math.floor(JANELA * taxa)
  const resto = Math.floor((JANELA - 2 * CRUZAMENTO) * taxa)
  const b = ctx.createBuffer(1, ativo + resto, taxa)
  const p = b.getChannelData(0)
  const fade = CRUZAMENTO * taxa
  for (let i = 0; i < ativo; i++) {
    if (i < fade) p[i] = Math.sqrt(i / fade)
    else if (i >= ativo - fade) p[i] = Math.sqrt(1 - (i - (ativo - fade)) / fade)
    else p[i] = 1
  }
  return b
}

function bufferDeAtraso(ctx: BaseAudioContext, subir: boolean): AudioBuffer {
  const taxa = ctx.sampleRate
  const ativo = Math.floor(JANELA * taxa)
  const resto = Math.floor((JANELA - 2 * CRUZAMENTO) * taxa)
  const b = ctx.createBuffer(1, ativo + resto, taxa)
  const p = b.getChannelData(0)
  // Atraso crescendo: a voz "anda mais devagar" = tom abaixo. Diminuindo: acima.
  for (let i = 0; i < ativo; i++) p[i] = subir ? (ativo - i) / (ativo + resto) : i / ativo
  return b
}

/** Muda o tom da voz. `razao` < 1 abaixa (0,5 = oitava abaixo); > 1 sobe. */
export class MudaTom {
  readonly entrada: GainNode
  readonly saida: GainNode
  private profundidade1: GainNode
  private profundidade2: GainNode
  private abaixo: GainNode[]
  private acima: GainNode[]
  private fontes: AudioBufferSourceNode[] = []

  constructor(ctx: BaseAudioContext) {
    this.entrada = ctx.createGain()
    this.saida = ctx.createGain()
    const bAbaixo = bufferDeAtraso(ctx, false)
    const bAcima = bufferDeAtraso(ctx, true)
    const cruz = bufferDeCruzamento(ctx)
    const fonte = (b: AudioBuffer) => {
      const f = ctx.createBufferSource()
      f.buffer = b
      f.loop = true
      this.fontes.push(f)
      return f
    }
    const [m1, m2, m3, m4] = [fonte(bAbaixo), fonte(bAbaixo), fonte(bAcima), fonte(bAcima)]
    const [f1, f2] = [fonte(cruz), fonte(cruz)]
    const g = () => ctx.createGain()
    this.abaixo = [g(), g()]
    this.acima = [g(), g()]
    for (const x of this.acima) x.gain.value = 0
    this.profundidade1 = ctx.createGain()
    this.profundidade2 = ctx.createGain()
    m1.connect(this.abaixo[0]).connect(this.profundidade1)
    m3.connect(this.acima[0]).connect(this.profundidade1)
    m2.connect(this.abaixo[1]).connect(this.profundidade2)
    m4.connect(this.acima[1]).connect(this.profundidade2)
    const linha1 = ctx.createDelay(1)
    const linha2 = ctx.createDelay(1)
    this.profundidade1.connect(linha1.delayTime)
    this.profundidade2.connect(linha2.delayTime)
    const mix1 = ctx.createGain()
    const mix2 = ctx.createGain()
    mix1.gain.value = 0
    mix2.gain.value = 0
    f1.connect(mix1.gain)
    f2.connect(mix2.gain)
    this.entrada.connect(linha1).connect(mix1).connect(this.saida)
    this.entrada.connect(linha2).connect(mix2).connect(this.saida)
    const t = ctx.currentTime + 0.05
    const t2 = t + JANELA - CRUZAMENTO
    for (const [x, quando] of [
      [m1, t],
      [m3, t],
      [f1, t],
      [m2, t2],
      [m4, t2],
      [f2, t2],
    ] as const)
      x.start(quando)
  }

  definir(razao: number, ctx: BaseAudioContext) {
    const subir = razao > 1
    for (const x of this.abaixo) x.gain.setTargetAtTime(subir ? 0 : 1, ctx.currentTime, 0.01)
    for (const x of this.acima) x.gain.setTargetAtTime(subir ? 1 : 0, ctx.currentTime, 0.01)
    // Inclinação do atraso = |1 − razão|; a janela varre ATRASO × força.
    const forca = 2 * Math.min(1.5, Math.abs(1 - razao))
    const alvo = 0.5 * ATRASO * forca
    this.profundidade1.gain.setTargetAtTime(alvo, ctx.currentTime, 0.01)
    this.profundidade2.gain.setTargetAtTime(alvo, ctx.currentTime, 0.01)
  }

  parar() {
    for (const f of this.fontes) {
      try {
        f.stop()
      } catch {
        // já parado
      }
    }
  }
}

const rampa = (p: AudioParam, v: number, ctx: BaseAudioContext) => p.setTargetAtTime(v, ctx.currentTime, 0.04)

export class CadeiaDeEfeitos {
  /** O que sai do pedal: ligue onde a voz deve ir. */
  readonly saida: GainNode
  private ctx: BaseAudioContext
  private entrada: AudioNode
  private direto: GainNode
  private comTom: GainNode
  private tom: MudaTom
  private graves: BiquadFilterNode
  private abafar: BiquadFilterNode
  private afinar: BiquadFilterNode
  private base: GainNode
  private semAnel: GainNode
  private anel: GainNode
  private anelVolume: GainNode
  private oscilador: OscillatorNode
  private estalos: AudioBufferSourceNode
  private estalosPelaFala: GainNode
  private corpo: GainNode
  private seco: GainNode
  private linhaDoEco: DelayNode
  private repeticao: GainNode
  private ecoMolhado: GainNode
  private sala: ConvolverNode
  private reverbMolhado: GainNode
  private monitor: GainNode
  private tamanhoAtual = 0
  private timerDoReverb: ReturnType<typeof setTimeout> | null = null

  constructor(ctx: BaseAudioContext, entrada: AudioNode) {
    this.ctx = ctx
    this.entrada = entrada
    const g = (v = 1) => {
      const n = ctx.createGain()
      n.gain.value = v
      return n
    }

    // 1. Tom (criatura pequena / voz sombria) e o timbre de cada um.
    this.direto = g()
    this.comTom = g(0)
    this.tom = new MudaTom(ctx)
    this.graves = ctx.createBiquadFilter()
    this.graves.type = 'lowshelf'
    this.graves.frequency.value = 220
    this.abafar = ctx.createBiquadFilter()
    this.abafar.type = 'lowpass'
    this.abafar.frequency.value = 12000
    this.afinar = ctx.createBiquadFilter()
    this.afinar.type = 'highpass'
    this.afinar.frequency.value = 20
    this.base = g()

    // 2. Marionete: modulação em anel (voz × oscilador) e estalos que seguem a fala.
    this.semAnel = g()
    this.anel = g(0) // o ganho é o próprio oscilador: saída = voz × seno
    this.anelVolume = g(0)
    this.oscilador = ctx.createOscillator()
    this.oscilador.frequency.value = 45
    this.oscilador.connect(this.anel.gain)
    this.estalos = ctx.createBufferSource()
    const bEstalos = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate)
    bEstalos.copyToChannel(bufferDeEstalos(ctx.sampleRate) as Float32Array<ArrayBuffer>, 0)
    this.estalos.buffer = bEstalos
    this.estalos.loop = true
    this.estalosPelaFala = g(0) // o ganho é o "envelope" da fala: só estala quando fala
    const retificar = ctx.createWaveShaper()
    const curva = new Float32Array(1025)
    for (let i = 0; i < curva.length; i++) curva[i] = Math.abs((i / (curva.length - 1)) * 2 - 1)
    retificar.curve = curva
    const suavizar = ctx.createBiquadFilter()
    suavizar.type = 'lowpass'
    suavizar.frequency.value = 9
    this.envelopeVolume = g(0)
    this.corpo = g()

    // 3. Ambiente: seco + eco (repetição filtrada) + reverb.
    this.seco = g()
    this.linhaDoEco = ctx.createDelay(1.5)
    this.repeticao = g(0)
    const filtroDoEco = ctx.createBiquadFilter()
    filtroDoEco.type = 'lowpass'
    filtroDoEco.frequency.value = 3500
    this.ecoMolhado = g(0)
    this.sala = ctx.createConvolver()
    this.reverbMolhado = g(0)
    this.saida = g()
    this.monitor = g(0)

    // Ligações
    entrada.connect(this.direto).connect(this.base)
    entrada.connect(this.tom.entrada)
    this.tom.saida.connect(this.graves).connect(this.abafar).connect(this.afinar).connect(this.comTom).connect(this.base)

    this.base.connect(this.semAnel).connect(this.corpo)
    this.base.connect(this.anel).connect(this.anelVolume).connect(this.corpo)
    this.base.connect(retificar).connect(suavizar).connect(this.envelopeVolume).connect(this.estalosPelaFala.gain)
    this.estalos.connect(this.estalosPelaFala).connect(this.corpo)

    this.corpo.connect(this.seco).connect(this.saida)
    this.corpo.connect(this.linhaDoEco)
    this.linhaDoEco.connect(filtroDoEco).connect(this.repeticao).connect(this.linhaDoEco)
    this.linhaDoEco.connect(this.ecoMolhado).connect(this.saida)
    this.corpo.connect(this.sala).connect(this.reverbMolhado).connect(this.saida)
    this.saida.connect(this.monitor).connect(ctx.destination)

    this.oscilador.start()
    this.estalos.start()
  }

  private envelopeVolume: GainNode

  /** Troca o microfone (outro aparelho, outro tratamento) sem refazer o pedal. */
  trocarEntrada(entrada: AudioNode) {
    this.entrada.disconnect()
    this.entrada = entrada
    entrada.connect(this.direto)
    entrada.connect(this.tom.entrada)
  }

  ajustar(e: EfeitosDeVoz) {
    const c = this.ctx
    const ativo = e.ativo
    const semitons = tomEfetivo(e)
    const pequena = ativo && e.pequena.ligado
    const sombria = ativo && !pequena && e.sombria.ligado
    rampa(this.direto.gain, semitons ? 0 : 1, c)
    rampa(this.comTom.gain, semitons ? 1 : 0, c)
    if (semitons) this.tom.definir(razaoDoTom(semitons), c)
    // Sombria: graves reforçados, agudos abafados. Pequena: graves cortados (voz fina).
    rampa(this.graves.gain, sombria ? 9 * e.sombria.peso : 0, c)
    rampa(this.abafar.frequency, sombria ? 9000 - 6000 * e.sombria.peso : 12000, c)
    rampa(this.afinar.frequency, pequena ? 320 : 20, c)

    const marionete = ativo && e.marionete.ligado
    rampa(this.semAnel.gain, marionete ? 0.3 : 1, c)
    rampa(this.anelVolume.gain, marionete ? 1.1 : 0, c)
    rampa(this.oscilador.frequency, e.marionete.zumbido, c)
    // O envelope da fala (~0,02–0,2) vira o volume dos estalos.
    rampa(this.envelopeVolume.gain, marionete ? 14 * e.marionete.estalos : 0, c)

    const eco = ativo && e.eco.ligado
    rampa(this.linhaDoEco.delayTime, e.eco.tempo, c)
    rampa(this.repeticao.gain, eco ? e.eco.repeticoes : 0, c)
    rampa(this.ecoMolhado.gain, eco ? e.eco.volume : 0, c)

    const reverb = ativo && e.reverb.ligado
    rampa(this.reverbMolhado.gain, reverb ? e.reverb.volume : 0, c)
    // Recalcular a "sala" custa: só quando o tamanho muda, e com uma folga
    // enquanto o controle é arrastado.
    if (reverb && Math.abs(this.tamanhoAtual - e.reverb.tamanho) > 0.05) {
      if (this.timerDoReverb) clearTimeout(this.timerDoReverb)
      const tamanho = e.reverb.tamanho
      if (!this.tamanhoAtual) this.montarSala(tamanho)
      else this.timerDoReverb = setTimeout(() => this.montarSala(tamanho), 250)
    }

    rampa(this.monitor.gain, e.meOuvir ? 1 : 0, c)
  }

  private montarSala(segundos: number) {
    const [l, r] = respostaDoAmbiente(this.ctx.sampleRate, segundos)
    const b = this.ctx.createBuffer(2, l.length, this.ctx.sampleRate)
    b.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
    b.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
    this.sala.buffer = b
    this.tamanhoAtual = segundos
  }

  desligar() {
    if (this.timerDoReverb) clearTimeout(this.timerDoReverb)
    this.tom.parar()
    for (const n of [this.oscilador, this.estalos]) {
      try {
        n.stop()
      } catch {
        // já parado
      }
    }
    this.entrada.disconnect()
    this.saida.disconnect()
    this.monitor.disconnect()
  }
}
