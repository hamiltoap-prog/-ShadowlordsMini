import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CombatTracker } from '../components/CombatTracker'
import { ConditionsBadges } from '../components/ConditionsBadges'
import { GMDiceRoller } from '../components/GMDiceRoller'
import { GmCallResolver, GmCallsPanel } from '../components/GmCalls'
import { PainelDaCall } from '../components/voz/PainelDaCall'
import { Portrait } from '../components/Portrait'
import { SceneAudioBar } from '../components/SceneAudioBar'
import { ScreenImageControl, useScreenImage } from '../components/ScreenImage'
import { FloatingSheet, RequestsPopup } from '../components/sceneWindows'
import { Badge, Button, Card, SectionTitle } from '../components/ui'
import { resolveCreaturePortrait } from '../data/creatureArt'
import { firebaseConfigured } from '../firebase'
import { useAuth } from '../hooks/useAuth'
import { useGmScene } from '../hooks/useGmScene'
import { planSceneSwitch } from '../lib/encounters'
import { newId } from '../lib/id'
import { openLibraryItem, snapshotOf } from '../lib/sceneLibrary'
import {
  addSceneLibraryItem,
  applyNpcPatches,
  listenAudioTracks,
  listenCharacters,
  listenNPCs,
  listenSceneLibrary,
  listenTable,
  updateTable,
} from '../lib/store'
import { resolveAudioPlan, resolveVolumes } from '../lib/tableAudio'
import type { AudioTrack, Character, GameTable, NPC, Scene, SceneAudio, SceneLibraryItem, SceneToken, TimeOfDay } from '../types'
import { ComIcone, Icone } from '../components/Icone'
import { combatEntriesInScene } from '../lib/combatScene'

type ControlTab = 'cena' | 'combate' | 'som' | 'testes' | 'dados' | 'cenas' | 'imagem'
const TABS: [ControlTab, string][] = [
  ['cena', 'Cena'],
  ['combate', 'Combate'],
  ['som', 'Som'],
  ['testes', 'Testes'],
  ['dados', 'Dados'],
  ['cenas', 'Cenas'],
  ['imagem', 'Imagem'],
]

/**
 * Controle do Mestre: uma terceira tela (tablet ou celular) só de botões
 * grandes, sem o mapa — para conduzir a cena sem sair da tela de jogo do
 * computador. Grava pelos mesmos caminhos da tela de jogo.
 *
 * Esta tela NÃO toca som: o som da mesa sai da tela de jogo, e tocar aqui
 * também dobraria a música na mesma sala.
 */
export function ControlPage() {
  const { code = '' } = useParams()
  const tableId = code.toUpperCase()
  const { uid, loading } = useAuth()
  const [table, setTable] = useState<GameTable | null | undefined>(undefined)

  useEffect(() => {
    if (!firebaseConfigured || !uid) return
    return listenTable(tableId, setTable)
  }, [tableId, uid])

  if (loading || !uid || table === undefined) return <p className="p-8 text-center text-purple-300/60">Carregando…</p>
  if (!table) return <p className="p-8 text-center text-red-300">Mesa não encontrada.</p>
  if (table.gmUid !== uid) {
    return (
      <p data-controle-negado="" className="p-8 text-center text-purple-200">
        Esta tela é só do Mestre.
      </p>
    )
  }
  return <GmControl table={table} uid={uid} />
}

