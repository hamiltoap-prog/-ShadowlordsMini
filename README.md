# Shadowlords Mesa

Companheiro digital para jogar **Shadowlords™ Mini System™ (3ª Edição)** ao vivo com seu
grupo — tudo num lugar só: fichas, dados, combate, mapa, chat e **call de voz** da mesa.

- 🎲 Fichas de personagem completas e ao vivo (todos veem PV, dados e resultados em tempo real)
- 🌗 Modo claro/escuro, alternável a qualquer momento (botão flutuante), lembrado por navegador
- ✋ **Rolagens passam pelo Mestre**: o jogador pede, o Mestre libera ou nega — sem rolagem
  dupla nem ação fora de hora (o Mestre pode desligar isso quando quiser)
- 🎬 **Animação de dados** aparece para a mesa inteira a cada rolagem — inclusive na tela de
  jogo —, com a cara certa de cada dado: pontinhos no d6, a silhueta da peça e o número nos
  demais. O Mestre também tem rolagem secreta, que só ele enxerga e não aparece em tela nenhuma
- 🎲 **Rolagem livre** para o Mestre *e* para os jogadores, solta de qualquer ação da ficha:
  escolha o dado (d4, d6, d8, d10, d20, d100), quantos, um modificador e o porquê
- 🗺️ **Tela de jogo** em aba separada, **ocupando a janela inteira**. O **jogador** vê só uma
  barra fina (dia/noite, luz, som e as ferramentas Mover, Marcar e Régua) e o mapa em todo o
  resto da tela, sem precisar rolar a página. O **Mestre** tem uma segunda linha de ações rápidas
  (revelar cena, dia/noite, luz, grade, névoa, fome e sede) e quatro painéis — **Mapa**,
  **Peças**, **Biblioteca** e **Som** — que abrem acima do mapa e fecham quando ele termina.
  Chefes ganham um ícone maior, com emblema e brilho. Uma **tela de espera** cobre tudo enquanto
  o Mestre prepara a cena, e uma **bandeja de criaturas preparadas** deixa surpresas escondidas
  até serem colocadas no mapa. Uma peça já no mapa também pode ser **ocultada** (e revelada
  depois) pelo painel Peças. Peças ocultas e as da bandeja ficam num documento separado
  (`scene/ocultas`) que a regra do Firestore só deixa o Mestre ler — nem pelo console do
  navegador o jogador consegue espiar. Peça nova nasce numa casa livre, em vez de empilhar no centro
- 📚 **Biblioteca de cenas inteiras**: guardar uma cena guarda tudo — mapa, enquadramento,
  grade, luz, névoa, peças e o som que estava tocando. Monte o encontro antes da sessão e abra
  na hora; a cena aberta pode ser **gravada por cima** ("Atualizar") ou guardada como nova, e
  tudo fica organizado em pastas. Mapas guardados antes disso continuam lá, trocando só a imagem
- 📝 **Notas do personagem**: quantas o jogador quiser, cada uma com título e um editor de
  texto de verdade — negrito, itálico, sublinhado, títulos, listas com marcador e numeradas,
  lista de tarefas com caixinha, citação e linha divisória. Salva sozinho enquanto se escreve;
  notas fixadas ficam no topo e dá para buscar. São **privadas**: só o dono da ficha e o
  Mestre leem (a anotação única de antes virou a primeira nota, sem perder nada)
- 🗂️ **Pastas e subpastas** na biblioteca (cenas, histórias e ícones) e na aba NPCs (NPCs de
  ficha completa e criaturas dividem as mesmas pastas): "Arco 1 › Masmorra". Cada item tem um
  "mover para" com o caminho inteiro e um "+ nova pasta..."; cada pasta pode ser **renomeada**
  ou **movida para dentro de outra**, levando as subpastas junto, numa gravação só. As pastas
  fechadas são lembradas no navegador, e a aba NPCs ganhou busca pelo nome
