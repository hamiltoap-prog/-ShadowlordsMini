/**
 * Call de voz da mesa — as regras, sem rede e sem áudio.
 *
 * A call é uma malha: cada participante mantém uma conexão direta (WebRTC)
 * com cada um dos outros, e o áudio vai de navegador para navegador. O
 * Firestore serve só para a presença (quem está na sala) e para os aparelhos
 * trocarem os dados de conexão. Até uns 8 participantes isso é leve: só
 * áudio, poucas dezenas de kbps por conexão.
 *
 * Tudo aqui é puro, para ser testado: quem chama quem, quem ainda está vivo
 * na sala, para quem a minha voz vai e quando alguém está falando.
 */

/** Quem está na sala, como cada um publica em `tables/{mesa}/voz/{uid}`. */
export interface ParticipanteDeVoz {
  uid: string
  /** Nome na sala: o do personagem; o mestre entra como "Mestre". */
  nome: string
  /** A ficha do personagem — liga o participante à peça no mapa. */
  characterId?: string
  ehMestre: boolean
  /** A própria pessoa se mutou. */
  mudo: boolean
  /**
   * Muda a cada vez que a pessoa entra. Conexão de uma entrada antiga não
   * serve para a nova: quem recarrega a página volta com sessão nova, e os
   * outros refazem a conexão com ela.
   */
  sessao: string
  /** Batida de coração: a pessoa regrava de tempos em tempos. */
  vistoEm: number
  entrouEm: number
}

/** De quanto em quanto tempo cada um regrava a própria presença. */
export const BATIDA_MS = 20_000
/** Sem notícia por este tempo, a pessoa saiu (fechou a aba, caiu a internet). */
export const SUMIU_MS = 65_000

/** Limite confortável da malha. Acima disso o áudio de cada um sobe demais. */
export const MAXIMO_NA_SALA = 8

/**
 * Quem está vivo, pela hora em que CADA navegador viu a última mudança de
 * cada um — e não pelo relógio de quem escreveu, que pode estar adiantado ou
 * atrasado minutos num celular.
 */
export function vivos(
  participantes: readonly ParticipanteDeVoz[],
  vistoLocal: ReadonlyMap<string, number>,
  agora: number,
): ParticipanteDeVoz[] {
  return participantes.filter((p) => agora - (vistoLocal.get(p.uid) ?? 0) < SUMIU_MS)
}

/**
 * Em cada par, um só chama: o de uid menor. Sem essa regra os dois
 * chamariam ao mesmo tempo e as duas chamadas se atropelariam.
 */
export function euChamo(meuUid: string, outroUid: string): boolean {
  return meuUid < outroUid
}

/** As pessoas com quem eu devo ter conexão agora: todos os vivos, menos eu. */
export function comQuemConectar(meuUid: string, presentes: readonly ParticipanteDeVoz[]): ParticipanteDeVoz[] {
  return presentes.filter((p) => p.uid !== meuUid)
}

/**
 * Para quem a minha voz vai.
 *
 * Em conversa a sós, a voz dos dois deixa de ser ENVIADA aos outros — não é
 * só volume zerado na tela deles, é áudio que não sai do aparelho. Os dois
 * continuam ouvindo a mesa. Ninguém mais sabe da conversa.
 */
export function destinosDaMinhaVoz(
  meuUid: string,
  outros: readonly string[],
  privadoCom: string | null,
): Set<string> {
  if (privadoCom) return new Set(outros.filter((u) => u === privadoCom))
  return new Set(outros.filter((u) => u !== meuUid))
}

/* --- Quem está falando --------------------------------------------------- */

/**
 * Detecção de fala por volume, com histerese: começa a "falar" acima de um
 * nível e só para depois de um tempo abaixo de outro, mais baixo. Sem isso o
 * brilho da peça piscaria a cada sílaba.
 */
export const LIMIAR_COMECA = 0.025
export const LIMIAR_PARA = 0.012
export const SEGURA_MS = 450

export interface EstadoDeFala {
  falando: boolean
  /** Última vez que o nível passou do limiar de parar. */
  ultimoSom: number
}