function GmControl({ table, uid }: { table: GameTable; uid: string }) {
  const tableId = table.id
  const [tab, setTab] = useState<ControlTab>('cena')
  const [characters, setCharacters] = useState<Character[]>([])
  const [npcs, setNpcs] = useState<NPC[]>([])
  const [library, setLibrary] = useState<SceneLibraryItem[]>([])
  const [tracks, setTracks] = useState<AudioTrack[]>([])
  const [sheet, setSheet] = useState<string | null>(null)
  const { scene, sceneRef, persist } = useGmScene(tableId, true)
  const screenImage = useScreenImage(tableId)

  useEffect(() => listenCharacters(tableId, setCharacters), [tableId])
  useEffect(() => listenNPCs(tableId, setNpcs), [tableId])
  useEffect(() => listenSceneLibrary(tableId, setLibrary), [tableId])
  useEffect(() => listenAudioTracks(tableId, setTracks), [tableId])

  const patch = (p: Partial<Scene>) => persist({ ...sceneRef.current, ...p })
  const updateToken = (id: string, p: Partial<SceneToken>) =>
    persist({ ...sceneRef.current, tokens: sceneRef.current.tokens.map((t) => (t.id === id ? { ...t, ...p } : t)) })

  function switchScene(next: Scene) {
    const plan = planSceneSwitch(sceneRef.current, next, npcs)
    void applyNpcPatches(tableId, plan.npcPatches).catch((err) => console.error('Erro ao guardar o encontro', err))
    persist(plan.scene)
  }

  return (
    <div className="controle-grande mx-auto flex max-w-3xl flex-col gap-3 p-3 pb-24" data-controle="">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="font-serif text-xl text-purple-100">{table.name}</h1>
        <Badge>controle do Mestre</Badge>
        {scene?.revealed ? <Badge tone="good">cena no ar</Badge> : <Badge>tela de espera</Badge>}
        {table.combatActive && <Badge tone="bad">em combate</Badge>}
      </header>
      <nav className="flex flex-wrap gap-1" data-controle-tabs="">
        {TABS.map(([k, name]) => (
          <button
            key={k}
            data-controle-tab={k}
            onClick={() => setTab(k)}
            className={`flex-1 border px-3 text-sm font-semibold uppercase tracking-[0.08em] ${
              tab === k
                ? 'border-[color:var(--gold)] bg-[color:var(--gold-deep)] text-[color:var(--gold-bright)]'
                : 'border-purple-800/60 text-purple-200'
            }`}
          >
            {name}
          </button>
        ))}
      </nav>

      {scene === undefined ? (
        <p className="text-purple-300/60">Carregando a cena…</p>
      ) : (
        <section data-controle-section={tab}>
          {tab === 'cena' && (
            <SceneTab
              table={table}
              scene={scene ?? sceneRef.current}
              characters={characters}
              npcs={npcs}
              onPatch={patch}
              onUpdateToken={updateToken}
              onOpenSheet={setSheet}
            />
          )}
          {tab === 'combate' && (
            <CombatTracker
              table={table}
              characters={characters}
              npcs={npcs}
              inScene={combatEntriesInScene((scene ?? sceneRef.current).tokens)}
              onOpenSheet={setSheet}
            />
          )}
          {tab === 'som' && (
            <Card className="p-3">
              <SceneAudioBar
                mode="panel"
                remote
                isGM
                tracks={tracks}
                scene={scene ?? sceneRef.current}
                plan={resolveAudioPlan(table, scene ?? sceneRef.current, tracks)}
                volumes={resolveVolumes(scene ?? sceneRef.current)}
                enabled={false}
                statuses={{}}
                onEnable={() => {}}
                onDisable={() => {}}
                onPatchAudio={(p: Partial<SceneAudio>) => patch({ audio: { ...sceneRef.current.audio, ...p } })}
              />
            </Card>
          )}
          {tab === 'testes' && <GmCallsPanel table={table} characters={characters} />}
          {tab === 'dados' && <GMDiceRoller table={table} />}
          {tab === 'cenas' && (
            <ScenesTab tableId={tableId} scene={scene ?? sceneRef.current} library={library} onSwitch={switchScene} />
          )}
          {tab === 'imagem' && (
            <Card className="flex flex-col gap-3 p-3">
              <ScreenImageControl tableId={tableId} current={screenImage} />
              {screenImage && (
                <div className="flex flex-col items-center gap-1">
                  <p className="text-xs uppercase tracking-[0.12em] text-purple-400/60">No ar agora</p>
                  <img src={screenImage.src} alt="" className="max-h-48 max-w-full object-contain" />
                  {screenImage.legenda && <p className="text-sm text-purple-200">{screenImage.legenda}</p>}
                </div>
              )}
            </Card>
          )}
        </section>
      )}

      <RequestsPopup table={table} characters={characters} />
      <GmCallResolver tableId={table.id} />
      <PainelDaCall />
      {sheet && (
        <FloatingSheet
          table={table}
          entry={sheet}
          isGM
          uid={uid}
          characters={characters}
          npcs={npcs}
          onClose={() => setSheet(null)}
          place="inset-2 sm:inset-6"
        />
      )}
    </div>
  )
}

