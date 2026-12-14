import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  arrayRemove,
  arrayUnion,
} from 'firebase/firestore'
import { db } from '../firebase'
import type {
  AudioTrack,
  Character,
  CharacterNote,
  ChatMessage,
  CustomItem,
  GameTable,
  LogEntry,
  MonsterImageEntry,
  NPC,
  RollRequest,
  Scene,
  SceneLibraryItem,
  ScenePing,
  SceneToken,
  ScreenImage,
  StoryShow,
} from '../types'
import { CHAT_MAX_CHARS } from '../types'
import { folderToSave, pathAfterMove } from './folders'
import type { CallResult, CallStatus, GmCall, GmCallSecret } from './gmCalls'
import type { ConversaASos, ParticipanteDeVoz } from './voz'
import type { AmbienteDeVoz } from './efeitosDeVoz'
import { splitTokens } from './hiddenTokens'
import { newId, newTableCode } from './id'

function requireDb() {
  if (!db) throw new Error('Firebase não configurado. Confira o arquivo .env (veja .env.example).')
  return db
}

/** Firestore rejeita valores `undefined`. Campos opcionais (ex: characterId,
 * note) às vezes chegam como `undefined` em vez de simplesmente ausentes —
 * removemos essas chaves recursivamente antes de qualquer escrita. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefined(v)) as unknown as T
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v)
    }
    return out as T
  }
  return value
}

// ---------- Mesas ----------

export async function createTable(
  gmNickname: string,
  gmUid: string,
  name: string,
  gmEmail?: string,
): Promise<GameTable> {
  const database = requireDb()
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newTableCode()
    const ref = doc(database, 'tables', code)
    const existing = await getDoc(ref)
    if (existing.exists()) continue
    const table: GameTable = {
      id: code,
      code,
      name: name || `Mesa de ${gmNickname}`,
      gmUid,
      gmNickname,
      gmEmail,
      createdAt: Date.now(),
      combatActive: false,
      combatOrder: [],
      combatTurnIndex: 0,
      shopOpen: false,
      requireApproval: true,
    }
    await setDoc(ref, stripUndefined(table))
    return table
  }
  throw new Error('Não foi possível gerar um código de mesa único. Tente novamente.')
}

export async function getTableByCode(code: string): Promise<GameTable | null> {
  const database = requireDb()
  const ref = doc(database, 'tables', code.trim().toUpperCase())
  const snap = await getDoc(ref)
  return snap.exists() ? (snap.data() as GameTable) : null
}

export function listenTable(tableId: string, cb: (t: GameTable | null) => void) {
  const database = requireDb()
  return onSnapshot(doc(database, 'tables', tableId), (snap) => {
    cb(snap.exists() ? (snap.data() as GameTable) : null)
  })
}

export async function updateTable(tableId: string, patch: Partial<GameTable>) {
  const database = requireDb()
  await updateDoc(doc(database, 'tables', tableId), stripUndefined(patch))
}

export interface GMTableRef {
  tableId: string
  name: string
  createdAt: number
}

function gmTablesCol(gmUid: string) {
  return collection(requireDb(), 'gmTables', gmUid, 'tables')
}

/** Registra a mesa no índice particular do Mestre, para ele reencontrá-la
 * ao entrar de outro dispositivo com e-mail e senha. */
export async function indexTableForGM(gmUid: string, table: GameTable) {
  await setDoc(doc(gmTablesCol(gmUid), table.id), {
    tableId: table.id,
    name: table.name,
    createdAt: table.createdAt,
  })
}

/** Mesas em que este uid é o Mestre — usado no login do Mestre por e-mail. */
export async function findTablesForGM(gmUid: string): Promise<GMTableRef[]> {
  const snap = await getDocs(query(gmTablesCol(gmUid), orderBy('createdAt', 'desc'), limit(50)))
  return snap.docs.map((d) => d.data() as GMTableRef)
}

// ---------- Personagens ----------

export function charactersCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'characters')
}

export async function createCharacter(tableId: string, character: Omit<Character, 'id'>): Promise<Character> {
  const id = newId()
  const full: Character = { ...character, id }
  await setDoc(doc(charactersCol(tableId), id), stripUndefined(full))
  return full
}

export async function updateCharacter(tableId: string, characterId: string, patch: Partial<Character>) {
  await updateDoc(doc(charactersCol(tableId), characterId), stripUndefined({ ...patch, updatedAt: Date.now() }))
}

/**
 * XP dado pelo Mestre. Soma no próprio banco (`increment`): dar XP ao grupo
 * no mesmo instante em que um jogador gasta o dele não perde nenhum dos dois.
 */
export async function addCharacterXp(tableId: string, characterId: string, amount: number) {
  await updateDoc(doc(charactersCol(tableId), characterId), { xp: increment(amount), updatedAt: Date.now() })
}

/**
 * Doação de PV entre personagens da mesa.
 *
 * As duas fichas mudam no mesmo lote, então ninguém perde PV sem o outro
 * receber. Quem doa nunca cai abaixo de 1 PV (não dá para morrer doando) e
 * quem recebe nunca passa do próprio máximo. Devolve quanto de fato passou.
 */
