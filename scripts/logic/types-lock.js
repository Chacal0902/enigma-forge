/**
 * Tipos de fechadura: teclado, senha/enigma, múltipla escolha, cifra,
 * discos (cryptex/anéis/estátuas), interruptores e sequência.
 *
 * Contrato de cada tipo (veja registry.js):
 *   normalize(def, warn, rng)  limpa e valida def.config / def.secret (pode gerar dados).
 *   init(def, rng)             devolve { state, hidden } iniciais.
 *   view(def)                  dados PÚBLICOS para desenhar o puzzle (nunca a solução).
 *   act(def, s, action, ctx)   aplica uma ação em s = { state, hidden } (já clonado) e
 *                              devolve { state, hidden, outcome?, schedule? }.
 *   isSolved(def, s)           para tipos baseados em estado.
 *   checkAnswer(def, s, a)     para tipos baseados em resposta (ação "submit").
 */
import {
  ValidationError, assert, int, str, bool, oneOf, list, csv, normalizeAnswer, toBasicLatin,
  randInt, shuffle, arraysEqual, index
} from "./util.js";

const F = (path, kind, label, extra = {}) => ({ path, kind, label, ...extra });

/* ------------------------------------------------------------------ */
/* Teclado / PIN                                                       */
/* ------------------------------------------------------------------ */
export const keypad = {
  id: "keypad",
  family: "lock",
  label: "Teclado (PIN / código)",
  icon: "fa-solid fa-keyboard",
  description: "Digite um código num teclado com os símbolos que você escolher.",
  fields: [
    F("secret.code", "text", "Código correto", { hint: "Ex.: 4721. Só usa símbolos do alfabeto abaixo." }),
    F("config.alphabet", "text", "Símbolos do teclado", { hint: "Cada caractere vira uma tecla. Padrão: 0123456789." }),
    F("config.masked", "checkbox", "Esconder o que foi digitado (●)")
  ],
  defaults: () => ({ config: { alphabet: "0123456789", masked: false }, secret: { code: "1234" } }),
  normalize(def) {
    const alphabet = [...new Set([...str(def.config.alphabet, { max: 64 }).replace(/\s/g, "")])].join("") || "0123456789";
    assert([...alphabet].length >= 2, "O teclado precisa de pelo menos 2 símbolos.");
    assert([...alphabet].length <= 36, "O teclado pode ter no máximo 36 símbolos.");
    const code = str(def.secret.code, { max: 64 }).replace(/\s/g, "");
    assert(code.length > 0, "Informe o código correto.");
    assert([...code].length <= 16, "O código pode ter no máximo 16 símbolos.");
    for (const ch of code) assert(alphabet.includes(ch), `O símbolo "${ch}" do código não existe no teclado.`);
    def.config = { alphabet, masked: bool(def.config.masked), length: [...code].length };
    def.secret = { code };
  },
  init: () => ({ state: { entry: [] }, hidden: {} }),
  view: def => ({ alphabet: [...def.config.alphabet], masked: def.config.masked, length: def.config.length }),
  act(def, s, action) {
    const st = s.state;
    switch (action.op) {
      case "press": {
        const ch = str(action.ch, { max: 4 });
        assert([...def.config.alphabet].includes(ch), "Tecla inválida.");
        if (st.entry.length < def.config.length) st.entry.push(ch);
        return s;
      }
      case "back": st.entry.pop(); return s;
      case "clear": st.entry = []; return s;
      case "submit": {
        const ok = st.entry.join("") === def.secret.code;
        st.entry = [];
        return { ...s, outcome: ok ? "solved" : "failed" };
      }
      default: throw new ValidationError("Ação desconhecida.");
    }
  }
};

