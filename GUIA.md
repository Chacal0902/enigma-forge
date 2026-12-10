# Forja de Enigmas: guia completo

Módulo para **Foundry VTT v14 + dnd5e 6.x**, compatível com **MidiQOL 14.7**. Ele reúne três famílias de funcionalidade num único módulo:

| Família | O que faz |
|---|---|
| **Fechaduras** | Tranca portas, itens, actors, tokens, journals e páginas atrás de um enigma. |
| **Motor de puzzles** | Puzzles mais elaborados, com tentativas, tempo, pistas e consequências automáticas (armadilhas, dano, portas, tiles, sons, macros). |
| **Revelações** | Minigames curtos antes de entregar algo: quebrar o selo, limpar a poeira, traçar o círculo mágico, pares de runas, gazuas. |

Todos os tipos podem ser usados em qualquer família: um selo pode trancar uma porta, e um teclado pode entregar um item.

> **Este é um módulo original.** Ele cobre as mesmas categorias de mecânica de Puzzle Locks, SC Puzzle Engine e Unboxing the Mystery, mas o código, os nomes, os textos e o visual foram escritos do zero. Nada foi copiado desses produtos.

---

## 1. Instalação

1. Copie a pasta `enigma-forge` para `Data/modules/` da sua instalação do Foundry.
2. Ative **Forja de Enigmas** no mundo (o módulo só aparece em mundos dnd5e).
3. Recomendados: **libWrapper** (o MidiQOL já exige) e **MidiQOL** (para armadilhas completas).
4. Ao entrar como Mestre, o módulo cria um journal chamado **"Forja de Enigmas — cofre (não apagar)"**. Ele guarda todos os enigmas e o progresso. **Não apague nem dê permissão a jogadores.**

**Precisa de um Mestre online.** Os jogadores só enviam tentativas; quem confere a resposta é sempre o cliente do Mestre. Sem Mestre conectado, a janela avisa e não abre.

---

## 2. Onde ficam os controles

- **Botão na barra de cena** (ferramentas de token): ícone de masmorra, abre o **Painel de enigmas**.
- **Configurações do módulo → Painel de enigmas**.
- **Configurações do módulo → Biblioteca de enigmas** (v1.3), ou o botão **Biblioteca** no painel.
- **Configurações do módulo → Personalizar interface** (todos os usuários): temas, cores, fonte, tamanho, janelas, avisos e sons. Também tem um botão de paleta no painel do Mestre.
- **Atalhos de teclado** (sem tecla definida por padrão, configure em *Controles*):
  - *Interagir com porta trancada próxima*: abre o enigma da porta mais próxima do seu token.
  - *Abrir o painel de enigmas* (só Mestre).
  - *Personalizar interface da Forja de Enigmas*.

### Configurações

| Opção | Efeito |
|---|---|
| O Mestre ignora as fechaduras | O Mestre abre fichas e usa itens trancados normalmente. Shift + clique numa porta trancada abre o enigma para testar. |
| Alcance do atalho de porta | Distância máxima, em quadrados, para o atalho achar uma porta. |
| Efeitos sonoros dos enigmas | Liga ou desliga os sons só para você. |
| Idioma da Forja de Enigmas (v1.3) | Automático (segue o idioma do Foundry: português para pt-BR, inglês para os outros), Português ou English. Vale só para você e recarrega a página. |

### Personalizar interface (novo na v1.1)

Abre uma janela com pré-visualização ao vivo e cinco abas. O Mestre escolhe no topo se está editando o **padrão da mesa** (vale para todos) ou **só para mim**. Os jogadores editam só as próprias preferências, se o Mestre permitir.

| Aba | O que dá para mudar |
|---|---|
| Aparência | 11 temas (Forja, Arcano, Pergaminho, Floresta élfica, Infernal, Glacial, Abissal, Steampunk, Neon, Terminal, Sombrio), cor de destaque e cor de brilho próprias, fonte, tamanho da interface (70% a 150%), arredondamento dos cantos, opacidade do fundo, textura de fundo (grade, pontilhado, linhas de varredura, diagonais, vinheta), brilhos, animações e tema na barra de título. |
| Janelas | Largura da janela do enigma, altura da imagem de capa, modo compacto e tamanho do painel e do editor. |
| Comportamento | Quais avisos aparecem (todos, só importantes, nenhum), contador de tentativas, categoria do enigma, barra do Mestre, tremer ao errar, brilhar ao resolver e espera para fechar sozinho. |
| Sons | Liga/desliga, volume, kit de sons (Mecânico, Arcano, Digital, Suave ou o do tema), sons no painel/editor, som de digitação e tique-taque final. Cada um dos 20 eventos tem um botão para ouvir. O Mestre pode trocar qualquer evento por um arquivo de áudio próprio. |
| Avançado (só Mestre, padrão da mesa) | Deixar ou não os jogadores personalizarem a interface e escolherem o próprio tema, CSS extra para a mesa e exportar/importar as preferências. |

