# Histórico de versões

## v1.4.0 — Distribuição, enigmas novos e melhorias

- **Barra de rolagem** na biblioteca (e nas janelas de enigma e de distribuição) quando o conteúdo passa da altura da janela.
- **Distribuir enigma** (novo botão no painel):
  - **Quem pode abrir:** todos os jogadores ou só os escolhidos. Conferido pelo Mestre em todo jeito de abrir (portas, itens, objetos, links, mostrar, macros).
  - **Mostrar agora** a todos ou só aos jogadores marcados.
  - **Item no inventário:** entrega um item que abre o enigma ao ser usado (atividade, cartão no chat, botão *Interagir* na ficha ou link *Examinar*). Pode sumir ao resolver.
  - **Objeto na cena:** um tile clicável, com alcance em quadrados a partir do token, opção de esconder ao resolver e de começar escondido. O atalho de interagir também acha objetos.
  - API: `distribute(id)`, `giveItem(id, actorUuids, opts)`, `placeObject(id, opts)`.
- **Invasão de terminal com linha de comando:** o jogador digita a senha e/ou clica nas palavras (clicar copia para a linha de comando). Modos *Digitar e clicar*, *Só digitar* e *Só clicar*; Tab completa, ↑/↓ histórico, comandos `ajuda`, `limpar`, `isca`; opção de aceitar qualquer palavra do tamanho certo.
- **Gazua de girar** (segunda versão das gazuas): posicione a gazua e gire o cilindro até achar o ponto, que fica só no Mestre. Destreza, Ferramentas de Ladrão e Prestidigitação ajudam; embriaguez atrapalha. 4 dificuldades e 1 a 4 cilindros.
- **4 tipos novos:** Labirinto (gerado a cada sessão, com névoa), Código das cores, Torres (discos e pilares) e Mistura alquímica. Agora são 27 tipos.
- **Melhorias:** sequência com modo memória (os botões acendem na ordem), pares de runas com espiadas, blocos deslizantes com *Ver como fica pronto*, teclado que aceita o teclado do computador, discos e estátuas com a rodinha do mouse, rascunho para decifrar cifras.
- **Biblioteca:** 7 enigmas novos (36 no total), um para cada novidade, em português e inglês.

## v1.3.0 — Biblioteca de enigmas e inglês

- **Biblioteca de enigmas prontos:** 29 enigmas que cobrem os 23 tipos, em cinco categorias (Fantasia clássica, Masmorras e armadilhas, Magia e mistério, Ficção científica, Taverna e cidade) e três dificuldades. Importe um, uma categoria ou todos; os textos entram no idioma da interface. Botão no painel, item nas configurações e API (`library()`, `libraryList()`, `importLibrary()`).
- **Tradução completa para inglês:** painel, editor, os 23 tipos, avisos, erros, configurações e personalização. Nova opção pessoal **Idioma da Forja de Enigmas** (Automático, Português, English).
- **Guia em inglês** (GUIDE.en.md) e README bilíngue.

## v1.2.0 — Tecnologia e integrações

- **5 enigmas futuristas** (nova categoria Tecnologia): Invasão de terminal, Matriz de códigos, Sintonizar sinal, Núcleos de energia e Interceptar pacotes. Cada um já vem com um tema sugerido (Terminal, Neon ou Glacial).
- **Item Piles:** trancar pilhas com enigma, consequência "Pilha de itens" (destrancar, abrir, colocar itens ou moedas, abrir a janela para quem resolveu), itens entregues se empilham.
- **Alcohol system for DnD 5e:** embriaguez balança e embaça o enigma e diminui a janela das gazuas e dos pacotes; consequência "Embriaguez".
- **Custom D&D 5e:** perícias, ferramentas, moedas e condições personalizadas nas listas do editor; consequência "Contador da ficha".
- Nova consequência **"Dar ou tirar moedas"** (com ou sem Item Piles).
- Painel mostra quais integrações estão ativas. Novo som "Falha digital".

## v1.1.0 — Polimento: sons, temas e interface

- **Efeitos sonoros** em todas as interações: teclas, alavancas, discos, blocos, peças, cartas, gazuas, selo, poeira, pistas, acerto, erro, bloqueio, porta trancada, abrir/fechar janela e tique-taque nos últimos 10 segundos. Quatro kits sintetizados pelo próprio módulo (Mecânico, Arcano, Digital, Suave). O Mestre pode trocar qualquer um dos 20 eventos por um arquivo próprio.
- **11 temas visuais** para toda a interface (janelas, puzzles, fechaduras em fichas e links em journals): Forja, Arcano, Pergaminho, Floresta élfica, Infernal, Glacial, Abissal, Steampunk, Neon, Terminal e Sombrio. Tema e sons também podem ser escolhidos **por enigma**.
- **Nova janela "Personalizar interface"** com pré-visualização ao vivo: cores de destaque e de brilho, fonte, tamanho (70–150%), cantos, opacidade, textura de fundo, brilhos, animações, tamanho das janelas, modo compacto, avisos, contador de tentativas, barra do Mestre, tremer/brilhar e sons. Padrão da mesa (Mestre) + preferências pessoais de cada jogador, com opção de travar. CSS extra e exportar/importar preferências.
- **Pistas automáticas**: uma pista pode se liberar sozinha depois de N erros.
- Novos atalho de teclado e itens na API: `EnigmaForge.interface()`, `prefs()`, `sound(evento)`, `sounds()`.

## v1.0.0

- Primeira versão: 18 tipos de enigma, fechaduras em portas/itens/actors/journals, consequências automáticas (inclusive armadilhas pelo MidiQOL) e revelações interativas.
