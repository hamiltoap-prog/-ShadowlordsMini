import {
  AMBIENTES,
  bufferDeEstalos,
  combinarComAmbiente,
  tomEfetivo,
  EFEITOS_DESLIGADOS,
  EFEITOS_PRONTOS,
  aplicarPronto,
  normalizarEfeitos,
  prontoAtual,
  razaoDoTom,
  respostaDoAmbiente,
  temEfeito,
} from './efeitosDeVoz'

const ok = (c: boolean, m: string) => {
  if (!c) throw new Error('FALHOU: ' + m)
}

// --- Desligado por padrão, e "ativo" sem nada ligado não mexe na voz
{
  ok(!temEfeito(EFEITOS_DESLIGADOS), 'padrão: voz limpa')
  ok(!temEfeito({ ...EFEITOS_DESLIGADOS, ativo: true }), 'ativo sem nenhum efeito ligado: voz limpa')
  ok(!temEfeito({ ...EFEITOS_DESLIGADOS, eco: { ...EFEITOS_DESLIGADOS.eco, ligado: true } }), 'efeito ligado com o geral desligado: voz limpa')
}

// --- Efeitos prontos: um clique liga, e dá para saber qual está valendo
{
  for (const p of EFEITOS_PRONTOS) {
    const e = aplicarPronto(EFEITOS_DESLIGADOS, p.id)
    ok(e.ativo && temEfeito(e), `${p.nome} liga os efeitos`)
    ok(prontoAtual(e) === p.id, `${p.nome} é reconhecido como o atual`)
    ok(JSON.stringify(normalizarEfeitos(e)) === JSON.stringify(e), `${p.nome} já está dentro dos limites`)
  }
  const ajustado = aplicarPronto(EFEITOS_DESLIGADOS, 'caverna')
  ajustado.reverb.volume = 0.9
  ok(prontoAtual(ajustado) === null, 'mexeu num ajuste: não é mais o pronto')
  const comFone = aplicarPronto({ ...EFEITOS_DESLIGADOS, meOuvir: true }, 'templo')
  ok(comFone.meOuvir, 'o pronto não mexe no "me ouvir"')
  ok(aplicarPronto(EFEITOS_DESLIGADOS, 'nao-existe') === EFEITOS_DESLIGADOS, 'pronto desconhecido não muda nada')
}

// --- Limites: valor maluco não estoura o áudio
{
  const e = normalizarEfeitos({
    ativo: true,
    eco: { ligado: true, tempo: 50, repeticoes: 5, volume: -1 },
    reverb: { ligado: true, tamanho: Number.NaN, volume: 3 },
    sombria: { ligado: true, tom: 7, peso: 2 },
  })
  ok(e.eco.tempo === 1.2 && e.eco.repeticoes === 0.85 && e.eco.volume === 0, 'eco preso nos limites (repetição < 1: o eco nunca cresce sem fim)')
  ok(e.reverb.tamanho === 0.3 && e.reverb.volume === 1, 'reverb preso nos limites')
  ok(e.sombria.tom === 0 && e.sombria.peso === 1, 'voz sombria só abaixa o tom')
  ok(JSON.stringify(normalizarEfeitos(null)) === JSON.stringify(EFEITOS_DESLIGADOS), 'nada guardado: desligado')
  ok(normalizarEfeitos({ eco: { ligado: true } as never }).eco.tempo === EFEITOS_DESLIGADOS.eco.tempo, 'ajuste faltando vem do padrão')
}

// --- O som do ambiente do reverb
{
  let s = 1
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const [l, r] = respostaDoAmbiente(48000, 2, rng)
  ok(l.length === 96000 && r.length === 96000, 'tamanho em amostras = taxa × segundos')
  const energia = (a: Float32Array, i0: number, i1: number) => {
    let e = 0
    for (let i = i0; i < i1; i++) e += a[i] * a[i]
    return e
  }
  ok(energia(l, 0, 9600) > energia(l, 86400, 96000) * 20, 'o som decai: o começo é muito mais forte que o fim')
  ok(l.some((x, i) => x !== r[i]), 'dois canais diferentes (sensação de espaço)')
  ok(Math.abs(razaoDoTom(-12) - 0.5) < 1e-9 && razaoDoTom(0) === 1, 'semitons → razão do tom')
}