Os sons são gerados pelo próprio módulo (sem arquivos de terceiros) e respeitam o volume de interface do Foundry. Cada interação toca um som: teclas, alavancas, discos, blocos, peças, cartas, gazuas, golpes no selo, poeira, pistas, acerto, erro, bloqueio, porta trancada, abrir e fechar a janela e os últimos 10 segundos do relógio.

---

## 2.1 Biblioteca de enigmas prontos (novo na v1.3)

Clique em **Biblioteca** no painel do Mestre. São **36 enigmas prontos**, que cobrem os 27 tipos, em cinco categorias: **Fantasia clássica**, **Masmorras e armadilhas**, **Magia e mistério**, **Ficção científica** e **Taverna e cidade**. Cada cartão mostra o tipo, a família, a dificuldade (Fácil, Médio, Difícil), o começo do texto, quantas pistas e tentativas tem e o tempo limite.

- **Importar** traz um enigma para o seu painel. **Importar todos desta categoria** (ou **Importar todos**, sem filtro) traz vários de uma vez.
- Os textos entram **no idioma atual da interface** (português ou inglês). Depois de importado, o enigma é seu: edite à vontade, tranque portas, troque o tema.
- Cartões de enigmas que você já importou ganham a marca **Já importado** (o botão vira *Importar de novo*, que cria uma cópia).
- Alguns já vêm com consequências prontas (dano de raio ou veneno nas armadilhas, moedas no cofre do mercador, uma rodada de bebida no desafio do taverneiro). As que dependem de outro módulo só funcionam com ele ativo.
- Filtros por categoria, dificuldade e busca por nome ou tipo.

Pela API: `EnigmaForge.library()`, `EnigmaForge.libraryList()` e `await EnigmaForge.importLibrary(["lib-echo-riddle"], "pt")`.

## 2.2 Idiomas (novo na v1.3)

A interface inteira existe em **português** e **inglês**: painel, editor, as janelas dos 27 tipos, avisos, mensagens de erro, configurações e a janela de personalizar. Cada pessoa escolhe o próprio idioma em *Configurações do módulo → Idioma da Forja de Enigmas*. O texto que o Mestre escreve nos enigmas (títulos, charadas, pistas) não é traduzido. Há um guia em inglês em [GUIDE.en.md](GUIDE.en.md).

---

## 2.3 Distribuir: quem vê o enigma e como ele chega aos jogadores (novo na v1.4)

No painel, o botão **Distribuir** (ícone de compartilhar) de cada enigma abre uma janela com quatro partes:

1. **Quem pode abrir:** *Todos os jogadores* ou *Só os jogadores escolhidos* (marque os jogadores e clique em *Salvar quem pode abrir*). Vale para todos os jeitos de abrir: portas, itens, objetos, links e o botão de mostrar. A trava é conferida pelo Mestre: quem não está na lista recebe "Este enigma não está disponível para você", mesmo que tente por uma macro. O Mestre sempre abre. No painel, enigmas restritos ganham um cadeado de usuário.
2. **Mostrar agora:** *Mostrar a todos* abre a janela na tela de todos os jogadores conectados (só dos que podem abrir, se estiver restrito). Ou marque alguns jogadores e use *Mostrar só aos marcados*.
3. **Como item no inventário:** marque os personagens, dê nome, imagem e descrição, e clique em *Entregar aos marcados*. O personagem recebe um item (tipo tesouro). **Usar o item** (ou o botão *Interagir* que aparece no topo da ficha do item, ou o link *Examinar* na descrição) abre o enigma em vez de usar o item. Opção *O item some do inventário quando o enigma for resolvido* (no progresso individual, some só de quem resolveu). Se o enigma for restrito e o dono do personagem não puder abrir, a janela avisa. Os itens entregues aparecem listados, com botão para remover.
4. **Como objeto na cena:** escolha imagem, tamanho (em quadrados) e **alcance** (quantos quadrados o token do jogador pode estar do objeto; 0 = qualquer distância) e clique em *Colocar na cena atual*. Um tile aparece no centro da tela; mova e redimensione como quiser. O jogador **clica no objeto** com o token selecionado perto o bastante para abrir o enigma (o cursor vira uma mãozinha em cima dele). Também funciona o atalho de teclado *Interagir com porta trancada ou objeto próximo*. Opções: *Esconder quando resolvido* (progresso compartilhado) e *Começar escondido*. Os objetos aparecem listados, com botões para ir até ele, esconder/revelar e remover.