- 📖 **Modo apresentação**: o Mestre monta histórias em slides num editor de verdade —
  fundo (cor ou imagem, com zoom lento de cinema), títulos, textos, imagens (o Drive serve),
  retângulos, círculos e faixas em degradê; arrastar, redimensionar pelas alças, girar, ímã no
  centro e nas bordas, camadas, desfazer/refazer, entradas animadas, elementos que aparecem
  **no clique do Mestre**, transições entre slides e **notas do Mestre** por slide. Na hora,
  "▶ apresentar" cobre a tela de jogo de todos (até a tela de espera); só o Mestre passa
  (clique, →, espaço) e volta (←), minimiza só para ele ou fecha para todos. As notas ficam na
  biblioteca do Mestre e **nunca vão para a tela dos jogadores**; quem entra no meio cai no
  slide em que a mesa está, e corrigir a história no ar atualiza todo mundo na hora
- 🖼️ **Enquadramento do mapa e escala**: o Mestre gira, aproxima, recorta e reposiciona a
  imagem do mapa, e define a escala em *quadrados de largura* — num mapa grande as peças
  encolhem juntas, mantendo a proporção entre elas (uma criatura Enorme sempre ocupa 3
  quadrados). Dá para mostrar a grade e encaixar as peças nela — a grade desenhada tem células
  quadradas de verdade, exatamente onde as peças encaixam. **Girar, aproximar ou deslocar o mapa
  leva as peças e a névoa junto com o terreno**. Tudo isso fica gravado na cena,
  então **a tela do jogador mostra exatamente o mesmo enquadramento e as mesmas posições**, em
  qualquer tamanho ou formato de tela; o zoom e o arraste de cada um continuam sendo só a lente
  pessoal de quem está olhando
- 🌫️ **Névoa de guerra** com borda em degradê: o Mestre pinta o que o grupo já explorou e o
  resto some suavemente (nada de recorte de tesoura). Criaturas em área não revelada nem
  aparecem para os jogadores — cada um continua vendo a própria peça
- 📏 **Régua** (arraste de um ponto ao outro e leia a distância em quadrados) e **marcação**
  (ferramenta 📍 Marcar, ou Alt + clique: um sinal pulsante no mapa que a mesa toda vê por
  alguns segundos — funciona também no toque, no celular)
- ✋ **Jogadores movem a própria peça** quando o Mestre libera na tela de jogo — cada um só
  arrasta a peça ligada à própria ficha; NPCs, monstros e chefes continuam só com o Mestre
- 🍖💧 **Fome e sede do grupo** num HUD fixo na tela de jogo: dois gráficos de pizza com o
  estoque de comida e de água (quatro quartos cada) e as barras que descem em tempo real. O
  Mestre marca **quem faz parte do grupo**, define quanto tempo cada refeição dura e, quando
  uma barra zera, o sistema aplica sozinho a condição (Faminto/Desidratado) e passa a tirar PV
  no ritmo que ele escolheu. Clicar no gráfico gasta um quarto do estoque e enche a barra de
  volta; o estoque pode ser reabastecido a qualquer momento
- 🔊 **Mesa de som**: o Mestre monta a trilha da campanha por link (YouTube, ou qualquer endereço
  que sirva o arquivo de áudio — Dropbox, OneDrive e GitHub são convertidos sozinhos ao colar) em
  quatro gavetas — **Ambientação** (fundo em looping), **Clima** (o tom da cena), **Combate** e
  **Combate de Chefe**. Na tela de jogo ele escolhe uma de ambientação e uma de clima, que tocam
  juntas, com sliders de volume por categoria. Quando um combate começa, a música de combate
  assume sozinha e as outras saem em fade; ao acabar, volta exatamente o que estava tocando. O
  som sai só na tela de jogo, e cada pessoa libera o áudio uma vez (regra de reprodução
  automática do navegador — um clique só, no botão "Ligar o som"). Cada faixa tem um **▶ testar**
  na Mesa de Som, e uma falha aparece escrita na tela em vez de virar silêncio
- 💬 **Chat da mesa escondido**: um botão com contador de mensagens novas abre a gaveta, na
  tela de jogo, na ficha e no painel do Mestre. Últimas 80 mensagens, até 500 caracteres; cada
  um apaga as suas e o Mestre apaga qualquer uma. O Mestre sempre aparece como **"Mestre"**.
