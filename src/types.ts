// Tipos centrais do sistema Shadowlords Mini System (3a Edição)

export const ATTRIBUTE_KEYS = ['for', 'agi', 'sau', 'int', 'sab', 'per'] as const
export type AttributeKey = (typeof ATTRIBUTE_KEYS)[number]

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  for: 'Força',
  agi: 'Agilidade',
  sau: 'Saúde',
  int: 'Inteligência',
  sab: 'Sabedoria',
  per: 'Personalidade',
}

export interface AttributeScore {
  score: number
  mod: number
}

export type Attributes = Record<AttributeKey, AttributeScore>

/**
 * O que todo item carregado guarda quando veio da forja do Mestre. Fica junto
 * do item na ficha (e não só no catálogo da mesa) para a ficha continuar
 * inteira mesmo se o Mestre apagar o molde depois.
 */
export interface CarriedItemFlavor {
  /** Emoji do item, para reconhecer na lista de relance. */
  icon?: string
  magical?: boolean
  rarity?: ItemRarity
  description?: string
  /** Resumo dos efeitos, pronto para entrar na narração da rolagem. */
  effectNote?: string
  /** Bônus que o sistema aplica sozinho enquanto o item está equipado. */
  bonuses?: ItemBonus[]
}

/**
 * Onde um bônus de item entra na ficha.
 * - `defesa`: soma na Defesa;
 * - `pvMax`: soma nos PV máximos;
 * - `ataque` / `dano`: somam nas rolagens de ataque e de dano, com qualquer arma;
 * - `feiticaria`: soma na rolagem de conjurar feitiço;
 * - `testes`: soma em todo teste de atributo;
 * - `teste:<atributo>`: soma só nos testes daquele atributo.
 */
export type ItemBonusTarget =
  | 'defesa'
  | 'pvMax'
  | 'ataque'
  | 'dano'
  | 'feiticaria'
  | 'testes'
  | `teste:${AttributeKey}`

export interface ItemBonus {
  target: ItemBonusTarget
  value: number
}

export const ITEM_BONUS_TARGETS: ItemBonusTarget[] = [
  'defesa',
  'pvMax',
  'ataque',
  'dano',
  'feiticaria',
  'testes',
  ...ATTRIBUTE_KEYS.map((k) => `teste:${k}` as const),
]

export function itemBonusLabel(target: ItemBonusTarget): string {
  switch (target) {
    case 'defesa':
      return 'Defesa'
    case 'pvMax':
      return 'PV máximos'
    case 'ataque':
      return 'Ataque'
    case 'dano':
      return 'Dano'
    case 'feiticaria':
      return 'Feitiçaria'
    case 'testes':
      return 'Todos os testes'
    default:
      return `Testes de ${ATTRIBUTE_LABELS[target.slice(6) as AttributeKey]}`
  }
}

export interface InventoryItem extends CarriedItemFlavor {
  id: string
  name: string
  qty: number
  note?: string
  /** Usos restantes de um item mágico com cargas. */
  charges?: number
  /** Em uso (anel no dedo, amuleto no pescoço). Só importa para item com
   *  bônus; sem o campo, vale como em uso. */
  equipped?: boolean
}

export interface CarriedWeapon extends CarriedItemFlavor {
  id: string
  name: string
  dano: string // notação de dado, ex: "2d6"
  habilidade?: string
  tipo?: string
  equipped: boolean
  /** Bônus mágicos, somados na rolagem de ataque e na de dano. */
  attackBonus?: number
  damageBonus?: number
  alcance?: string
}

export interface CarriedArmor extends CarriedItemFlavor {
  id: string
  name: string
  defesaBonus: number
  protecao?: string
  equipped: boolean
}

/**
 * Tipos de dano. Os três primeiros são os do manual (pág. 53); os demais
 * existem para as armas mágicas e criaturas que fogem da regra.
 */