export function atualizarFala(e: EstadoDeFala, nivel: number, agora: number): EstadoDeFala {
  if (nivel >= LIMIAR_COMECA) return { falando: true, ultimoSom: agora }
  if (nivel >= LIMIAR_PARA) return { falando: e.falando, ultimoSom: e.falando ? agora : e.ultimoSom }
  if (e.falando && agora - e.ultimoSom > SEGURA_MS) return { falando: false, ultimoSom: e.ultimoSom }
  return e
}

/** Nível (0..1) de um quadro de áudio: a raiz da média dos quadrados. */
export function nivelRms(amostras: ArrayLike<number>): number {
  if (amostras.length === 0) return 0
  let soma = 0
  for (let i = 0; i < amostras.length; i++) soma += amostras[i] * amostras[i]
  return Math.sqrt(soma / amostras.length)
}

/* --- O tratamento do microfone ------------------------------------------- */

/**
 * O que o navegador faz com o microfone. Ligado por padrão — a maioria das
 * pessoas usa o microfone do fone ou do notebook e precisa disso. Quem tem um
 * microfone bom pode desligar: a redução de ruído às vezes come um grito ou
 * um sussurro, que na interpretação faz diferença.
 */
export interface TratamentoDoMicrofone {
  reducaoDeRuido: boolean
  cancelamentoDeEco: boolean
  ganhoAutomatico: boolean
}

export const TRATAMENTO_PADRAO: TratamentoDoMicrofone = {
  reducaoDeRuido: true,
  cancelamentoDeEco: true,
  ganhoAutomatico: true,
}

/** As restrições de áudio do navegador para esse tratamento. */
export function restricoesDoMicrofone(t: TratamentoDoMicrofone, dispositivo?: string): MediaTrackConstraints {
  return {
    noiseSuppression: t.reducaoDeRuido,
    echoCancellation: t.cancelamentoDeEco,
    autoGainControl: t.ganhoAutomatico,
    ...(dispositivo ? { deviceId: { exact: dispositivo } } : {}),
  }
}

/** O nome com que a pessoa entra: o do personagem; o mestre, "Mestre". */
export function nomeNaSala(ehMestre: boolean, nomeDoPersonagem?: string, nomeDigitado?: string): string {
  if (ehMestre) return 'Mestre'
  // Sem ficha ainda (ou a ficha não chegou): o nome que a pessoa digitou ao
  // entrar na mesa, antes do genérico.
  return nomeDoPersonagem?.trim() || nomeDigitado?.trim() || 'Aventureiro sem nome'
}

/** Ordem da lista: mestre primeiro, depois por nome. */
export function ordenarParticipantes(l: readonly ParticipanteDeVoz[]): ParticipanteDeVoz[] {
  return [...l].sort((a, b) => Number(b.ehMestre) - Number(a.ehMestre) || a.nome.localeCompare(b.nome, 'pt'))
}

/* --- Controles do mestre --------------------------------------------------- */

/**
 * Conversa a sós: um documento por jogador em `vozPrivado/{uid}`, que só o
 * mestre e aquele jogador conseguem ler. Ninguém mais fica sabendo.
 *
 * Do lado do mestre: a conversa vale com o jogador do documento mais recente
 * (uma por vez). Do lado do jogador: só existe se houver o documento dele.
 */
export interface ConversaASos {
  uid: string
  desde: number
}

export function privadoComQuem(
  meuUid: string,
  ehMestre: boolean,
  mestreUid: string | undefined,
  conversas: readonly ConversaASos[],
): string | null {
  if (ehMestre) {
    const atual = [...conversas].sort((a, b) => b.desde - a.desde)[0]
    return atual && atual.uid !== meuUid ? atual.uid : null
  }
  if (!mestreUid) return null
  return conversas.some((c) => c.uid === meuUid) ? mestreUid : null
}

/**
 * Silenciado pelo mestre: vale até o mestre liberar — sair e entrar de novo
 * não escapa, porque a lista mora num documento do mestre, e não na presença
 * da pessoa (que ela mesma reescreve).
 */
export function silenciadoPeloMestre(uid: string, silenciados: readonly string[] | undefined): boolean {
  return Boolean(silenciados?.includes(uid))
}