/* ------------------------------------------------------------------ */
/* Senha / enigma                                                      */
/* ------------------------------------------------------------------ */
export const password = {
  id: "password",
  family: "lock",
  label: "Senha / enigma de texto",
  icon: "fa-solid fa-feather-pointed",
  description: "O jogador escreve a resposta. Aceita várias respostas e ignora acentos e maiúsculas.",
  fields: [
    F("secret.answers", "list", "Respostas aceitas (uma por linha)"),
    F("config.placeholder", "text", "Texto de exemplo no campo"),
    F("config.caseSensitive", "checkbox", "Diferenciar maiúsculas de minúsculas"),
    F("config.keepAccents", "checkbox", "Exigir acentos corretos"),
    F("config.ignorePunctuation", "checkbox", "Ignorar pontuação e espaços")
  ],
  defaults: () => ({ config: { placeholder: "Sua resposta…", caseSensitive: false, keepAccents: false, ignorePunctuation: true }, secret: { answers: ["eco"] } }),
  normalize(def) {
    const answers = list(def.secret.answers, { max: 30, itemMax: 200 });
    assert(answers.length > 0, "Informe pelo menos uma resposta aceita.");
    def.config = {
      placeholder: str(def.config.placeholder, { max: 120 }),
      caseSensitive: bool(def.config.caseSensitive),
      keepAccents: bool(def.config.keepAccents),
      ignorePunctuation: bool(def.config.ignorePunctuation, true)
    };
    const probe = answers.map(a => password._norm(def, a)).filter(a => a.length > 0);
    assert(probe.length > 0, "As respostas ficaram vazias depois de ignorar pontuação.");
    def.secret = { answers };
  },
  _norm(def, text) {
    return normalizeAnswer(text, {
      caseSensitive: def.config.caseSensitive,
      keepAccents: def.config.keepAccents,
      alnumOnly: def.config.ignorePunctuation
    });
  },
  init: () => ({ state: {}, hidden: {} }),
  view: def => ({ placeholder: def.config.placeholder }),
  act(def, s, action) {
    if (action.op !== "submit") throw new ValidationError("Ação desconhecida.");
    const given = password._norm(def, str(action.text, { max: 500 }));
    if (!given) throw new ValidationError("Escreva uma resposta antes de enviar.");
    const ok = def.secret.answers.some(a => password._norm(def, a) === given);
    return { ...s, outcome: ok ? "solved" : "failed" };
  }
};

/* ------------------------------------------------------------------ */
/* Múltipla escolha                                                    */
/* ------------------------------------------------------------------ */
export const choice = {
  id: "choice",
  family: "lock",
  label: "Múltipla escolha",
  icon: "fa-solid fa-list-check",
  description: "Escolha a opção certa (ou o conjunto certo de opções).",
  fields: [
    F("config.options", "list", "Opções (uma por linha)"),
    F("secret.correct", "text", "Número(s) da(s) opção(ões) correta(s)", { hint: "Ex.: 2  ou  1, 3" }),
    F("config.multiple", "checkbox", "Permitir marcar várias opções"),
    F("config.shuffle", "checkbox", "Embaralhar as opções para os jogadores")
  ],
  defaults: () => ({ config: { options: ["A porta da esquerda", "A porta do meio", "A porta da direita"], multiple: false, shuffle: false }, secret: { correct: "2" } }),
  normalize(def, warn, rng) {
    const options = list(def.config.options, { max: 12, itemMax: 200 });
    assert(options.length >= 2, "Informe pelo menos 2 opções.");
    const multiple = bool(def.config.multiple);
    const raw = Array.isArray(def.secret.correct) ? def.secret.correct : csv(def.secret.correct);
    const correct = [...new Set(raw.map(x => int(x, { def: NaN })))].filter(n => Number.isInteger(n)).sort((a, b) => a - b);
    assert(correct.length > 0, "Informe o número da opção correta.");
    for (const n of correct) assert(n >= 1 && n <= options.length, `A opção ${n} não existe.`);
    if (!multiple) assert(correct.length === 1, "Com uma única escolha, informe só uma opção correta (ou marque “várias opções”).");
    // Ordem de exibição fixa por puzzle (assim todos veem a mesma ordem).
    let order = Array.isArray(def.config.order) ? def.config.order.map(Number) : [];
    const valid = order.length === options.length && [...order].sort((a, b) => a - b).every((v, i) => v === i);
    if (bool(def.config.shuffle)) { if (!valid) order = shuffle(options.map((_, i) => i), rng); }
    else order = options.map((_, i) => i);
    def.config = { options, multiple, shuffle: bool(def.config.shuffle), order };
    def.secret = { correct: correct.join(", "), indices: correct.map(n => n - 1) };
  },
  init: () => ({ state: { selected: [] }, hidden: {} }),
  // A view usa a posição de exibição; o índice real só é traduzido no GM.
  view: def => ({ options: def.config.order.map(i => def.config.options[i]), multiple: def.config.multiple }),
  act(def, s, action) {
    const n = def.config.options.length;
    const st = s.state;
    if (action.op === "toggle") {
      const i = index(action.i, n, "opção");
      if (def.config.multiple) {
        st.selected = st.selected.includes(i) ? st.selected.filter(x => x !== i) : [...st.selected, i].sort((a, b) => a - b);
      } else {
        st.selected = st.selected[0] === i ? [] : [i];
      }
      return s;
    }
    if (action.op === "submit") {
      if (st.selected.length === 0) throw new ValidationError("Marque uma opção antes de enviar.");
      const chosen = st.selected.map(p => def.config.order[p]).sort((a, b) => a - b);
      const ok = arraysEqual(chosen, def.secret.indices);
      st.selected = [];
      return { ...s, outcome: ok ? "solved" : "failed" };
    }
    throw new ValidationError("Ação desconhecida.");
  }
};