export const DAMAGE_TYPES = [
  'Contundente',
  'Cortante',
  'Perfurante',
  'Fogo',
  'Gelo',
  'Elétrico',
  'Ácido',
  'Veneno',
  'Sagrado',
  'Profano',
  'Psíquico',
] as const
export type DamageType = (typeof DAMAGE_TYPES)[number]

/** Habilidades que regem o uso de uma arma (pág. 53). */
export const WEAPON_SKILLS = ['Combate', 'Luta', 'Pontaria', 'Arremesso', 'Arremesso e Luta'] as const

export const ITEM_RARITIES = ['comum', 'incomum', 'raro', 'lendario'] as const
export type ItemRarity = (typeof ITEM_RARITIES)[number]

export const RARITY_LABELS: Record<ItemRarity, string> = {
  comum: 'Comum',
  incomum: 'Incomum',
  raro: 'Raro',
  lendario: 'Lendário',
}

/** Quando o efeito de um item entra em cena. */
export const EFFECT_TRIGGERS = ['acerto', 'equipado', 'uso', 'sempre'] as const
export type EffectTrigger = (typeof EFFECT_TRIGGERS)[number]

export const EFFECT_TRIGGER_LABELS: Record<EffectTrigger, string> = {
  acerto: 'Ao acertar o alvo',
  equipado: 'Enquanto equipado',
  uso: 'Ao usar o item',
  sempre: 'Sempre ativo',
}

export interface ItemEffect {
  id: string
  name: string
  description: string
  trigger: EffectTrigger
  /** Quando o efeito não é garantido, ex: "1-2 em 1d6". */
  chance?: string
}

export type CustomItemKind = 'weapon' | 'armor' | 'gear'

export const CUSTOM_ITEM_KIND_LABELS: Record<CustomItemKind, string> = {
  weapon: 'Arma',
  armor: 'Armadura',
  gear: 'Equipamento',
}

/**
 * Item forjado pelo Mestre. Fica no catálogo da mesa e pode ir para a loja,
 * ser dado direto a um personagem, ou os dois.
 */
export interface CustomItem {
  id: string
  tableId: string
  kind: CustomItemKind
  name: string
  icon?: string
  description?: string
  rarity: ItemRarity
  magical: boolean
  custo: number
  /** Aparece na loja para os jogadores comprarem quando ela estiver aberta. */
  inShop: boolean
  createdAt: number

  // Arma
  dano?: string
  habilidade?: string
  damageTypes?: DamageType[]
  alcance?: string
  attackBonus?: number
  damageBonus?: number

  // Armadura
  defesaBonus?: number
  protecao?: string

  /** Usos de um item mágico com cargas (0 ou ausente = ilimitado). */
  charges?: number
  effects?: ItemEffect[]
  /** Bônus que entram na ficha sozinhos enquanto o item está equipado. */
  bonuses?: ItemBonus[]
}

export interface CharacterSkill {
  name: string
  description?: string
}

export const ANCESTRY_KEYS = ['anao', 'elfo', 'goblin', 'meio-orc', 'halfling', 'humano'] as const
export type AncestryKey = (typeof ANCESTRY_KEYS)[number]

export const ANCESTRY_LABELS: Record<AncestryKey, string> = {
  anao: 'Anão',
  elfo: 'Elfo',
  goblin: 'Goblin',
  'meio-orc': 'Meio-Orc',
  halfling: 'Halfling',
  humano: 'Humano',
}

/** Só o Elfo escolhe entre dois efeitos possíveis da própria característica. */
export type AncestryChoice = 'ranged' | 'spell'

export interface CharacterCondition {
  id: string
  label: string
  note?: string
  createdAt: number
}