- 🖼️ **Imagem na tela**: o Mestre escolhe, cola (Ctrl+V), arrasta ou dá o link de uma imagem
  e ela abre em tela cheia para todos, com legenda. A imagem é reduzida no navegador até caber
  no banco (sem Firebase Storage). Cada um fecha na própria tela; "Fechar para todos" tira do ar.
- 📱 **Ficha no celular em abas** (Ficha, Ações, Itens, Diário, Registro) numa barra fixa embaixo.
- 🪟 **Janelas flutuantes na tela de jogo**: o **combate** (arrasta, minimiza em pílula, lembra
  a posição; o jogador vê a ordem sozinho quando o combate começa, sem as criaturas que ele não
  enxerga), os **pedidos de rolagem** do Mestre (o pop-up reabre sozinho a cada pedido novo, com
  Aceitar e Negar com motivo) e a **ficha flutuante** — toque duplo na peça abre a ficha
  completa por cima do mapa (o Mestre, de qualquer um; o jogador, a sua). "Mostrar no mapa"
  pisca a peça, e ao passar a vez a lupa de cada um vai até quem age.
- 🧩 **Painel de peças em abas** (Jogadores, NPCs, Bestiário, Peças soltas, Na cena) com busca.
  **Segurar e clicar**: escolha a peça e clique na casa do mapa onde ela vai (funciona com a
  lupa aproximada; Esc cancela) — vale também para as da bandeja. Na aba Na cena: ocultar ou
  revelar, localizar (pisca a peça), abrir a ficha, recolher para a bandeja e remover.
- 🏕️ **Cada cena com o seu encontro**: criatura posta pelo Bestiário vira ficha temporária de
  encontro (pasta "Encontros") daquela cena. Trocar de cena guarda as peças do encontro na
  própria ficha e traz as da cena que entra, no mesmo lugar e do mesmo jeito (oculta ou não);
  o retrato guardado na biblioteca não leva essas peças, para não duplicar. **+ Nova cena** cria
  uma cena em branco, com nome, já no mapa. Criatura de encontro que chega a 0 PV sai do mapa,
  da ordem de combate e tem a ficha temporária apagada.
- 🎯 **Alvos só da cena no ar**: na ficha, as criaturas que podem ser alvo são as que estão à
  vista na tela de jogo — com a cena revelada, fora da bandeja, sem estar oculta, na névoa ou no
  escuro. Quando a lista fica vazia ou curta, a ficha diz por quê.
- 📱 **Controle do Mestre** (`/t/CODIGO/controle`, link no painel e na tela de jogo): uma terceira
  tela para tablet ou celular, só de botões grandes e sem o mapa. Abas Cena (no ar, dia/noite,
  luz, quem move as peças, cartões de cada personagem/criatura com PV, condições, vez, Ficha e
  Ocultar/Revelar), Combate, Som (escolhe as faixas, mas não toca nada ali), Testes, Dados, Cenas
  (troca de cena com os encontros e + Nova cena) e Imagem. "Adicionar peça" ali vai para a
  bandeja. Jogador que abrir o link vê só "Esta tela é só do Mestre".
- 🔎 **O Mestre manda rolar** (aba "Mandar rolar" do painel e aba Testes do Controle): o Mestre
  pede uma **Busca** ou um **Sabe ou não sabe** a um ou mais jogadores; o jogador só vê o título
  e o botão "Rolar". A Dificuldade, os itens deixados no lugar e os textos ficam em
  `chamadasMestre`, que o jogador não lê — o dado cai no aparelho do Mestre. A busca é Teste de
  Atributo (3d6 + Mod + 1 da Habilidade que ajuda + itens) e a margem dá a faixa (≤ −4 falha,
  −3..−1 quase nada, 0..2 sucesso, 3..5 bom, 6+ ótimo; 6-6-6 sobe uma faixa, 1-1-1 é falha). O
  que se acha sai dos **Achados** (1d66) e dos **Tesouros** do manual, mais moedas (que vão
  direto para a bolsa); o jogador escolhe com quem fica cada item entre os personagens à vista
  no mapa. O "sabe ou não sabe" vai na sorte (oráculo: 1-3 em 1d6) ou por teste com habilidades
  (tem todas +2, parte +1, nenhuma −2). Os números ficam em `src/lib/gmCalls.ts`.