/* ------------------------------------------------------------------ */
/* Cifra                                                               */
/* ------------------------------------------------------------------ */
const A_Z = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const RUNES = ["ᚨ", "ᛒ", "ᚲ", "ᛞ", "ᛖ", "ᚠ", "ᚷ", "ᚺ", "ᛁ", "ᛃ", "ᚴ", "ᛚ", "ᛗ", "ᚾ", "ᛟ", "ᛈ", "ᛩ", "ᚱ", "ᛋ", "ᛏ", "ᚢ", "ᚡ", "ᚹ", "ᛪ", "ᛦ", "ᛉ"];

export function encodeCipher(method, plaintext, { shift = 3, key = "", mapping = "" } = {}) {
  const text = toBasicLatin(plaintext);
  const keyLetters = [...toBasicLatin(key)].filter(c => A_Z.includes(c));
  let k = 0;
  let out = "";
  for (const ch of text) {
    const p = A_Z.indexOf(ch);
    if (p < 0) { out += ch; continue; }
    switch (method) {
      case "caesar": out += A_Z[(p + shift) % 26]; break;
      case "atbash": out += A_Z[25 - p]; break;
      case "vigenere": {
        const s = A_Z.indexOf(keyLetters[k % keyLetters.length]);
        out += A_Z[(p + s) % 26];
        k++;
        break;
      }
      case "substitution": out += mapping[p]; break;
      case "runes": out += RUNES[p]; break;
      default: out += ch;
    }
  }
  return out;
}