export interface Character {
  id: string
  tableId: string
  ownerUid: string
  playerNickname: string
  name: string
  nameLower: string // usado para o jogador reencontrar a ficha pelo nome
  occupation: string
  origin: string
  ancestry?: AncestryKey
  ancestryChoice?: AncestryChoice
  /** Usos gastos hoje do recurso racial do Halfling (Furtivo). Reseta manualmente. */
  racialResourceUsed?: number
  conditions: CharacterCondition[]
  attributes: Attributes
  hp: { current: number; max: number }
  defense: number
  baseDefense: number
  skills: CharacterSkill[]
  weapons: CarriedWeapon[]
  armor: CarriedArmor[]
  equipment: InventoryItem[]
  gold: number
  xp: number
  xpSpent: number
  notes: string
  portraitUrl?: string
  createdAt: number
  updatedAt: number
  isAlive: boolean
  /** Fonte de luz ativa até este horário (epoch ms) — ilumina a área ao redor
   * do token deste personagem na tela de jogo enquanto durar. */
  lightUntil?: number
  /** Quantos PV máximos os itens equipados estão somando agora. Guardado para
   *  que tirar ou pôr um item mude os PV exatamente pela diferença. */
  gearHpBonus?: number
  /** Pasta da biblioteca de NPCs (só faz sentido nas fichas do Mestre). */
  folder?: string
}

export interface NPCAttack {
  id: string
  name: string
  dano: string
  note?: string
}

/** Característica livre de uma criatura especial: "Sopro de Cinzas", "Voo", etc. */
export interface NPCTrait {
  id: string
  name: string
  description: string
}

/** Linha livre de ficha: rótulo + valor, para o que não cabe nos campos fixos. */
export interface NPCStat {
  id: string
  label: string
  value: string
}

/**
 * Tamanho da criatura no mapa. `squares` é a medida de verdade — quantos
 * quadrados da grade a criatura ocupa —, e é o que mantém a proporção entre as
 * peças quando o Mestre muda a escala do mapa. `size` (fração da largura do
 * palco) fica como valor de reserva para as peças antigas, feitas antes da
 * grade existir.
 */
export const CREATURE_SIZES = [
  { key: 'normal', label: 'Normal', size: 0.07, squares: 1 },
  { key: 'grande', label: 'Grande', size: 0.11, squares: 2 },
  { key: 'enorme', label: 'Enorme', size: 0.17, squares: 3 },
  { key: 'colossal', label: 'Colossal', size: 0.26, squares: 4 },
] as const

export interface NPC {
  id: string
  tableId: string
  name: string
  defense: number
  hp: { current: number; max: number }
  attacks: NPCAttack[]
  sourceLabel?: string
  notes?: string
  portraitUrl?: string
  visible: boolean
  /** Pasta da biblioteca de NPCs, como caminho ("Arco 1/Masmorra") — ver lib/folders. */
  folder?: string
  createdAt: number
  /** 'special' = ficha livre (dragões, entidades, o que fugir das regras). */
  flavor?: 'simple' | 'special'
  /** Título/tipo da criatura especial, ex: "Dragão Ancião das Cinzas". */
  title?: string
  description?: string
  /** Campos livres da ficha, ex: "Envergadura" → "12 metros". */
  customStats?: NPCStat[]
  /** Poderes e características próprias, com descrição. */
  traits?: NPCTrait[]
  /** Tamanho do ícone no mapa (fração da largura do tabuleiro). */
  tokenSize?: number
  /** Ficha temporária de encontro (pasta "Encontros"): pertence a uma cena e
   *  sai de cena com ela. Some sozinha quando chega a 0 PV. */
  encounter?: boolean
  /** De qual cena é o encontro (ver `sceneKeyOf`). */
  sceneKey?: string
  /** A peça, guardada enquanto a cena dela não está no mapa. */
  storedToken?: SceneToken
  /** Condições de status (envenenado, atordoado...), como nas fichas. */
  conditions?: CharacterCondition[]
}

export interface GameTable {
  id: string
  code: string
  name: string
  gmUid: string
  gmNickname: string
  gmEmail?: string
  createdAt: number
  combatActive: boolean
  combatOrder: string[] // ids: `char:<id>` ou `npc:<id>`
  combatTurnIndex: number
  /** 'boss' troca só a música: as regras do combate continuam as mesmas. */
  combatKind?: 'normal' | 'boss'
  /** Quando aberta, jogadores podem comprar itens/armas na loja. */
  shopOpen: boolean
  /** Quando ligado, toda rolagem de jogador precisa da aprovação do Mestre. */
  requireApproval: boolean
  /** Quando ligado, cada jogador arrasta a peça do próprio personagem na tela
   *  de jogo. As peças de NPCs, monstros e chefes continuam só com o Mestre. */
  playersMoveTokens?: boolean
  /** Fome e sede do grupo. Vive na mesa (e não na cena) porque atravessa os
   *  mapas: o grupo continua com fome ao mudar de cenário. */
  survival?: SurvivalState
}