Pela API: `EnigmaForge.distribute(id)`, `await EnigmaForge.giveItem(id, [actorUuid], { name, img, text, consumeOnSolve })` e `await EnigmaForge.placeObject(id, { img, size, range, hideOnSolve, hidden, x, y })`.

---

## 3. Painel de enigmas (Mestre)

- **Novo enigma:** escolha o tipo na lista e clique em *Novo enigma*. O editor abre; nada é gravado até você salvar.
- Em cada linha: **Abrir/testar**, **Mostrar aos jogadores** (abre a janela para todos), **Distribuir** (veja a seção 2.3), **Editar**, **Reiniciar progresso**, **Duplicar** e **Apagar**.
- **Detalhes (seta):**
  - *Trancar portas selecionadas*: selecione portas na camada de paredes e clique.
  - *Copiar link para journal*: copia `@Enigma[id]{Título}`.
  - *Exportar*: baixa o JSON do enigma (inclui a solução).
  - Lista do que está trancado, com botões para **trancar de novo** ou **remover a fechadura**.
  - Progresso: quem tentou, erros e quem resolveu.
- **Arrastar e soltar:** arraste um item, actor, journal ou página da barra lateral para cima de um enigma para trancá-lo.
- **Importar/Exportar tudo:** botões no topo. A importação cria novos IDs por padrão, para não sobrescrever nada.

---

## 4. Editor de enigma

Toda gravação passa pela mesma validação. Se algo estiver errado, aparece uma lista em vermelho e **nada é salvo**. Avisos (amarelo) não impedem salvar. **Salvar reinicia o progresso do enigma**, para que ninguém fique com um estado incompatível com a nova configuração.

### Aba Geral
- **Nome:** só o Mestre vê.
- **Título:** aparece na janela dos jogadores.
- **Texto de introdução:** aceita HTML e links do Foundry (`@UUID[...]`).
- **Imagem do topo.**
- **Tema visual deste enigma** e **Sons deste enigma** (v1.1): por exemplo, um cofre com tema Terminal e sons Digitais numa aventura de fantasia. Jogadores que escolheram um tema pessoal continuam vendo o deles.

### Aba Puzzle
Campos específicos de cada tipo (veja a seção 6).

### Aba Regras
| Regra | Efeito |
|---|---|
| Tentativas antes de bloquear | 0 = ilimitado. Ao chegar no limite, o enigma bloqueia e só o Mestre reinicia. |
| Espera depois de errar | Segundos sem poder tentar de novo. |
| Tempo limite | Começa quando um **jogador** abre o enigma pela primeira vez. Esgotado, o enigma bloqueia. |
| Progresso compartilhado ou individual | Compartilhado: todos mexem no mesmo puzzle e veem os movimentos uns dos outros ao vivo. Individual: cada jogador resolve o seu, e a fechadura abre só para quem resolveu (portas abrem para todos). |
| Conferir automaticamente | Para puzzles de estado (discos, interruptores, blocos, peças, lasers, balança, canos, quadrado). Desligado, aparece um botão **Verificar** e cada verificação errada conta como tentativa. |
| Embaralhar de novo depois de um erro | Recomeça o puzzle a cada erro. |
| Portas se abrem sozinhas | Ao resolver, a porta fica aberta em vez de só destrancada. |
| Fechar a janela ao resolver | Fecha alguns segundos depois. |

### Aba Pistas (integração com D&D 5e)
**Pistas** aparecem em ordem para o grupo. Cada uma pode ser liberada de um jeito:
- **Livre:** qualquer um pede e ela aparece.
- **Perícia** (ex.: `inv`, `arc`, `prc`), **Ferramenta** (ex.: `thief`) ou **Atributo** (ex.: `int`) com uma **CD**. O teste é rolado **pelo Mestre, na ficha do personagem** do jogador (token selecionado ou personagem do usuário), e aparece no chat. Cada personagem tenta cada pista uma vez.
- **Idioma:** a pista aparece se alguém do grupo conhece o idioma (ex.: `draconic`).
- **Liberar sozinha depois de N erros** (v1.1): vale junto com qualquer um dos jeitos acima. Com 3, por exemplo, a pista aparece para todos no terceiro erro.

