/**
 * Efeitos de voz do mestre — as regras, sem áudio nenhum.
 *
 * O mestre liga efeitos na própria voz (eco, reverb, voz sombria) e todo
 * mundo ouve a voz já modificada: o efeito é aplicado ANTES de a voz sair do
 * aparelho dele. A montagem do áudio fica em `cadeiaDeEfeitos.ts`; aqui estão
 * os valores, os efeitos prontos e o "som do ambiente" do reverb, tudo puro.
 */

export interface EfeitosDeVoz {
  /** Liga e desliga tudo de uma vez, sem perder os ajustes. */
  ativo: boolean
  eco: { ligado: boolean; tempo: number; repeticoes: number; volume: number }
  reverb: { ligado: boolean; tamanho: number; volume: number }
  /** Voz grave e escura: tom abaixo, graves reforçados, agudos cortados. */
  sombria: { ligado: boolean; tom: number; peso: number }
  /**
   * Criatura pequena: tom acima e voz fina (graves cortados). Não liga junto
   * com a sombria — o tom é um só; se as duas estiverem ligadas, vale esta.
   */
  pequena: { ligado: boolean; tom: number }
  /**
   * Marionete: voz modulada, metálica (modulação em anel, com um "zumbido"
   * em Hz), e estalos de madeira que soam enquanto a pessoa fala — a mandíbula
   * do boneco batendo.
   */
  marionete: { ligado: boolean; zumbido: number; estalos: number }
  /** Ouvir a própria voz com o efeito. Só com fone — sem fone, microfonia. */
  meOuvir: boolean
}

/** Limites dos controles. */
export const LIMITES = {
  ecoTempo: [0.05, 1.2],
  ecoRepeticoes: [0, 0.85],
  volume: [0, 1],
  reverbTamanho: [0.3, 6],
  tom: [-12, 0],
  peso: [0, 1],
  tomAcima: [2, 12],
  zumbido: [15, 140],
  estalos: [0, 1],
} as const

export const EFEITOS_DESLIGADOS: EfeitosDeVoz = {
  ativo: false,
  eco: { ligado: false, tempo: 0.32, repeticoes: 0.35, volume: 0.35 },
  reverb: { ligado: false, tamanho: 2.2, volume: 0.35 },
  sombria: { ligado: false, tom: -5, peso: 0.6 },
  pequena: { ligado: false, tom: 7 },
  marionete: { ligado: false, zumbido: 45, estalos: 0.6 },
  meOuvir: false,
}

const SEM_TOM = {
  sombria: { ...EFEITOS_DESLIGADOS.sombria, ligado: false },
  pequena: { ...EFEITOS_DESLIGADOS.pequena, ligado: false },
  marionete: { ...EFEITOS_DESLIGADOS.marionete, ligado: false },
}

export interface EfeitoPronto {
  id: string
  nome: string
  descricao: string
  efeitos: Omit<EfeitosDeVoz, 'ativo' | 'meOuvir'>
}

/** Efeitos prontos para a mesa: um clique, e o mestre ajusta se quiser. */
export const EFEITOS_PRONTOS: EfeitoPronto[] = [
  {
    id: 'caverna',
    nome: 'Caverna',
    descricao: 'Reverb grande e úmido, com um eco curto.',
    efeitos: {
      eco: { ligado: true, tempo: 0.18, repeticoes: 0.25, volume: 0.2 },
      reverb: { ligado: true, tamanho: 3.5, volume: 0.55 },
      ...SEM_TOM,
    },
  },
  {
    id: 'templo',
    nome: 'Templo',
    descricao: 'Salão de pedra: reverb longo e solene.',
    efeitos: {
      eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
      reverb: { ligado: true, tamanho: 5.5, volume: 0.6 },
      ...SEM_TOM,
    },
  },
  {
    id: 'eco-distante',
    nome: 'Eco distante',
    descricao: 'Voz que volta do vale, várias vezes.',
    efeitos: {
      eco: { ligado: true, tempo: 0.55, repeticoes: 0.55, volume: 0.45 },
      reverb: { ligado: true, tamanho: 1.5, volume: 0.2 },
      ...SEM_TOM,
    },
  },
  {
    id: 'sombria',
    nome: 'Voz sombria',
    descricao: 'Grave, pesada e escura — para o vilão ou a besta.',
    efeitos: {
      eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
      reverb: { ligado: true, tamanho: 1.2, volume: 0.2 },
      ...SEM_TOM,
      sombria: { ligado: true, tom: -5, peso: 0.7 },
    },
  },
  {
    id: 'demonio',
    nome: 'Demônio',
    descricao: 'Um demônio das cinzas ou um Filho de Skandir: muito grave, ecoando por dentro.',
    efeitos: {
      eco: { ligado: true, tempo: 0.09, repeticoes: 0.3, volume: 0.3 },
      reverb: { ligado: true, tamanho: 3, volume: 0.45 },
      ...SEM_TOM,
      sombria: { ligado: true, tom: -9, peso: 0.9 },
    },
  },
  {
    id: 'pequena',
    nome: 'Criatura pequena',
    descricao: 'Voz aguda e fina — um goblin, um rato, um espírito miúdo.',
    efeitos: {
      eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
      reverb: { ...EFEITOS_DESLIGADOS.reverb, ligado: false },
      ...SEM_TOM,
      pequena: { ligado: true, tom: 7 },
    },
  },
  {
    id: 'marionete',
    nome: 'Morto-vivo',
    descricao: 'Voz oca e metálica, com estalos de ossos enquanto fala — esqueletos, crânios, cadáveres.',
    efeitos: {
      eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
      reverb: { ligado: true, tamanho: 0.8, volume: 0.15 },
      ...SEM_TOM,
      marionete: { ligado: true, zumbido: 45, estalos: 0.6 },
    },
  },
]