/**
 * Uma das duas trilhas de privação (fome ou sede).
 *
 * `supply` são os quartos do "gráfico de pizza": o quanto o grupo ainda tem de
 * comida ou de água. `lastAt` é quando comeram/beberam pela última vez — a
 * barra desce sozinha a partir dele, em tempo real, até zerar.
 */
export interface SurvivalTrack {
  /** Quartos de suprimento restantes (0 a 4). */
  supply: number
  /** Minutos de tempo real até a barra zerar depois de comer/beber. */
  intervalMinutes: number
  /** Quando o grupo comeu/bebeu pela última vez (ms). */
  lastAt: number
  /** Último instante em que a privação tirou PV do grupo (ms). 0 = nenhum. */
  lastDamageAt?: number
}

export interface SurvivalState {
  enabled: boolean
  hunger: SurvivalTrack
  thirst: SurvivalTrack
  /** Minutos entre cada perda de PV depois que uma barra zera. */
  damageMinutes: number
  /** PV perdidos por vez. */
  damagePerTick: number
  /** Quem faz parte do grupo: só estes sofrem fome, sede e a perda de PV. */
  partyIds: string[]
}

export const MAX_SUPPLY = 4
export const HUNGER_CONDITION = 'Faminto'
export const THIRST_CONDITION = 'Desidratado'

export function emptySurvival(): SurvivalState {
  const now = Date.now()
  return {
    enabled: false,
    hunger: { supply: MAX_SUPPLY, intervalMinutes: 240, lastAt: now },
    thirst: { supply: MAX_SUPPLY, intervalMinutes: 120, lastAt: now },
    damageMinutes: 15,
    damagePerTick: 1,
    partyIds: [],
  }
}

export type LogKind =
  | 'attribute_test'
  | 'attack'
  | 'damage'
  | 'spell'
  | 'curse'
  | 'note'
  | 'xp'
  | 'hp'
  | 'table'
  | 'random_table'

export interface LogEntry {
  id: string
  tableId: string
  ts: number
  actorName: string
  actorType: 'player' | 'gm' | 'system'
  characterId?: string
  kind: LogKind
  summary: string
  rolls?: number[]
  total?: number
  success?: boolean
  /** Dados a exibir na animação (o valor de cada dado rolado). */
  dice?: number[]
  /** Quantos lados tinha cada dado da animação. Ausente = d6, como era antes. */
  diceSides?: number
  /** Rótulo curto mostrado no overlay de dados, ex: "Ataque". */
  diceLabel?: string
}

/** Pedido de rolagem feito por um jogador, aguardando liberação do Mestre. */
export type RollRequestStatus = 'pending' | 'approved' | 'denied'

export type RollRequestKind = 'attribute_test' | 'attack' | 'spell' | 'damage'

export interface RollRequest {
  id: string
  tableId: string
  characterId: string
  characterName: string
  requesterUid: string
  kind: RollRequestKind
  /** Descrição legível da ação pedida, mostrada ao Mestre. */
  description: string
  status: RollRequestStatus
  createdAt: number
  resolvedAt?: number
  resultSummary?: string
  deniedReason?: string
  // Resultado, preenchido quando o Mestre libera a rolagem
  dice?: number[]
  baseTotal?: number
  success?: boolean
  /** PV gastos depois da rolagem para tentar alcançar a dificuldade (pág. 39). */
  hpSpentAfter?: number
  finalTotal?: number
  // Dados necessários para executar a rolagem quando aprovada
  attrKey?: AttributeKey
  attrMod?: number
  skillBonus?: number
  skillName?: string
  target?: number
  spellName?: string
  spellCost?: number
  weaponLabel?: string
  weaponDano?: string
  damageAttrMod?: number
  /** Texto do efeito do feitiço (ex: "3d6 Dano e vítima rola Teste para 1/2
   * Dano"), narrado no resultado quando a conjuração é bem-sucedida. */
  spellEffect?: string
  /** Efeito próprio da arma usada, quando ela tiver um. */
  weaponEffect?: string
  /** Nome do alvo escolhido no rastreador de combate, quando houver. */
  targetName?: string
}