export async function donateHp(tableId: string, from: Character, to: Character, amount: number): Promise<number> {
  const give = Math.min(
    Math.max(0, Math.floor(amount)),
    Math.max(0, from.hp.current - 1),
    Math.max(0, to.hp.max - to.hp.current),
  )
  if (give <= 0) return 0

  const database = requireDb()
  const batch = writeBatch(database)
  const donorHp = from.hp.current - give
  batch.update(doc(charactersCol(tableId), from.id), {
    hp: { ...from.hp, current: donorHp },
    isAlive: donorHp > 0,
    updatedAt: Date.now(),
  })
  batch.update(doc(charactersCol(tableId), to.id), {
    hp: { ...to.hp, current: to.hp.current + give },
    isAlive: true,
    updatedAt: Date.now(),
  })
  await batch.commit()
  return give
}

export async function deleteCharacter(tableId: string, characterId: string) {
  // As notas são uma subcoleção: o Firestore não as apaga junto com a ficha.
  const notes = await getDocs(characterNotesCol(tableId, characterId))
  await Promise.all(notes.docs.map((d) => deleteDoc(d.ref)))
  await deleteDoc(doc(charactersCol(tableId), characterId))
}

// ---------- Notas do personagem ----------

export function characterNotesCol(tableId: string, characterId: string) {
  return collection(requireDb(), 'tables', tableId, 'characters', characterId, 'notes')
}

export async function saveCharacterNote(tableId: string, characterId: string, note: CharacterNote) {
  await setDoc(doc(characterNotesCol(tableId, characterId), note.id), stripUndefined(note))
}

export async function updateCharacterNote(tableId: string, characterId: string, noteId: string, patch: Partial<CharacterNote>) {
  await updateDoc(doc(characterNotesCol(tableId, characterId), noteId), stripUndefined({ ...patch, updatedAt: Date.now() }))
}

export async function deleteCharacterNote(tableId: string, characterId: string, noteId: string) {
  await deleteDoc(doc(characterNotesCol(tableId, characterId), noteId))
}

export function listenCharacterNotes(tableId: string, characterId: string, cb: (notes: CharacterNote[] | null) => void) {
  return onSnapshot(
    characterNotesCol(tableId, characterId),
    (snap) => cb(snap.docs.map((d) => d.data() as CharacterNote)),
    (err) => {
      console.error('Erro ao observar as notas', err)
      cb(null)
    },
  )
}

export function listenCharacters(tableId: string, cb: (chars: Character[]) => void) {
  return onSnapshot(query(charactersCol(tableId), orderBy('createdAt', 'asc')), (snap) => {
    cb(snap.docs.map((d) => d.data() as Character))
  })
}

export function listenCharacter(tableId: string, characterId: string, cb: (c: Character | null) => void) {
  return onSnapshot(doc(charactersCol(tableId), characterId), (snap) => {
    cb(snap.exists() ? (snap.data() as Character) : null)
  })
}

export async function findMyCharacter(tableId: string, ownerUid: string): Promise<Character | null> {
  const q = query(charactersCol(tableId), where('ownerUid', '==', ownerUid), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : (snap.docs[0].data() as Character)
}

/** Busca um personagem pelo nome (sem diferenciar maiúsculas/acentos de caixa). */
export async function findCharacterByName(tableId: string, name: string): Promise<Character | null> {
  const q = query(charactersCol(tableId), where('nameLower', '==', name.trim().toLowerCase()), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : (snap.docs[0].data() as Character)
}

/**
 * "Reivindica" um personagem para o dispositivo atual: o jogador entrou com o
 * código da mesa + nome do personagem, então este navegador passa a controlá-lo.
 */
export async function claimCharacter(tableId: string, characterId: string, ownerUid: string) {
  await updateDoc(doc(charactersCol(tableId), characterId), { ownerUid, updatedAt: Date.now() })
}

// ---------- NPCs / Criaturas personalizadas ----------

export function npcsCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'npcs')
}

export async function createNPC(tableId: string, npc: Omit<NPC, 'id'>): Promise<NPC> {
  const id = newId()
  const full: NPC = { ...npc, id }
  await setDoc(doc(npcsCol(tableId), id), stripUndefined(full))
  return full
}

export async function updateNPC(tableId: string, npcId: string, patch: Partial<NPC>) {
  await updateDoc(doc(npcsCol(tableId), npcId), stripUndefined(patch))
}

/**
 * Várias fichas de uma vez (troca de cena com encontros). Um campo
 * `undefined` no patch APAGA o campo no banco — é como a peça guardada sai da
 * ficha quando volta ao mapa.
 */
export async function applyNpcPatches(tableId: string, patches: { id: string; patch: Partial<NPC> }[]) {
  if (patches.length === 0) return
  const batch = writeBatch(requireDb())
  for (const { id, patch } of patches) {
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) data[k] = v === undefined ? deleteField() : stripUndefined(v)
    batch.update(doc(npcsCol(tableId), id), data)
  }
  await batch.commit()
}

/** Apaga fichas de encontro (as peças saem do mapa por quem chamou). */
export async function deleteNPCs(tableId: string, ids: readonly string[]) {
  if (ids.length === 0) return
  const batch = writeBatch(requireDb())
  for (const id of ids) batch.delete(doc(npcsCol(tableId), id))
  await batch.commit()
}

export async function deleteNPC(tableId: string, npcId: string) {
  await deleteDoc(doc(npcsCol(tableId), npcId))
}

