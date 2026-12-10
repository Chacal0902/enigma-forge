/**
 * Biblioteca de enigmas prontos (v1.3). Cada enigma tem uma base comum e os textos em
 * português (pt) e inglês (en). Ao importar, a base e o idioma escolhido são mesclados e
 * a definição passa pela validação normal do módulo, com um id novo.
 *
 * Campos de idioma podem trazer config/secret próprios (respostas, palavras, opções…).
 */

export const LIBRARY_CATEGORIES = {
  classic: { pt: "Fantasia clássica", en: "Classic fantasy", icon: "fa-solid fa-chess-rook" },
  dungeon: { pt: "Masmorras e armadilhas", en: "Dungeons and traps", icon: "fa-solid fa-dungeon" },
  arcane: { pt: "Magia e mistério", en: "Magic and mystery", icon: "fa-solid fa-hat-wizard" },
  scifi: { pt: "Ficção científica", en: "Science fiction", icon: "fa-solid fa-microchip" },
  city: { pt: "Taverna e cidade", en: "Tavern and town", icon: "fa-solid fa-beer-mug-empty" }
};

export const LIBRARY_DIFFICULTY = {
  easy: { pt: "Fácil", en: "Easy" },
  medium: { pt: "Médio", en: "Medium" },
  hard: { pt: "Difícil", en: "Hard" }
};

const chat = text => ({ kind: "chat", text, gmOnly: false });

