import {
  SEGURA_MS,
  SUMIU_MS,
  TRATAMENTO_PADRAO,
  atualizarFala,
  comQuemConectar,
  destinosDaMinhaVoz,
  euChamo,
  nivelRms,
  nomeNaSala,
  ordenarParticipantes,
  privadoComQuem,
  silenciadoPeloMestre,
  restricoesDoMicrofone,
  vivos,
  type ParticipanteDeVoz,
} from './voz'

const ok = (c: boolean, m: string) => {
  if (!c) throw new Error('FALHOU: ' + m)
}
const p = (uid: string, extra: Partial<ParticipanteDeVoz> = {}): ParticipanteDeVoz => ({
  uid,
  nome: uid,
  ehMestre: false,
  mudo: false,
  sessao: 's-' + uid,
  vistoEm: 0,
  entrouEm: 0,
  ...extra,
})

// --- Quem chama quem: em cada par, exatamente um
{
  const uids = ['b', 'a', 'd', 'c']
  for (const x of uids) for (const y of uids) if (x !== y) ok(euChamo(x, y) !== euChamo(y, x), `par ${x}/${y} com um só chamando`)
  ok(comQuemConectar('a', [p('a'), p('b'), p('c')]).map((q) => q.uid).join() === 'b,c', 'conecto com todos menos eu')
}

// --- Presença pelo relógio de quem vê, não de quem escreve
{
  const agora = 1_000_000
  const visto = new Map([
    ['a', agora - 1_000],
    ['b', agora - SUMIU_MS - 1],
  ])
  const l = vivos([p('a', { vistoEm: 0 }), p('b', { vistoEm: agora * 10 }), p('c')], visto, agora)
  ok(l.map((q) => q.uid).join() === 'a', 'vivo é quem eu vi mudar há pouco; relógio adiantado de quem escreve não conta')
}

// --- Para quem a minha voz vai (conversa a sós é envio, não volume)
{
  const outros = ['b', 'c', 'd']
  ok([...destinosDaMinhaVoz('a', outros, null)].sort().join() === 'b,c,d', 'sem conversa a sós, para todos')
  ok([...destinosDaMinhaVoz('a', outros, 'c')].join() === 'c', 'a sós com c: só c recebe')
  ok(destinosDaMinhaVoz('a', outros, 'zz').size === 0, 'a sós com quem não está na sala: ninguém recebe')
}

// --- Fala com histerese
{
  let e = { falando: false, ultimoSom: 0 }
  e = atualizarFala(e, 0.01, 0)
  ok(!e.falando, 'silêncio não é fala')
  e = atualizarFala(e, 0.05, 100)
  ok(e.falando, 'voz alta começa a fala')
  e = atualizarFala(e, 0.018, 200)
  ok(e.falando && e.ultimoSom === 200, 'entre os limiares, segue falando')
  e = atualizarFala(e, 0.005, 200 + SEGURA_MS - 10)
  ok(e.falando, 'pausa curta entre sílabas não apaga o brilho')
  e = atualizarFala(e, 0.005, 200 + SEGURA_MS + 10)
  ok(!e.falando, 'silêncio longo apaga')
  e = atualizarFala(e, 0.018, 2000)
  ok(!e.falando, 'nível médio não começa uma fala')
  ok(Math.abs(nivelRms([0.5, -0.5, 0.5, -0.5]) - 0.5) < 1e-9 && nivelRms([]) === 0, 'RMS')
}

// --- Tratamento do microfone: ligado por padrão, cada um desliga o seu
{
  const r = restricoesDoMicrofone(TRATAMENTO_PADRAO)
  ok(r.noiseSuppression === true && r.echoCancellation === true && r.autoGainControl === true, 'padrão: tudo ligado')
  const cru = restricoesDoMicrofone({ reducaoDeRuido: false, cancelamentoDeEco: false, ganhoAutomatico: false }, 'mic2')
  ok(cru.noiseSuppression === false && cru.echoCancellation === false && cru.autoGainControl === false, 'dá para desligar tudo')
  ok(JSON.stringify(cru.deviceId) === '{"exact":"mic2"}', 'e escolher o microfone')
}

// --- Nome e ordem
{
  ok(nomeNaSala(true, 'Kakashi') === 'Mestre', 'mestre entra como Mestre')
  ok(nomeNaSala(false, ' Naruto ') === 'Naruto', 'jogador com o nome do personagem')
  ok(nomeNaSala(false, '', 'Fulano') === 'Fulano', 'sem personagem ainda, o nome que digitou')
  const o = ordenarParticipantes([p('z', { nome: 'Sasuke' }), p('m', { nome: 'Mestre', ehMestre: true }), p('a', { nome: 'Naruto' })])
  ok(o.map((q) => q.nome).join() === 'Mestre,Naruto,Sasuke', 'mestre primeiro, depois por nome')
}

// --- Conversa a sós: só o mestre e o jogador sabem
{
  const conversas = [
    { uid: 'naruto', desde: 10 },
    { uid: 'sasuke', desde: 20 },
  ]
  ok(privadoComQuem('gm', true, 'gm', conversas) === 'sasuke', 'mestre: a conversa mais recente vale')
  ok(privadoComQuem('gm', true, 'gm', []) === null, 'mestre sem conversa: com a mesa')
  ok(privadoComQuem('sasuke', false, 'gm', conversas) === 'gm', 'o jogador da conversa fala só com o mestre')
  ok(privadoComQuem('sakura', false, 'gm', []) === null, 'quem está fora da conversa segue com a mesa')
  ok([...destinosDaMinhaVoz('sakura', ['gm', 'sasuke'], null)].sort().join() === 'gm,sasuke', 'e a voz dela vai para os dois')
  ok(silenciadoPeloMestre('x', ['x']) && !silenciadoPeloMestre('y', ['x']) && !silenciadoPeloMestre('y', undefined), 'silenciados pelo mestre')
}

console.log('OK: checagens da call de voz passaram')