export const cipher = {
  id: "cipher",
  family: "lock",
  label: "Cifra (César, Atbash, Vigenère, substituição, runas)",
  icon: "fa-solid fa-scroll",
  description: "Mostra uma mensagem cifrada. O jogador escreve a mensagem decifrada.",
  fields: [
    F("secret.plaintext", "textarea", "Mensagem original (a resposta)"),
    F("config.method", "select", "Método", {
      options: [
        { value: "caesar", label: "César (deslocamento)" },
        { value: "atbash", label: "Atbash (alfabeto invertido)" },
        { value: "vigenere", label: "Vigenère (palavra-chave)" },
        { value: "substitution", label: "Substituição aleatória" },
        { value: "runes", label: "Runas" }
      ]
    }),
    F("config.shift", "number", "Deslocamento (César)", { min: 1, max: 25 }),
    F("secret.key", "text", "Palavra-chave (Vigenère)"),
    F("config.revealLetters", "number", "Letras dadas como pista (substituição/runas)", { min: 0, max: 26 }),
    F("config.showHelper", "checkbox", "Mostrar o alfabeto de apoio para os jogadores")
  ],
  defaults: () => ({ config: { method: "caesar", shift: 3, revealLetters: 3, showHelper: true }, secret: { plaintext: "A chave está sob a estátua", key: "" } }),
  normalize(def, warn, rng) {
    const method = oneOf(def.config.method, ["caesar", "atbash", "vigenere", "substitution", "runes"], "caesar");
    const plaintext = str(def.secret.plaintext, { max: 600 }).trim();
    assert(plaintext.length > 0, "Informe a mensagem original.");
    const letters = [...toBasicLatin(plaintext)].filter(c => A_Z.includes(c));
    assert(letters.length > 0, "A mensagem precisa ter pelo menos uma letra.");
    const key = str(def.secret.key, { max: 60 }).trim();
    if (method === "vigenere") assert([...toBasicLatin(key)].some(c => A_Z.includes(c)), "O Vigenère precisa de uma palavra-chave com letras.");
    let mapping = str(def.secret.mapping, { max: 26 });
    const mappingOk = mapping.length === 26 && new Set(mapping).size === 26 && [...mapping].every(c => A_Z.includes(c));
    if (method === "substitution" && !mappingOk) {
      // Gera uma permutação sem pontos fixos (nenhuma letra cifra para ela mesma).
      let perm;
      for (let tries = 0; tries < 200; tries++) {
        perm = shuffle([...A_Z], rng);
        if (perm.every((c, i) => c !== A_Z[i])) break;
      }
      mapping = perm.join("");
    }
    // Letras de pista escolhidas uma vez e salvas (todos veem as mesmas).
    const unique = [...new Set(letters)];
    const reveal = Math.min(int(def.config.revealLetters, { min: 0, max: 26, def: 0 }), Math.max(0, unique.length - 1));
    let given = Array.isArray(def.secret.given) ? def.secret.given.filter(c => unique.includes(c)) : [];
    if (given.length !== reveal) given = shuffle(unique, rng).slice(0, reveal);
    def.config = { method, shift: int(def.config.shift, { min: 1, max: 25, def: 3 }), revealLetters: reveal, showHelper: bool(def.config.showHelper, true) };
    def.secret = { plaintext, key, mapping: method === "substitution" ? mapping : "", given };
  },
  init: () => ({ state: {}, hidden: {} }),
  view(def) {
    const { method, shift, showHelper } = def.config;
    const ciphertext = encodeCipher(method, def.secret.plaintext, { shift, key: def.secret.key, mapping: def.secret.mapping });
    const clues = def.secret.given.map(c => ({ plain: c, cipher: encodeCipher(method, c, { shift, key: "A", mapping: def.secret.mapping }) }));
    const view = { method, ciphertext, clues: (method === "substitution" || method === "runes") ? clues : [] };
    if (showHelper && method === "caesar") view.helper = { from: A_Z, to: null }; // deslocamento não é revelado
    if (showHelper && method === "atbash") view.helper = { from: A_Z, to: [...A_Z].reverse().join("") };
    if (showHelper && method === "runes") view.helper = { runes: true };
    return view;
  },
  act(def, s, action) {
    if (action.op !== "submit") throw new ValidationError("Ação desconhecida.");
    const given = normalizeAnswer(str(action.text, { max: 800 }), { alnumOnly: true });
    if (!given) throw new ValidationError("Escreva a mensagem decifrada antes de enviar.");
    const ok = given === normalizeAnswer(def.secret.plaintext, { alnumOnly: true });
    return { ...s, outcome: ok ? "solved" : "failed" };
  }
};