export function listenNPCs(tableId: string, cb: (npcs: NPC[]) => void) {
  return onSnapshot(query(npcsCol(tableId), orderBy('createdAt', 'asc')), (snap) => {
    cb(snap.docs.map((d) => d.data() as NPC))
  })
}

// ---------- Log de eventos ----------

export function logCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'log')
}

export async function addLogEntry(tableId: string, entry: Omit<LogEntry, 'id' | 'tableId' | 'ts'>) {
  const full: Omit<LogEntry, 'id'> = { ...entry, tableId, ts: Date.now() }
  await addDoc(logCol(tableId), stripUndefined(full))
}

export function listenLog(tableId: string, cb: (entries: LogEntry[]) => void, max = 150) {
  return onSnapshot(query(logCol(tableId), orderBy('ts', 'desc'), limit(max)), (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Omit<LogEntry, 'id'>), id: d.id })))
  })
}

// ---------- Rolagens secretas (só o Mestre lê) ----------

export function secretLogCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'secretRolls')
}

export async function addSecretRoll(tableId: string, entry: Omit<LogEntry, 'id' | 'tableId' | 'ts'>) {
  const full: Omit<LogEntry, 'id'> = { ...entry, tableId, ts: Date.now() }
  await addDoc(secretLogCol(tableId), stripUndefined(full))
}

export function listenSecretRolls(tableId: string, cb: (entries: LogEntry[]) => void, max = 50) {
  return onSnapshot(query(secretLogCol(tableId), orderBy('ts', 'desc'), limit(max)), (snap) => {
    cb(snap.docs.map((d) => ({ ...(d.data() as Omit<LogEntry, 'id'>), id: d.id })))
  })
}

// ---------- Pedidos de rolagem (aprovação do Mestre) ----------

export function rollRequestsCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'rollRequests')
}

export async function createRollRequest(
  tableId: string,
  request: Omit<RollRequest, 'id' | 'tableId' | 'createdAt' | 'status'>,
): Promise<string> {
  const id = newId()
  const full: RollRequest = {
    ...request,
    id,
    tableId,
    status: 'pending',
    createdAt: Date.now(),
  }
  await setDoc(doc(rollRequestsCol(tableId), id), stripUndefined(full))
  return id
}

export async function updateRollRequest(tableId: string, requestId: string, patch: Partial<RollRequest>) {
  await updateDoc(doc(rollRequestsCol(tableId), requestId), stripUndefined(patch))
}

export async function deleteRollRequest(tableId: string, requestId: string) {
  await deleteDoc(doc(rollRequestsCol(tableId), requestId))
}

export function listenRollRequests(tableId: string, cb: (reqs: RollRequest[]) => void, max = 40) {
  return onSnapshot(query(rollRequestsCol(tableId), orderBy('createdAt', 'desc'), limit(max)), (snap) => {
    cb(snap.docs.map((d) => d.data() as RollRequest))
  })
}

export function listenMyRollRequests(tableId: string, characterId: string, cb: (reqs: RollRequest[]) => void) {
  return onSnapshot(
    query(rollRequestsCol(tableId), where('characterId', '==', characterId), orderBy('createdAt', 'desc'), limit(10)),
    (snap) => cb(snap.docs.map((d) => d.data() as RollRequest)),
  )
}

// ---------- Tela de jogo (cena/mapa) ----------

export function sceneDoc(tableId: string) {
  return doc(requireDb(), 'tables', tableId, 'scene', 'current')
}

/** As peças secretas (ocultas e da bandeja): só o Mestre lê. Ver lib/hiddenTokens. */
export function sceneSecretDoc(tableId: string) {
  return doc(requireDb(), 'tables', tableId, 'scene', 'ocultas')
}

/**
 * A última lista de peças secretas gravada (ou recebida) por mesa. Arrastar
 * uma peça visível não muda as secretas: sem isto, cada arraste regravaria o
 * documento das ocultas à toa.
 */
const lastSecretJson = new Map<string, string>()

/**
 * Como gravar as peças:
 *  - 'gm': o Mestre, com a lista inteira — separa as secretas para `ocultas`;
 *  - 'gm-visible': o Mestre antes de as secretas chegarem do banco — mexe só
 *    na cena, para não apagar as ocultas gravando uma lista vazia por cima;
 *  - 'player': o jogador, que só conhece as visíveis.
 * Nos dois últimos a lista vai para a cena exatamente como veio.
 */
export type TokenWriteMode = 'gm' | 'gm-visible' | 'player'

function secretPart(tableId: string, tokens: readonly SceneToken[], mode: TokenWriteMode) {
  // Fora do modo 'gm' a lista vai como veio: o jogador só conhece o que está
  // na cena, e o Mestre ainda sem as ocultas não pode tirar nada de lá (uma
  // peça antiga da bandeja que ainda mora na cena sumiria sem ir para lugar
  // nenhum).
  if (mode !== 'gm') return { visible: [...tokens], secretChanged: null }
  const { visible, secret } = splitTokens(tokens)
  const json = JSON.stringify(secret.map((t) => stripUndefined(t)))
  if (lastSecretJson.get(tableId) === json) return { visible, secretChanged: null }
  lastSecretJson.set(tableId, json)
  return { visible, secretChanged: secret }
}

