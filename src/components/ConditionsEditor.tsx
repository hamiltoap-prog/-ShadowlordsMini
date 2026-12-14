import { useState } from 'react'
import { newId } from '../lib/id'
import type { CharacterCondition } from '../types'
import { Badge, Button, Input } from './ui'
import { Icone } from './Icone'

const COMMON_CONDITIONS = [
  'Envenenado',
  'Paralisado',
  'Amaldiçoado',
  'Cego',
  'Atordoado',
  'Amedrontado',
  'Inconsciente',
  'Doente',
]

/** Só o Mestre usa: adiciona ou remove condições de status de um personagem ou criatura. */
export function ConditionsEditor({
  conditions,
  onChange,
}: {
  conditions: CharacterCondition[]
  onChange: (next: CharacterCondition[]) => Promise<void> | void
}) {
  const [custom, setCustom] = useState('')

  async function add(label: string) {
    if (!label.trim()) return
    await onChange([...conditions, { id: newId(), label: label.trim(), createdAt: Date.now() }])
    setCustom('')
  }

  async function remove(id: string) {
    await onChange(conditions.filter((c) => c.id !== id))
  }

  return (
    <div className="flex flex-col gap-2">
      {conditions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {conditions.map((c) => (
            <button key={c.id} onClick={() => remove(c.id)} title="Clique para remover">
              <Badge tone="bad">
                <Icone nome="alerta" /> {c.label} <Icone nome="fechar" />
              </Badge>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {COMMON_CONDITIONS.filter((c) => !conditions.some((x) => x.label === c)).map((c) => (
          <button
            key={c}
            onClick={() => add(c)}
            className="rounded-full border border-purple-900/50 px-2 py-0.5 text-xs text-purple-300/70 hover:border-purple-600"
          >
            + {c}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Outra condição" className="w-40" />
        <Button onClick={() => add(custom)} disabled={!custom.trim()}>
          Adicionar
        </Button>
      </div>
    </div>
  )
}