export type SceneTokenKind = 'pc' | 'npc' | 'monster' | 'boss'

export const SCENE_TOKEN_LABELS: Record<SceneTokenKind, string> = {
  pc: 'Personagem',
  npc: 'NPC',
  monster: 'Monstro',
  boss: 'Chefe',
}

export interface SceneToken {
  id: string
  label: string
  imageUrl?: string
  kind: SceneTokenKind
  /** Posição relativa ao tabuleiro (0..1), para funcionar em qualquer tela. */
  x: number
  y: number
  size: number // diâmetro relativo à largura do palco (ex: 0.07) — legado
  /** Tamanho em quadrados da grade (1 = criatura média). Quando presente, é
   *  ele que manda: a peça acompanha a escala do mapa automaticamente. */
  squares?: number
  /** Quando ligado a uma ficha (personagem ou NPC), mostra o status ao vivo. */
  refType?: 'character' | 'npc'
  refId?: string
  /** Falso = "preparado" na bandeja do Mestre, ainda fora do mapa visível. */
  onBoard?: boolean
  /** Oculta: está no mapa, mas só o Mestre vê. Peças ocultas e as da bandeja
   *  moram em `scene/ocultas`, que os jogadores não conseguem ler. */
  hidden?: boolean
}

export type TimeOfDay = 'day' | 'night'

/**
 * Enquadramento do mapa, definido pelo Mestre e igual para todo mundo.
 *
 * O "palco" é o retângulo onde o mapa vive: ele tem uma proporção fixa
 * (`aspect`), então as coordenadas 0..1 das peças caem exatamente no mesmo
 * ponto do mapa em qualquer tela — é o que faz a visão do jogador bater com a
 * do Mestre. Zoom/rotação/deslocamento movem a *imagem dentro* do palco, o que
 * na prática dá o recorte.
 */
export interface SceneMap {
  /** Rotação da imagem, em graus. */
  rotation?: number
  /** Zoom da imagem dentro do palco (1 = ajustada). */
  zoom?: number
  /** Deslocamento da imagem, em fração da largura/altura do palco. */
  offsetX?: number
  offsetY?: number
  /** Proporção largura/altura do palco. É o recorte visível do mapa. */
  aspect?: number
  /** 'contain' mostra a imagem inteira; 'cover' preenche o palco, recortando. */
  fit?: 'contain' | 'cover'
}

/**
 * Névoa de guerra. A malha é sempre `cols` de largura por `rows` de altura, e
 * `cells` guarda um caractere por célula ('1' = revelada). Guardar a malha
 * inteira como texto mantém o documento pequeno e o desenho simples — a borda
 * suave é feita no desenho, não nos dados.
 */
export interface SceneFog {
  enabled: boolean
  cols: number
  rows: number
  /** cols*rows caracteres, '0' (escondido) ou '1' (revelado), linha a linha. */
  cells: string
  /**
   * O enquadramento do mapa no momento em que a malha foi pintada. Quando o
   * Mestre gira, dá zoom ou desloca o mapa, a malha guardada não é refeita: a
   * névoa desenhada é sempre recalculada a partir deste ponto de partida. Assim
   * o arredondamento para a célula mais próxima acontece uma vez só, em vez de
   * se acumular a cada pequeno ajuste e fazer a névoa escorregar do terreno.
   * Névoas antigas não têm: valem como pintadas no enquadramento de agora.
   */
  anchor?: MapFrame
}