/** Se a gravação falhar, esquece a lista guardada: a próxima regrava as secretas. */
async function commitScene(tableId: string, batch: ReturnType<typeof writeBatch>) {
  try {
    await batch.commit()
  } catch (err) {
    lastSecretJson.delete(tableId)
    throw err
  }
}

/**
 * Grava a cena. As peças secretas vão para `ocultas` NO MESMO LOTE: revelar
 * uma peça tira de um documento e põe no outro de uma vez, sem ela piscar.
 */
export async function saveScene(tableId: string, scene: Scene, mode: TokenWriteMode = 'gm') {
  const { visible, secretChanged } = secretPart(tableId, scene.tokens, mode)
  const batch = writeBatch(requireDb())
  batch.set(sceneDoc(tableId), stripUndefined({ ...scene, tokens: visible, updatedAt: Date.now() }))
  if (secretChanged) batch.set(sceneSecretDoc(tableId), { tokens: secretChanged.map((t) => stripUndefined(t)), updatedAt: Date.now() })
  await commitScene(tableId, batch)
}

/**
 * Grava só as peças. É o que o jogador pode mudar (a regra do banco recusa
 * qualquer outro campo), e é o que o arraste do Mestre usa também: regravar a
 * cena inteira a cada peça solta desfazia o que tivesse mudado por outro lado
 * no meio tempo — a peça que um jogador acabou de mover, por exemplo.
 */
export async function saveSceneTokens(tableId: string, tokens: SceneToken[], mode: TokenWriteMode = 'gm') {
  const { visible, secretChanged } = secretPart(tableId, tokens, mode)
  const batch = writeBatch(requireDb())
  batch.update(sceneDoc(tableId), { tokens: visible.map((t) => stripUndefined(t)), updatedAt: Date.now() })
  if (secretChanged) batch.set(sceneSecretDoc(tableId), { tokens: secretChanged.map((t) => stripUndefined(t)), updatedAt: Date.now() })
  await commitScene(tableId, batch)
}

/** As peças secretas, ao vivo (só o Mestre consegue escutar). */
export function listenSceneSecret(tableId: string, cb: (tokens: SceneToken[]) => void) {
  return onSnapshot(
    sceneSecretDoc(tableId),
    (snap) => {
      const tokens = snap.exists() ? ((snap.data().tokens ?? []) as SceneToken[]) : []
      // O que veio do banco é o que está gravado: a próxima gravação compara com isto.
      lastSecretJson.set(tableId, JSON.stringify(tokens.map((t) => stripUndefined(t))))
      cb(tokens)
    },
    (err) => console.error('Erro ao observar as peças ocultas', err),
  )
}

// ---------- Mesa de som ----------

const audioTracksCol = (tableId: string) => collection(requireDb(), 'tables', tableId, 'audioTracks')

export async function saveAudioTrack(tableId: string, track: AudioTrack) {
  await setDoc(doc(audioTracksCol(tableId), track.id), stripUndefined(track))
}

export async function deleteAudioTrack(tableId: string, trackId: string) {
  await deleteDoc(doc(audioTracksCol(tableId), trackId))
}

export function listenAudioTracks(tableId: string, cb: (tracks: AudioTrack[]) => void) {
  return onSnapshot(
    query(audioTracksCol(tableId), orderBy('createdAt', 'asc')),
    (snap) => cb(snap.docs.map((d) => d.data() as AudioTrack)),
    (err) => console.error('Erro ao observar a mesa de som', err),
  )
}

// ---------- Itens forjados pelo Mestre ----------

const customItemsCol = (tableId: string) => collection(requireDb(), 'tables', tableId, 'customItems')

export async function saveCustomItem(tableId: string, item: CustomItem) {
  await setDoc(doc(customItemsCol(tableId), item.id), stripUndefined(item))
}

export async function deleteCustomItem(tableId: string, itemId: string) {
  await deleteDoc(doc(customItemsCol(tableId), itemId))
}

export function listenCustomItems(tableId: string, cb: (items: CustomItem[]) => void) {
  return onSnapshot(
    query(customItemsCol(tableId), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as CustomItem)),
    (err) => console.error('Erro ao observar os itens da mesa', err),
  )
}

/**
 * Marcações rápidas no mapa. Ficam numa subcoleção própria (e não no documento
 * da cena) porque qualquer pessoa da mesa pode criar uma — e ninguém além do
 * Mestre pode mexer no resto da cena.
 */
const pingsCol = (tableId: string) => collection(db!, 'tables', tableId, 'pings')

export async function addScenePing(tableId: string, ping: { x: number; y: number; label: string }) {
  const id = newId()
  await setDoc(doc(pingsCol(tableId), id), { id, ...ping, at: Date.now() })
}

export function listenScenePings(tableId: string, cb: (pings: ScenePing[]) => void) {
  return onSnapshot(
    query(pingsCol(tableId), orderBy('at', 'desc'), limit(12)),
    (snap) => cb(snap.docs.map((d) => d.data() as ScenePing)),
    (err) => console.error('Erro ao observar as marcações', err),
  )
}

/** Faxina das marcações velhas — só o Mestre apaga, e só de vez em quando. */
export async function cleanOldPings(tableId: string, olderThanMs = 60_000) {
  const snap = await getDocs(pingsCol(tableId))
  const cutoff = Date.now() - olderThanMs
  await Promise.all(
    snap.docs.filter((d) => ((d.data() as ScenePing).at ?? 0) < cutoff).map((d) => deleteDoc(d.ref)),
  )
}