**Inscrições** são textos ligados a um idioma. Só quem tem um personagem que conhece o idioma recebe o texto. Os outros veem "uma escrita que ninguém do seu grupo consegue ler". O texto nem chega ao computador de quem não conhece o idioma.

### Aba Consequências
Três listas: **Ao resolver**, **Ao errar** e **Ao bloquear**. Executadas pelo Mestre, em ordem. Cada uma pode ter um atraso em milissegundos. Se uma falhar, o Mestre recebe um aviso e as outras continuam. Em todos os campos de UUID você pode **arrastar o documento** para dentro.

| Consequência | O que faz |
|---|---|
| Mensagem no chat | Texto (aceita HTML), opcionalmente só para o Mestre. |
| Mudar porta | Abre, fecha ou tranca uma porta (UUID da parede). |
| Destrancar documento/porta | Destranca outra fechadura (encadeia enigmas). |
| Trancar de novo | Tranca de novo um documento. |
| Mostrar/ocultar tile | Também funciona com desenhos, tokens, luzes, sons e notas. |
| Tocar som | Toca para todos. |
| Executar macro | A macro recebe `puzzleId`, `puzzle`, `userId`, `actor` e `actorUuid`. |
| **Disparar armadilha** | Usa um item (com atividade) de um actor, por exemplo um NPC "Armadilhas", mirando quem agiu ou o grupo. **Com MidiQOL ativo**, passa pelo fluxo completo do Midi (ataque, salvaguarda, dano, condições) via `MidiQOL.completeActivityUse`. Sem MidiQOL, mira os tokens e usa a atividade pelo dnd5e. |
| Causar dano | Rola a fórmula e aplica o dano com o tipo escolhido (respeita resistências do dnd5e). |
| Aplicar/remover condição | Ex.: `poisoned`, `prone`, `blinded`. |
| Entregar item | Copia um item para o personagem de quem resolveu (ou do grupo) e avisa no chat. |
| Liberar journal | Dá permissão de observador e, se marcado, abre o journal para os jogadores. |
| Reiniciar o puzzle | Útil para enigmas repetíveis (com atraso). |

As fechaduras ligadas ao enigma **já abrem sozinhas** ao resolver. Não precisa criar consequência para isso.

### Aba Recompensa
Título, texto e imagem mostrados na janela **só depois de resolver**. É só visual. Para entregar um item de verdade, use *Entregar item*.

### Aba JSON
Edição avançada e cópia rápida. Mostra a solução, então não compartilhe.

---

## 5. Fechaduras: como os jogadores encontram o enigma

| Onde | Comportamento para o jogador |
|---|---|
| **Porta** | A porta fica trancada. Clicar nela abre o enigma (e toca o som de porta trancada). Também funciona o atalho *Interagir com porta trancada próxima*. Ao resolver, a porta destranca (ou abre, se configurado). |
| **Item** | Usar o item (ataque, magia, consumo, inclusive pelo MidiQOL) é bloqueado e abre o enigma. A ficha do item fica coberta por um painel "Trancado por um enigma". |
| **Actor / token** | A ficha fica coberta (ótimo para baús e cofres feitos como actor). |
| **Journal** | O journal inteiro fica coberto. |
| **Página de journal** | Só aquela página fica coberta dentro do journal. |
| **Link em texto** | `@Enigma[id]{Abrir o cofre}` em qualquer journal, item ou mensagem vira um botão. |
| **Item de enigma** (v1.4) | Um item no inventário que abre o enigma quando usado. Veja a seção 2.3. |
| **Objeto na cena** (v1.4) | Um tile que o jogador clica, com o token perto, para abrir o enigma. Veja a seção 2.3. |
| **Região** | Use o comportamento nativo *Executar script* da região com: `EnigmaForge.open("ID_DO_ENIGMA")`. |

---

## 6. Os 27 tipos de enigma