function SceneTab({
  table,
  scene,
  characters,
  npcs,
  onPatch,
  onUpdateToken,
  onOpenSheet,
}: {
  table: GameTable
  scene: Scene
  characters: Character[]
  npcs: NPC[]
  onPatch: (p: Partial<Scene>) => void
  onUpdateToken: (id: string, p: Partial<SceneToken>) => void
  onOpenSheet: (entry: string) => void
}) {
  const timeOfDay: TimeOfDay = scene.timeOfDay ?? 'day'
  const lit = scene.locationLit ?? true
  const active =
    table.combatActive && table.combatOrder.length ? table.combatOrder[table.combatTurnIndex % table.combatOrder.length] : undefined
  const onBoard = scene.tokens.filter((t) => t.onBoard !== false)
  const tray = scene.tokens.filter((t) => t.onBoard === false)
  const linked = onBoard.filter((t) => t.refType && t.refId)
  const loose = onBoard.filter((t) => !t.refType || !t.refId)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <Button variant={scene.revealed ? 'danger' : 'primary'} onClick={() => onPatch({ revealed: !scene.revealed })} data-toggle-revealed="">
          {scene.revealed ? 'Tirar do ar' : 'Pôr no ar'}
        </Button>
        <Button
          onClick={() => onPatch({ timeOfDay: timeOfDay === 'day' ? 'night' : 'day', locationLit: timeOfDay !== 'day' })}
          data-toggle-day=""
        >
          {timeOfDay === 'day' ? <ComIcone nome="lua">Anoitecer</ComIcone> : <ComIcone nome="sol">Amanhecer</ComIcone>}
        </Button>
        <Button onClick={() => onPatch({ locationLit: !lit })}>{lit ? 'Escurecer local' : 'Iluminar local'}</Button>
        <Button
          variant={table.playersMoveTokens ? 'primary' : 'secondary'}
          onClick={() => void updateTable(table.id, { playersMoveTokens: !table.playersMoveTokens })}
        >
          {table.playersMoveTokens ? 'Jogadores movem: sim' : 'Jogadores movem: não'}
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {linked.map((t) => {
          const char = t.refType === 'character' ? characters.find((c) => c.id === t.refId) : undefined
          const npc = t.refType === 'npc' ? npcs.find((n) => n.id === t.refId) : undefined
          const name = char?.name ?? npc?.name ?? t.label
          const hp = char?.hp ?? npc?.hp
          const entry = `${t.refType === 'character' ? 'char' : 'npc'}:${t.refId}`
          const isTurn = entry === active
          return (
            <Card
              key={t.id}
              className={`flex items-center gap-3 p-2 ${isTurn ? '!border-[color:var(--gold)]' : ''} ${t.hidden ? 'opacity-70' : ''}`}
            >
              <div data-controle-card={name} className="contents">
                <Portrait url={char?.portraitUrl ?? resolveCreaturePortrait(name, npc?.portraitUrl ?? t.imageUrl)} name={name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-purple-100">
                    {isTurn && '▶ '}
                    {name}
                    {t.hidden && <span className="text-xs text-purple-400/70"> · oculta</span>}
                  </p>
                  {hp && (
                    <p className="text-xs text-purple-300/70">
                      PV {hp.current}/{hp.max}
                    </p>
                  )}
                  {char && <ConditionsBadges conditions={char.conditions ?? []} />}
                </div>
                <div className="flex flex-col gap-1">
                  <Button className="px-2 text-[11px]" onClick={() => onOpenSheet(entry)}>
                    Ficha
                  </Button>
                  <Button
                    className="px-2 text-[11px]"
                    onClick={() => onUpdateToken(t.id, { hidden: t.hidden ? undefined : true })}
                    data-controle-hide={name}
                  >
                    {t.hidden ? 'Revelar' : 'Ocultar'}
                  </Button>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
      {linked.length === 0 && <p className="text-sm text-purple-300/60">Nenhum personagem ou criatura no mapa.</p>}

      {(loose.length > 0 || tray.length > 0) && (
        <Card className="flex flex-col gap-2 p-3 text-sm">
          {loose.length > 0 && (
            <>
              <SectionTitle>Peças soltas</SectionTitle>
              {loose.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-purple-100">{t.label}</span>
                  <Button className="px-2 text-[11px]" onClick={() => onUpdateToken(t.id, { hidden: t.hidden ? undefined : true })}>
                    {t.hidden ? 'Revelar' : 'Ocultar'}
                  </Button>
                </div>
              ))}
            </>
          )}
          {tray.length > 0 && (
            <>
              <SectionTitle>Bandeja</SectionTitle>
              <p className="text-xs text-purple-300/60">Posicione no computador, na tela de jogo.</p>
              {tray.map((t) => (
                <span key={t.id} className="text-purple-200">
                  <Icone nome="teatro" /> {t.label}
                </span>
              ))}
            </>
          )}
        </Card>
      )}

      <AddToTray characters={characters} npcs={npcs} gmUid={table.gmUid} scene={scene} onPatch={onPatch} />
    </div>
  )
}

/** "Adicionar peça" aqui vai para a bandeja: a posição o Mestre decide no computador. */
function AddToTray({
  characters,
  npcs,
  gmUid,
  scene,
  onPatch,
}: {
  characters: Character[]
  npcs: NPC[]
  gmUid: string
  scene: Scene
  onPatch: (p: Partial<Scene>) => void
}) {
  const [open, setOpen] = useState(false)
  const inScene = new Set(scene.tokens.map((t) => `${t.refType}:${t.refId}`))
  const options = [
    ...characters.map((c) => ({
      key: `character:${c.id}`,
      label: c.name,
      token: { label: c.name, imageUrl: c.portraitUrl, kind: c.ownerUid === gmUid ? ('npc' as const) : ('pc' as const), refType: 'character' as const, refId: c.id },
    })),
    ...npcs.map((n) => ({
      key: `npc:${n.id}`,
      label: n.name,
      token: { label: n.name, imageUrl: resolveCreaturePortrait(n.name, n.portraitUrl), kind: 'monster' as const, refType: 'npc' as const, refId: n.id },
    })),
  ].filter((o) => !inScene.has(o.key))

  function add(token: Omit<SceneToken, 'id' | 'x' | 'y' | 'size'>) {
    const t: SceneToken = { ...token, id: newId(), x: 0.5, y: 0.5, size: 0.05, squares: 1, onBoard: false }
    onPatch({ tokens: [...scene.tokens, t] })
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} data-controle-add="">
        + Adicionar peça (bandeja)
      </Button>
    )
  }
  return (
    <Card className="flex flex-col gap-2 p-3">
      <div className="flex items-center justify-between">
        <SectionTitle>Adicionar à bandeja</SectionTitle>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        {options.map((o) => (
          <Button key={o.key} onClick={() => add(o.token)} data-controle-add-option={o.label}>
            + {o.label}
          </Button>
        ))}
        {options.length === 0 && <p className="text-sm text-purple-300/60">Todos já estão na cena.</p>}
      </div>
    </Card>
  )
}