/* ------------------------------------------------------------------ */
/* Discos: cryptex, anéis concêntricos, estátuas giratórias            */
/* ------------------------------------------------------------------ */
const DIAL_DEFAULT_SYMBOLS = {
  cryptex: [...A_Z],
  rings: ["ᚨ", "ᛒ", "ᚲ", "ᛞ", "ᛖ", "ᚠ", "ᚷ", "ᚺ"],
  statues: ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"]
};

export const dials = {
  id: "dials",
  family: "lock",
  label: "Discos (cryptex, anéis, estátuas)",
  icon: "fa-solid fa-circle-notch",
  description: "Cada disco gira por uma lista de símbolos. A combinação certa abre a fechadura.",
  fields: [
    F("config.style", "select", "Estilo", { options: [
      { value: "cryptex", label: "Cryptex (rolos lado a lado)" },
      { value: "rings", label: "Anéis concêntricos" },
      { value: "statues", label: "Estátuas giratórias (direções)" }
    ] }),
    F("config.symbols", "list", "Símbolos de cada disco (um por linha)", { hint: "Vazio usa o padrão do estilo." }),
    F("secret.solution", "text", "Combinação correta (separada por vírgula)", { hint: "Ex.: C, A, F, E  — um símbolo por disco." }),
    F("config.coupled", "checkbox", "Discos acoplados (girar um também gira o próximo)"),
    F("config.randomStart", "checkbox", "Posição inicial aleatória")
  ],
  defaults: () => ({ config: { style: "cryptex", symbols: [], coupled: false, randomStart: true }, secret: { solution: "L, U, A" } }),
  normalize(def) {
    const style = oneOf(def.config.style, ["cryptex", "rings", "statues"], "cryptex");
    let symbols = list(def.config.symbols, { max: 36, itemMax: 8 });
    if (symbols.length === 0) symbols = DIAL_DEFAULT_SYMBOLS[style].slice();
    assert(new Set(symbols).size === symbols.length, "Os símbolos dos discos não podem se repetir.");
    assert(symbols.length >= 2, "Os discos precisam de pelo menos 2 símbolos.");
    const parts = csv(def.secret.solution, { max: 8, itemMax: 8 });
    assert(parts.length >= 1, "Informe a combinação correta.");
    assert(parts.length <= 8, "Use no máximo 8 discos.");
    const solution = parts.map(p => {
      let i = symbols.indexOf(p);
      if (i < 0) i = symbols.findIndex(sym => normalizeAnswer(sym) === normalizeAnswer(p));
      if (i < 0) throw new ValidationError(`O símbolo "${p}" da combinação não existe nos discos.`);
      return i;
    });
    def.config = { style, symbols, count: solution.length, coupled: bool(def.config.coupled), randomStart: bool(def.config.randomStart, true) };
    def.secret = { solution: parts.join(", "), indices: solution };
  },
  init(def, rng) {
    const n = def.config.symbols.length;
    let pos = new Array(def.config.count).fill(0);
    if (def.config.randomStart || arraysEqual(pos, def.secret.indices)) {
      for (let t = 0; t < 50; t++) {
        pos = pos.map(() => randInt(rng, n));
        if (!arraysEqual(pos, def.secret.indices)) break;
      }
      if (arraysEqual(pos, def.secret.indices)) pos[0] = (pos[0] + 1) % n;
    }
    return { state: { pos }, hidden: {} };
  },
  view: def => ({ style: def.config.style, symbols: def.config.symbols, count: def.config.count, coupled: def.config.coupled }),
  act(def, s, action) {
    if (action.op !== "rotate") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, def.config.count, "disco");
    const dir = action.dir === -1 || action.dir === "-1" ? -1 : 1;
    const n = def.config.symbols.length;
    const turn = k => { s.state.pos[k] = (s.state.pos[k] + dir + n) % n; };
    turn(i);
    if (def.config.coupled && i + 1 < def.config.count) turn(i + 1);
    return s;
  },
  isSolved: (def, s) => arraysEqual(s.state.pos, def.secret.indices)
};

