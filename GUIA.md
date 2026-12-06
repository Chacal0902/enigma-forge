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
- **Atalhos de teclado** (sem tecla definida por padrão, configure em *Controles*):
  - *Interagir com porta trancada próxima*: abre o enigma da porta mais próxima do seu token.
  - *Abrir o painel de enigmas* (só Mestre).

### Configurações

| Opção | Efeito |
|---|---|
| O Mestre ignora as fechaduras | O Mestre abre fichas e usa itens trancados normalmente. Shift + clique numa porta trancada abre o enigma para testar. |
| Alcance do atalho de porta | Distância máxima, em quadrados, para o atalho achar uma porta. |

---

## 3. Painel de enigmas (Mestre)

- **Novo enigma:** escolha o tipo na lista e clique em *Novo enigma*. O editor abre; nada é gravado até você salvar.
- Em cada linha: **Abrir/testar**, **Mostrar aos jogadores** (abre a janela para todos), **Editar**, **Reiniciar progresso**, **Duplicar** e **Apagar**.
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
| **Região** | Use o comportamento nativo *Executar script* da região com: `EnigmaForge.open("ID_DO_ENIGMA")`. |

---

## 6. Os 18 tipos de enigma

### Fechaduras
1. **Teclado (PIN/código):** teclas com os símbolos que você quiser (números, letras, runas). Opção de esconder o que foi digitado.
2. **Senha / enigma de texto:** várias respostas aceitas. Ignora maiúsculas, acentos e pontuação (tudo configurável). Ideal para charadas.
3. **Múltipla escolha:** uma ou várias corretas. Opção de embaralhar a ordem.
4. **Cifra:** você escreve a mensagem e o módulo cifra: **César**, **Atbash**, **Vigenère** (palavra-chave), **substituição aleatória** ou **runas**. Pode dar algumas letras como pista e mostrar um alfabeto de apoio.
5. **Discos:** três estilos: **cryptex** (rolos), **anéis concêntricos** (giram com animação) e **estátuas giratórias** (setas). Opção de **discos acoplados**: girar um também gira o próximo.
6. **Interruptores e alavancas:** modo livre (acertar o padrão) ou **apaga-luzes** (cada alavanca vira também as vizinhas). No apaga-luzes, o módulo só gera posições iniciais que têm solução.
7. **Sequência de símbolos:** placas, sinos, runas na ordem certa. Modo rígido: errar um passo falha na hora.

### Motor de puzzles
8. **Blocos deslizantes:** 3×3 a 5×5, com números ou uma imagem. Sempre tem solução.
9. **Ordenar peças / anagrama:** letras, palavras ou linhas embaralhadas. O jogador troca duas de lugar.
10. **Espelhos e lasers:** grade desenhada em texto:
    ```
    >..R..
    .#....
    ...L.T
    ```
    `>` `<` `^` `v` fonte de luz, `T` cristal-alvo, `#` parede, `/` `\` espelho fixo, `R`/`L` espelho giratório. O editor **recusa grades sem solução** (até 16 espelhos giratórios). O feixe aparece ao vivo.
11. **Balança / placas de peso:** objetos com pesos e um peso alvo, que pode ficar oculto (placa de pressão secreta). O editor recusa alvos impossíveis.
12. **Circuito arcano:** gire as peças até a energia da pedra central chegar a todas as runas. Gerado sempre com solução.
13. **Quadrado de runas (sudoku):** 4×4, 6×6 ou 9×9, com números ou símbolos. Gerado automaticamente ou com grade sua (o editor confere se tem solução). Qualquer preenchimento válido vale.

### Revelações
14. **Quebrar o selo:** golpes no lacre. Opção de somar o modificador de **Força** do personagem.
15. **Limpar a poeira:** arraste o mouse para revelar a imagem. Todos limpam juntos e veem ao vivo.
16. **Traçar o círculo mágico:** pentagrama, hexagrama, heptagrama, triângulo, quadrado cruzado ou forma própria. Guia visível ou forma secreta. Traço errado desfaz o desenho (opcionalmente conta como falha).
17. **Pares de runas:** jogo da memória. As posições ficam só no Mestre: o jogador só recebe a runa de uma pedra quando a vira.
18. **Gazuas:** prenda cada pino no momento certo. A janela de acerto cresce com a **Destreza** (3% por ponto) e com a proficiência em **Ferramentas de Ladrão** (6%, ou 12% com especialização). Gazua quebrada conta como tentativa (pode disparar armadilha).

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
- **Gazuas** e **poeira** são minigames de reflexo: o resultado de cada pino ou cada passada é aceito como o cliente enviou.
- O Foundry entrega o banco do mundo aos clientes. Um jogador que saiba usar o console do navegador pode tentar ler o journal do cofre. Para mesas com esse risco, não deixe soluções óbvias no texto.
- Em itens que o próprio jogador possui, ele tem permissão técnica para editar as flags e remover a fechadura. Prefira trancar itens que ainda estão com um NPC ou num baú.
- A interface está em português. O arquivo `lang/en.json` só cobre o nome do módulo.

---

## 9. O que foi e o que não foi testado

**Testado:**
- 14 testes automáticos da lógica (Node): os 18 tipos, validação, cifras, gerador de lasers, canos e sudoku, motor com tentativas, bloqueio, tempo limite, escopo individual, pistas, idiomas, ações simultâneas e 300 ações aleatórias por tipo sem erro não tratado.
- Interface num navegador real (Chromium) com uma **simulação** do Foundry: os 18 tipos abrem e desenham, teclado, senha, discos e selo resolvem por cliques, a fechadura de item tranca e destranca, painel e editor funcionam e mostram erros de validação. Nenhum erro de JavaScript.

**Não testado (não havia um Foundry instalado):**
- Rodar dentro do Foundry v14 de verdade, com dnd5e 6.1 e MidiQOL 14.7.
- Clique em porta trancada (depende de `DoorControl._onMouseDown`, que existe na API do v14).
- Armadilha pelo MidiQOL (`completeActivityUse` com as mesmas opções que o próprio Midi usa), rolagens de perícia na ficha, idiomas, dano e condições.
- Sincronização entre dois computadores pelo socket.
- Arrastar e soltar, seletor de arquivos e botão na barra de cena.

Sugestão de primeiro teste: crie um **Teclado** com código 1234, tranque uma porta, entre com um jogador numa segunda aba e clique na porta.