- 🎙️ **Call de voz da mesa** (sem Discord): voz direta entre os navegadores (WebRTC em malha,
  até 8 pessoas; o Firestore só guarda presença e os sinais de conexão). Entra de qualquer tela
  da mesa — ficha, painel do Mestre, tela de jogo, controle — e a call não cai ao trocar de
  tela. Quem fala acende na lista e a **peça dele pulsa no mapa**. Supressão de ruído, eco e
  ganho automático (dá para desligar), escolha de microfone e volume de cada um.
  O **Mestre** silencia qualquer um (sair e entrar não escapa), abre **conversa a sós**
  secreta (só os dois se ouvem; os outros nem sabem), atende pedidos de conversa, tem
  **efeitos de voz** para dar voz aos monstros (Caverna, Templo, Eco distante, Voz sombria,
  Demônio, Criatura pequena, Morto-vivo) e escolhe o **ambiente da cena** que vale para a voz
  de todos (Caverna, Masmorra, Catedral em ruínas, Templo, Salão, Túnel, Floresta, Vale).
  Sem servidor TURN: em redes muito fechadas (4G com CGNAT, rede de empresa) um par pode
  aparecer "sem conexão".
- 🛡️ **Ícones próprios** no lugar dos emojis em todo o app (botões, abas, registro, ficha, loja,
  tela de jogo): desenhos em SVG no mesmo estilo dourado do HUD, iguais em qualquer celular ou
  computador. O emoji que o Mestre escolhe para um item da forja continua sendo dele
- ⚡ **Criação rápida de criatura** (aba NPCs): uma ou várias fichas num clique — do Bestiário
  com a força **fraca** (Defesa −1, metade dos PV), **normal**, **forte** (Defesa +1, PV ×1,5,
  dano +1) ou **alfa** (Defesa +2, PV ×2, dano +2), ou uma criatura nova pela ameaça (Menor,
  Comum, Perigosa, Terrível, Lendária — números tirados da curva do Bestiário). Em grupo, os
  nomes saem "Lobo", "Lobo 2", "Lobo 3".
- 🎲 **Sorteio de encontros** (painel "Encontro" da tela de jogo): região genérica (floresta,
  campo, região pedregosa, pântano, deserto, montanha, ruínas, estrada, terra amaldiçoada),
  perigo máximo (pelos PV do Bestiário: fraco ≤ 9, médio ≤ 18, forte ≤ 36, mortal), chance
  (padrão 50%) e tamanho do grupo. O bando vem **oculto, perto das peças dos jogadores**, com
  um possível alfa e alguns fracos; "Revelar" mostra para todos e "Dispensar encontro" apaga
  tudo. Regiões, pesos e bandos ficam em `src/lib/wildEncounters.ts`.
- 🐺 **Ficha da criatura mais jogável**: **teste da criatura** (3d6 + bônus contra a
  Dificuldade, também secreto), condições de status também nas criaturas (aparecem na
  peça e no combate) e ataque **secreto** — o dado vai só para o Mestre, o efeito no alvo vale.
- ✎ **Nome do personagem editável** depois de criado, sem perder o acesso à ficha
- 🖼️ **Arte oficial das criaturas**: as 42 ilustrações do Bestiário vêm junto. Adicionou do
  Bestiário, a criatura já chega com a sua — na ficha, na peça do mapa e na lista de referência,
  igual para toda mesa e sem opção de trocar. Criatura de fora do Bestiário continua com a foto
  que o Mestre quiser.
  **Trocou as imagens na pasta de artes?** Mude também o `ART_VERSION` em
  `src/data/creatureArt.ts` e publique. Substituir o conteúdo de um arquivo no Drive não muda o
  id dele, então o endereço continua o mesmo e o navegador entrega a cópia velha — esse selo é o
  que avisa a mesa toda que vale a pena buscar de novo