### Fechaduras
1. **Teclado (PIN/código):** teclas com os símbolos que você quiser (números, letras, runas). Opção de esconder o que foi digitado. Na v1.4 dá para digitar pelo teclado do computador (Backspace apaga, Enter abre); vale para a última janela de teclado aberta ou clicada.
2. **Senha / enigma de texto:** várias respostas aceitas. Ignora maiúsculas, acentos e pontuação (tudo configurável). Ideal para charadas.
3. **Múltipla escolha:** uma ou várias corretas. Opção de embaralhar a ordem.
4. **Cifra:** você escreve a mensagem e o módulo cifra: **César**, **Atbash**, **Vigenère** (palavra-chave), **substituição aleatória** ou **runas**. Pode dar algumas letras como pista e mostrar um alfabeto de apoio. Na v1.4 o jogador tem um **rascunho**: anota "esta letra vira aquela" e vê a mensagem parcialmente decifrada.
5. **Discos:** três estilos: **cryptex** (rolos), **anéis concêntricos** (giram com animação) e **estátuas giratórias** (setas). Opção de **discos acoplados**: girar um também gira o próximo. Na v1.4, a rodinha do mouse gira os discos e as estátuas.
6. **Interruptores e alavancas:** modo livre (acertar o padrão) ou **apaga-luzes** (cada alavanca vira também as vizinhas). No apaga-luzes, o módulo só gera posições iniciais que têm solução.
7. **Sequência de símbolos:** placas, sinos, runas na ordem certa. Modo rígido: errar um passo falha na hora. Novo na v1.4: **modo memória** (como o jogo de repetir as luzes): os botões acendem na ordem certa quando o jogador pede, um número limitado de vezes.
8. **Código das cores** (novo na v1.4): monte a combinação de pedras coloridas. A cada palpite a fechadura mostra quantas estão na cor e no lugar certos (ponto cheio) e quantas têm a cor certa no lugar errado (ponto vazado). Combinação fixa ou sorteada (com ou sem repetição). Quando os palpites da rodada acabam, conta um erro e a rodada recomeça.