/** A parte do enquadramento que move o terreno dentro do palco. */
export interface MapFrame {
  rotation?: number
  zoom?: number
  offsetX?: number
  offsetY?: number
}

/** Mensagem do chat da mesa (`tables/{mesa}/chat/{id}`). */
export interface ChatMessage {
  id: string
  uid: string
  /** Quem escreveu, como aparece na conversa — o Mestre sempre sai "Mestre". */
  nome: string
  texto: string
  em: number
}

/** Limite de uma mensagem do chat — vale no campo e na regra do banco. */
export const CHAT_MAX_CHARS = 500

/** Imagem que o Mestre mostra na tela de todos (`scene/telao`). */
export interface ScreenImage {
  /** Link da imagem ou a própria imagem reduzida, em `data:`. */
  src: string
  legenda?: string
  updatedAt: number
}

/** Marcação rápida no mapa ("olhem aqui"), que some sozinha depois de alguns segundos. */
export interface ScenePing {
  id: string
  x: number
  y: number
  label: string
  at: number
}

/** Largura da malha da névoa. A altura sai da proporção do palco. */
export const FOG_COLS = 56
/** Quantos segundos uma marcação fica visível. */
export const PING_LIFETIME_MS = 4000

/** Proporção do palco quando o Mestre ainda não ajustou nada. */
export const DEFAULT_STAGE_ASPECT = 16 / 10
/** Largura do mapa em quadrados quando o Mestre ainda não definiu a escala. */
export const DEFAULT_GRID_COLUMNS = 20

export interface Scene {
  backgroundUrl: string
  tokens: SceneToken[]
  /** Quando falso, os jogadores veem uma tela de espera enquanto o Mestre prepara a cena. */
  revealed: boolean
  updatedAt: number
  /** Dia ou noite — controla o tom ambiente e se o local escurece. */
  timeOfDay?: TimeOfDay
  /** O Mestre decide manualmente se o local atual está iluminado (tochas,
   * velas, luz do dia entrando) — independe do dia/noite: útil tanto para um
   * cômodo escuro durante o dia quanto para um salão iluminado à noite. */
  locationLit?: boolean
  /** Enquadramento do mapa — o mesmo para o Mestre e para os jogadores. */
  map?: SceneMap
  /** Escala: quantos quadrados de largura o mapa tem. Um mapa grande usa mais
   *  quadrados, e as peças ficam menores na mesma proporção. */
  gridColumns?: number
  /** Desenha a malha de quadrados por cima do mapa. */
  showGrid?: boolean
  /** Névoa de guerra: o que o grupo já explorou. */
  fog?: SceneFog
  /** Trilha sonora no ar, tocada só na tela de jogo. */
  audio?: SceneAudio
  /** Item da biblioteca de onde esta cena foi aberta — é o que permite gravar
   *  por cima dele em vez de acumular cópias. Fica no documento para
   *  sobreviver a um recarregar de página. */
  fromLibraryId?: string
}

/** O que uma cena guardada na biblioteca leva junto. */
export interface SceneSnapshot {
  backgroundUrl: string
  map?: SceneMap
  gridColumns?: number
  showGrid?: boolean
  timeOfDay?: TimeOfDay
  locationLit?: boolean
  fog?: SceneFog
  tokens: SceneToken[]
  audio?: SceneAudio
}

// ---------- Mesa de som ----------

/**
 * Onde cada faixa entra na sessão.
 * - `ambience`: fundo em looping (floresta, chuva, taverna)
 * - `mood`: o clima da cena (tenso, alegre, solene)
 * - `combat` / `boss`: assumem sozinhas quando o combate começa
 */
export const AUDIO_KINDS = ['ambience', 'mood', 'combat', 'boss'] as const
export type AudioKind = (typeof AUDIO_KINDS)[number]

export const AUDIO_KIND_LABELS: Record<AudioKind, string> = {
  ambience: 'Ambientação',
  mood: 'Clima',
  combat: 'Combate',
  boss: 'Combate de Chefe',
}