// ---------- Chat da mesa ----------

const chatCol = (tableId: string) => collection(requireDb(), 'tables', tableId, 'chat')

export async function sendChatMessage(tableId: string, msg: Omit<ChatMessage, 'id' | 'em'>) {
  const texto = msg.texto.trim().slice(0, CHAT_MAX_CHARS)
  if (!texto) return
  const id = newId()
  await setDoc(doc(chatCol(tableId), id), { id, uid: msg.uid, nome: msg.nome, texto, em: Date.now() })
}

export async function deleteChatMessage(tableId: string, id: string) {
  await deleteDoc(doc(chatCol(tableId), id))
}

/** Só as últimas 80 mensagens, da mais antiga para a mais nova. */
export function listenChat(tableId: string, cb: (msgs: ChatMessage[]) => void, max = 80) {
  return onSnapshot(
    query(chatCol(tableId), orderBy('em', 'desc'), limit(max)),
    (snap) => cb(snap.docs.map((d) => d.data() as ChatMessage).reverse()),
    (err) => console.error('Erro ao observar o chat', err),
  )
}

// ---------- "O Mestre manda rolar" (ver lib/gmCalls) ----------
//
// Duas coleções: `chamadas`, que o dono e o Mestre leem, e `chamadasMestre`,
// só do Mestre, com a Dificuldade e tudo o que estragaria a surpresa.

const callsCol = (tableId: string) => collection(requireDb(), 'tables', tableId, 'chamadas')
const callSecretsCol = (tableId: string) => collection(requireDb(), 'tables', tableId, 'chamadasMestre')

export async function createGmCall(
  tableId: string,
  call: Omit<GmCall, 'id' | 'tableId' | 'status' | 'criadaEm'>,
  secret: Omit<GmCallSecret, 'id'>,
) {
  const id = newId()
  const batch = writeBatch(requireDb())
  batch.set(doc(callsCol(tableId), id), stripUndefined({ ...call, id, tableId, status: 'aguardando', criadaEm: Date.now() }))
  batch.set(doc(callSecretsCol(tableId), id), stripUndefined({ ...secret, id }))
  await batch.commit()
  return id
}

export async function deleteGmCall(tableId: string, id: string) {
  const batch = writeBatch(requireDb())
  batch.delete(doc(callsCol(tableId), id))
  batch.delete(doc(callSecretsCol(tableId), id))
  await batch.commit()
}

export async function cancelGmCall(tableId: string, id: string) {
  await updateDoc(doc(callsCol(tableId), id), { status: 'cancelada' })
}

/** Mestre: as últimas 60 chamadas da mesa. */
export function listenGmCalls(tableId: string, cb: (calls: GmCall[]) => void) {
  return onSnapshot(
    query(callsCol(tableId), orderBy('criadaEm', 'desc'), limit(60)),
    (snap) => cb(snap.docs.map((d) => d.data() as GmCall)),
    (err) => console.error('Erro ao observar os testes pedidos', err),
  )
}

/** Jogador: só as dele (a regra não deixa ler as dos outros). */
export function listenMyGmCalls(tableId: string, uid: string, cb: (calls: GmCall[]) => void) {
  return onSnapshot(
    query(callsCol(tableId), where('ownerUid', '==', uid)),
    (snap) => cb(snap.docs.map((d) => d.data() as GmCall).sort((a, b) => b.criadaEm - a.criadaEm)),
    (err) => console.error('Erro ao observar os testes pedidos', err),
  )
}

export function listenGmCallSecrets(tableId: string, cb: (secrets: GmCallSecret[]) => void) {
  return onSnapshot(
    callSecretsCol(tableId),
    (snap) => cb(snap.docs.map((d) => d.data() as GmCallSecret)),
    (err) => console.error('Erro ao observar os segredos dos testes', err),
  )
}

/** O jogador apertou "Rolar". */
export async function askToRollGmCall(tableId: string, id: string) {
  await updateDoc(doc(callsCol(tableId), id), { status: 'rolando', pedidaEm: Date.now() })
}

/** O jogador disse com quem fica cada item achado. */
export async function chooseGmCallDestinations(tableId: string, id: string, destinos: Record<string, string>) {
  await updateDoc(doc(callsCol(tableId), id), { status: 'distribuindo', destinos })
}

/**
 * O aparelho do Mestre rola e resolve. Transação: se o Mestre tiver duas abas
 * abertas, só uma rola. Devolve null se outra já resolveu ou se foi cancelada.
 */
export async function resolveGmCall(
  tableId: string,
  id: string,
  compute: (call: GmCall, secret: GmCallSecret) => CallResult,
  statusAfter: (r: CallResult) => CallStatus,
): Promise<{ call: GmCall; result: CallResult } | null> {
  return runTransaction(requireDb(), async (tx) => {
    const ref = doc(callsCol(tableId), id)
    const snap = await tx.get(ref)
    if (!snap.exists()) return null
    const call = snap.data() as GmCall
    if (call.status !== 'rolando') return null
    const sec = await tx.get(doc(callSecretsCol(tableId), id))
    const secret = (sec.exists() ? sec.data() : { id, dificuldade: 13 }) as GmCallSecret
    const result = compute(call, secret)
    tx.update(ref, stripUndefined({ status: statusAfter(result), resultado: result, resolvidaEm: Date.now() }))
    return { call, result }
  })
}