function ScenesTab({
  tableId,
  scene,
  library,
  onSwitch,
}: {
  tableId: string
  scene: Scene
  library: SceneLibraryItem[]
  onSwitch: (next: Scene) => void
}) {
  const scenes = library.filter((i) => i.kind === 'map')

  async function newScene() {
    const name = window.prompt('Nome da cena nova')?.trim()
    if (!name) return
    const blank: Scene = { ...scene, backgroundUrl: '', tokens: [], fog: undefined, map: undefined, fromLibraryId: undefined }
    const item = await addSceneLibraryItem(tableId, { kind: 'map', label: name, imageUrl: '', snapshot: snapshotOf(blank), createdAt: Date.now() })
    onSwitch(openLibraryItem(scene, item))
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="primary" onClick={() => void newScene()} data-controle-new-scene="">
        + Nova cena
      </Button>
      {scenes.map((item) => {
        const open = item.id === scene.fromLibraryId
        return (
          <Button
            key={item.id}
            variant={open ? 'primary' : 'secondary'}
            disabled={open}
            onClick={() => onSwitch(openLibraryItem(scene, item))}
            data-controle-scene={item.label}
            className="!justify-start text-left"
          >
            {open ? '● ' : ''}
            {item.label}
          </Button>
        )
      })}
      {scenes.length === 0 && <p className="text-sm text-purple-300/60">Nenhuma cena guardada na biblioteca.</p>}
    </div>
  )
}