export interface AudioTrack {
  id: string
  tableId: string
  kind: AudioKind
  label: string
  /** URL pronta para tocar (o link do Drive já vem convertido). */
  url: string
  /** Link original, para o Mestre reconhecer o que colou. */
  sourceUrl: string
  /** Endereços alternativos, tentados se o principal falhar (Drive). */
  altUrls?: string[]
  source: 'youtube' | 'direct'
  /** De onde o link veio — usado para explicar direito quando não toca. */
  provider?: 'youtube' | 'drive' | 'dropbox' | 'onedrive' | 'github' | 'other'
  youtubeId?: string
  createdAt: number
}

/** O que está tocando agora — decidido pelo Mestre, obedecido por todas as telas. */
export interface SceneAudio {
  /** Faixa de ambientação no ar (id de um AudioTrack). */
  ambienceId?: string
  /** Faixa de clima no ar. */
  moodId?: string
  /** Volumes de 0 a 1, por categoria. */
  ambienceVolume?: number
  moodVolume?: number
  combatVolume?: number
}

export const DEFAULT_AUDIO_VOLUME = 0.6

/** Item salvo na biblioteca da mesa: um mapa ou um preset de token (monstro/NPC/chefe). */
export interface SceneLibraryItem {
  id: string
  /** 'map' = cena (ou só o mapa, nos itens antigos); 'token' = ícone pronto;
   *  'story' = história do modo apresentação. */
  kind: 'map' | 'token' | 'story'
  label: string
  imageUrl?: string
  tokenKind?: SceneTokenKind // presente quando kind === 'token'
  /**
   * Pasta em que o item está, como caminho: "Arco 1/Masmorra" põe o item dentro
   * de Masmorra, dentro de Arco 1. Pasta não é documento — ver lib/folders.
   * Itens antigos, com um nome só, são um caminho de um nível.
   */
  folder?: string
  /** Os slides, quando o item é uma história. */
  slides?: StorySlide[]
  /** A cena inteira (enquadramento, grade, luz, névoa, peças e som). Itens
   *  antigos, de quando a biblioteca guardava só a imagem, não têm: abrir um
   *  deles troca só o mapa. */
  snapshot?: SceneSnapshot
  createdAt: number
  updatedAt?: number
}

/** Lembra a última imagem usada para um nome de criatura (bestiário ou
 * personalizada), para preencher automaticamente da próxima vez. */
export interface MonsterImageEntry {
  nameLower: string
  name: string
  url: string
  updatedAt: number
}

/* ---------------------------------------------------------------------------
 * Modo apresentação (histórias)
 *
 * Uma apresentação de slides, como num editor de slides: cada slide é um palco
 * 16:9 com elementos em camadas — imagens, textos e formas — que o Mestre
 * posiciona, empilha e anima. Na sessão, a apresentação cobre a tela de jogo de
 * todos; só o Mestre passa e só ele fecha (fecha para todos).
 *
 * Posições e tamanhos são frações do palco (0..1) e o tamanho do texto é uma
 * fração da altura dele: o slide sai igual no monitor do Mestre e no celular do
 * jogador, só maior ou menor.
 *
 * Os nomes dos campos seguem os da Mesa Ninja (RPG NARUTO), para uma história
 * poder passar de um sistema para o outro sem conversão.
 * ------------------------------------------------------------------------- */

/** Como um elemento entra na tela. */
export type SlideEntrada = 'nenhuma' | 'aparecer' | 'subir' | 'descer' | 'esquerda' | 'direita' | 'zoom' | 'desfocar'

/** Como um slide substitui o anterior. */
export type SlideTransicao = 'nenhuma' | 'fade' | 'deslizar' | 'empurrar-cima' | 'zoom' | 'cortina' | 'escurecer'