/** O aparelho do Mestre pega a entrega para si (uma vez só) antes de mexer nas fichas. */
export async function claimGmCallDelivery(tableId: string, id: string, entregues: { nome: string; para: string }[]) {
  return runTransaction(requireDb(), async (tx) => {
    const ref = doc(callsCol(tableId), id)
    const snap = await tx.get(ref)
    if (!snap.exists() || (snap.data() as GmCall).status !== 'distribuindo') return false
    tx.update(ref, { status: 'concluida', entregues })
    return true
  })
}

/** Erro de um listener: registra no console sem derrubar a tela. */
function onErr(what: string) {
  return (err: Error) => console.error(`Erro ao observar: ${what}`, err)
}

// ---------- Call de voz ----------
//
// Presença em `voz/{uid}` (cada um escreve a sua) e sinais de conexão em
// `vozSinais` (oferta e resposta WebRTC, cada uma endereçada a uma pessoa e a
// uma sessão dela). O áudio em si nunca passa pelo banco.

export function vozCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'voz')
}

export async function entrarNaVoz(tableId: string, p: ParticipanteDeVoz) {
  await setDoc(doc(vozCol(tableId), p.uid), stripUndefined(p))
}

export async function atualizarMinhaVoz(tableId: string, uid: string, patch: Partial<ParticipanteDeVoz>) {
  await updateDoc(doc(vozCol(tableId), uid), stripUndefined(patch))
}

export async function sairDaVoz(tableId: string, uid: string) {
  await deleteDoc(doc(vozCol(tableId), uid))
}

export function listenVoz(tableId: string, cb: (l: ParticipanteDeVoz[]) => void) {
  return onSnapshot(vozCol(tableId), (snap) => cb(snap.docs.map((d) => d.data() as ParticipanteDeVoz)), onErr('call de voz'))
}

/** Uma oferta ou resposta de conexão, de uma sessão para outra. */
export interface SinalDeVoz {
  id: string
  de: string
  para: string
  sessaoDe: string
  sessaoPara: string
  tipo: 'oferta' | 'resposta'
  sdp: string
  criadoEm: number
}

export async function enviarSinal(tableId: string, s: Omit<SinalDeVoz, 'id'>) {
  const id = newId()
  await setDoc(doc(requireDb(), 'tables', tableId, 'vozSinais', id), { ...s, id })
}

/** Os sinais endereçados a mim. A regra do banco só deixa ler o que é meu. */
export function listenMeusSinais(tableId: string, uid: string, cb: (l: SinalDeVoz[]) => void) {
  const q = query(collection(requireDb(), 'tables', tableId, 'vozSinais'), where('para', '==', uid))
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => d.data() as SinalDeVoz)), onErr('sinais da call'))
}

export async function apagarSinal(tableId: string, id: string) {
  await deleteDoc(doc(requireDb(), 'tables', tableId, 'vozSinais', id)).catch(() => undefined)
}

/** A minha ficha ao vivo: o nome na call acompanha (ficha devolvida, renomeada). */
export function listenMinhaFicha(tableId: string, uid: string, cb: (c: Character | null) => void) {
  const q = query(charactersCol(tableId), where('ownerUid', '==', uid), limit(5))
  return onSnapshot(
    q,
    (snap) => {
      const fichas = snap.docs.map((d) => d.data() as Character)
      cb(fichas[0] ?? null)
    },
    onErr('ficha da call'),
  )
}

// Controles do mestre. `vozMestre/estado` todos leem (quem está silenciado);
// `vozPrivado` e `vozPedidos` só o mestre e o próprio jogador leem — a
// conversa a sós é secreta.

export interface EstadoDoMestreNaVoz {
  silenciados?: string[]
  /** Ambiente da cena: vale para a voz de todos na call. */
  ambiente?: AmbienteDeVoz | null
}

export async function definirAmbienteDeVoz(tableId: string, ambiente: AmbienteDeVoz | null) {
  await setDoc(doc(requireDb(), 'tables', tableId, 'vozMestre', 'estado'), { ambiente: ambiente ?? deleteField() }, { merge: true })
}

export function listenEstadoDoMestreNaVoz(tableId: string, cb: (e: EstadoDoMestreNaVoz) => void) {
  return onSnapshot(
    doc(requireDb(), 'tables', tableId, 'vozMestre', 'estado'),
    (snap) => cb(snap.exists() ? (snap.data() as EstadoDoMestreNaVoz) : {}),
    onErr('controles da call'),
  )
}

export async function silenciarNaVoz(tableId: string, uid: string, silenciar: boolean) {
  await setDoc(
    doc(requireDb(), 'tables', tableId, 'vozMestre', 'estado'),
    { silenciados: silenciar ? arrayUnion(uid) : arrayRemove(uid) },
    { merge: true },
  )
}