- 🎚️ **Status de cada criatura ajustável**: o Bestiário dá o ponto de partida, não a sentença.
  Com "✎ ajustar status" o Mestre muda Defesa, PV, nome, tamanho no mapa e os ataques daquela
  criatura — a mesma aranha pode ser uma cria fraca num encontro e uma matriarca no outro, sem
  mexer no Bestiário nem nas outras cópias dela
- ⚡ **De quem é a vez** no combate: a peça de quem está agindo pulsa na tela de jogo (um brilho
  que respira na borda mais um pulso saindo da peça), para o Mestre e para os jogadores
- 🏷️ O nome de cada peça na tela de jogo só aparece ao passar o mouse por cima — com a mesa
  cheia, uma etiqueta embaixo de cada uma tampava o mapa mais do que ajudava
- ❤️ **PV para o sucesso, já calculados**: quando a rolagem falha por pouco, o campo de gasto
  vem preenchido com exatamente o que faltou (tirou 11 contra dificuldade 13 → 2 PV), respeitando
  o teto de 10 PV por rolagem e nunca deixando o personagem abaixo de 1 PV
- 🤝 **Doação de PV entre companheiros**: no card de cada personagem dá para ceder parte da
  própria vida a outro da mesa. As duas fichas mudam no mesmo lote (ninguém perde sem o outro
  receber), quem doa nunca cai a 0 e quem recebe nunca passa do próprio máximo
- 🩸 A tela de jogo mostra quando alguém está avariado (< 50% PV) ou crítico (< 10% PV) e quais
  condições afetam cada um — sem nunca expor o número exato de PV aos outros jogadores
- 🌇🌑 **Dia e noite na tela de jogo**: o Mestre alterna entre dia (tom acinzentado avermelhado)
  e noite (breu, com estrelas raras — sem lua, como pede o cenário), com uma animação de
  transição a cada troca. O Mestre também decide se o local atual está iluminado (uma sala com
  tochas à noite, ou um porão escuro em pleno dia); sem luz, o mapa escurece e só os personagens
  com uma fonte de luz acesa enxergam ao redor de si
- 👁️ **Emboscada no escuro**: com o local às escuras, monstros e chefes fora do alcance de
  qualquer luz simplesmente somem da tela dos jogadores. O Mestre continua vendo todos, com um
  selo de "olho cortado" marcando quem está oculto — personagens e NPCs seguem visíveis
- 🔥 **Itens de iluminação com contador real**: o jogador acende uma fonte de luz (padrão 1
  hora, ajustável) que ilumina seu personagem na tela de jogo até o tempo acabar — o Mestre
  pode apagar a qualquer momento
- 💥 **Dano e efeito narrados junto com o resultado**: ataques e feitiços bem-sucedidos já
  mostram quanto de dano causaram (e o efeito, tipo veneno ou paralisia) na mesma mensagem —
  sem precisar de um segundo passo
- 🧬 **Ancestralidades** (Anão, Elfo, Goblin, Meio-Orc, Halfling, Humano) com suas
  características próprias aplicadas automaticamente nas rolagens
- 🩹 **Condições de status** (envenenado, paralisado, etc.) que o Mestre marca em qualquer ficha
- 🖼️ Foto de perfil do personagem, trocável a qualquer momento com um clique no avatar
- 🧙 Painel do Mestre: aba **NPCs** reúne tanto NPCs de ficha completa (aliados, vilões,
  substitutos — criados pelo Mestre e automaticamente separados dos jogadores) quanto **Outras
  Criaturas Personalizadas** (fichas resumidas do Bestiário ou criadas na hora), rastreador de
  combate, tabelas aleatórias, referência completa das regras, e edição de atributos, PV,
  defesa e moedas de qualquer ficha