interface SlideElementoBase {
  id: string
  /** Canto superior esquerdo e tamanho, em frações do palco (0..1). */
  x: number
  y: number
  w: number
  h: number
  /** Giro em graus. */
  rotation?: number
  /** 0..1. */
  opacity?: number
  /** Animação de entrada. */
  entrada?: SlideEntrada
  /** Atraso da entrada, em ms, contado de quando o elemento passa a aparecer. */
  atraso?: number
  /** Duração da entrada, em ms. */
  duracao?: number
  /**
   * Em qual clique o elemento aparece: 0 (ou ausente) = junto com o slide;
   * 1 = no primeiro "próximo" do Mestre; 2 = no segundo... Só depois de revelar
   * tudo o "próximo" passa de slide.
   */
  passo?: number
  /** Nome da camada no painel do editor. */
  nome?: string
}

export interface SlideImagem extends SlideElementoBase {
  tipo: 'imagem'
  url: string
  /** `cover` recorta para preencher a caixa; `contain` mostra inteira. */
  fit?: 'cover' | 'contain'
  /** Cantos arredondados, em % do menor lado. */
  raio?: number
  /** Sombra que segue o recorte (boa para PNG sem fundo). */
  sombra?: boolean
  espelhar?: boolean
}

export interface SlideTexto extends SlideElementoBase {
  tipo: 'texto'
  texto: string
  /** Tamanho da letra em % da altura do palco. */
  tamanho: number
  cor: string
  fonte?: 'titulo' | 'texto' | 'serifa'
  alinhamento?: 'left' | 'center' | 'right'
  vertical?: 'top' | 'middle' | 'bottom'
  negrito?: boolean
  italico?: boolean
  /** Contorno escuro na letra, para ler em cima de imagem clara. */
  sombra?: boolean
  /** Fundo da caixa de texto (cor) e quanto dela aparece (0..1). */
  fundo?: string
  fundoOpacidade?: number
}

export interface SlideForma extends SlideElementoBase {
  tipo: 'forma'
  forma: 'retangulo' | 'elipse'
  cor: string
  /** Degradê da cor até transparente, nesta direção. */
  degrade?: 'nenhum' | 'baixo' | 'cima' | 'esquerda' | 'direita'
  raio?: number
  borda?: string
}

export type SlideElemento = SlideImagem | SlideTexto | SlideForma

export interface StorySlide {
  id: string
  /** Fundo do slide: cor e/ou imagem. */
  fundoCor?: string
  fundoUrl?: string
  fundoFit?: 'cover' | 'contain'
  /** Zoom lento na imagem de fundo enquanto o slide está no ar. */
  kenBurns?: boolean
  /** Elementos em camadas: o primeiro fica embaixo, o último em cima. */
  elementos?: SlideElemento[]
  transicao?: SlideTransicao
  /** Duração da transição, em ms. */
  transicaoMs?: number
  /** Anotações só do Mestre — nunca vão para a tela dos jogadores. */
  notas?: string

  /* Formato antigo da Mesa Ninja (slide de imagem + título + texto). Convertido
   * na leitura por `normalizeSlide`; aceito para histórias trazidas de lá. */
  title?: string
  text?: string
  imageUrl?: string
  imageFit?: 'contain' | 'cover'
}

/** A história no ar, em `scene/story`. Os slides vão copiados, sem as notas. */
export interface StoryShow {
  open: boolean
  title: string
  slides: StorySlide[]
  index: number
  /** Quantos cliques do slide atual já foram revelados. */
  step?: number
  /** De qual item da biblioteca veio — para a edição chegar ao ar e para o
   *  Mestre ler as notas, que não são copiadas. */
  libraryId?: string
  updatedAt: number
}

/**
 * Uma nota do personagem (aba Anotações da ficha). Mora numa subcoleção da
 * ficha, `characters/{id}/notes`, que só o dono e o Mestre leem — a ficha em
 * si é pública para a mesa, as notas não.
 */
export interface CharacterNote {
  id: string
  title: string
  /** O texto formatado (negrito, listas, títulos...), em HTML do editor. */
  html: string
  /** O mesmo texto sem formatação: prévia na lista e busca. */
  text: string
  pinned?: boolean
  createdAt: number
  updatedAt: number
}
