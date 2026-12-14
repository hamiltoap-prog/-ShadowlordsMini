import { AUDIO_KIND_LABELS, DEFAULT_AUDIO_VOLUME } from '../types'
import type { AudioTrack, Scene, SceneAudio } from '../types'
import type { AudioPlan, AudioVolumes } from '../lib/tableAudio'
import type { AudioStatus } from './TableAudio'
import { Badge, Button, Select } from './ui'
import { ComIcone, Icone } from './Icone'

/**
 * Controle rápido do som na tela de jogo.
 *
 * Duas formas:
 * - `bar`: o que vai na barra fina de cima, para todo mundo — o botão de
 *   liberar o áudio (sem um gesto, o navegador não deixa tocar), o aviso de
 *   combate e qualquer falha, escrita, em vez de virar silêncio;
 * - `panel`: a aba Som do Mestre, onde ele escolhe as faixas e os volumes.
 *
 * Ambientação e clima são uma de cada — escolher outra troca a que estava.
 */
export function SceneAudioBar({
  mode = 'panel',
  isGM,
  tracks,
  scene,
  plan,
  volumes,
  enabled,
  statuses,
  onEnable,
  onDisable,
  onPatchAudio,
  remote = false,
}: {
  mode?: 'bar' | 'panel'
  /** Controle remoto (o tablet do Mestre): escolhe as faixas, mas não toca
   *  nada aqui — sem o botão de ligar o som. */
  remote?: boolean
  isGM: boolean
  tracks: AudioTrack[]
  scene: Scene
  plan: AudioPlan
  volumes: AudioVolumes
  enabled: boolean
  /** Como cada canal está agora — para um erro aparecer em vez de silêncio. */
  statuses: Record<string, AudioStatus>
  onEnable: () => void
  onDisable: () => void
  onPatchAudio: (patch: Partial<SceneAudio>) => void
}) {
  const ambienceOptions = tracks.filter((t) => t.kind === 'ambience')
  const moodOptions = tracks.filter((t) => t.kind === 'mood')
  const hasAnything = tracks.length > 0

  if (!hasAnything && !isGM) return null

  const nowPlaying = [plan.combat?.label, plan.ambience?.label, plan.mood?.label].filter(Boolean).join(' + ')
  // Um canal que falhou precisa dizer o que houve: silêncio sem explicação foi
  // o que mais atrapalhou nos primeiros testes.
  const problems = Object.entries(statuses)
    .filter(([, s]) => s.state === 'error' && s.message)
    .map(([, s]) => s.message as string)

  if (mode === 'bar') {
    // Sem nenhuma faixa na mesa, o botão de som na barra seria só ruído.
    if (!hasAnything) return null
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        {enabled ? (
          <Button className="px-2 py-1 text-xs" onClick={onDisable} title="Silenciar só na sua tela">
            <Icone nome="mudo" titulo="Silenciar" />
          </Button>
        ) : (
          <Button
            variant="primary"
            className="px-2 py-1 text-xs"
            onClick={onEnable}
            title="O navegador exige um clique para liberar o áudio"
          >
            <ComIcone nome="som">Ligar o som</ComIcone>
          </Button>
        )}
        {plan.combatTakeover && <Badge tone="bad">
            <ComIcone nome="espadas">combate</ComIcone>
          </Badge>}
        {enabled && problems.length > 0 && (
          <span data-audio-problem="" title={problems.join('\n')} className="max-w-[16rem] truncate text-xs text-red-300">
            <Icone nome="alerta" /> {problems[0]}
          </span>
        )}
      </span>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] uppercase tracking-[0.14em] text-purple-400/60">Som</span>

      {remote ? (
        <span className="text-xs text-purple-300/60">toca na tela de jogo, não aqui</span>
      ) : enabled ? (
        <Button className="text-xs" onClick={onDisable} title="Silenciar só na sua tela">
          <ComIcone nome="mudo">Silenciar aqui</ComIcone>
        </Button>
      ) : (
        <Button variant="primary" className="text-xs" onClick={onEnable} title="O navegador exige um clique para liberar o áudio">
          <ComIcone nome="som">Ligar o som</ComIcone>
        </Button>
      )}

      {plan.combatTakeover && <Badge tone="bad">
          <ComIcone nome="espadas">trilha de combate</ComIcone>
        </Badge>}
      {(enabled || remote) && nowPlaying && problems.length === 0 && (
        <span className="text-xs text-purple-300/60">tocando: {nowPlaying}</span>
      )}
      {enabled &&
        problems.map((p, i) => (
          <span key={i} className="text-xs text-red-300">
            <Icone nome="alerta" /> {p}
          </span>
        ))}
      {!hasAnything && isGM && (
        <span className="text-xs text-purple-400/50">Nenhuma faixa ainda — monte a Mesa de Som no painel.</span>
      )}

      {isGM && hasAnything && (
        <>
          <label className="flex items-center gap-1.5 text-xs text-purple-200">
            {AUDIO_KIND_LABELS.ambience}
            <Select
              value={scene.audio?.ambienceId ?? ''}
              onChange={(e) => onPatchAudio({ ambienceId: e.target.value || undefined })}
              className="w-auto min-w-[8rem] text-xs"
            >
              <option value="">— silêncio —</option>
              {ambienceOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-purple-200">
            {AUDIO_KIND_LABELS.mood}
            <Select
              value={scene.audio?.moodId ?? ''}
              onChange={(e) => onPatchAudio({ moodId: e.target.value || undefined })}
              className="w-auto min-w-[8rem] text-xs"
            >
              <option value="">— silêncio —</option>
              {moodOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </label>

          <VolumeSlider
            label="amb."
            value={volumes.ambience}
            onChange={(v) => onPatchAudio({ ambienceVolume: v })}
          />
          <VolumeSlider label="clima" value={volumes.mood} onChange={(v) => onPatchAudio({ moodVolume: v })} />
          <VolumeSlider label="combate" value={volumes.combat} onChange={(v) => onPatchAudio({ combatVolume: v })} />
        </>
      )}
    </div>
  )
}

function VolumeSlider({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) {
  return (
    <label className="flex items-center gap-1 text-[11px] text-purple-300/70" title={`Volume de ${label}`}>
      {label}
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round((value ?? DEFAULT_AUDIO_VOLUME) * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="w-20"
        data-volume={label}
      />
    </label>
  )
}
