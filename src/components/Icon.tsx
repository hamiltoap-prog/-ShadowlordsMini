import { Icone, type NomeDoIcone } from './Icone'

/**
 * Nomes antigos (em inglês) dos ícones de traço, agora apontando para os
 * ícones da casa (`Icone`). Fica aqui para não mexer em cada chamada; o
 * tamanho continua vindo das classes `h-* w-*`.
 */
const NOMES = {
  dice: 'dado',
  map: 'mapa',
  eye: 'olho',
  eyeOff: 'olhoFechado',
  search: 'lupa',
  sound: 'som',
  mute: 'mudo',
  chat: 'chat',
  swords: 'espadas',
  image: 'imagem',
  close: 'fechar',
  check: 'check',
  plus: 'mais',
  minus: 'menos',
  user: 'pessoa',
  sheet: 'ficha',
  bag: 'bolsa',
  book: 'livro',
  scroll: 'pergaminho',
  bolt: 'raio',
  bell: 'sino',
  send: 'enviar',
  trash: 'lixeira',
  minimize: 'menos',
  maximize: 'enquadrar',
  crosshair: 'alvo',
  external: 'abrirFora',
  tablet: 'celular',
  layers: 'camadas',
  hand: 'mao',
} satisfies Record<string, NomeDoIcone>

export type IconName = keyof typeof NOMES

export function Icon({ name, className = 'h-4 w-4', title }: { name: IconName; className?: string; title?: string }) {
  return <Icone nome={NOMES[name]} titulo={title} className={className} />
}