/* ------------------------------------------------------------------ */
/* Interruptores / alavancas (modo livre ou “apaga-luzes”)             */
/* ------------------------------------------------------------------ */
export function lightsOutPress(cells, rows, cols, i) {
  const r = Math.floor(i / cols), c = i % cols;
  const flip = (rr, cc) => { if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) cells[rr * cols + cc] ^= 1; };
  flip(r, c); flip(r - 1, c); flip(r + 1, c); flip(r, c - 1); flip(r, c + 1);
}

export const switches = {
  id: "switches",
  family: "lock",
  label: "Interruptores e alavancas",
  icon: "fa-solid fa-toggle-on",
  description: "Uma grade de alavancas. No modo “apaga-luzes”, cada alavanca também vira as vizinhas.",
  fields: [
    F("config.mode", "select", "Modo", { options: [
      { value: "toggle", label: "Livre (cada alavanca só muda ela mesma)" },
      { value: "lightsout", label: "Apaga-luzes (muda também as vizinhas)" }
    ] }),
    F("secret.pattern", "grid", "Padrão correto (1 = ligada, 0 = desligada)", { hint: "Uma linha por fileira. Ex.:\n101\n010" })
  ],
  defaults: () => ({ config: { mode: "toggle" }, secret: { pattern: "101\n010\n101" } }),
  normalize(def) {
    const mode = oneOf(def.config.mode, ["toggle", "lightsout"], "toggle");
    const lines = String(def.secret.pattern ?? "").replace(/\r/g, "").split("\n").map(l => l.replace(/\s/g, "")).filter(Boolean);
    assert(lines.length >= 1 && lines.length <= 6, "O padrão precisa ter de 1 a 6 linhas.");
    const cols = lines[0].length;
    assert(cols >= 1 && cols <= 6, "Cada linha do padrão precisa ter de 1 a 6 alavancas.");
    assert(lines.every(l => l.length === cols), "Todas as linhas do padrão precisam ter o mesmo tamanho.");
    assert(lines.every(l => /^[01]+$/.test(l)), "Use apenas 0 e 1 no padrão.");
    assert(lines.length * cols >= 2, "Use pelo menos 2 alavancas.");
    def.config = { mode, rows: lines.length, cols };
    def.secret = { pattern: lines.join("\n"), cells: lines.join("").split("").map(Number) };
  },
  init(def, rng) {
    const { rows, cols, mode } = def.config;
    const target = def.secret.cells;
    let cells = target.slice();
    for (let t = 0; t < 50 && arraysEqual(cells, target); t++) {
      if (mode === "lightsout") {
        // Partir do alvo e aplicar cliques aleatórios garante que existe solução.
        for (let i = 0; i < cells.length; i++) if (rng() < 0.5) lightsOutPress(cells, rows, cols, i);
      } else {
        cells = cells.map(() => (rng() < 0.5 ? 1 : 0));
      }
    }
    if (arraysEqual(cells, target)) {
      if (mode === "lightsout") lightsOutPress(cells, rows, cols, 0);
      else cells[0] ^= 1;
    }
    return { state: { cells }, hidden: {} };
  },
  view: def => ({ rows: def.config.rows, cols: def.config.cols, mode: def.config.mode }),
  act(def, s, action) {
    if (action.op !== "press") throw new ValidationError("Ação desconhecida.");
    const { rows, cols, mode } = def.config;
    const i = index(action.i, rows * cols, "alavanca");
    if (mode === "lightsout") lightsOutPress(s.state.cells, rows, cols, i);
    else s.state.cells[i] ^= 1;
    return s;
  },
  isSolved: (def, s) => arraysEqual(s.state.cells, def.secret.cells)
};