// --- Tom: criatura pequena sobe, sombria desce, uma de cada vez
{
  const pequena = aplicarPronto(EFEITOS_DESLIGADOS, 'pequena')
  ok(tomEfetivo(pequena) > 0, 'criatura pequena sobe o tom')
  ok(tomEfetivo(aplicarPronto(EFEITOS_DESLIGADOS, 'sombria')) < 0, 'sombria desce')
  const as2 = { ...pequena, sombria: { ...pequena.sombria, ligado: true } }
  ok(tomEfetivo(as2) === pequena.pequena.tom, 'as duas ligadas: vale a pequena (o tom é um só)')
  ok(tomEfetivo({ ...pequena, ativo: false }) === 0, 'efeitos desligados: tom natural')
  ok(normalizarEfeitos({ pequena: { ligado: true, tom: 40 } }).pequena.tom === 12, 'no máximo uma oitava acima')
  ok(temEfeito(aplicarPronto(EFEITOS_DESLIGADOS, 'marionete')), 'marionete conta como efeito')
  ok(normalizarEfeitos({ marionete: { ligado: true, zumbido: 1, estalos: 9 } }).marionete.estalos === 1, 'marionete nos limites')
  // guardado antes destes efeitos existirem: abre com eles desligados
  const antigo = normalizarEfeitos({ ativo: true, reverb: { ligado: true, tamanho: 2, volume: 0.3 } } as never)
  ok(!antigo.pequena.ligado && !antigo.marionete.ligado, 'ajuste antigo abre sem os efeitos novos')
}

// --- Estalos da marionete: cliques curtos com silêncio entre eles
{
  let s2 = 7
  const rng = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647)
  const b = bufferDeEstalos(48000, rng)
  ok(b.length === 48000, 'um segundo em laço')
  const blocos = Array.from({ length: 100 }, (_, i) => b.slice(i * 480, i * 480 + 480).reduce((m, x) => Math.max(m, Math.abs(x)), 0))
  const comSom = blocos.filter((x) => x > 0.05).length
  ok(comSom >= 4 && comSom <= 12, `poucos estalos curtos, o resto silêncio (${comSom} de 100 blocos com som)`)
}

// --- Ambiente da cena: vale para todos; os efeitos próprios do mestre mandam
{
  const caverna = { id: 'caverna', intensidade: 1 }
  const jogador = combinarComAmbiente(EFEITOS_DESLIGADOS, caverna)
  ok(temEfeito(jogador) && jogador.reverb.ligado && jogador.eco.ligado, 'jogador sem efeito nenhum ganha o ambiente')
  ok(!jogador.sombria.ligado && !jogador.marionete.ligado && tomEfetivo(jogador) === 0, 'ambiente não muda o tom de ninguém')
  ok(combinarComAmbiente(EFEITOS_DESLIGADOS, null) === EFEITOS_DESLIGADOS, 'sem ambiente, nada muda')
  ok(combinarComAmbiente(EFEITOS_DESLIGADOS, { id: 'nao-existe', intensidade: 1 }) === EFEITOS_DESLIGADOS, 'ambiente desconhecido: nada muda')
  const meio = combinarComAmbiente(EFEITOS_DESLIGADOS, { id: 'caverna', intensidade: 0.5 })
  ok(Math.abs(meio.reverb.volume - jogador.reverb.volume / 2) < 1e-9, 'intensidade escala o volume do ambiente')
  const mestre = combinarComAmbiente(aplicarPronto(EFEITOS_DESLIGADOS, 'sombria'), { id: 'templo', intensidade: 1 })
  ok(mestre.sombria.ligado, 'o mestre com voz sombria no templo continua sombrio')
  ok(mestre.reverb.tamanho === 1.2, 'e o reverb próprio do mestre manda sobre o do ambiente')
  const mestreEcoDoAmbiente = combinarComAmbiente(aplicarPronto(EFEITOS_DESLIGADOS, 'sombria'), caverna)
  ok(mestreEcoDoAmbiente.eco.ligado && mestreEcoDoAmbiente.eco.tempo === AMBIENTES[0].eco.tempo, 'sem eco próprio, o mestre ganha o eco do ambiente')
  const mestreDesligado = combinarComAmbiente({ ...aplicarPronto(EFEITOS_DESLIGADOS, 'demonio'), ativo: false }, caverna)
  ok(!mestreDesligado.sombria.ligado && mestreDesligado.reverb.tamanho === 3.5, 'efeitos próprios desligados: só o ambiente')
}

console.log('OK: checagens dos efeitos de voz passaram')