- ⚔️ **Combate pela cena**: só entra na luta quem tem peça no mapa da cena aberta — visível ou
  oculta (a bandeja não conta). Trocou de cena, a lista troca junto: os novos podem entrar e
  quem ficou para trás aparece como "fora da cena", com um botão para tirar todos de uma vez
  (a vez continua com quem estava jogando). Vale na janela de combate da tela de jogo, na aba
  Combate do painel e no controle do Mestre
- ✦ **Criatura Especial (ficha livre)**: para o que foge das regras — dragões, entidades,
  titãs. Título, descrição, ataques com efeito, características próprias, campos inventados na
  hora ("Envergadura: 40 metros") e tamanho no mapa até colossal. Editável a qualquer momento
- 🖼️ **Imagens de monstro memorizadas por nome**: edite a foto de uma criatura uma vez e toda
  futura adição do mesmo nome (bestiário ou personalizada) já vem com aquela imagem
- 🔗 **Links do Google Drive funcionam direto em imagens**: cole o link de compartilhamento comum
  (`.../file/d/ID/view`) em qualquer campo de foto ou imagem — ele é convertido automaticamente
  para o formato que carrega de verdade. Para **áudio** o Drive não serve: ele responde com uma
  página de aviso em vez do arquivo, mesmo com o link público. Use YouTube na Mesa de Som
- ⚔️ Criação de personagem escolhendo cada opção (ou sorteando nos dados), com foto de perfil.
  Cada Origem tem um ícone "ⓘ" com mais informações sobre aquele lugar do cenário do manual
- 🔨 **Forja de itens do Mestre**: crie armas, armaduras e equipamentos próprios da campanha —
  mágicos ou não, com tipo de dano (dos três do manual aos mágicos: fogo, gelo, sagrado...),
  bônus de ataque e dano, cargas, raridade, ícone, descrição e efeitos com gatilho e chance
  ("ao acertar: Queimadura, 1-2 em 1d6"). Cada item pode ir para a loja, ser **entregue direto na
  ficha** de alguém (tesouro, recompensa) ou os dois. O que o item tem de próprio viaja junto
  para a ficha, então os bônus entram na rolagem e o efeito é narrado no acerto
- ⚙️ **Bônus de equipamento automáticos**: na forja, o Mestre dá a qualquer item bônus de
  **Defesa**, **PV máximos**, **ataque**, **dano**, **feitiçaria**, **todos os testes** ou
  **testes de um atributo** (valor negativo vira maldição). Enquanto o item está equipado, o
  sistema aplica sozinho: a Defesa e os PV mudam na hora, e as rolagens já saem somadas
  ("+ equipamento"). Guardou, jogou fora ou vendeu, deixa de valer. A ficha mostra de onde vem
  a Defesa ("11 base +2 Couraça +1 Anel"), anéis e amuletos ganham "usar/guardar", e a loja
  mostra os bônus antes da compra. Tirar um item de PV tira os mesmos PV que ele deu (nada de
  cura grátis pondo e tirando), mas nunca derruba ninguém abaixo de 1 PV
- 🛒 **Loja liberada pelo Mestre**: quando ele abre, a loja aparece sozinha e em destaque na
  ficha de cada jogador — com armas, armaduras e equipamento em abas, busca por nome, o preço ao
  lado das moedas que a pessoa tem e o botão de comprar desligado no que não dá para pagar. A
  compra desconta na hora, já entra equipada (armas e armaduras) e vai para o registro da sessão;
  abrir e fechar a loja também são anunciados lá. Os itens forjados aparecem no topo da
  prateleira, marcados pela raridade e pelo selo de mágico
- 🔗 Entrada de qualquer aparelho: jogador entra com o código da mesa + nome do personagem;
  o Mestre entra com e-mail e senha (com recuperação por e-mail)
- 🛡️ **Painel de administração** em `/admin`, separado do jogo: quem tem o crachá de super
  administrador enxerga todas as mesas do sistema, com busca, contagens, renomear, ajustar a
  loja/aprovação e apagar uma mesa inteira (com tudo que há dentro dela)
- 💸 100% gratuito: roda no plano gratuito (Spark) do Firebase, sem cartão de crédito