/**
 * Ambientes da cena: o mestre escolhe um, e ele vale para a voz de TODOS na
 * call — se a cena é num templo, todo mundo soa como num templo. Só o mestre
 * escolhe. Cada aparelho aplica o ambiente na própria voz antes de enviar.
 */
export interface AmbienteDeVozPronto {
  id: string
  nome: string
  descricao: string
  eco: EfeitosDeVoz['eco']
  reverb: EfeitosDeVoz['reverb']
}

export const AMBIENTES: AmbienteDeVozPronto[] = [
  {
    id: 'caverna',
    nome: 'Caverna',
    descricao: 'Pedra úmida: reverb grande e um eco curto.',
    eco: { ligado: true, tempo: 0.18, repeticoes: 0.25, volume: 0.18 },
    reverb: { ligado: true, tamanho: 3.5, volume: 0.5 },
  },
  {
    id: 'templo',
    nome: 'Templo',
    descricao: 'Salão de pedra alto: reverb longo e solene.',
    eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
    reverb: { ligado: true, tamanho: 5, volume: 0.5 },
  },
  {
    id: 'salao',
    nome: 'Salão',
    descricao: 'Sala grande de madeira: um pouco de reverb.',
    eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
    reverb: { ligado: true, tamanho: 1.6, volume: 0.3 },
  },
  {
    id: 'tunel',
    nome: 'Túnel',
    descricao: 'Corredor estreito: eco rápido que repete.',
    eco: { ligado: true, tempo: 0.11, repeticoes: 0.45, volume: 0.3 },
    reverb: { ligado: true, tamanho: 1.2, volume: 0.25 },
  },
  {
    id: 'masmorra',
    nome: 'Masmorra',
    descricao: 'Corredores de pedra fechados: eco curto e um reverb abafado.',
    eco: { ligado: true, tempo: 0.14, repeticoes: 0.3, volume: 0.22 },
    reverb: { ligado: true, tamanho: 2.4, volume: 0.4 },
  },
  {
    id: 'catedral',
    nome: 'Catedral em ruínas',
    descricao: 'Nave imensa e vazia: reverb muito longo.',
    eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
    reverb: { ligado: true, tamanho: 6, volume: 0.55 },
  },
  {
    id: 'floresta',
    nome: 'Floresta',
    descricao: 'Mata fechada: a voz se perde entre as árvores, quase sem eco.',
    eco: { ...EFEITOS_DESLIGADOS.eco, ligado: false },
    reverb: { ligado: true, tamanho: 0.8, volume: 0.15 },
  },
  {
    id: 'vale',
    nome: 'Vale',
    descricao: 'Ao ar livre entre montanhas: a voz volta de longe.',
    eco: { ligado: true, tempo: 0.7, repeticoes: 0.35, volume: 0.3 },
    reverb: { ...EFEITOS_DESLIGADOS.reverb, ligado: false },
  },
]

/** O ambiente que o mestre escolheu, em `vozMestre/estado`. */
export interface AmbienteDeVoz {
  id: string
  /** 0..1: quanto do ambiente entra na voz. */
  intensidade: number
}

/**
 * A voz que cada um envia: os efeitos próprios (só o mestre tem) por cima do
 * ambiente da cena. Eco e reverb próprios, quando ligados, mandam; senão vale
 * o do ambiente. Sem ambiente, só os próprios.
 */
export function combinarComAmbiente(proprios: EfeitosDeVoz, ambiente: AmbienteDeVoz | null | undefined): EfeitosDeVoz {
  const amb = ambiente ? AMBIENTES.find((a) => a.id === ambiente.id) : undefined
  if (!amb) return proprios
  const forca = limitar(ambiente?.intensidade ?? 1, LIMITES.volume)
  const meus = proprios.ativo
    ? proprios
    : normalizarEfeitos({ ...EFEITOS_DESLIGADOS, meOuvir: proprios.meOuvir })
  const ecoProprio = meus.ativo && meus.eco.ligado
  const reverbProprio = meus.ativo && meus.reverb.ligado
  return {
    ...meus,
    ativo: true,
    eco: ecoProprio ? meus.eco : { ...amb.eco, volume: amb.eco.volume * forca, repeticoes: amb.eco.repeticoes * (0.5 + 0.5 * forca) },
    reverb: reverbProprio ? meus.reverb : { ...amb.reverb, volume: amb.reverb.volume * forca },
  }
}

