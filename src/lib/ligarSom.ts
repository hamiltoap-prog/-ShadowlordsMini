/**
 * Ligar o som da mesa de fora da mesa de som.
 *
 * O som só começa dentro de um gesto da pessoa (regra do navegador). A call
 * de voz também precisa de um gesto — o clique em "Entrar na call" — e é o
 * mesmo clique que deve ligar a música: quem está na sala já ouve a mesa,
 * sem um segundo botão. A mesa de som registra aqui o seu "ligar", e a call
 * o chama de dentro do próprio clique, de forma síncrona.
 */

let ligar: (() => void) | null = null

export function registrarLigarSom(fn: () => void): () => void {
  ligar = fn
  return () => {
    if (ligar === fn) ligar = null
  }
}

/** Chame de dentro de um clique. Sem mesa de som na tela, não faz nada. */
export function ligarSomDaMesa() {
  ligar?.()
}