/* ------------------------------------------------------------------ */
/* Sequência (tocar símbolos na ordem certa)                           */
/* ------------------------------------------------------------------ */
export const sequence = {
  id: "sequence",
  family: "lock",
  label: "Sequência de símbolos",
  icon: "fa-solid fa-arrow-down-1-9",
  description: "Toque os símbolos na ordem certa: placas de pressão, sinos, runas.",
  fields: [
    F("config.symbols", "list", "Símbolos disponíveis (um por linha)"),
    F("secret.order", "text", "Ordem correta (separada por vírgula)", { hint: "Ex.: Sol, Lua, Sol, Estrela" }),
    F("config.strict", "checkbox", "Errar um passo falha na hora"),
    F("config.showProgress", "checkbox", "Mostrar quantos passos já foram dados"),
    F("config.demo", "number", "Modo memória: quantas vezes o jogador pode ver a sequência piscar (0 = desligado)", { min: 0, max: 9, hint: "Como o jogo de repetir as luzes: os símbolos acendem na ordem certa e o grupo precisa repetir." })
  ],
  defaults: () => ({ config: { symbols: ["☀ Sol", "☾ Lua", "★ Estrela", "☁ Nuvem"], strict: false, showProgress: true, demo: 0 }, secret: { order: "☾ Lua, ☀ Sol, ★ Estrela" } }),
  normalize(def) {
    const symbols = list(def.config.symbols, { max: 16, itemMax: 40 });
    assert(symbols.length >= 2, "Informe pelo menos 2 símbolos.");
    assert(new Set(symbols).size === symbols.length, "Os símbolos não podem se repetir.");
    const parts = csv(def.secret.order, { max: 20, itemMax: 40 });
    assert(parts.length >= 1, "Informe a ordem correta.");
    const order = parts.map(p => {
      let i = symbols.indexOf(p);
      if (i < 0) i = symbols.findIndex(sym => normalizeAnswer(sym) === normalizeAnswer(p));
      if (i < 0) throw new ValidationError(`O símbolo "${p}" da ordem não existe na lista.`);
      return i;
    });
    def.config = { symbols, strict: bool(def.config.strict), showProgress: bool(def.config.showProgress, true), length: order.length, demo: int(def.config.demo, { min: 0, max: 9, def: 0 }) };
    def.secret = { order: parts.join(", "), indices: order };
  },
  init: def => ({ state: { pressed: [], demosLeft: def.config.demo ?? 0 }, hidden: {} }),
  view: def => ({ symbols: def.config.symbols, length: def.config.length, showProgress: def.config.showProgress, demo: def.config.demo ?? 0 }),
  act(def, s, action) {
    const st = s.state;
    if (action.op === "reset") { st.pressed = []; return s; }
    if (action.op === "peek") {
      // Modo memória: a ordem só sai do Mestre quando alguém pede para ver, e conta os usos.
      if (!def.config.demo) throw new ValidationError("Este enigma não mostra a sequência.");
      if (!(st.demosLeft > 0)) throw new ValidationError("Vocês já viram a sequência todas as vezes permitidas.");
      st.demosLeft -= 1;
      st.demo = { n: (st.demo?.n ?? 0) + 1, order: [...def.secret.indices] };
      st.pressed = [];
      return { ...s, schedule: { ms: 600 * def.secret.indices.length + 1200, action: { op: "_unpeek" } } };
    }
    if (action.op === "_unpeek") { if (st.demo) st.demo = { n: st.demo.n }; return s; }
    if (action.op !== "press") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, def.config.symbols.length, "símbolo");
    st.pressed.push(i);
    const k = st.pressed.length - 1;
    if (def.config.strict && def.secret.indices[k] !== i) {
      st.pressed = [];
      return { ...s, outcome: "failed" };
    }
    if (st.pressed.length >= def.secret.indices.length) {
      const ok = arraysEqual(st.pressed, def.secret.indices);
      st.pressed = [];
      return { ...s, outcome: ok ? "solved" : "failed" };
    }
    return s;
  }
};