/** O mestre abre uma conversa a sós (fechando a que houver). */
export async function abrirConversaASos(tableId: string, uid: string, abertas: readonly ConversaASos[]) {
  const batch = writeBatch(requireDb())
  for (const c of abertas) if (c.uid !== uid) batch.delete(doc(requireDb(), 'tables', tableId, 'vozPrivado', c.uid))
  batch.set(doc(requireDb(), 'tables', tableId, 'vozPrivado', uid), { uid, desde: Date.now() })
  batch.delete(doc(requireDb(), 'tables', tableId, 'vozPedidos', uid))
  await batch.commit()
}

export async function fecharConversaASos(tableId: string, uid: string) {
  await deleteDoc(doc(requireDb(), 'tables', tableId, 'vozPrivado', uid))
}

/** Mestre: todas as conversas a sós. */
export function listenConversasASos(tableId: string, cb: (l: ConversaASos[]) => void) {
  return onSnapshot(
    collection(requireDb(), 'tables', tableId, 'vozPrivado'),
    (snap) => cb(snap.docs.map((d) => d.data() as ConversaASos)),
    onErr('conversa a sós'),
  )
}

/** Jogador: só a própria (é tudo o que a regra deixa ler). */
export function listenMinhaConversaASos(tableId: string, uid: string, cb: (l: ConversaASos[]) => void) {
  return onSnapshot(
    doc(requireDb(), 'tables', tableId, 'vozPrivado', uid),
    (snap) => cb(snap.exists() ? [snap.data() as ConversaASos] : []),
    onErr('conversa a sós'),
  )
}

export interface PedidoDeConversa {
  uid: string
  nome: string
  em: number
}

export async function pedirConversaASos(tableId: string, p: PedidoDeConversa) {
  await setDoc(doc(requireDb(), 'tables', tableId, 'vozPedidos', p.uid), p)
}

export async function cancelarPedidoDeConversa(tableId: string, uid: string) {
  await deleteDoc(doc(requireDb(), 'tables', tableId, 'vozPedidos', uid))
}

export function listenPedidosDeConversa(tableId: string, cb: (l: PedidoDeConversa[]) => void) {
  return onSnapshot(
    collection(requireDb(), 'tables', tableId, 'vozPedidos'),
    (snap) => cb(snap.docs.map((d) => d.data() as PedidoDeConversa)),
    onErr('pedidos de conversa'),
  )
}

export function listenMeuPedidoDeConversa(tableId: string, uid: string, cb: (p: PedidoDeConversa | null) => void) {
  return onSnapshot(
    doc(requireDb(), 'tables', tableId, 'vozPedidos', uid),
    (snap) => cb(snap.exists() ? (snap.data() as PedidoDeConversa) : null),
    onErr('pedido de conversa'),
  )
}

// ---------- Imagem na tela ----------

/** Mora em `scene/*`: todos leem, só o Mestre escreve (regra da cena). */
const screenImageDoc = (tableId: string) => doc(requireDb(), 'tables', tableId, 'scene', 'telao')

export async function showScreenImage(tableId: string, image: Omit<ScreenImage, 'updatedAt'>) {
  await setDoc(screenImageDoc(tableId), stripUndefined({ ...image, updatedAt: Date.now() }))
}

/** "Fechar para todos": apaga o documento. */
export async function closeScreenImage(tableId: string) {
  await deleteDoc(screenImageDoc(tableId))
}

export function listenScreenImage(tableId: string, cb: (image: ScreenImage | null) => void) {
  return onSnapshot(
    screenImageDoc(tableId),
    (snap) => cb(snap.exists() ? (snap.data() as ScreenImage) : null),
    (err) => console.error('Erro ao observar a imagem na tela', err),
  )
}

export function listenScene(tableId: string, cb: (scene: Scene | null) => void) {
  return onSnapshot(
    sceneDoc(tableId),
    (snap) => cb(snap.exists() ? (snap.data() as Scene) : null),
    (err) => console.error('Erro ao observar a cena', err),
  )
}

// ---------- Modo apresentação ----------

/**
 * A história no ar mora ao lado da cena, num documento que todos leem (a regra
 * de `scene/*`: todos leem, só o Mestre escreve) — e não na biblioteca, que é
 * bastidor do Mestre. Por isso os slides são COPIADOS para cá ao apresentar, e
 * sem as notas: o jogador vê o que está sendo contado, nunca o resto.
 */
export function storyShowDoc(tableId: string) {
  return doc(requireDb(), 'tables', tableId, 'scene', 'story')
}

export async function setStoryShow(tableId: string, show: StoryShow) {
  await setDoc(storyShowDoc(tableId), stripUndefined({ ...show, updatedAt: Date.now() }))
}

export async function updateStoryShow(tableId: string, patch: Partial<StoryShow>) {
  await setDoc(storyShowDoc(tableId), stripUndefined({ ...patch, updatedAt: Date.now() }), { merge: true })
}

export function listenStoryShow(tableId: string, cb: (show: StoryShow | null) => void) {
  return onSnapshot(
    storyShowDoc(tableId),
    (snap) => cb(snap.exists() ? (snap.data() as StoryShow) : null),
    (err) => console.error('Erro ao observar a apresentação', err),
  )
}

// ---------- Biblioteca de mapas e tokens da mesa ----------

export function sceneLibraryCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'sceneLibrary')
}

export async function addSceneLibraryItem(tableId: string, item: Omit<SceneLibraryItem, 'id'>): Promise<SceneLibraryItem> {
  const id = newId()
  const full: SceneLibraryItem = { ...item, id }
  await setDoc(doc(sceneLibraryCol(tableId), id), stripUndefined(full))
  return full
}