### Motor de puzzles
9. **Blocos deslizantes:** 3×3 a 5×5, com números ou uma imagem. Sempre tem solução. Na v1.4, o botão *Ver como fica pronto* mostra a imagem montada.
10. **Ordenar peças / anagrama:** letras, palavras ou linhas embaralhadas. O jogador troca duas de lugar.
11. **Espelhos e lasers:** grade desenhada em texto:
    ```
    >..R..
    .#....
    ...L.T
    ```
    `>` `<` `^` `v` fonte de luz, `T` cristal-alvo, `#` parede, `/` `\` espelho fixo, `R`/`L` espelho giratório. O editor **recusa grades sem solução** (até 16 espelhos giratórios). O feixe aparece ao vivo.
12. **Balança / placas de peso:** objetos com pesos e um peso alvo, que pode ficar oculto (placa de pressão secreta). O editor recusa alvos impossíveis.
13. **Circuito arcano:** gire as peças até a energia da pedra central chegar a todas as runas. Gerado sempre com solução.
14. **Quadrado de runas (sudoku):** 4×4, 6×6 ou 9×9, com números ou símbolos. Gerado automaticamente ou com grade sua (o editor confere se tem solução). Qualquer preenchimento válido vale.
15. **Labirinto** (novo na v1.4): leve o marcador da entrada até a saída pelas setas da tela ou do teclado (ou W A S D). Cada sessão gera um labirinto novo (4×4 a 14×14), sempre com saída. Com **névoa**, as paredes só aparecem nas casas por onde o grupo passou. Opções: limite de passos além do caminho mais curto (ao passar, conta um erro e volta à entrada) e bater na parede contar como erro.
16. **Torres (discos e pilares)** (novo na v1.4): leve todos os discos (3 a 7) para o pilar marcado, movendo só o de cima e nunca um maior sobre um menor. Pode dar nomes aos discos e limitar os movimentos além do mínimo.
17. **Mistura alquímica** (novo na v1.4): cada ingrediente muda as propriedades da poção (ex.: Calor, Brilho, Essência). Coloque doses no caldeirão até acertar exatamente os valores pedidos e despeje. Valores visíveis ou só nas pistas. O editor recusa alvos que nenhuma mistura alcança.

### Revelações
18. **Quebrar o selo:** golpes no lacre. Opção de somar o modificador de **Força** do personagem.
19. **Limpar a poeira:** arraste o mouse para revelar a imagem. Todos limpam juntos e veem ao vivo.
20. **Traçar o círculo mágico:** pentagrama, hexagrama, heptagrama, triângulo, quadrado cruzado ou forma própria. Guia visível ou forma secreta. Traço errado desfaz o desenho (opcionalmente conta como falha).
21. **Pares de runas:** jogo da memória. As posições ficam só no Mestre: o jogador só recebe a runa de uma pedra quando a vira. Na v1.4: **espiadas** (0 a 3), que mostram todas as pedras por alguns segundos.
22. **Gazuas** (duas versões na v1.4):
    - **Pinos:** prenda cada pino no momento certo. A janela de acerto cresce com a **Destreza** (3% por ponto) e com a proficiência em **Ferramentas de Ladrão** (6%, ou 12% com especialização). Gazua quebrada conta como tentativa (pode disparar armadilha). Personagens embriagados (Alcohol system) têm a janela 4% menor por nível.
    - **Girar a gazua** (nova): mova o mouse (ou as setas, com Shift para passos maiores) para posicionar a gazua e clique (ou Espaço) para girar o cilindro. Longe do ponto certo, o cilindro mal se mexe; perto, gira quase tudo. Forçar fora do ponto gasta a resistência da gazua, e ela quebra em zero (conta como erro). O **ponto fica só no Mestre**. Dificuldades Simples, Comum, Reforçada e Obra-prima, e 1 a 4 cilindros seguidos. A **Destreza** e as **Ferramentas de Ladrão** alargam o ponto e deixam a gazua mais firme; a **Prestidigitação** reduz o dano na gazua; a embriaguez estreita o ponto. Os bônus do personagem aparecem na janela.

### Tecnologia (novo na v1.2)
Cada tipo já vem com um tema sugerido (Terminal, Neon ou Glacial), que você pode trocar na aba Geral.

23. **Invasão de terminal:** a tela mostra várias palavras no meio de "lixo" de memória, e o terminal diz a **semelhança** (quantas letras estão na posição certa) de cada tentativa. Acertar a senha abre. Quando as tentativas da rodada acabam, o terminal trava (conta como erro) e reinicia, com outra senha se ela for sorteada. Você pode escrever as palavras e a senha, ou deixar o módulo gerar e sortear. Na v1.4 o terminal ganhou uma **linha de comando**, com três modos de entrada:
    - **Digitar e clicar** (padrão): clicar numa palavra a copia para a linha de comando, e o jogador confirma com Enter; também dá para digitar direto. Tab completa a palavra, setas ↑/↓ trazem os comandos anteriores.
    - **Só digitar:** as palavras ficam na tela, mas é preciso escrever a senha.
    - **Só clicar:** como na v1.2.
    Comandos: `ajuda`, `limpar` e `isca` (remove uma palavra errada; também em inglês: `help`, `clear`, `scrub`). Opção **aceitar qualquer palavra do tamanho certo**: o jogador pode testar palavras fora da lista e recebe a semelhança.
24. **Matriz de códigos:** escolha códigos alternando a **linha** e a **coluna** destacadas, para montar no buffer as sequências pedidas. O módulo sempre planta pelo menos um caminho que resolve. Buffer cheio sem as sequências conta como erro e limpa o buffer.
25. **Sintonizar sinal:** ajuste frequência, amplitude e (opcionalmente) fase até a sua onda ficar igual à onda alvo. Mostra a sincronia em %. Opção de interferência na onda alvo.
26. **Núcleos de energia:** reiniciar um núcleo inverte ele e os vizinhos. Deixe todos ligados. A dificuldade é quantos núcleos foram embaralhados (sempre tem solução).
27. **Interceptar pacotes:** pacotes passam pela linha. Clique em Capturar quando o pacote marcado estiver dentro do scanner. O scanner cresce com a **Inteligência** (2% por ponto) e com a proficiência numa **ferramenta à sua escolha** (inclusive ferramentas criadas no Custom D&D 5e), e diminui com a embriaguez.

## 6.1 Integrações com outros módulos (novo na v1.2)

O painel do Mestre mostra quais integrações estão ativas. Nenhuma é obrigatória: sem o módulo, a opção correspondente só não faz nada (e aparece como "módulo inativo" no editor).

**Item Piles (+ Item Piles: D&D 5e)**
- **Trancar pilhas com enigma:** arraste a pilha (baú, cadáver, loja) para cima do enigma no painel. Enquanto estiver trancada, clicar na pilha abre o enigma em vez do inventário. Ao resolver, ela abre normalmente.
- **Consequência "Pilha de itens":** destrancar, trancar, abrir ou fechar a pilha, colocar um item ou moedas dentro dela, ou abrir a janela da pilha para quem resolveu.
- **"Entregar item"** usa o Item Piles quando ativo, então itens iguais se empilham.
- **"Dar ou tirar moedas"** usa o Item Piles para fazer troco e aceitar moedas personalizadas.

**Alcohol system for DnD 5e**
- **Embriaguez atrapalha os enigmas** (opção nas configurações, ligada por padrão): personagens Alegrinhos (Tipsy), Bêbados (Drunk) ou Muito bêbados (Wasted) veem o tabuleiro balançar e embaçar, com um aviso na janela, e têm uma janela de acerto menor nas gazuas e no scanner de pacotes.
- **Consequência "Embriaguez":** aumentar, diminuir ou zerar os pontos de embriaguez de quem resolveu ou do grupo (ex.: uma armadilha de vapor de hidromel).

**Custom D&D 5e**
- Perícias, ferramentas, atributos, idiomas, condições, tipos de dano e moedas criados no Custom D&D 5e aparecem automaticamente nas listas do editor (pistas, consequências e ferramenta dos pacotes).
- **Consequência "Contador da ficha":** somar, subtrair, definir, marcar, desmarcar ou zerar um contador criado no Custom D&D 5e (ex.: "Pontos de Sorte", "Corrupção").

---

## 7. API para macros

Disponível em `EnigmaForge` e em `game.modules.get("enigma-forge").api`.

```js
EnigmaForge.types();                       // lista os tipos
EnigmaForge.open("ID");                    // abre para quem chamou
// Somente Mestre:
const id = await EnigmaForge.create({ type: "keypad", name: "Cofre do barão", secret: { code: "1789" } });
await EnigmaForge.lock("Scene.x.Wall.y", id);  // tranca porta/item/actor/journal
await EnigmaForge.show(id);                // abre para todos os jogadores
await EnigmaForge.reset(id);
await EnigmaForge.solve(id);               // resolve e roda as consequências
await EnigmaForge.removeLock(uuid);
EnigmaForge.manager(); EnigmaForge.edit(id);
// Interface e sons (v1.1):
EnigmaForge.interface();                   // abre "Personalizar interface"
EnigmaForge.prefs();                       // preferências em uso por este usuário
EnigmaForge.sound("success");              // toca um som (veja EnigmaForge.sounds())
// Distribuição (v1.4):
EnigmaForge.distribute(id);                // abre a janela Distribuir
await EnigmaForge.giveItem(id, [actor.uuid], { name: "Mapa rasgado", consumeOnSolve: true });
await EnigmaForge.placeObject(id, { img: "icons/svg/chest.svg", size: 1, range: 2, hideOnSolve: true });
// Biblioteca e idioma (v1.3):
EnigmaForge.library();                     // abre a biblioteca
EnigmaForge.libraryList();                 // [{ id, type, category, difficulty, name }]
await EnigmaForge.importLibrary(["lib-three-doors"], "en"); // ids criados
EnigmaForge.language();                    // "pt" ou "en"
```
O gancho `Hooks.on("enigma-forge.ready", api => ...)` avisa quando a API está pronta.

---

## 8. Como o módulo evita erros e trapaças

- **O Mestre é a autoridade.** A solução nunca é enviada aos jogadores. Eles mandam intenções ("girei o disco 2") e o cliente do Mestre decide. O remetente de cada mensagem é identificado pelo servidor do Foundry, não por um campo que o jogador possa forjar.
- **Validação em tudo:** ao salvar, importar e carregar. Puzzles impossíveis (lasers sem solução, peso inalcançável, sudoku sem solução, símbolo inexistente) são recusados com mensagem clara.
- **Ações em fila:** duas pessoas mexendo ao mesmo tempo nunca se atropelam. Cada ação é validada (tamanho, índices, tipo) e há limite de ações por segundo.
- **Isolamento de falhas:** uma consequência que falha não derruba as outras. Um tipo com erro mostra aviso em vez de travar a janela.
- **Persistência resistente:** o progresso é salvo no cofre (agrupado a cada 0,8 s) e sobrevive a recarregar a página. Se o Mestre responsável cair, outro Mestre conectado assume e lê o cofre.
- **Pedidos com tempo limite:** se o Mestre não responder em 12 s, o jogador recebe aviso em vez de ficar travado.

### Limites conhecidos (honestos)
- **Gazuas (versão pinos)** e **poeira** são minigames de reflexo: o resultado de cada pino ou cada passada é aceito como o cliente enviou. A versão **girar a gazua** é conferida pelo Mestre.
- **Quem pode abrir** é conferido pelo Mestre a cada ação, mas, como qualquer dado do mundo, a definição do enigma fica no journal do cofre. A restrição impede de abrir e jogar, não de um jogador experiente ler o banco pelo console.
- **Objetos na cena:** o alcance é medido do centro do token até a borda do tile, em quadrados, em linha reta (não considera paredes).
- O Foundry entrega o banco do mundo aos clientes. Um jogador que saiba usar o console do navegador pode tentar ler o journal do cofre. Para mesas com esse risco, não deixe soluções óbvias no texto.
- Em itens que o próprio jogador possui, ele tem permissão técnica para editar as flags e remover a fechadura. Prefira trancar itens que ainda estão com um NPC ou num baú.
- Rótulos que vêm do sistema dnd5e (nomes de perícias, idiomas, condições) aparecem no idioma do Foundry, não no escolhido para o módulo.

---

## 9. O que foi e o que não foi testado

**Testado:**
- 33 testes automáticos da lógica (Node). Na v1.4: quem pode abrir (o motor recusa quem não está na lista, inclusive pistas), terminal digitando (modos, palavra livre, acentos), gazua de girar (bônus, dano, quebra, cilindros, ponto secreto que não vaza), 60 labirintos gerados (todos com saída e paredes coerentes) resolvidos pelo caminho mais curto, código das cores, torres resolvidas pela solução ótima, alquimia (alvo impossível recusado, mistura achada resolve), espiadas contadas e 300 ações aleatórias nos tipos novos. Na v1.3: os 29 enigmas da biblioteca validam nos dois idiomas sem avisos, o dicionário de tradução e os modelos com partes variáveis. Antes: os 23 tipos, invasão de terminal, matriz de códigos (40 matrizes geradas, todas com solução), sinal, núcleos, pacotes, novas consequências, validação, cifras, gerador de lasers, canos e sudoku, motor com tentativas, bloqueio, tempo limite, escopo individual, pistas (inclusive as que se liberam depois de N erros), idiomas, ações simultâneas e 300 ações aleatórias por tipo sem erro não tratado.
- Interface num navegador real (Chromium) com uma **simulação** do Foundry: os 18 tipos abrem e desenham, teclado, senha, discos e selo resolvem por cliques, a fechadura de item tranca e destranca, painel e editor funcionam e mostram erros de validação. Na v1.1 também: os 11 temas (mesa, pessoal e por enigma), pré-visualização ao vivo, salvar e travar preferências, e os sons tocando sem erro. Na v1.2: os 5 tipos futuristas abrem e jogam, e as integrações funcionam com Item Piles, Alcohol system e Custom D&D 5e **simulados** (moedas, pilha trancada, embriaguez, contador). Na v1.3: a biblioteca abre, filtra, busca e importa (um, uma categoria, pela API em outro idioma), o enigma importado resolve, e uma varredura com a interface em inglês abre painel, biblioteca, os 29 enigmas, todas as abas do editor para cada tipo e a janela de personalizar, sem achar texto em português sobrando. Na v1.4: a biblioteca rola, os 4 tipos novos, a gazua de girar e o terminal com linha de comando jogam e resolvem pela interface, o modo memória da sequência acende, as espiadas viram as pedras, o teclado físico só vai para o último teclado usado, e a janela Distribuir salva quem pode abrir, mostra só a quem pode, entrega itens (usar o item abre o enigma e a ficha ganha o botão Interagir), coloca o objeto na cena, o jogador sem token, longe ou perto recebe a resposta certa, o motor recusa pelo socket quem não pode abrir, e resolver some com os itens de uso único e esconde o objeto. Tudo rodou 3 vezes seguidas sem falhas. Nenhum erro de JavaScript.

**Não testado (não havia um Foundry instalado):**
- Rodar dentro do Foundry v14 de verdade, com dnd5e 6.1 e MidiQOL 14.7.
- Clique em porta trancada (depende de `DoorControl._onMouseDown`, que existe na API do v14).
- Armadilha pelo MidiQOL (`completeActivityUse` com as mesmas opções que o próprio Midi usa), rolagens de perícia na ficha, idiomas, dano e condições.
- Sincronização entre dois computadores pelo socket.
- Itens de enigma numa ficha real do dnd5e 6 (o gancho de uso de atividade e o botão na ficha) e o clique em objetos no canvas real do Foundry v14.
- Arrastar e soltar, seletor de arquivos e botão na barra de cena.
- Como a barra de título das janelas fica com o tema no Foundry real (o visual nativo pode variar).
- As integrações com os módulos reais Item Piles, Alcohol system e Custom D&D 5e (foram testadas com versões simuladas, a partir do código-fonte deles).

Sugestão de primeiro teste: crie um **Teclado** com código 1234, tranque uma porta, entre com um jogador numa segunda aba e clique na porta.
