import type { ReactNode } from 'react'
import { Icone } from '../Icone'
import { useVoz } from './VozProvider'
import { AMBIENTES, EFEITOS_PRONTOS, LIMITES, aplicarPronto, prontoAtual, temEfeito, type EfeitosDeVoz } from '../../lib/efeitosDeVoz'

/**
 * Efeitos de voz do mestre. Em cima, o liga/desliga geral (para usar no meio
 * da narração sem perder os ajustes); depois os efeitos prontos, e por fim o
 * ajuste fino de cada efeito. Todos ouvem a voz já com o efeito.
 */
export function PainelDeEfeitos() {
  const voz = useVoz()
  const e = voz.efeitos
  const mudar = (patch: Partial<EfeitosDeVoz>) => voz.mudarEfeitos({ ...e, ...patch })
  const atual = prontoAtual(e)
  const noAr = temEfeito(e)

  return (
    <div className="flex flex-col gap-2 border-t border-[color:var(--line)] pt-2" data-efeitos>
      <AmbienteDaCena />
      <div className="flex items-center justify-between gap-2 border-t border-[color:var(--line)] pt-2">
        <span className="font-display text-[10px] uppercase tracking-[0.14em] text-[color:var(--gold)]/70"><Icone nome="mascara" /> Efeitos na minha voz</span>
        <button
          onClick={() => mudar({ ativo: !e.ativo })}
          className={`rounded-sm border px-2 py-0.5 text-[11px] font-semibold ${
            e.ativo ? 'border-fuchsia-400 bg-fuchsia-600/40 text-white' : 'border-[color:var(--line)] text-[color:var(--gold)]'
          }`}
          data-efeitos-ativo={e.ativo ? 'sim' : 'nao'}
        >
          {e.ativo ? 'ligados' : 'desligados'}
        </button>
      </div>
      <p className="text-[10px] leading-relaxed text-[color:var(--gold)]/50">
        {noAr ? 'A mesa está ouvindo sua voz com efeito.' : 'A mesa ouve sua voz limpa.'} Ligue e desligue no meio da narração —
        os ajustes ficam guardados.
      </p>

      <div className="flex flex-wrap gap-1">
        {EFEITOS_PRONTOS.map((p) => (
          <button
            key={p.id}
            title={p.descricao}
            onClick={() => voz.mudarEfeitos(aplicarPronto(e, p.id))}
            className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${
              atual === p.id && e.ativo ? 'border-fuchsia-400 bg-fuchsia-600/30 text-white' : 'border-[color:var(--line)] text-[color:var(--gold-bright)] hover:border-fuchsia-400'
            }`}
            data-pronto={p.id}
          >
            {p.nome}
          </button>
        ))}
      </div>

      <Efeito titulo="Eco" ligado={e.eco.ligado} onLigar={(v) => mudar({ eco: { ...e.eco, ligado: v } })}>
        <Controle rotulo="distância" valor={e.eco.tempo} lim={LIMITES.ecoTempo} passo={0.01} sufixo="s" onMudar={(v) => mudar({ eco: { ...e.eco, tempo: v } })} />
        <Controle rotulo="repetições" valor={e.eco.repeticoes} lim={LIMITES.ecoRepeticoes} passo={0.01} pct onMudar={(v) => mudar({ eco: { ...e.eco, repeticoes: v } })} />
        <Controle rotulo="volume" valor={e.eco.volume} lim={LIMITES.volume} passo={0.01} pct onMudar={(v) => mudar({ eco: { ...e.eco, volume: v } })} />
      </Efeito>

      <Efeito titulo="Reverb" ligado={e.reverb.ligado} onLigar={(v) => mudar({ reverb: { ...e.reverb, ligado: v } })}>
        <Controle rotulo="tamanho" valor={e.reverb.tamanho} lim={LIMITES.reverbTamanho} passo={0.1} sufixo="s" onMudar={(v) => mudar({ reverb: { ...e.reverb, tamanho: v } })} />
        <Controle rotulo="volume" valor={e.reverb.volume} lim={LIMITES.volume} passo={0.01} pct onMudar={(v) => mudar({ reverb: { ...e.reverb, volume: v } })} />
      </Efeito>

      {/* O tom é um só: ligar a criatura pequena desliga a sombria, e vice-versa. */}
      <Efeito
        titulo="Voz sombria"
        ligado={e.sombria.ligado}
        onLigar={(v) => mudar({ sombria: { ...e.sombria, ligado: v }, ...(v ? { pequena: { ...e.pequena, ligado: false } } : {}) })}
      >
        <Controle rotulo="tom" valor={e.sombria.tom} lim={LIMITES.tom} passo={1} sufixo=" st" onMudar={(v) => mudar({ sombria: { ...e.sombria, tom: v } })} />
        <Controle rotulo="peso" valor={e.sombria.peso} lim={LIMITES.peso} passo={0.01} pct onMudar={(v) => mudar({ sombria: { ...e.sombria, peso: v } })} />
      </Efeito>

      <Efeito
        titulo="Criatura pequena"
        ligado={e.pequena.ligado}
        onLigar={(v) => mudar({ pequena: { ...e.pequena, ligado: v }, ...(v ? { sombria: { ...e.sombria, ligado: false } } : {}) })}
      >
        <Controle rotulo="tom" valor={e.pequena.tom} lim={LIMITES.tomAcima} passo={1} sufixo=" st" onMudar={(v) => mudar({ pequena: { ...e.pequena, tom: v } })} />
      </Efeito>

      <Efeito titulo="Marionete" ligado={e.marionete.ligado} onLigar={(v) => mudar({ marionete: { ...e.marionete, ligado: v } })}>
        <Controle rotulo="zumbido" valor={e.marionete.zumbido} lim={LIMITES.zumbido} passo={1} sufixo=" Hz" onMudar={(v) => mudar({ marionete: { ...e.marionete, zumbido: v } })} />
        <Controle rotulo="estalos" valor={e.marionete.estalos} lim={LIMITES.estalos} passo={0.01} pct onMudar={(v) => mudar({ marionete: { ...e.marionete, estalos: v } })} />
      </Efeito>

      <label className="flex items-start gap-2 text-[color:var(--gold-bright)]">
        <input type="checkbox" checked={e.meOuvir} onChange={() => mudar({ meOuvir: !e.meOuvir })} className="mt-0.5" data-me-ouvir />
        <span>
          Me ouvir com o efeito <span className="text-[10px] text-amber-300/80">(só com fone — sem fone, microfonia)</span>
        </span>
      </label>
    </div>
  )
}

function Efeito({ titulo, ligado, onLigar, children }: { titulo: string; ligado: boolean; onLigar: (v: boolean) => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-sm border border-[color:var(--line)] p-1.5" data-efeito={titulo}>
      <label className="flex items-center gap-2 text-[color:var(--gold-bright)]">
        <input type="checkbox" checked={ligado} onChange={() => onLigar(!ligado)} />
        <span className="font-semibold">{titulo}</span>
      </label>
      {ligado && children}
    </div>
  )
}

function Controle({
  rotulo,
  valor,
  lim,
  passo,
  onMudar,
  sufixo = '',
  pct = false,
}: {
  rotulo: string
  valor: number
  lim: readonly [number, number]
  passo: number
  onMudar: (v: number) => void
  sufixo?: string
  pct?: boolean
}) {
  return (
    <label className="flex items-center gap-2 pl-5 text-[10px] text-[color:var(--gold)]/70">
      <span className="w-16 shrink-0">{rotulo}</span>
      <input type="range" min={lim[0]} max={lim[1]} step={passo} value={valor} onChange={(ev) => onMudar(Number(ev.target.value))} className="min-w-0 flex-1" />
      <span className="w-10 text-right font-mono">{pct ? `${Math.round(valor * 100)}%` : `${Math.round(valor * 100) / 100}${sufixo}`}</span>
    </label>
  )
}

/**
 * O ambiente da cena: vale para a voz de TODOS na call (o mestre também). Só
 * o mestre escolhe; os jogadores veem qual está valendo.
 */
function AmbienteDaCena() {
  const voz = useVoz()
  const a = voz.ambiente
  return (
    <div className="flex flex-col gap-1.5" data-ambiente-da-cena>
      <span className="font-display text-[10px] uppercase tracking-[0.14em] text-[color:var(--gold)]/70"><Icone nome="montanha" /> Ambiente da cena — para todos</span>
      <div className="flex flex-wrap gap-1">
        <button
          onClick={() => voz.definirAmbiente(null)}
          className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${!a ? 'border-sky-400 bg-sky-600/30 text-white' : 'border-[color:var(--line)] text-[color:var(--gold-bright)]'}`}
          data-ambiente="nenhum"
        >
          nenhum
        </button>
        {AMBIENTES.map((x) => (
          <button
            key={x.id}
            title={x.descricao}
            onClick={() => voz.definirAmbiente({ id: x.id, intensidade: a?.intensidade ?? 1 })}
            className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${
              a?.id === x.id ? 'border-sky-400 bg-sky-600/30 text-white' : 'border-[color:var(--line)] text-[color:var(--gold-bright)] hover:border-sky-400'
            }`}
            data-ambiente={x.id}
          >
            {x.nome}
          </button>
        ))}
      </div>
      {a && (
        <Controle
          rotulo="intensidade"
          valor={a.intensidade}
          lim={LIMITES.volume}
          passo={0.05}
          pct
          onMudar={(v) => voz.definirAmbiente({ ...a, intensidade: v })}
        />
      )}
      <p className="text-[10px] leading-relaxed text-[color:var(--gold)]/50">
        A voz de todos na call ganha o ambiente — num templo, todo mundo soa como num templo. Seus efeitos próprios continuam por cima.
      </p>
    </div>
  )
}