Este projeto **não é comercial** — é distribuído para uso pessoal do grupo, respeitando a
licença CC-BY-NC-SA 4.0 do jogo original de Horos e Rossi (Horoscope Zine).

## Como funciona

Não há servidor próprio: o site (estático, em React) conversa diretamente com o **Firestore**
(banco de dados em tempo real do Firebase) usando o SDK do navegador. Isso significa:

- Zero custo de hospedagem (plano gratuito do Firebase cobre folgadamente um grupo de RPG)
- Sem backend para manter no ar
- Atualizações instantâneas: quando alguém rola um dado ou toma dano, todo mundo vê na hora

**Quem pode o quê:**

- O **Mestre** tem uma conta de verdade (e-mail e senha do Firebase Auth): é ela que dá o
  controle total da mesa, de qualquer computador, com recuperação de senha por e-mail.
- Os **jogadores** entram só com o código da mesa + o nome do personagem, sem cadastro. O
  código é o segredo compartilhado do grupo — adequado para jogar com amigos de confiança,
  não para dados sensíveis.
- As regras em `firestore.rules` garantem, do lado do servidor, que jogador não mexe em
  NPCs, na configuração da mesa, na tela de jogo nem enxerga as rolagens secretas do Mestre.
- O **super administrador** é quem tem um documento em `superAdmins/{uid}`. Esse documento não
  pode ser criado nem lido pelo app — só pelo Admin SDK, fora do navegador. É ele que libera,
  nas próprias regras do Firestore, a listagem de todas as mesas e a exclusão de uma mesa.
  Para promover alguém: descubra o `uid` da conta no Firebase Authentication e crie o
  documento `superAdmins/<uid>` pelo console do Firebase.

## Configurar seu próprio Firebase (gratuito, ~5 minutos)