export const LIBRARY = [
  /* ------------------------------ fantasia clássica ------------------------------ */
  {
    id: "lib-echo-riddle", category: "classic", difficulty: "easy", type: "password",
    base: { rules: { maxAttempts: 0, cooldown: 5 } },
    pt: {
      name: "Enigma do eco", title: "A boca de pedra",
      prompt: "<p>Uma boca esculpida na rocha sussurra:</p><blockquote>Falo sem boca e ouço sem ouvidos. Não tenho corpo, mas ganho vida com o vento. O que sou?</blockquote>",
      config: { placeholder: "Sua resposta…" }, secret: { answers: ["eco", "o eco", "um eco"] },
      hints: [{ text: "Grite numa caverna e você vai me ouvir.", check: "skill", key: "inv", dc: 12 }],
      reward: { title: "A boca se abre", text: "A rocha range e revela uma passagem estreita." }
    },
    en: {
      name: "Echo riddle", title: "The stone mouth",
      prompt: "<p>A mouth carved into the rock whispers:</p><blockquote>I speak without a mouth and hear without ears. I have no body, but I come alive with the wind. What am I?</blockquote>",
      config: { placeholder: "Your answer…" }, secret: { answers: ["echo", "an echo", "the echo"] },
      hints: [{ text: "Shout in a cave and you will hear me.", check: "skill", key: "inv", dc: 12 }],
      reward: { title: "The mouth opens", text: "The rock groans and reveals a narrow passage." }
    }
  },
  {
    id: "lib-three-doors", category: "classic", difficulty: "easy", type: "choice",
    base: { config: { multiple: false, shuffle: false }, secret: { correct: "2" }, rules: { maxAttempts: 2 } },
    pt: {
      name: "As três portas", title: "Qual porta?",
      prompt: "<p>Três portas, três placas. Só uma diz a verdade.</p><ul><li><b>Porta 1:</b> “O tesouro está aqui.”</li><li><b>Porta 2:</b> “O tesouro não está aqui.”</li><li><b>Porta 3:</b> “O tesouro não está na porta 1.”</li></ul>",
      config: { options: ["Porta 1", "Porta 2", "Porta 3"] },
      hints: [{ text: "Se a placa 1 fosse verdadeira, a placa 2 também seria.", check: "ability", key: "int", dc: 13 }],
      reward: { title: "Lógica impecável", text: "A porta 2 abre sem resistência." },
      consequences: { lockout: [chat("As três portas se fecham com um estrondo.")] }
    },
    en: {
      name: "The three doors", title: "Which door?",
      prompt: "<p>Three doors, three signs. Only one tells the truth.</p><ul><li><b>Door 1:</b> “The treasure is here.”</li><li><b>Door 2:</b> “The treasure is not here.”</li><li><b>Door 3:</b> “The treasure is not behind door 1.”</li></ul>",
      config: { options: ["Door 1", "Door 2", "Door 3"] },
      hints: [{ text: "If sign 1 were true, sign 2 would be true as well.", check: "ability", key: "int", dc: 13 }],
      reward: { title: "Flawless logic", text: "Door 2 opens without resistance." },
      consequences: { lockout: [chat("All three doors slam shut.")] }
    }
  },
  {
    id: "lib-kings-cryptex", category: "classic", difficulty: "medium", type: "dials",
    base: { theme: "pergaminho", config: { style: "cryptex", coupled: false, randomStart: true } },
    pt: {
      name: "Cryptex do rei", title: "O cilindro selado",
      prompt: "<p>Um cilindro de latão com cinco anéis de letras. Gravado na tampa: <i>“O que todo rei usa e nenhum rei escolhe.”</i></p>",
      secret: { solution: "C, O, R, O, A" },
      hints: [{ text: "Fica sobre a cabeça.", check: "skill", key: "his", dc: 13 }],
      reward: { title: "O cilindro se abre", text: "Dentro há um mapa enrolado com o selo real." }
    },
    en: {
      name: "The king's cryptex", title: "The sealed cylinder",
      prompt: "<p>A brass cylinder with five rings of letters. Engraved on the cap: <i>“What every king wears and no king chooses.”</i></p>",
      secret: { solution: "C, R, O, W, N" },
      hints: [{ text: "It rests on the head.", check: "skill", key: "his", dc: 13 }],
      reward: { title: "The cylinder opens", text: "Inside is a rolled map bearing the royal seal." }
    }
  },
  {
    id: "lib-dragon-anagram", category: "classic", difficulty: "easy", type: "arrange",
    base: { config: { split: "chars" } },
    pt: {
      name: "Nome embaralhado", title: "As letras do covil",
      prompt: "<p>Letras de bronze estão soltas diante do covil. Monte o nome de quem dorme lá dentro.</p>",
      secret: { answer: "DRAGAO" },
      hints: [{ text: "Asas, escamas e um apetite por ouro." }],
      reward: { title: "O covil reconhece o nome", text: "As letras brilham e a grade se ergue." }
    },
    en: {
      name: "Scrambled name", title: "The letters of the lair",
      prompt: "<p>Bronze letters lie loose before the lair. Spell the name of what sleeps inside.</p>",
      secret: { answer: "DRAGON" },
      hints: [{ text: "Wings, scales and a taste for gold." }],
      reward: { title: "The lair knows the name", text: "The letters glow and the portcullis rises." }
    }
  },
  {
    id: "lib-sun-moon-dial", category: "classic", difficulty: "medium", type: "sequence",
    base: { config: { strict: false, showProgress: true } },
    pt: {
      name: "Altar dos astros", title: "Do anoitecer ao amanhecer",
      prompt: "<p>Quatro botões no altar. A inscrição diz: <i>“Primeiro a luz se vai, depois a prata nasce, então as estrelas despertam, e por fim o ouro retorna.”</i></p>",
      config: { symbols: ["☀ Sol", "☾ Lua", "★ Estrela", "☁ Nuvem"] },
      secret: { order: "☁ Nuvem, ☾ Lua, ★ Estrela, ☀ Sol" },
      hints: [{ text: "O que esconde a luz do dia?", check: "skill", key: "nat", dc: 12 }],
      reward: { title: "O altar se acende", text: "Uma luz dourada preenche a sala." }
    },
    en: {
      name: "Altar of the heavens", title: "From dusk to dawn",
      prompt: "<p>Four buttons on the altar. The inscription reads: <i>“First the light fades, then the silver rises, then the stars awaken, and at last the gold returns.”</i></p>",
      config: { symbols: ["☀ Sun", "☾ Moon", "★ Star", "☁ Cloud"] },
      secret: { order: "☁ Cloud, ☾ Moon, ★ Star, ☀ Sun" },
      hints: [{ text: "What hides the daylight?", check: "skill", key: "nat", dc: 12 }],
      reward: { title: "The altar lights up", text: "Golden light fills the room." }
    }
  },
  {
    id: "lib-sliding-mural", category: "classic", difficulty: "medium", type: "sliding",
    base: { config: { size: 3, image: "icons/svg/castle.svg", shuffleMoves: 80 } },
    pt: { name: "Mural quebrado", title: "O mural de ladrilhos", prompt: "<p>Os ladrilhos do mural foram trocados de lugar. Deslize-os até a imagem do castelo voltar.</p>", reward: { title: "O mural está completo", text: "Um clique ecoa atrás da parede." } },
    en: { name: "Broken mural", title: "The tiled mural", prompt: "<p>The mural tiles have been shuffled. Slide them until the castle picture is whole again.</p>", reward: { title: "The mural is complete", text: "A click echoes behind the wall." } }
  },

  /* ---------------------------- masmorras e armadilhas ---------------------------- */
  {
    id: "lib-vault-keypad", category: "dungeon", difficulty: "easy", type: "keypad",
    base: { config: { alphabet: "0123456789", masked: false }, secret: { code: "7319" }, rules: { maxAttempts: 3 } },
    pt: {
      name: "Teclado do cofre anão", title: "Quatro runas numéricas",
      prompt: "<p>Na parede alguém riscou: <i>“sete anões, três martelos, uma bigorna, nove barris”</i>.</p>",
      hints: [{ text: "Os números aparecem na ordem da frase.", afterFails: 2 }],
      reward: { title: "Clique!", text: "A porta do cofre gira nas dobradiças." },
      consequences: { failure: [chat("Um zumbido metálico ecoa pelo corredor…")], lockout: [{ kind: "damage", formula: "2d6", damageType: "lightning", target: "solver" }] }
    },
    en: {
      name: "Dwarven vault keypad", title: "Four number runes",
      prompt: "<p>Someone scratched on the wall: <i>“seven dwarves, three hammers, one anvil, nine barrels”</i>.</p>",
      hints: [{ text: "The numbers appear in the order of the sentence.", afterFails: 2 }],
      reward: { title: "Click!", text: "The vault door swings on its hinges." },
      consequences: { failure: [chat("A metallic hum echoes down the corridor…")], lockout: [{ kind: "damage", formula: "2d6", damageType: "lightning", target: "solver" }] }
    }
  },
  {
    id: "lib-lever-hall", category: "dungeon", difficulty: "medium", type: "switches",
    base: { config: { mode: "lightsout" }, secret: { pattern: "010\n111\n010" }, rules: { maxAttempts: 0 } },
    pt: {
      name: "Salão das alavancas", title: "A cruz de pedra",
      prompt: "<p>Nove alavancas em grade. Cada uma mexe também nas vizinhas. No chão, um mosaico em forma de cruz.</p>",
      hints: [{ text: "O mosaico mostra o desenho que as alavancas ligadas devem formar.", check: "skill", key: "inv", dc: 14 }],
      reward: { title: "A cruz está formada", text: "A grade do salão sobe devagar." }
    },
    en: {
      name: "Hall of levers", title: "The stone cross",
      prompt: "<p>Nine levers in a grid. Each one also moves its neighbors. On the floor, a cross-shaped mosaic.</p>",
      hints: [{ text: "The mosaic shows the pattern the raised levers must form.", check: "skill", key: "inv", dc: 14 }],
      reward: { title: "The cross is formed", text: "The hall's portcullis slowly rises." }
    }
  },
  {
    id: "lib-trapped-chest", category: "dungeon", difficulty: "medium", type: "lockpick",
    base: { config: { pins: 5, speed: 2, baseWindow: 14, useDex: true, useTools: true, resetOnBreak: true }, rules: { maxAttempts: 4 } },
    pt: {
      name: "Baú com armadilha", title: "Fechadura de cinco pinos",
      prompt: "<p>Um baú reforçado com uma fechadura fina. Uma agulha brilha dentro do buraco da chave.</p>",
      reward: { title: "O baú abre", text: "A agulha recua sem disparar." },
      consequences: { lockout: [{ kind: "damage", formula: "1d10", damageType: "poison", target: "solver" }, { kind: "condition", status: "poisoned", remove: false, target: "solver" }] }
    },
    en: {
      name: "Trapped chest", title: "Five-pin lock",
      prompt: "<p>A reinforced chest with a delicate lock. A needle glints inside the keyhole.</p>",
      reward: { title: "The chest opens", text: "The needle retracts without firing." },
      consequences: { lockout: [{ kind: "damage", formula: "1d10", damageType: "poison", target: "solver" }, { kind: "condition", status: "poisoned", remove: false, target: "solver" }] }
    }
  },
  {
    id: "lib-weight-plate", category: "dungeon", difficulty: "medium", type: "scales",
    base: { config: { showTarget: true, showTotal: true, unit: "kg" }, secret: { target: 9 } },
    pt: {
      name: "Placa de pressão", title: "O peso do ídolo",
      prompt: "<p>O ídolo pesava 9 kg. Troque-o por objetos que somem exatamente o mesmo peso, ou a armadilha dispara.</p>",
      config: { weights: ["Cálice = 2", "Crânio = 3", "Moeda de ouro = 1", "Saco de areia = 5", "Adaga = 4"] },
      reward: { title: "A placa não se mexe", text: "O ídolo é seu, e o teto continua no lugar." }
    },
    en: {
      name: "Pressure plate", title: "The idol's weight",
      prompt: "<p>The idol weighed 9 kg. Replace it with objects adding up to exactly the same weight, or the trap goes off.</p>",
      config: { weights: ["Chalice = 2", "Skull = 3", "Gold coin = 1", "Bag of sand = 5", "Dagger = 4"] },
      reward: { title: "The plate stays still", text: "The idol is yours, and the ceiling stays put." }
    }
  },
  {
    id: "lib-flooded-pipes", category: "dungeon", difficulty: "medium", type: "pipes",
    base: { config: { rows: 5, cols: 5 }, rules: { timeLimit: 240 } },
    pt: { name: "Comportas inundadas", title: "Desvie a água", prompt: "<p>A sala está enchendo! Gire os canos para levar a água até o ralo antes que seja tarde.</p>", reward: { title: "A água escoa", text: "O nível baixa e revela uma alavanca no fundo." } },
    en: { name: "Flooded sluices", title: "Divert the water", prompt: "<p>The room is filling up! Rotate the pipes to carry the water to the drain before it's too late.</p>", reward: { title: "The water drains", text: "The level drops and reveals a lever at the bottom." } }
  },
  {
    id: "lib-tomb-seal", category: "dungeon", difficulty: "easy", type: "seal",
    base: { config: { hits: 6, useStrength: true, sealLabel: "☠", color: "#4a4a4a" } },
    pt: { name: "Selo da tumba", title: "Quebre o selo", prompt: "<p>Uma laje selada com cera negra e uma caveira. Golpeie até o selo rachar.</p>", reward: { title: "O selo se parte", text: "Um ar frio sai da tumba." } },
    en: { name: "Tomb seal", title: "Break the seal", prompt: "<p>A slab sealed with black wax and a skull. Strike it until the seal cracks.</p>", reward: { title: "The seal shatters", text: "Cold air seeps out of the tomb." } }
  },

  /* ------------------------------- magia e mistério ------------------------------- */
  {
    id: "lib-caesar-note", category: "arcane", difficulty: "easy", type: "cipher",
    base: { config: { method: "caesar", shift: 3, revealLetters: 2, showHelper: true } },
    pt: {
      name: "Bilhete do aprendiz", title: "Recado cifrado",
      prompt: "<p>Um bilhete amassado no bolso do aprendiz. As letras parecem trocadas de lugar no alfabeto.</p>",
      secret: { plaintext: "A senha esta no relogio" },
      hints: [{ text: "Cada letra andou três casas para frente.", check: "skill", key: "arc", dc: 11 }],
      reward: { title: "Decifrado", text: "Agora vocês sabem onde procurar." }
    },
    en: {
      name: "The apprentice's note", title: "Coded message",
      prompt: "<p>A crumpled note in the apprentice's pocket. The letters seem shifted along the alphabet.</p>",
      secret: { plaintext: "The password is in the clock" },
      hints: [{ text: "Each letter moved three places forward.", check: "skill", key: "arc", dc: 11 }],
      reward: { title: "Deciphered", text: "Now you know where to look." }
    }
  },
  {
    id: "lib-vigenere-grimoire", category: "arcane", difficulty: "hard", type: "cipher",
    base: { theme: "arcano", config: { method: "vigenere", revealLetters: 0, showHelper: true }, rules: { cooldown: 10 } },
    pt: {
      name: "Grimório trancado", title: "A página em código",
      prompt: "<p>A última página do grimório está cifrada. Na capa, em letras douradas: <b>LUNA</b>.</p>",
      secret: { plaintext: "O circulo se abre ao luar", key: "LUNA" },
      hints: [{ text: "A palavra da capa é a chave de uma cifra de Vigenère.", check: "skill", key: "arc", dc: 15 }],
      inscriptions: [{ language: "draconic", label: "Margem da página", text: "Leia com a lua, não com o sol." }],
      reward: { title: "O feitiço revelado", text: "As palavras brilham em prata por um instante." }
    },
    en: {
      name: "Locked grimoire", title: "The coded page",
      prompt: "<p>The grimoire's last page is enciphered. On the cover, in golden letters: <b>LUNA</b>.</p>",
      secret: { plaintext: "The circle opens by moonlight", key: "LUNA" },
      hints: [{ text: "The cover word is the key to a Vigenère cipher.", check: "skill", key: "arc", dc: 15 }],
      inscriptions: [{ language: "draconic", label: "Page margin", text: "Read by the moon, not by the sun." }],
      reward: { title: "The spell revealed", text: "The words glow silver for a moment." }
    }
  },
  {
    id: "lib-pentagram", category: "arcane", difficulty: "easy", type: "trace",
    base: { theme: "infernal", config: { preset: "pentagram", points: 5, showGuide: true, wrongFails: false } },
    pt: { name: "Círculo de invocação", title: "Trace o pentagrama", prompt: "<p>O círculo está incompleto. Trace a estrela sem tirar a pena do papel.</p>", reward: { title: "O círculo está fechado", text: "As velas acendem sozinhas." } },
    en: { name: "Summoning circle", title: "Trace the pentagram", prompt: "<p>The circle is incomplete. Trace the star without lifting the quill.</p>", reward: { title: "The circle is closed", text: "The candles light by themselves." } }
  },
  {
    id: "lib-hidden-heptagram", category: "arcane", difficulty: "hard", type: "trace",
    base: { theme: "abissal", config: { preset: "heptagram", points: 7, showGuide: false, wrongFails: true }, rules: { maxAttempts: 5 } },
    pt: {
      name: "Selo das sete estrelas", title: "A forma esquecida",
      prompt: "<p>Sete pontos brilham num círculo. Um tratado diz: <i>“ligue cada estrela à segunda depois dela”</i>.</p>",
      hints: [{ text: "É uma estrela de sete pontas: de 1 vá para 3, de 3 para 5…", check: "skill", key: "arc", dc: 16 }],
      reward: { title: "O selo desperta", text: "Uma porta de luz azul se abre no ar." }
    },
    en: {
      name: "Seal of seven stars", title: "The forgotten shape",
      prompt: "<p>Seven points glow in a circle. A treatise says: <i>“link each star to the second one after it”</i>.</p>",
      hints: [{ text: "It is a seven-pointed star: from 1 go to 3, from 3 to 5…", check: "skill", key: "arc", dc: 16 }],
      reward: { title: "The seal awakens", text: "A door of blue light opens in the air." }
    }
  },
  {
    id: "lib-rune-memory", category: "arcane", difficulty: "easy", type: "runematch",
    base: { config: { pairs: 6, symbols: [], mismatchFails: false } },
    pt: { name: "Pares rúnicos", title: "Memória das runas", prompt: "<p>Pedras viradas para baixo escondem runas gêmeas. Encontre todos os pares.</p>", reward: { title: "As runas ressoam", text: "Um zumbido grave sobe do chão." } },
    en: { name: "Rune pairs", title: "Rune memory", prompt: "<p>Face-down stones hide twin runes. Find every pair.</p>", reward: { title: "The runes resonate", text: "A deep hum rises from the floor." } }
  },
  {
    id: "lib-mirror-chamber", category: "arcane", difficulty: "medium", type: "lasers",
    base: { theme: "glacial", config: { grid: ">..R..\n.#....\n...L.T\n......" } },
    pt: { name: "Câmara dos espelhos", title: "Guie a luz", prompt: "<p>Um raio de luz entra pela fresta. Gire os espelhos para acender o cristal.</p>", reward: { title: "O cristal brilha", text: "A luz revela uma escrita na parede." } },
    en: { name: "Chamber of mirrors", title: "Guide the light", prompt: "<p>A beam of light enters through a crack. Rotate the mirrors to light the crystal.</p>", reward: { title: "The crystal shines", text: "The light reveals writing on the wall." } }
  },
  {
    id: "lib-astral-rings", category: "arcane", difficulty: "hard", type: "dials",
    base: { theme: "arcano", config: { style: "rings", coupled: true, randomStart: true }, secret: { solution: "ᛞ, ᚨ, ᚷ" } },
    pt: {
      name: "Anéis astrais", title: "Três anéis acoplados",
      prompt: "<p>Três anéis de pedra com runas. Girar um anel também gira o seguinte. Na base: <b>ᛞ ᚨ ᚷ</b>.</p>",
      hints: [{ text: "Comece pelo primeiro anel e termine pelo último: o último não mexe em nenhum outro.", check: "ability", key: "int", dc: 14 }],
      reward: { title: "Os anéis se alinham", text: "Um feixe de luz sobe ao céu." }
    },
    en: {
      name: "Astral rings", title: "Three coupled rings",
      prompt: "<p>Three stone rings bearing runes. Turning one ring also turns the next. On the base: <b>ᛞ ᚨ ᚷ</b>.</p>",
      hints: [{ text: "Start with the first ring and finish with the last: the last one moves no other.", check: "ability", key: "int", dc: 14 }],
      reward: { title: "The rings align", text: "A beam of light rises to the sky." }
    }
  },
  {
    id: "lib-rune-square", category: "arcane", difficulty: "medium", type: "latin",
    base: { config: { size: "4", difficulty: "medium", symbols: "ᚨᛒᚲᛞ", givens: "" } },
    pt: { name: "Quadrado rúnico", title: "Cada runa uma vez", prompt: "<p>Complete o quadrado: cada runa aparece uma vez em cada linha e em cada coluna.</p>", reward: { title: "O quadrado está perfeito", text: "As runas se apagam e a tampa cede." } },
    en: { name: "Rune square", title: "Each rune once", prompt: "<p>Complete the square: each rune appears once in every row and every column.</p>", reward: { title: "The square is perfect", text: "The runes fade and the lid gives way." } }
  },

  /* ------------------------------- ficção científica ------------------------------- */
  {
    id: "lib-ship-terminal", category: "scifi", difficulty: "medium", type: "terminal",
    base: { theme: "terminal", config: { wordLength: 6, count: 10, tries: 4, scrubs: 1, newPassword: true }, secret: { password: "" } },
    pt: {
      name: "Terminal da nave", title: "Acesso à ponte",
      prompt: "<p>O console da ponte pede uma senha. Cada tentativa errada mostra quantas letras estão no lugar certo.</p>",
      config: { header: "NAVE-OS 4.1 · PONTE DE COMANDO", words: ["CANHAO", "ESCUDO", "ORBITA", "CABINE", "SENSOR", "PLASMA", "ANTENA", "COMETA", "PILOTO", "CARGAS"] },
      reward: { title: "Acesso concedido", text: "A porta da ponte desliza com um chiado." }
    },
    en: {
      name: "Ship terminal", title: "Bridge access",
      prompt: "<p>The bridge console asks for a password. Each wrong guess shows how many letters are in the right place.</p>",
      config: { header: "SHIP-OS 4.1 · COMMAND BRIDGE", words: ["CANNON", "SHIELD", "ENGINE", "ORBITS", "CABINS", "SENSOR", "PLASMA", "VECTOR", "RADARS", "ROTORS"] },
      reward: { title: "Access granted", text: "The bridge door slides open with a hiss." }
    }
  },
  {
    id: "lib-breach-matrix", category: "scifi", difficulty: "hard", type: "codematrix",
    base: { theme: "neon", config: { size: 5, buffer: 6, codes: "1C 55 BD E9 7A", sequences: [], seqCount: 2, requireAll: true }, rules: { timeLimit: 120 } },
    pt: { name: "Invasão de firewall", title: "Matriz de códigos", prompt: "<p>Monte as sequências no buffer alternando linha e coluna antes que o rastreador encontre vocês.</p>", reward: { title: "Firewall desligado", text: "As câmeras da corporação piscam e apagam." } },
    en: { name: "Firewall breach", title: "Code matrix", prompt: "<p>Build the sequences in the buffer by alternating row and column before the tracer finds you.</p>", reward: { title: "Firewall down", text: "The corporation's cameras flicker and go dark." } }
  },
  {
    id: "lib-radio-signal", category: "scifi", difficulty: "medium", type: "signal",
    base: { theme: "glacial", config: { params: "3", steps: 8, noise: false }, secret: { target: "" } },
    pt: { name: "Sinal de socorro", title: "Sintonize a frequência", prompt: "<p>Um pedido de socorro chega cheio de estática. Ajuste a onda até ela bater com o sinal.</p>", reward: { title: "Sinal limpo", text: "“…coordenadas 47-12… venham rápido…”" } },
    en: { name: "Distress signal", title: "Tune the frequency", prompt: "<p>A distress call comes in full of static. Adjust the wave until it matches the signal.</p>", reward: { title: "Clear signal", text: "“…coordinates 47-12… come quickly…”" } }
  },
  {
    id: "lib-reactor-cores", category: "scifi", difficulty: "medium", type: "nodes",
    base: { theme: "neon", config: { size: 4, scramble: 6 }, rules: { timeLimit: 180 } },
    pt: { name: "Reator instável", title: "Religue os núcleos", prompt: "<p>Reiniciar um núcleo inverte ele e os vizinhos. Ligue todos antes do colapso.</p>", reward: { title: "Reator estável", text: "As luzes de emergência se apagam." } },
    en: { name: "Unstable reactor", title: "Bring the cores back", prompt: "<p>Rebooting a core flips it and its neighbors. Bring them all online before meltdown.</p>", reward: { title: "Reactor stable", text: "The emergency lights go out." } }
  },
  {
    id: "lib-data-heist", category: "scifi", difficulty: "hard", type: "packets",
    base: { theme: "terminal", config: { captures: 5, speed: 3, baseWindow: 14, useInt: true, tool: "", resetOnMiss: false }, rules: { maxAttempts: 6 } },
    pt: { name: "Roubo de dados", title: "Capture os pacotes", prompt: "<p>Os pacotes passam rápido pelo barramento. Capture os que trazem o código certo.</p>", reward: { title: "Download completo", text: "Os planos da estação estão no seu datapad." } },
    en: { name: "Data heist", title: "Capture the packets", prompt: "<p>Packets race along the bus. Capture the ones carrying the right code.</p>", reward: { title: "Download complete", text: "The station plans are on your datapad." } }
  },

  /* -------------------------------- taverna e cidade -------------------------------- */
  {
    id: "lib-tavern-riddle", category: "city", difficulty: "easy", type: "password",
    base: { theme: "steampunk", rules: { maxAttempts: 3 } },
    pt: {
      name: "Desafio do taverneiro", title: "Rodada grátis",
      prompt: "<p>“Acerte e a próxima rodada é por minha conta”, diz o taverneiro.</p><blockquote>Quanto mais você tira, maior eu fico. O que sou?</blockquote>",
      config: { placeholder: "Sua resposta…" }, secret: { answers: ["buraco", "um buraco", "o buraco"] },
      reward: { title: "Rodada grátis!", text: "O taverneiro ri e enche as canecas." },
      consequences: { success: [{ kind: "alcohol", alcoholMode: "add", points: 1, target: "party" }] }
    },
    en: {
      name: "The innkeeper's challenge", title: "Free round",
      prompt: "<p>“Get it right and the next round is on me,” says the innkeeper.</p><blockquote>The more you take away, the bigger I get. What am I?</blockquote>",
      config: { placeholder: "Your answer…" }, secret: { answers: ["hole", "a hole", "the hole"] },
      reward: { title: "Free round!", text: "The innkeeper laughs and fills the mugs." },
      consequences: { success: [{ kind: "alcohol", alcoholMode: "add", points: 1, target: "party" }] }
    }
  },
  {
    id: "lib-guild-ledger", category: "city", difficulty: "medium", type: "dust",
    base: { theme: "pergaminho", config: { image: "icons/svg/book.svg", threshold: 65, grain: "normal" } },
    pt: { name: "Livro-caixa da guilda", title: "Sob a poeira", prompt: "<p>Um livro esquecido no sótão da guilda. Limpe a poeira para ver a capa.</p>", reward: { title: "O livro-caixa", text: "Os números mostram desvios de ouro para uma conta secreta." } },
    en: { name: "Guild ledger", title: "Under the dust", prompt: "<p>A forgotten book in the guild's attic. Brush away the dust to see the cover.</p>", reward: { title: "The ledger", text: "The figures show gold siphoned into a secret account." } }
  },
  {
    id: "lib-merchant-lock", category: "city", difficulty: "medium", type: "keypad",
    base: { theme: "steampunk", config: { alphabet: "0123456789", masked: true }, secret: { code: "1215" }, rules: { maxAttempts: 4, cooldown: 15 } },
    pt: {
      name: "Cofre do mercador", title: "A data do casamento",
      prompt: "<p>O mercador sempre esquece a senha. Na mesa, um retrato com a dedicatória: <i>“Ao meu amor, desde 12 do 15.º ano da coroa.”</i></p>",
      hints: [{ text: "Dia e ano, juntos.", check: "skill", key: "ins", dc: 12 }],
      reward: { title: "O cofre abre", text: "Moedas, joias e uma carta comprometedora." },
      consequences: { success: [{ kind: "currency", currency: "50gp", remove: false, target: "solver" }] }
    },
    en: {
      name: "The merchant's safe", title: "The wedding date",
      prompt: "<p>The merchant always forgets the code. On the desk, a portrait inscribed: <i>“To my love, since the 12th of the crown's 15th year.”</i></p>",
      hints: [{ text: "Day and year, together.", check: "skill", key: "ins", dc: 12 }],
      reward: { title: "The safe opens", text: "Coins, jewels and a compromising letter." },
      consequences: { success: [{ kind: "currency", currency: "50gp", remove: false, target: "solver" }] }
    }
  },
  {
    id: "lib-thieves-cant", category: "city", difficulty: "hard", type: "cipher",
    base: { theme: "sombrio", config: { method: "atbash", revealLetters: 1, showHelper: false }, rules: { maxAttempts: 3 } },
    pt: {
      name: "Recado dos ladrões", title: "Gíria de ladrão",
      prompt: "<p>Riscado na parede do beco, um recado que só a guilda dos ladrões deveria entender.</p>",
      secret: { plaintext: "Encontro na ponte velha a meia noite" },
      hints: [{ text: "O alfabeto foi virado do avesso: A vira Z, B vira Y.", check: "tool", key: "thief", dc: 14 }],
      reward: { title: "Recado entendido", text: "Agora vocês sabem onde a guilda vai se reunir." }
    },
    en: {
      name: "Thieves' message", title: "Thieves' cant",
      prompt: "<p>Scratched on the alley wall, a message only the thieves' guild should understand.</p>",
      secret: { plaintext: "Meet at the old bridge at midnight" },
      hints: [{ text: "The alphabet was flipped: A becomes Z, B becomes Y.", check: "tool", key: "thief", dc: 14 }],
      reward: { title: "Message understood", text: "Now you know where the guild will meet." }
    }
  },

  /* ------------------------------ novos na v1.4 ------------------------------ */
  {
    id: "lib-bell-tower", category: "classic", difficulty: "easy", type: "sequence",
    base: { config: { strict: true, showProgress: true, demo: 2 }, rules: { maxAttempts: 0 } },
    pt: {
      name: "Torre dos sinos", title: "A melodia do sineiro",
      prompt: "<p>O velho sineiro toca uma melodia e pede que vocês a repitam. Clique em <b>Ver a sequência</b> para ouvir de novo (ele só tem paciência para duas vezes).</p>",
      config: { symbols: ["🔔 Sino grave", "🔔 Sino médio", "🔔 Sino agudo", "🔔 Sininho"] },
      secret: { order: "🔔 Sino grave, 🔔 Sino agudo, 🔔 Sino médio, 🔔 Sino agudo, 🔔 Sininho" },
      reward: { title: "A torre canta", text: "Os sinos tocam sozinhos e a porta da torre se abre." }
    },
    en: {
      name: "Bell tower", title: "The bell ringer's tune",
      prompt: "<p>The old bell ringer plays a tune and asks you to repeat it. Click <b>Show the sequence</b> to hear it again (he only has patience for twice).</p>",
      config: { symbols: ["🔔 Low bell", "🔔 Middle bell", "🔔 High bell", "🔔 Tiny bell"] },
      secret: { order: "🔔 Low bell, 🔔 High bell, 🔔 Middle bell, 🔔 High bell, 🔔 Tiny bell" },
      reward: { title: "The tower sings", text: "The bells ring on their own and the tower door opens." }
    }
  },
  {
    id: "lib-gem-lock", category: "classic", difficulty: "medium", type: "colorcode",
    base: { theme: "arcano", config: { length: 4, repeat: false, guesses: 8 }, secret: { code: "" }, rules: { maxAttempts: 3 } },
    pt: {
      name: "Fechadura das gemas", title: "Quatro encaixes",
      prompt: "<p>A porta do tesouro tem quatro encaixes e uma bolsa de gemas. Cada vez que vocês encaixam quatro, pequenas luzes contam quantas estão certas.</p>",
      config: { symbols: ["Rubi", "Safira", "Esmeralda", "Topázio", "Ametista", "Âmbar"] },
      hints: [{ text: "Um ponto cheio é gema certa no lugar certo; um ponto vazado é gema certa no lugar errado.", afterFails: 1 }],
      reward: { title: "As gemas brilham juntas", text: "A porta do tesouro desliza para o lado." }
    },
    en: {
      name: "Gem lock", title: "Four sockets",
      prompt: "<p>The treasure door has four sockets and a pouch of gems. Each time you fit four, small lights count how many are right.</p>",
      config: { symbols: ["Ruby", "Sapphire", "Emerald", "Topaz", "Amethyst", "Amber"] },
      hints: [{ text: "A full dot is the right gem in the right place; a hollow dot is the right gem in the wrong place.", afterFails: 1 }],
      reward: { title: "The gems shine together", text: "The treasure door slides aside." }
    }
  },
  {
    id: "lib-catacomb-maze", category: "dungeon", difficulty: "medium", type: "maze",
    base: { theme: "sombrio", config: { width: 8, height: 8, fog: true, stepSlack: 30, bumpFails: false, marker: "🕯" }, rules: { maxAttempts: 3 } },
    pt: {
      name: "Catacumbas escuras", title: "Siga a vela",
      prompt: "<p>As catacumbas estão no escuro. Só dá para ver as paredes por onde a vela já passou. Achem a saída antes que a vela acabe.</p>",
      hints: [{ text: "Mantenha a mão direita na parede e você sempre acha a saída.", check: "skill", key: "sur", dc: 12 }],
      reward: { title: "Ar fresco!", text: "Uma escada sobe para a luz do dia." },
      consequences: { failure: [chat("A vela apaga por um instante e vocês voltam a ouvir passos atrás de vocês…")] }
    },
    en: {
      name: "Dark catacombs", title: "Follow the candle",
      prompt: "<p>The catacombs are pitch black. You can only see the walls where the candle has already been. Find the exit before the candle burns out.</p>",
      hints: [{ text: "Keep your right hand on the wall and you will always find the exit.", check: "skill", key: "sur", dc: 12 }],
      reward: { title: "Fresh air!", text: "A staircase climbs up into daylight." },
      consequences: { failure: [chat("The candle flickers out for a moment and you hear footsteps behind you…")] }
    }
  },
  {
    id: "lib-tower-of-ages", category: "arcane", difficulty: "medium", type: "hanoi",
    base: { theme: "arcano", config: { discs: 4, target: "2", slack: 10 }, rules: { maxAttempts: 0 } },
    pt: {
      name: "Pilares das eras", title: "Mova os anéis do tempo",
      prompt: "<p>Quatro anéis de pedra estão empilhados no pilar da esquerda. A inscrição diz: <i>“Leve as eras ao pilar do amanhã, e nunca ponha uma era maior sobre uma menor.”</i></p>",
      config: { labels: ["Hoje", "Ontem", "Antigo", "Primordial"] },
      hints: [{ text: "Com 4 anéis, o primeiro movimento do anel menor vai para o pilar do meio.", check: "ability", key: "int", dc: 13 }],
      reward: { title: "O tempo se alinha", text: "Os pilares brilham e um portal de areia se abre." }
    },
    en: {
      name: "Pillars of ages", title: "Move the rings of time",
      prompt: "<p>Four stone rings are stacked on the left pillar. The inscription reads: <i>“Carry the ages to tomorrow's pillar, and never place a greater age upon a lesser one.”</i></p>",
      config: { labels: ["Today", "Yesterday", "Ancient", "Primordial"] },
      hints: [{ text: "With 4 rings, the smallest ring's first move goes to the middle pillar.", check: "ability", key: "int", dc: 13 }],
      reward: { title: "Time aligns", text: "The pillars glow and a portal of sand opens." }
    }
  },
  {
    id: "lib-healer-draught", category: "city", difficulty: "medium", type: "alchemy",
    base: { theme: "floresta", config: { maxDoses: 5, showTarget: true }, secret: { target: "4, 3, 1" }, rules: { maxAttempts: 4 } },
    pt: {
      name: "Poção da curandeira", title: "A receita incompleta",
      prompt: "<p>A curandeira da vila adoeceu e deixou a receita pela metade. Misture os ingredientes até a poção ficar exatamente como ela anotou.</p>",
      config: { props: "Vigor, Calma, Amargor", ingredients: ["Folha de hortelã = 1, 1, 0", "Mel silvestre = 0, 1, -1", "Raiz de gengibre = 2, 0, 1", "Casca de salgueiro = 0, 1, 1"] },
      hints: [{ text: "O gengibre dá muito vigor, mas deixa amargo.", check: "tool", key: "herb", dc: 12 }],
      reward: { title: "A poção está pronta", text: "A curandeira bebe e recupera a cor. Ela promete uma recompensa." }
    },
    en: {
      name: "The healer's draught", title: "The unfinished recipe",
      prompt: "<p>The village healer fell ill and left her recipe half-written. Mix the ingredients until the potion matches exactly what she noted.</p>",
      config: { props: "Vigor, Calm, Bitterness", ingredients: ["Mint leaf = 1, 1, 0", "Wild honey = 0, 1, -1", "Ginger root = 2, 0, 1", "Willow bark = 0, 1, 1"] },
      hints: [{ text: "Ginger gives a lot of vigor, but makes it bitter.", check: "tool", key: "herb", dc: 12 }],
      reward: { title: "The potion is ready", text: "The healer drinks it and her color returns. She promises a reward." }
    }
  },
  {
    id: "lib-noble-lock", category: "city", difficulty: "hard", type: "lockpick",
    base: { theme: "steampunk", config: { mode: "rotate", level: "hard", stages: 2, useDex: true, useTools: true, useSleight: true, resetOnBreak: true }, rules: { maxAttempts: 4 } },
    pt: {
      name: "Fechadura do nobre", title: "Dois cilindros de latão",
      prompt: "<p>A porta do escritório do nobre tem uma fechadura anã de dois cilindros. Posicione a gazua e gire com cuidado: forçar no ponto errado entorta a gazua.</p>",
      reward: { title: "Clique… clique!", text: "Os dois cilindros cedem e a porta abre sem barulho." },
      consequences: { lockout: [chat("Um guarda ouviu o barulho de metal e vem conferir!")] }
    },
    en: {
      name: "The noble's lock", title: "Two brass cylinders",
      prompt: "<p>The noble's study door has a two-cylinder dwarven lock. Place the pick and turn carefully: forcing it at the wrong spot bends the pick.</p>",
      reward: { title: "Click… click!", text: "Both cylinders give way and the door opens silently." },
      consequences: { lockout: [chat("A guard heard the scrape of metal and is coming to check!")] }
    }
  },
  {
    id: "lib-colony-mainframe", category: "scifi", difficulty: "hard", type: "terminal",
    base: { theme: "terminal", config: { wordLength: 7, count: 12, tries: 5, scrubs: 1, newPassword: true, inputMode: "type", allowAny: true }, secret: { password: "" }, rules: { maxAttempts: 3 } },
    pt: {
      name: "Servidor da colônia", title: "Linha de comando",
      prompt: "<p>O servidor da colônia só aceita comandos digitados. A memória mostra algumas palavras, mas vocês podem tentar qualquer palavra com o tamanho certo. Digite <b>ajuda</b> no terminal para ver os comandos.</p>",
      config: { header: "COLONIA-7 · NUCLEO CENTRAL" },
      reward: { title: "Acesso de administrador", text: "As portas de emergência da colônia destravam." }
    },
    en: {
      name: "Colony mainframe", title: "Command line",
      prompt: "<p>The colony mainframe only accepts typed commands. The memory shows a few words, but you can try any word of the right length. Type <b>help</b> in the terminal to see the commands.</p>",
      config: { header: "COLONY-7 · CENTRAL CORE" },
      reward: { title: "Administrator access", text: "The colony's emergency doors unlock." }
    }
  }
];

