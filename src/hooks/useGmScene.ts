import { useCallback, useEffect, useRef, useState } from 'react'
import { mergeTokens } from '../lib/hiddenTokens'
import { listenScene, listenSceneSecret, saveScene } from '../lib/store'
import type { Scene, SceneToken } from '../types'

const EMPTY: Scene = { backgroundUrl: '', tokens: [], revealed: false, updatedAt: 0 }

/**
 * A cena como o Mestre a vê (pública + ocultas), fora da tela de jogo — o
 * controle do Mestre no tablet usa isto. Grava com o mesmo `saveScene` da
 * tela de jogo; enquanto as ocultas não chegam, grava sem mexer nelas.
 */
export function useGmScene(tableId: string, enabled: boolean) {
  const [visible, setVisible] = useState<Scene | null | undefined>(undefined)
  const [secret, setSecret] = useState<SceneToken[] | null>(null)

  useEffect(() => {
    if (!enabled) return
    return listenScene(tableId, setVisible)
  }, [tableId, enabled])

  useEffect(() => {
    if (!enabled) return
    const stop = listenSceneSecret(tableId, setSecret)
    return () => {
      stop()
      setSecret(null)
    }
  }, [tableId, enabled])

  const scene: Scene | null | undefined =
    visible === undefined
      ? undefined
      : visible
        ? { ...EMPTY, ...visible, tokens: mergeTokens(visible.tokens ?? [], secret ?? []) }
        : null

  const sceneRef = useRef<Scene>(EMPTY)
  const secretLoaded = useRef(false)
  useEffect(() => {
    sceneRef.current = scene ?? EMPTY
    secretLoaded.current = secret !== null
  })

  const persist = useCallback(
    (next: Scene) => {
      sceneRef.current = next
      void saveScene(tableId, next, secretLoaded.current ? 'gm' : 'gm-visible').catch((err) =>
        console.error('Erro ao salvar a cena', err),
      )
    },
    [tableId],
  )

  return { scene, sceneRef, persist, ready: visible !== undefined && secret !== null }
}