1. Acesse [console.firebase.google.com](https://console.firebase.google.com/) e crie um
   projeto novo (pode desligar o Google Analytics, não é necessário).
2. No menu lateral, vá em **Build → Authentication → Get started** e habilite **dois**
   provedores em *Sign-in method*: **Anonymous** (Anônimo, usado pelos jogadores) e
   **E-mail/senha** (usado pelo Mestre).
3. Vá em **Build → Firestore Database → Create database**. Escolha qualquer região e comece
   em **modo de produção** (as regras de segurança deste projeto, em `firestore.rules`, cuidam
   do resto).
4. Vá em **Configurações do Projeto** (ícone de engrenagem) → aba **Geral** → seção
   **Seus apps** → clique no ícone `</>` (Web) para registrar um app. Não precisa configurar
   Hosting nesse passo.
5. Copie os valores de `firebaseConfig` mostrados e cole em um arquivo `.env` na raiz do
   projeto (copie `.env.example` como base):

   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

6. Instale a [Firebase CLI](https://firebase.google.com/docs/cli) (`npm install -g firebase-tools`),
   rode `firebase login` e depois `firebase use --add` na raiz do projeto para associar seu
   projeto (isso cria um `.firebaserc`, já ignorado pelo git).
7. Publique as regras de segurança do Firestore (**importante**, sem isso ninguém consegue
   escrever nada): `firebase deploy --only firestore:rules`.

Pronto — o app já funciona localmente (`npm run dev`) contra o Firebase de verdade.

## Rodando localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Sem o `.env` preenchido, a tela inicial mostra um aviso e os
botões de criar/entrar em mesa ficam desabilitados — isso é esperado até você configurar o
Firebase (passo acima).

### Testando sem Firebase de verdade (emuladores)

Se você tem a Firebase CLI instalada, pode testar tudo localmente sem tocar no projeto real:

```bash
firebase emulators:start --only firestore,auth
```

E em outro terminal, com um `.env.local` contendo:

```
VITE_USE_FIREBASE_EMULATOR=true
```

```bash
npm run dev
```

As regras puras (pastas, slides) têm verificações próprias: `npm run check`.

## Publicando para o grupo jogar (grátis)

A forma mais simples é o **Firebase Hosting** (mesmo projeto que você já configurou):

```bash
npm run build
firebase deploy --only hosting,firestore:rules
```

Isso publica em uma URL gratuita tipo `https://seu-projeto.web.app`. Compartilhe esse link
fixo com o grupo — não muda mais, mesmo que você atualize o app depois.

Alternativa: publicar a pasta `dist/` (gerada por `npm run build`) em qualquer hospedagem
estática gratuita (GitHub Pages, Cloudflare Pages, Netlify) — o Firestore continua sendo o
banco de dados em qualquer uma delas, já que tudo roda no navegador do jogador.

## Como jogar

1. O **Mestre** escolhe "Criar uma Mesa", informa seu nome, um e-mail e uma senha. Recebe um
   **código de 5 letras** e compartilha no Discord. Em qualquer outro computador ele volta
   por "Entrar como Mestre" com o mesmo e-mail e senha (ou usa "Esqueci minha senha").
2. Cada **jogador** escolhe "Entrar como Jogador", digita o código da mesa e o nome do
   personagem. Se o personagem já existe, a ficha volta exatamente como estava, em qualquer
   aparelho; se não existe, ele é levado para a criação.
3. Na **criação**, o jogador escolhe ocupação, origem e habilidades lendo as descrições (ou
   sorteia nos dados), define uma foto de perfil por URL e monta o equipamento inicial. Os
   Atributos são sempre sorteados, como manda o manual — só o Mestre pode ajustá-los depois.
4. Durante a sessão, toda rolagem do jogador vira um **pedido ao Mestre**, que libera ou nega.
   Quando liberada, os dados aparecem rolando na tela de todo mundo. Se o teste falhou por
   pouco, o jogador ainda pode gastar PV para alcançar a dificuldade (pág. 39 do manual) — e o
   sistema já preenche exatamente quantos faltam, sem ninguém precisar fazer a conta.
5. O Mestre controla tudo pelo painel: fila de pedidos, NPCs e monstros do Bestiário, combate,
   tabelas aleatórias, loja (liberada só quando o grupo estiver num lugar de comércio) e
   rolagens secretas que ninguém mais vê.
6. A **tela de jogo** (botão "Tela de jogo", abre em outra aba) mostra o mapa e os ícones, ocupando
   a janela toda. As **ferramentas** na barra de cima escolhem o que o clique faz: mover peças e
   navegar, marcar um ponto para todos, medir com a régua e — só o Mestre — ajustar o mapa
   (arrastar e dar zoom na imagem de fundo) ou pintar a névoa de guerra. Os painéis do Mestre:
   **Mapa** (imagem, escala, grade, giro, tamanho, posição e recorte do palco), **Peças** (pôr
   personagens e criaturas no mapa, bandeja, tamanho de cada peça e acender a luz de um
   personagem), **Biblioteca** (cenas guardadas, histórias para apresentar e ícones prontos, em pastas) e
   **Som** (o que toca agora).
   O Mestre também pode arrastar imagens de outra aba direto para o mapa — com Shift, ela vira
   o mapa de fundo. O botão **🍖 Fome e sede** abre o controle das provisões e do grupo.

Cada navegador também "lembra" a última mesa acessada, então dá para voltar direto pelo
histórico na sessão seguinte.

## Estrutura do projeto

```
src/
  data/        tabelas do manual (armas, armaduras, feitiços, bestiário, ocupações...)
  lib/         motor de dados, mecânicas (teste/ataque/dano/feitiçaria), acesso ao Firestore
  components/  peças de UI reutilizáveis (rolador de teste, ficha, log da sessão...)
  pages/       Home, criação de personagem, ficha do jogador, painel do Mestre
firestore.rules   regras de segurança (cada jogador só edita seu próprio personagem; o
                  Mestre tem acesso total à mesa)
```

## Licença

O sistema de regras **Shadowlords™ Mini System™** é de Horos e Rossi (Horoscope Zine),
distribuído sob [CC-BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt_BR).
Este projeto é uma ferramenta digital não-oficial e não-comercial para jogar o sistema com
seu grupo.