/** O tom que vale: a criatura pequena manda; senão a sombria; senão nenhum. */
export function tomEfetivo(e: EfeitosDeVoz): number {
  if (!e.ativo) return 0
  if (e.pequena.ligado) return e.pequena.tom
  if (e.sombria.ligado) return e.sombria.tom
  return 0
}

/**
 * Um segundo de estalos de madeira, em laço: cliques curtos e secos em
 * intervalos desiguais (um ritmo regular soaria máquina, não boneco).
 */
export function bufferDeEstalos(taxa: number, rng: () => number = Math.random): Float32Array {
  const n = Math.floor(taxa)
  const b = new Float32Array(n)
  const quando = [0.02, 0.24, 0.47, 0.61, 0.83]
  for (const t of quando) {
    const inicio = Math.floor(t * n)
    const dur = Math.floor(0.012 * taxa)
    for (let i = 0; i < dur && inicio + i < n; i++) {
      const env = Math.exp(-i / (dur / 5))
      // ruído com uma ressonância "oca", como madeira
      b[inicio + i] = env * (0.6 * Math.sin((2 * Math.PI * 1800 * i) / taxa) + 0.4 * (rng() * 2 - 1))
    }
  }
  return b
}

const limitar = (v: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min))

/** Prende tudo nos limites — valor estranho do navegador não estoura o áudio. */
export function normalizarEfeitos(e: Partial<EfeitosDeVoz> | null | undefined): EfeitosDeVoz {
  const b = EFEITOS_DESLIGADOS
  const eco = { ...b.eco, ...e?.eco }
  const reverb = { ...b.reverb, ...e?.reverb }
  const sombria = { ...b.sombria, ...e?.sombria }
  const pequena = { ...b.pequena, ...e?.pequena }
  const marionete = { ...b.marionete, ...e?.marionete }
  return {
    ativo: Boolean(e?.ativo),
    eco: {
      ligado: Boolean(eco.ligado),
      tempo: limitar(eco.tempo, LIMITES.ecoTempo),
      repeticoes: limitar(eco.repeticoes, LIMITES.ecoRepeticoes),
      volume: limitar(eco.volume, LIMITES.volume),
    },
    reverb: { ligado: Boolean(reverb.ligado), tamanho: limitar(reverb.tamanho, LIMITES.reverbTamanho), volume: limitar(reverb.volume, LIMITES.volume) },
    sombria: { ligado: Boolean(sombria.ligado), tom: limitar(sombria.tom, LIMITES.tom), peso: limitar(sombria.peso, LIMITES.peso) },
    pequena: { ligado: Boolean(pequena.ligado), tom: limitar(pequena.tom, LIMITES.tomAcima) },
    marionete: {
      ligado: Boolean(marionete.ligado),
      zumbido: limitar(marionete.zumbido, LIMITES.zumbido),
      estalos: limitar(marionete.estalos, LIMITES.estalos),
    },
    meOuvir: Boolean(e?.meOuvir),
  }
}

/** Aplica um efeito pronto, ligando os efeitos (mantém o "me ouvir"). */
export function aplicarPronto(atual: EfeitosDeVoz, id: string): EfeitosDeVoz {
  const p = EFEITOS_PRONTOS.find((x) => x.id === id)
  if (!p) return atual
  return normalizarEfeitos({ ...atual, ...p.efeitos, ativo: true })
}

/** Qual efeito pronto está valendo agora, se os ajustes batem com um. */
export function prontoAtual(e: EfeitosDeVoz): string | null {
  const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  for (const p of EFEITOS_PRONTOS) {
    const iguais = (['eco', 'reverb', 'sombria', 'pequena', 'marionete'] as const).every((k) => igual(e[k], p.efeitos[k]))
    if (iguais) return p.id
  }
  return null
}

/** Algum efeito vai mexer na voz? (ativo E pelo menos um ligado) */
export function temEfeito(e: EfeitosDeVoz): boolean {
  return e.ativo && (e.eco.ligado || e.reverb.ligado || e.sombria.ligado || e.pequena.ligado || e.marionete.ligado)
}

/**
 * O "som do ambiente" do reverb: ruído que decai, como o som se apagando
 * num salão. Quanto maior o tamanho, mais longo o rabo. Dois canais com ruídos
 * diferentes dão a sensação de espaço.
 */
export function respostaDoAmbiente(
  taxa: number,
  segundos: number,
  rng: () => number = Math.random,
): [Float32Array, Float32Array] {
  const n = Math.max(1, Math.floor(taxa * segundos))
  const canais: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)]
  // Decaimento mais rápido no começo, como numa sala de verdade.
  const curva = 2.5
  for (const c of canais) {
    for (let i = 0; i < n; i++) c[i] = (rng() * 2 - 1) * Math.pow(1 - i / n, curva)
  }
  return canais
}

/** Semitons → quanto mexer na altura (−12 = uma oitava abaixo = 0,5). */
export function razaoDoTom(semitons: number): number {
  return Math.pow(2, semitons / 12)
}
