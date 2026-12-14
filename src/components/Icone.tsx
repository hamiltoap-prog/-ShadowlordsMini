import { useId, type ReactNode } from 'react'

/* ---------------------------------------------------------------------------
 * Ícones da casa
 *
 * Substituem os emojis da interface. O desenho segue a linha de HUD de jogo:
 * silhueta cheia e chapada, com pontas afiadas, e um brilho de metal que vai
 * do claro (em cima) ao escuro (embaixo).
 *
 * Como é feito: cada ícone é uma MÁSCARA numa grade de 32×32. Branco é o que
 * aparece e preto é o recorte (furos, frisos, a pupila do olho). Por baixo
 * da máscara vai um degradê da cor do texto (`currentColor`), então o ícone
 * herda a cor de quem o usa: branco no botão comum, laranja no ativo, cinza
 * no apagado. Funciona igual nos dois temas.
 * ------------------------------------------------------------------------- */

const B = '#fff' // aparece
const P = '#000' // recorta

/** Estrela de `pontas` pontas, alternando raio externo e interno. */
function estrela(cx: number, cy: number, pontas: number, rExt: number, rInt: number, giro = 0): string {
  const pts: string[] = []
  for (let i = 0; i < pontas * 2; i++) {
    const r = i % 2 === 0 ? rExt : rInt
    const a = ((giro - 90) * Math.PI) / 180 + (i * Math.PI) / pontas
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

const traco = (largura: number, cor = P) => ({ stroke: cor, strokeWidth: largura, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })

/** Espada de pé, centrada em x=16 — base das espadas cruzadas. */
const espada = (
  <>
    <polygon fill={B} points="16,0.5 18.3,4 18.3,19.5 13.7,19.5 13.7,4" />
    <path d="M16 4.5 V18" {...traco(1)} />
    <rect fill={B} x="9" y="19" width="14" height="2.8" rx="1.2" />
    <rect fill={B} x="14.6" y="21.6" width="2.8" height="6.4" />
    <circle fill={B} cx="16" cy="29.4" r="2.2" />
  </>
)

const olhoAberto = (
  <>
    <path fill={B} d="M1 16.5 Q8 7 16 7 Q24 7 31 16.5 Q24 26 16 26 Q8 26 1 16.5Z" />
    <polygon fill={B} points="8.6,9.2 6.8,3.6 11.6,7.6" />
    <polygon fill={B} points="14.5,7.1 16,1.5 17.5,7.1" />
    <polygon fill={B} points="20.4,7.6 25.2,3.6 23.4,9.2" />
    <circle fill={P} cx="16" cy="16.5" r="6.8" />
    <circle fill={B} cx="16" cy="16.5" r="4.7" />
    <ellipse fill={P} cx="16" cy="16.5" rx="1.3" ry="3.5" />
  </>
)

const altoFalante = <polygon fill={B} points="2.5,11.5 9,11.5 17,4.5 17,27.5 9,20.5 2.5,20.5" />

const microfone = (
  <>
    <rect fill={B} x="11" y="2" width="10" height="16.5" rx="5" />
    <path d="M14 8 H18 M14 11.5 H18" {...traco(1.4)} />
    <path d="M7 14.5 Q7 23.5 16 23.5 Q25 23.5 25 14.5" {...traco(2.6, B)} />
    <rect fill={B} x="14.7" y="23" width="2.6" height="5" />
    <rect fill={B} x="9" y="27.6" width="14" height="2.6" rx="1.3" />
  </>
)

const ICONES = {
  /** d20 — rolagens. */
  dado: (
    <>
      <polygon fill={B} points="16,1.5 28.5,8.6 28.5,23.4 16,30.5 3.5,23.4 3.5,8.6" />
      <polygon points="16,9 23.6,21.6 8.4,21.6" {...traco(1.9)} />
      <path d="M16 9 V2.5 M23.6 21.6 L27.8 23.2 M8.4 21.6 L4.2 23.2 M16 9 L4 9 M16 9 L28 9 M8.4 21.6 L16 29.5 L23.6 21.6" {...traco(1.3)} />
    </>
  ),
  /** Rosa dos ventos — mapa do mundo. */
  mundo: (
    <>
      <circle cx="16" cy="16" r="10" {...traco(2.4, B)} />
      <polygon fill={B} points={estrela(16, 16, 4, 15.6, 3.2)} />
      <polygon fill={B} points={estrela(16, 16, 4, 10, 2.2, 45)} />
      <circle fill={P} cx="16" cy="16" r="2" />
    </>
  ),
  /** Mapa dobrado — tela de jogo. */
  mapa: (
    <>
      <polygon fill={B} points="2,7 11,3.5 21,7 30,3.5 30,25 21,28.5 11,25 2,28.5" />
      <path d="M11 4.5 V24.5 M21 7.8 V27.5" {...traco(1.5)} />
      <path d="M5 22.5 Q9 15.5 14 17.5 T24.5 13" {...traco(1.5)} strokeDasharray="2 2.2" />
      <path d="M23.2 9 L27 12.8 M27 9 L23.2 12.8" {...traco(1.6)} />
    </>
  ),
  /** Livro aberto — manual, modo história. */
  livro: (
    <>
      <path fill={B} d="M2 7.5 Q9 6.5 15 10 L15 29 Q9 26 2 26.5Z" />
      <path fill={B} d="M30 7.5 Q23 6.5 17 10 L17 29 Q23 26 30 26.5Z" />
      <polygon fill={B} points="16,0.8 18.4,4.6 16,8.4 13.6,4.6" />
      <path d="M5 13 Q9 12.5 12.5 14 M5 17 Q9 16.5 12.5 18 M5 21 Q9 20.5 12.5 22 M27 13 Q23 12.5 19.5 14 M27 17 Q23 16.5 19.5 18 M27 21 Q23 20.5 19.5 22" {...traco(1.3)} />
    </>
  ),
  /** Marcador — vila sem mapa, colocar no mapa. */
  pino: (
    <>
      <path fill={B} d="M16 31 C11 23 6 18.5 6 12.5 A10 10 0 0 1 26 12.5 C26 18.5 21 23 16 31Z" />
      <polygon fill={B} points="6.6,9.6 1.8,8.2 6.2,14.2" />
      <polygon fill={B} points="25.4,9.6 30.2,8.2 25.8,14.2" />
      <polygon fill={P} points="16,7.2 19.6,12.5 16,17.8 12.4,12.5" />
    </>
  ),
  olho: olhoAberto,
  olhoFechado: (
    <>
      {olhoAberto}
      <path d="M4 3.5 L28 29.5" {...traco(5)} />
      <path d="M4 3.5 L28 29.5" {...traco(2.4, B)} />
    </>
  ),
  /** Lupa — busca, procurar. */
  lupa: (
    <>
      <circle fill={B} cx="13" cy="13" r="10.8" />
      <circle fill={P} cx="13" cy="13" r="7.3" />
      <path d="M8.6 12.2 A4.8 4.8 0 0 1 12.2 8.6" {...traco(1.8, B)} />
      <polygon fill={B} points="18.6,22.4 22.4,18.6 30.8,27 27,30.8" />
    </>
  ),
  pasta: (
    <>
      <path fill={B} d="M2 6.5 H12 L15 9.5 H30 V27 H2Z" />
      <path d="M2.5 13.2 H29.5" {...traco(1.6)} />
    </>
  ),
  som: (
    <>
      {altoFalante}
      <path d="M21 11.5 Q24 16 21 20.5 M24.8 7.5 Q30.8 16 24.8 24.5" {...traco(2.6, B)} />
    </>
  ),
  mudo: (
    <>
      {altoFalante}
      <path d="M21.5 11.5 L29.5 20.5 M29.5 11.5 L21.5 20.5" {...traco(2.8, B)} />
    </>
  ),
  microfone,
  microfoneMudo: (
    <>
      {microfone}
      <path d="M4.5 3.5 L27.5 29" {...traco(5)} />
      <path d="M4.5 3.5 L27.5 29" {...traco(2.4, B)} />
    </>
  ),
  cadeado: (
    <>
      <path d="M10 14.5 V10 A6 6 0 0 1 22 10 V14.5" {...traco(3.2, B)} strokeLinecap="butt" />
      <polygon fill={B} points="5.5,13.5 26.5,13.5 28,23.5 16,31 4,23.5" />
      <circle fill={P} cx="16" cy="19.5" r="2.4" />
      <polygon fill={P} points="14.9,20.5 17.1,20.5 18.2,26 13.8,26" />
    </>
  ),
  /** Máscara com chifres — efeitos de voz, demônios, teatro. */
  mascara: (
    <>
      <path fill={B} d="M4.8 2 L11.5 9.6 Q16 8.2 20.5 9.6 L27.2 2 L27.6 15 Q27.6 25.2 16 30.8 Q4.4 25.2 4.4 15Z" />
      <polygon fill={P} points="7.8,5.8 10.6,9.8 8,11" />
      <polygon fill={P} points="24.2,5.8 21.4,9.8 24,11" />
      <polygon fill={P} points="7.2,14.6 14.2,17.6 9,19.4" />
      <polygon fill={P} points="24.8,14.6 17.8,17.6 23,19.4" />
      <path d="M16 11.2 V15.4" {...traco(1.6)} />
      <polygon fill={P} points="14.3,23 17.7,23 16,25.4" />
    </>
  ),
  engrenagem: (
    <>
      <polygon fill={B} points={estrela(16, 16, 8, 15.6, 10.6)} />
      <circle fill={B} cx="16" cy="16" r="11.4" />
      <circle fill={P} cx="16" cy="16" r="5.4" />
      <circle fill={B} cx="16" cy="16" r="2.4" />
    </>
  ),
  /** Mão levantada — pedido de conversa a sós. */
  mao: (
    <>
      <rect fill={B} x="8.2" y="8.5" width="3.6" height="12" rx="1.8" />
      <rect fill={B} x="12.4" y="4" width="3.6" height="14" rx="1.8" />
      <rect fill={B} x="16.6" y="3" width="3.6" height="15" rx="1.8" />
      <rect fill={B} x="20.8" y="6" width="3.6" height="13" rx="1.8" />
      <path fill={B} d="M8.2 15.5 H24.4 V21.5 Q24.4 30.5 16.3 30.5 Q9.6 30.5 8 24.5Z" />
      <path fill={B} d="M9 22.5 L3.6 16 Q2.7 14.3 4.5 13.6 Q5.7 13.2 6.8 14.4 L10.6 18.6Z" />
    </>
  ),
  /** Montanhas — ambiente da cena. */
  montanha: (
    <>
      <polygon fill={B} points="1,28.5 11,8 16,15.5 20.5,9.5 31,28.5" />
      <polygon fill={B} points={estrela(25.5, 5.5, 4, 4.2, 1)} />
      <path d="M7.2 15.8 L9.6 17.6 L11.2 15.6 L13 17.6 L14.6 15.6 M18.4 12.8 L20.4 14.4 L22.2 12.6" {...traco(1.5)} />
    </>
  ),
  chat: (
    <>
      <path fill={B} d="M3 4.5 H29 V22 H14.5 L7 29.5 L8.6 22 H3Z" />
      <circle fill={P} cx="10" cy="13.3" r="1.9" />
      <circle fill={P} cx="16" cy="13.3" r="1.9" />
      <circle fill={P} cx="22" cy="13.3" r="1.9" />
    </>
  ),
  /** Espadas cruzadas — combate. */
  espadas: (
    <>
      <g transform="translate(16 13.5) rotate(42) scale(0.9) translate(-16 -11)">{espada}</g>
      <g transform="translate(16 13.5) rotate(-42) scale(0.9) translate(-16 -11)">{espada}</g>
    </>
  ),
  alerta: (
    <>
      <polygon fill={B} points="16,1.5 30.8,28.5 1.2,28.5" />
      <rect fill={P} x="14.5" y="10.5" width="3" height="10" rx="1.5" />
      <circle fill={P} cx="16" cy="24.2" r="1.8" />
    </>
  ),
  sol: (
    <>
      <polygon fill={B} points={estrela(16, 16, 12, 15.6, 9.4)} />
      <circle fill={B} cx="16" cy="16" r="9" />
      <circle fill={P} cx="16" cy="16" r="6.6" />
      <circle fill={B} cx="16" cy="16" r="4.6" />
    </>
  ),
  lua: (
    <>
      <circle fill={B} cx="14.5" cy="16.5" r="12.5" />
      <circle fill={P} cx="21" cy="11.5" r="10.5" />
      <polygon fill={B} points={estrela(25, 22.5, 4, 5, 1.2)} />
    </>
  ),
  raio: <polygon fill={B} points="19.5,1 6.5,18 14.8,18 11.5,31 25.5,12.8 17.2,12.8 21.8,1" />,
  /** Brilho de quatro pontas — especial, da casa, destaque. */
  estrela: (
    <>
      <polygon fill={B} points={estrela(16, 16, 4, 15.4, 3.6)} />
      <polygon fill={B} points={estrela(16, 16, 4, 8, 1.8, 45)} />
    </>
  ),
  /** Moeda — moedas, loja. */
  moeda: (
    <>
      <circle fill={B} cx="16" cy="16" r="14.2" />
      <circle cx="16" cy="16" r="11.4" {...traco(1.4)} />
      <rect fill={P} x="12.4" y="12.4" width="7.2" height="7.2" />
      <path d="M16 6.4 V8.6 M16 23.4 V25.6 M6.4 16 H8.6 M23.4 16 H25.6" {...traco(1.6)} />
    </>
  ),
  /** Losango com ? — sabe ou não sabe. */
  interrogacao: (
    <>
      <polygon fill={B} points="16,0.8 31.2,16 16,31.2 0.8,16" />
      <path d="M12.4 12.6 Q12.4 8.6 16 8.6 Q19.8 8.6 19.8 12.2 Q19.8 14.8 16.8 16 Q16 16.4 16 18.6" {...traco(2.8)} />
      <circle fill={P} cx="16" cy="23" r="1.9" />
    </>
  ),
  imagem: (
    <>
      <rect fill={B} x="2" y="4.5" width="28" height="23" rx="1.5" />
      <rect fill={P} x="4.8" y="7.3" width="22.4" height="17.4" />
      <polygon fill={B} points="5,24.7 12.5,14.5 17,20 20.5,16 27,24.7" />
      <circle fill={B} cx="22" cy="11.6" r="2.3" />
    </>
  ),
  desfazer: (
    <>
      <path d="M9 12.5 H19.5 A7.5 7.5 0 0 1 19.5 27.5 H11" {...traco(3.2, B)} />
      <polygon fill={B} points="1.5,12.5 10.5,5 10.5,20" />
    </>
  ),
  refazer: (
    <g transform="matrix(-1 0 0 1 32 0)">
      <path d="M9 12.5 H19.5 A7.5 7.5 0 0 1 19.5 27.5 H11" {...traco(3.2, B)} />
      <polygon fill={B} points="1.5,12.5 10.5,5 10.5,20" />
    </g>
  ),
  /** Pincel — editar. */
  lapis: (
    <>
      <polygon fill={B} points="21.5,2.6 29.4,10.5 12.2,27.7 4.3,19.8" />
      <polygon fill={B} points="4.3,19.8 12.2,27.7 2,30" />
      <path d="M18.4 5.7 L26.3 13.6" {...traco(1.6)} />
      <path d="M5.6 24.2 L7.8 26.4" {...traco(1.4)} />
    </>
  ),
  fechar: <path d="M7 7 L25 25 M25 7 L7 25" {...traco(4, B)} />,
  check: <path d="M4.5 16.5 L12.5 24.5 L27.5 8" {...traco(4.2, B)} />,
  copiar: (
    <>
      <rect fill={B} x="2.5" y="2.5" width="18" height="18" rx="1.5" />
      <rect fill={P} x="7.4" y="7.4" width="23" height="23" rx="2" />
      <rect fill={B} x="10" y="10" width="19.5" height="19.5" rx="1.5" />
    </>
  ),
  /** Mesa de som — três controles deslizantes. */
  mixer: (
    <>
      <rect fill={B} x="6.4" y="2.5" width="2.4" height="27" rx="1.2" />
      <rect fill={B} x="14.8" y="2.5" width="2.4" height="27" rx="1.2" />
      <rect fill={B} x="23.2" y="2.5" width="2.4" height="27" rx="1.2" />
      <rect fill={P} x="2.4" y="16.2" width="10.4" height="7.6" rx="1.5" />
      <rect fill={B} x="3.6" y="17.4" width="8" height="5.2" rx="1" />
      <rect fill={P} x="10.8" y="6.2" width="10.4" height="7.6" rx="1.5" />
      <rect fill={B} x="12" y="7.4" width="8" height="5.2" rx="1" />
      <rect fill={P} x="19.2" y="19.2" width="10.4" height="7.6" rx="1.5" />
      <rect fill={B} x="20.4" y="20.4" width="8" height="5.2" rx="1" />
    </>
  ),
  setasH: <polygon fill={B} points="1,16 8.5,8.5 8.5,13.4 23.5,13.4 23.5,8.5 31,16 23.5,23.5 23.5,18.6 8.5,18.6 8.5,23.5" />,
  setasV: <polygon fill={B} points="16,1 23.5,8.5 18.6,8.5 18.6,23.5 23.5,23.5 16,31 8.5,23.5 13.4,23.5 13.4,8.5 8.5,8.5" />,
  /** Pergaminho — feitiços, regras, tabelas. */
  pergaminho: (
    <>
      <rect fill={B} x="7" y="4" width="18" height="24" />
      <rect fill={B} x="4" y="2" width="24" height="5" rx="2.5" />
      <rect fill={B} x="4" y="25" width="24" height="5" rx="2.5" />
      <path d="M7.5 7.6 H24.5 M7.5 24.4 H24.5" {...traco(1.2)} />
      <path d="M11 12 H21 M11 15.8 H21 M11 19.6 H17.5" {...traco(1.5)} />
    </>
  ),
  /** Bolsa — itens, mochila. */
  bolsa: (
    <>
      <path fill={B} d="M9.5 9.5 Q5.5 14.5 5.5 20.5 Q5.5 30 16 30 Q26.5 30 26.5 20.5 Q26.5 14.5 22.5 9.5Z" />
      <polygon fill={B} points="10.5,7.2 8.2,1.8 12.8,4.6 16,1 19.2,4.6 23.8,1.8 21.5,7.2" />
      <rect fill={P} x="9" y="7" width="14" height="3.6" rx="1.2" />
      <rect fill={B} x="10" y="7.6" width="12" height="2.4" rx="1" />
      <polygon fill={P} points="16,15.5 19.5,20 16,24.5 12.5,20" />
    </>
  ),
  /** Grupo — a mesa, os outros jogadores. */
  pessoas: (
    <>
      <circle fill={B} cx="21.5" cy="9" r="4.4" />
      <path fill={B} d="M14 26 Q14 15.5 21.5 15.5 Q29.5 15.5 29.5 26Z" />
      <circle fill={P} cx="11" cy="10.5" r="6.4" />
      <path fill={P} d="M0 29.5 Q0 16.5 11 16.5 Q22 16.5 22 29.5Z" />
      <circle fill={B} cx="11" cy="10.5" r="4.8" />
      <path fill={B} d="M2 28 Q2 18.2 11 18.2 Q20 18.2 20 28Z" />
    </>
  ),
  forma: <polygon fill={B} points="9,4 23,4 28,9 28,23 23,28 9,28 4,23 4,9" />,
  mais: <path d="M16 5 V27 M5 16 H27" {...traco(4.2, B)} />,
  menos: <path d="M5 16 H27" {...traco(4.2, B)} />,
  /** Cantos — enquadrar, ver tudo. */
  enquadrar: <path d="M3.5 11 V3.5 H11 M21 3.5 H28.5 V11 M28.5 21 V28.5 H21 M11 28.5 H3.5 V21" {...traco(3.2, B)} strokeLinecap="square" />,
  /** Setas em cruz — mover peças. */
  mover: (
    <>
      <rect fill={B} x="14.6" y="6" width="2.8" height="20" />
      <rect fill={B} x="6" y="14.6" width="20" height="2.8" />
      <polygon fill={B} points="16,1 21.2,7.6 10.8,7.6" />
      <polygon fill={B} points="16,31 21.2,24.4 10.8,24.4" />
      <polygon fill={B} points="1,16 7.6,10.8 7.6,21.2" />
      <polygon fill={B} points="31,16 24.4,10.8 24.4,21.2" />
      <polygon fill={B} points={estrela(16, 16, 4, 4.4, 2.2, 45)} />
    </>
  ),
  /** Régua — medir distância. */
  regua: (
    <g transform="rotate(-45 16 16)">
      <rect fill={B} x="0.5" y="10.5" width="31" height="11" rx="1.2" />
      <path d="M5 10.5 V16.5 M9.5 10.5 V14 M14 10.5 V16.5 M18.5 10.5 V14 M23 10.5 V16.5 M27.5 10.5 V14" {...traco(1.5)} strokeLinecap="butt" />
    </g>
  ),
  /** Chama — luz, tocha, local iluminado. */
  chama: (
    <>
      <path fill={B} d="M16 31 C8.5 31 5 25.5 5 20.5 C5 14 10 11.5 11 5.5 C14 8 15 10.5 15 13.5 C17 11 18.5 7 18 1 C24 5.5 27 12.5 27 20 C27 26 23 31 16 31Z" />
      <path fill={P} d="M16 28 C12.5 28 11 25.5 11 23 C11 20 13.5 18.5 14 16 C15.5 17.5 16 19 16 20.5 C17.5 19.5 18.5 17.5 18.6 15.5 C20.8 17.5 21.5 20.5 21.5 22.8 C21.5 25.8 19.5 28 16 28Z" />
    </>
  ),
  /** Alfinete — nota fixada no topo. */
  alfinete: (
    <>
      <polygon fill={B} points="11,2 21,2 19,5 19,13 24.5,19 7.5,19 13,13 13,5" />
      <polygon fill={B} points="14.6,19 17.4,19 16,31" />
      <path d="M15.4 5.5 V12.6" {...traco(1.2)} />
    </>
  ),
  /** Lista de tarefas — caixinhas marcadas. */
  tarefas: (
    <>
      <rect fill={B} x="2" y="3" width="10" height="10" rx="1.2" />
      <path d="M4.4 8 L6.6 10.2 L10 5.6" {...traco(1.8)} />
      <rect fill={B} x="2" y="19" width="10" height="10" rx="1.2" />
      <rect fill={P} x="4" y="21" width="6" height="6" />
      <rect fill={B} x="15" y="6.6" width="15" height="2.8" rx="1.4" />
      <rect fill={B} x="15" y="22.6" width="15" height="2.8" rx="1.4" />
    </>
  ),
  /** Aspas — citação. */
  citacao: (
    <>
      <path fill={B} d="M3 17 Q3 7 12 5 L13 8 Q8.6 9.6 8 14 H13.5 V27 H3Z" />
      <path fill={B} d="M17.5 17 Q17.5 7 26.5 5 L27.5 8 Q23.1 9.6 22.5 14 H28 V27 H17.5Z" />
    </>
  ),
  voltar: <polygon fill={B} points="2,16 13.5,4.5 13.5,11.5 30,11.5 30,20.5 13.5,20.5 13.5,27.5" />,
  /* ----- Shadowlords: o cenário ----- */
  /** Escudo — Defesa, proteção. */
  escudo: (
    <>
      <path fill={B} d="M16 1.5 L28.5 6 V15 Q28.5 25.5 16 30.8 Q3.5 25.5 3.5 15 V6Z" />
      <path d="M16 5 V27 M7 14 H25" {...traco(1.6)} />
    </>
  ),
  /** Coroa — Mestre, chefe, alfa. */
  coroa: (
    <>
      <polygon fill={B} points="2.5,9 9.5,16 16,4.5 22.5,16 29.5,9 27,25 5,25" />
      <rect fill={B} x="5" y="26.4" width="22" height="3" rx="1" />
      <circle fill={P} cx="16" cy="19.5" r="2" />
      <circle fill={B} cx="2.5" cy="8" r="2" />
      <circle fill={B} cx="16" cy="3.5" r="2" />
      <circle fill={B} cx="29.5" cy="8" r="2" />
    </>
  ),
  /** Caveira — morte, mortos-vivos, perigo mortal. */
  caveira: (
    <>
      <path fill={B} d="M16 2 Q28 2 28 14 Q28 19.5 23.5 21.8 V26.5 H8.5 V21.8 Q4 19.5 4 14 Q4 2 16 2Z" />
      <circle fill={P} cx="11" cy="13.5" r="3.6" />
      <circle fill={P} cx="21" cy="13.5" r="3.6" />
      <polygon fill={P} points="16,17.5 18,21.2 14,21.2" />
      <path d="M12.5 23 V26.5 M16 23 V26.5 M19.5 23 V26.5" {...traco(1.3)} />
      <rect fill={B} x="9.5" y="27.5" width="13" height="3" rx="1.2" />
    </>
  ),
  /** Frasco — poção, cura, itens mágicos. */
  pocao: (
    <>
      <rect fill={B} x="12" y="1.5" width="8" height="3.4" rx="1" />
      <path fill={B} d="M13 5 H19 V11 Q27 14.5 27 21.5 Q27 30.5 16 30.5 Q5 30.5 5 21.5 Q5 14.5 13 11Z" />
      <path fill={P} d="M8 21 Q16 17.5 24 21 Q24 27.5 16 27.5 Q8 27.5 8 21Z" />
      <circle fill={B} cx="13" cy="23" r="1.4" />
      <circle fill={B} cx="18.5" cy="24.5" r="1" />
    </>
  ),
  /** Torre — loja, fortaleza, cena fixa. */
  torre: (
    <>
      <polygon fill={B} points="6,2 10,2 10,5 14,5 14,2 18,2 18,5 22,5 22,2 26,2 26,10 23,12 23,30.5 9,30.5 9,12 6,10" />
      <path fill={P} d="M13 30.5 V23.5 Q16 20 19 23.5 V30.5Z" />
      <rect fill={P} x="14.6" y="13" width="2.8" height="5" rx="1.2" />
    </>
  ),
  /** Bola de cristal — feitiçaria, oráculo, segredo do Mestre. */
  cristal: (
    <>
      <circle fill={B} cx="16" cy="13.5" r="11.5" />
      <path d="M10 9.5 A7 7 0 0 1 15 6" {...traco(2)} />
      <polygon fill={B} points="7,25 25,25 28,30.8 4,30.8" />
      <polygon fill={P} points="20.5,13 22,16 25,17.5 22,19 20.5,22 19,19 16,17.5 19,16" transform="translate(-3 -4)" />
    </>
  ),
  /** Gota — sangue, PV, sede. */
  gota: (
    <>
      <path fill={B} d="M16 1.5 C20 9 26 14 26 20.5 A10 10 0 0 1 6 20.5 C6 14 12 9 16 1.5Z" />
      <path d="M10.5 21 A5.5 5.5 0 0 0 14.5 26" {...traco(1.8)} />
    </>
  ),
  /** Coração — vida, cura, doar PV. */
  coracao: <path fill={B} d="M16 29.5 L4.2 17.6 A7.3 7.3 0 0 1 16 7.5 A7.3 7.3 0 0 1 27.8 17.6Z" />,
  /** Pernil — comida, fome. */
  comida: (
    <>
      <path fill={B} d="M18.5 2.5 Q29.5 2.5 29.5 13.5 Q29.5 21 21 21 L13.5 21 L13.5 13.5 Q13.5 2.5 18.5 2.5Z" transform="rotate(45 21.5 12)" />
      <rect fill={B} x="5" y="20" width="4" height="9" rx="1" transform="rotate(45 7 24.5)" />
      <circle fill={B} cx="4" cy="26" r="2.6" />
      <circle fill={B} cx="6" cy="28" r="2.6" />
    </>
  ),
  /** Chapéu de mago — feitiçaria, ocultismo. */
  mago: (
    <>
      <polygon fill={B} points="19,1.5 25,22 7,22 13,8" />
      <path fill={B} d="M1.5 24.5 Q16 19 30.5 24.5 Q16 31 1.5 24.5Z" />
      <path d="M9.5 17 Q16 19.5 23 17" {...traco(1.8)} />
      <polygon fill={P} points={estrela(16.5, 12, 5, 2.4, 1)} />
    </>
  ),
  /** Ampulheta — tempo, rodadas, espera. */
  ampulheta: (
    <>
      <rect fill={B} x="5" y="1.5" width="22" height="3" rx="1" />
      <rect fill={B} x="5" y="27.5" width="22" height="3" rx="1" />
      <path fill={B} d="M7.5 4.5 H24.5 Q24.5 12 17.8 16 Q24.5 20 24.5 27.5 H7.5 Q7.5 20 14.2 16 Q7.5 12 7.5 4.5Z" />
      <path fill={P} d="M10.5 7 H21.5 Q21 11.5 16 14 Q11 11.5 10.5 7Z" />
      <polygon fill={P} points="16,20 21,25.5 11,25.5" />
    </>
  ),
  /** Martelo — forja, criar itens. */
  martelo: (
    <>
      <rect fill={B} x="4" y="3" width="15" height="9" rx="1.2" transform="rotate(-35 11.5 7.5)" />
      <rect fill={B} x="14" y="9" width="3.6" height="22" rx="1.4" transform="rotate(-35 15.8 20)" />
    </>
  ),
  /** Adaga — arma, ataque. */
  adaga: (
    <g transform="rotate(45 16 16)">
      <polygon fill={B} points="16,0.5 19,6 19,19.5 13,19.5 13,6" />
      <path d="M16 6 V18" {...traco(1)} />
      <rect fill={B} x="8.5" y="19" width="15" height="3" rx="1.2" />
      <rect fill={B} x="14.4" y="21.8" width="3.2" height="7" />
      <circle fill={B} cx="16" cy="30" r="1.8" />
    </g>
  ),
  /** Alvo — mirar, alvos, localizar. */
  alvo: (
    <>
      <circle fill={B} cx="16" cy="16" r="14.5" />
      <circle fill={P} cx="16" cy="16" r="11" />
      <circle fill={B} cx="16" cy="16" r="7.6" />
      <circle fill={P} cx="16" cy="16" r="4.4" />
      <circle fill={B} cx="16" cy="16" r="2" />
    </>
  ),
  /** Explosão — dano, acerto forte. */
  explosao: <polygon fill={B} points={estrela(16, 16, 9, 15.5, 7.5, 8)} />,
  /** Aperto de mãos — doar, negociar, acordo. */
  aperto: (
    <>
      <path fill={B} d="M1 12 L8 8 L15 11 L12 14 Q11 17 14.5 16.5 L19 13 L28 20 Q29 22.5 26.5 23 L23.5 21 L25 23.5 Q24.5 26 22 25 L20 23.5 L20.8 25.5 Q19.8 27.5 17.5 26.5 L14 24 L9 20 L1 21Z" />
      <path fill={B} d="M31 12 L24 8 L18 10 L28.5 18.5 L31 18.5Z" />
    </>
  ),
  /** Lábios selados — segredo, rolagem secreta, calar. */
  segredo: (
    <>
      <path fill={B} d="M2 16 Q8 8 16 12 Q24 8 30 16 Q24 25 16 25 Q8 25 2 16Z" />
      <path d="M4 16 Q16 19 28 16" {...traco(1.8)} />
      <rect fill={B} x="14" y="1.5" width="4" height="29" rx="2" transform="rotate(20 16 16)" />
    </>
  ),
  /** Celular — controle do Mestre, tela pequena. */
  celular: (
    <>
      <rect fill={B} x="8" y="1.5" width="16" height="29" rx="3" />
      <rect fill={P} x="10.5" y="5" width="11" height="19" rx="1" />
      <circle fill={P} cx="16" cy="27.2" r="1.5" />
    </>
  ),
  /** Névoa — névoa de guerra, esconder. */
  nevoa: (
    <>
      <path d="M3 9 Q9 5 16 9 T29 9 M3 16 Q9 12 16 16 T29 16 M3 23 Q9 19 16 23 T29 23" {...traco(3.2, B)} />
    </>
  ),
  /** Disquete — salvar. */
  salvar: (
    <>
      <path fill={B} d="M2.5 2.5 H24 L29.5 8 V29.5 H2.5Z" />
      <rect fill={P} x="8" y="2.5" width="13" height="8" />
      <rect fill={B} x="16.5" y="4" width="3" height="5" />
      <rect fill={P} x="7" y="16.5" width="18" height="10" rx="1" />
    </>
  ),
  /** Sino — avisos, pedidos. */
  sino: (
    <>
      <path fill={B} d="M16 2.5 Q24.5 2.5 24.5 13 V20 L28 25 H4 L7.5 20 V13 Q7.5 2.5 16 2.5Z" />
      <circle fill={B} cx="16" cy="28" r="3" />
    </>
  ),
  /** Lixeira — apagar. */
  lixeira: (
    <>
      <rect fill={B} x="3" y="5" width="26" height="3.4" rx="1" />
      <rect fill={B} x="12" y="1.5" width="8" height="3.6" rx="1" />
      <path fill={B} d="M6 10 H26 L24 30.5 H8Z" />
      <path d="M12 14 V26 M16 14 V26 M20 14 V26" {...traco(1.8)} />
    </>
  ),
  /** Avião de papel — enviar. */
  enviar: <polygon fill={B} points="1.5,15 30.5,2 22,30 15,19.5 26,6 12.5,17.5" />,
  /** Seta saindo da caixa — abrir em outra aba. */
  abrirFora: (
    <>
      <path d="M13 5 H5 V27 H27 V19" {...traco(3, B)} />
      <polygon fill={B} points="18,2 30,2 30,14 25.8,9.8 15.5,20 12,16.5 22.2,6.2" />
    </>
  ),
  /** Camadas — biblioteca de cenas, pilha. */
  camadas: (
    <>
      <polygon fill={B} points="16,2 30.5,9.5 16,17 1.5,9.5" />
      <path d="M2.5 16 L16 23 L29.5 16 M2.5 22.5 L16 29.5 L29.5 22.5" {...traco(2.8, B)} />
    </>
  ),
  /** Pessoa — um personagem, o jogador. */
  pessoa: (
    <>
      <circle fill={B} cx="16" cy="9" r="6.6" />
      <path fill={B} d="M3.5 30.5 Q3.5 18 16 18 Q28.5 18 28.5 30.5Z" />
    </>
  ),
  /** Ficha — folha com linhas. */
  ficha: (
    <>
      <path fill={B} d="M5 1.5 H21 L27 7.5 V30.5 H5Z" />
      <path d="M9.5 12 H22.5 M9.5 17 H22.5 M9.5 22 H22.5 M9.5 27 H17" {...traco(1.8)} />
    </>
  ),
  /** Lua nova / escuridão — escurecer. */
  escuro: (
    <>
      <circle fill={B} cx="16" cy="16" r="14" />
      <circle fill={P} cx="16" cy="16" r="10.5" />
      <path fill={B} d="M16 5.5 A10.5 10.5 0 0 1 16 26.5 A14 14 0 0 0 16 5.5Z" />
    </>
  ),
  /** Lanterna — luz carregada pelo personagem. */
  lanterna: (
    <>
      <path d="M11 6 Q11 1.5 16 1.5 Q21 1.5 21 6" {...traco(2.2, B)} />
      <rect fill={B} x="8" y="6" width="16" height="3.5" rx="1" />
      <path fill={B} d="M9.5 9.5 H22.5 L21 26.5 H11Z" />
      <path fill={P} d="M16 23 C13 23 12.5 20.5 13.6 18.4 C14.5 16.8 15.4 15.6 15.5 13 C17.5 15 19.2 17.2 18.8 20.2 C18.5 22 17.5 23 16 23Z" />
      <rect fill={B} x="8" y="26.5" width="16" height="3.5" rx="1" />
    </>
  ),
  /** Joia — tesouro, gemas. */
  joia: (
    <>
      <polygon fill={B} points="8,3 24,3 30.5,11 16,30 1.5,11" />
      <path d="M1.5 11 H30.5 M8 3 L11.5 11 L16 30 M24 3 L20.5 11 L16 30 M11.5 11 L16 3 L20.5 11" {...traco(1.3)} />
    </>
  ),
  /** Teatro — modo história, apresentação. */
  teatro: (
    <>
      <path fill={B} d="M2 3 H18 V12 Q18 22 10 24 Q2 22 2 12Z" />
      <path d="M5 8.5 L8.5 8.5 M11.5 8.5 L15 8.5" {...traco(2.2)} />
      <path d="M5.5 15 Q10 19 14.5 15" {...traco(1.8)} />
      <path fill={B} d="M14 10 H30 V19 Q30 29 22 31 Q14 29 14 19Z" />
      <path d="M17.5 15.5 L21 15.5 M23 15.5 L26.5 15.5" {...traco(2.2)} />
      <path d="M17.5 25 Q22 21 26.5 25" {...traco(1.8)} />
    </>
  ),
} satisfies Record<string, ReactNode>

export type NomeDoIcone = keyof typeof ICONES

export const NOMES_DOS_ICONES = Object.keys(ICONES) as NomeDoIcone[]

/**
 * Um ícone da casa.
 *
 * `tamanho` em px (padrão 1.15em, para sentar na linha do texto). Sem
 * `titulo` ele é decorativo (o texto ao lado já diz o que é); com `titulo`
 * vira imagem com nome, para leitor de tela e para o balão do mouse.
 */
export function Icone({
  nome,
  tamanho,
  titulo,
  className = '',
}: {
  nome: NomeDoIcone
  tamanho?: number | string
  titulo?: string
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const lado = tamanho ?? '1.15em'
  return (
    <svg
      viewBox="0 0 32 32"
      width={lado}
      height={lado}
      className={`icone ${className}`}
      data-icone={nome}
      role={titulo ? 'img' : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo}
    >
      {titulo && <title>{titulo}</title>}
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="1" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="0.9" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.58" />
        </linearGradient>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
          <rect width="32" height="32" fill={P} />
          {ICONES[nome]}
        </mask>
      </defs>
      <rect width="32" height="32" fill={`url(#g${id})`} mask={`url(#m${id})`} />
    </svg>
  )
}

/** Ícone + texto lado a lado, alinhados — o caso mais comum nos botões. */
export function ComIcone({ nome, children, className = '' }: { nome: NomeDoIcone; children?: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Icone nome={nome} />
      {children}
    </span>
  )
}