// ---------- Pastas ----------

/** As coleções da mesa cujos itens podem estar numa pasta. */
export type FolderCollection = 'sceneLibrary' | 'npcs' | 'characters'

/** Um item para uma pasta. Vazio = solto: o campo sai do documento. */
export async function moveToFolder(tableId: string, col: FolderCollection, id: string, path: string | undefined) {
  await updateDoc(doc(requireDb(), 'tables', tableId, col, id), { folder: folderToSave(path) ?? deleteField() })
}

/**
 * Renomeia ou move uma pasta: troca o começo do caminho em todos os itens
 * dela, subpastas incluídas, numa escrita só — ninguém vê a pasta pela metade.
 */
export async function moveFolder(
  tableId: string,
  col: FolderCollection,
  items: readonly { id: string; folder?: string }[],
  from: string,
  to: string,
) {
  const batch = writeBatch(requireDb())
  let n = 0
  for (const i of items) {
    const next = pathAfterMove(i.folder, from, to)
    if (next === null) continue
    batch.update(doc(requireDb(), 'tables', tableId, col, i.id), { folder: next || deleteField() })
    n++
  }
  if (n > 0) await batch.commit()
}

export async function deleteSceneLibraryItem(tableId: string, itemId: string) {
  await deleteDoc(doc(sceneLibraryCol(tableId), itemId))
}

export async function updateSceneLibraryItem(tableId: string, itemId: string, patch: Partial<SceneLibraryItem>) {
  await updateDoc(doc(sceneLibraryCol(tableId), itemId), stripUndefined(patch))
}

export function listenSceneLibrary(tableId: string, cb: (items: SceneLibraryItem[]) => void) {
  return onSnapshot(query(sceneLibraryCol(tableId), orderBy('createdAt', 'asc')), (snap) => {
    cb(snap.docs.map((d) => d.data() as SceneLibraryItem))
  })
}

// ---------- Super administração (todas as mesas) ----------

/** Só existe para quem foi marcado como super administrador pelo Admin SDK. */
export async function isSuperAdmin(uid: string): Promise<boolean> {
  const snap = await getDoc(doc(requireDb(), 'superAdmins', uid))
  return snap.exists()
}

/** Lista de todas as mesas do sistema — negada pelas regras a quem não é admin. */
export function listenAllTables(cb: (tables: GameTable[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(collection(requireDb(), 'tables'), orderBy('createdAt', 'desc')),
    (snap) => cb(snap.docs.map((d) => d.data() as GameTable)),
    (err) => onError?.(err),
  )
}

/** Quantos documentos existem em cada parte de uma mesa (visão do admin). */
export async function countTableContents(tableId: string): Promise<{ characters: number; npcs: number; log: number }> {
  const [chars, npcs, log] = await Promise.all([
    getDocs(charactersCol(tableId)),
    getDocs(npcsCol(tableId)),
    getDocs(query(logCol(tableId), limit(500))),
  ])
  return { characters: chars.size, npcs: npcs.size, log: log.size }
}

const TABLE_SUBCOLLECTIONS = [
  'characters',
  'npcs',
  'log',
  'secretRolls',
  'rollRequests',
  'scene',
  'sceneLibrary',
  'monsterImages',
  'customItems',
  'pings',
  'audioTracks',
  'chat',
  'chamadas',
  'chamadasMestre',
  'voz',
  'vozSinais',
  'vozMestre',
  'vozPrivado',
  'vozPedidos',
]

/**
 * Apaga a mesa inteira. O Firestore não apaga subcoleções em cascata, então
 * varremos cada uma antes de remover o documento da mesa.
 */
export async function deleteTableCompletely(tableId: string): Promise<void> {
  const database = requireDb()
  for (const sub of TABLE_SUBCOLLECTIONS) {
    const snap = await getDocs(collection(database, 'tables', tableId, sub))
    if (sub === 'characters') {
      for (const c of snap.docs) {
        const notes = await getDocs(collection(c.ref, 'notes'))
        await Promise.all(notes.docs.map((d) => deleteDoc(d.ref)))
      }
    }
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
  }
  await deleteDoc(doc(database, 'tables', tableId))
}

// ---------- Memória de imagens por nome de criatura ----------

export function monsterImagesCol(tableId: string) {
  return collection(requireDb(), 'tables', tableId, 'monsterImages')
}

/** Lembra a imagem usada para este nome de criatura, para preencher
 * automaticamente da próxima vez que for adicionada (bestiário ou personalizada). */
export async function setMonsterImage(tableId: string, name: string, url: string) {
  const nameLower = name.trim().toLowerCase()
  if (!nameLower) return
  const entry: MonsterImageEntry = { nameLower, name: name.trim(), url, updatedAt: Date.now() }
  await setDoc(doc(monsterImagesCol(tableId), nameLower), stripUndefined(entry))
}

export function listenMonsterImages(tableId: string, cb: (images: Record<string, string>) => void) {
  return onSnapshot(monsterImagesCol(tableId), (snap) => {
    const map: Record<string, string> = {}
    snap.docs.forEach((d) => {
      const data = d.data() as MonsterImageEntry
      if (data.url) map[data.nameLower] = data.url
    })
    cb(map)
  })
}