function merge(a, b) {
  if (Array.isArray(b)) return structuredClone(b);
  if (b && typeof b === "object") {
    const out = a && typeof a === "object" && !Array.isArray(a) ? { ...a } : {};
    for (const [k, v] of Object.entries(b)) out[k] = merge(out[k], v);
    return out;
  }
  return b === undefined ? structuredClone(a) : b;
}

/** Monta a definição bruta de um enigma da biblioteca no idioma pedido ("pt" ou "en"). */
export function libraryDraft(entry, lang = "pt", { defaults = null } = {}) {
  const text = entry[lang] ?? entry.pt;
  const base = merge(defaults ?? {}, entry.base ?? {});
  const draft = merge(base, text);
  draft.type = entry.type;
  draft.rules = { maxAttempts: 0, cooldown: 0, timeLimit: 0, autoCheck: true, resetOnFailure: false, scope: "shared", openDoor: true, closeOnSolve: false, ...(draft.rules ?? {}) };
  draft.hints ??= [];
  draft.inscriptions ??= [];
  draft.consequences = { success: [], failure: [], lockout: [], ...(draft.consequences ?? {}) };
  draft.reward ??= {};
  draft.targets = [];
  return draft;
}

export function libraryEntry(id) { return LIBRARY.find(e => e.id === id) ?? null; }
