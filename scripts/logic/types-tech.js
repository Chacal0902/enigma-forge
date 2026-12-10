/**
 * Tipos futuristas (família "tech"): invasão de terminal, matriz de códigos,
 * sintonizar sinal, núcleos de energia e interceptar pacotes.
 * Mesmo contrato dos outros tipos (veja types-lock.js).
 */
import { ValidationError, assert, int, str, bool, oneOf, list, randInt, shuffle, index, toBasicLatin } from "./util.js";

const F = (path, kind, label, extra = {}) => ({ path, kind, label, ...extra });

/* ------------------------------------------------------------------ */
/* Invasão de terminal                                                 */
/* ------------------------------------------------------------------ */

/** Banco de palavras (sem acento, maiúsculas) para gerar terminais automaticamente. */
export const WORD_BANK = {
  4: ["NODO", "BYTE", "CHIP", "CODE", "DADO", "FIOS", "GRID", "HASH", "LOOP", "MODO", "NAVE", "NUCL", "PING", "PORT", "REDE", "ROTA", "SINC", "TELA", "VOLT", "ZERO", "ATOM", "BOOT", "CRIO", "ECOS"],
  5: ["ACESO", "ALVOS", "BANCO", "CANAL", "CHAVE", "CICLO", "CODEX", "DRONE", "FALHA", "FLUXO", "GRADE", "LASER", "LOGIN", "MATRI", "MOTOR", "NUVEM", "ORBIT", "PULSO", "RADAR", "RAIOS", "ROBOS", "SENHA", "SINAL", "TURBO", "VAPOR", "VETOR"],
  6: ["ACESSO", "ANTENA", "BINARI", "CIRCUI", "CODIGO", "CORTEX", "CROMOS", "DIGITO", "ENERGI", "FUSION", "HOLOGR", "IMPLAN", "MEMORI", "MODULO", "NEURAL", "ORBITA", "PLASMA", "PROTON", "QUANTA", "REATOR", "ROTEAD", "SERVOS", "SISTEM", "TOKENS", "VIRTUS", "WIDGET"],
  7: ["ARQUIVO", "BATERIA", "CAPSULA", "CIRCUIT", "COMANDO", "CONSOLE", "CRIPTON", "DESTINO", "ESTACAO", "FIREWAL", "GALAXIA", "HANGARS", "INTERNO", "MAQUINA", "NEBULOS", "OPERADO", "PROCESS", "PROTOCO", "QUANTUM", "SATELIT", "SEGURAN", "SINAPSE", "TERMINA", "VARREDU"],
  8: ["ACELERAR", "ARQUIVOS", "AUTOMATO", "BLINDADO", "CIBERNET", "COMANDOS", "CONEXOES", "CRIPTADO", "DIGITAIS", "ESPACIAL", "FREQUENC", "GERADORE", "HOLOGRAM", "INTERFAC", "MAINFRAM", "NANOBOTS", "OPERACAO", "PROGRAMA", "PROTOCOL", "REATORES", "SEGMENTO", "SINTETIC", "TELEPORT", "VELOCIDA"]
};

export function likeness(a, b) {
  const A = [...a], B = [...b];
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) if (A[i] === B[i]) n++;
  return n;
}

export const terminal = {
  id: "terminal",
  family: "tech",
  theme: "terminal",
  label: "Invasão de terminal",
  icon: "fa-solid fa-terminal",
  description: "Um terminal mostra várias palavras no meio da memória. Selecione uma palavra ou digite o código na linha de comando: o sistema diz quantas letras estão na posição certa. Ache a senha antes de acabarem as tentativas.",
  fields: [
    F("config.words", "list", "Palavras na tela (uma por linha, de preferência do mesmo tamanho)", { hint: "Deixe vazio para gerar sozinho com o tamanho e a quantidade abaixo." }),
    F("secret.password", "text", "Senha (uma das palavras acima)", { hint: "Deixe vazio para sortear uma senha diferente a cada vez que o terminal reinicia." }),
    F("config.wordLength", "number", "Tamanho das palavras geradas (4 a 8)", { min: 4, max: 8 }),
    F("config.count", "number", "Quantidade de palavras geradas (6 a 16)", { min: 6, max: 16 }),
    F("config.tries", "number", "Tentativas por rodada (1 a 8)", { min: 1, max: 8 }),
    F("config.scrubs", "number", "Usos de “Remover isca” por rodada (0 a 5)", { min: 0, max: 5 }),
    F("config.header", "text", "Cabeçalho do terminal"),
    F("config.newPassword", "checkbox", "Sortear outra senha quando o terminal travar (só com senha sorteada)"),
    F("config.inputMode", "select", "Como o jogador entra a senha", { options: [
      { value: "both", label: "Selecionar e digitar (clicar na palavra joga ela na linha de comando)" },
      { value: "type", label: "Só digitar (as palavras aparecem, mas é preciso escrever)" },
      { value: "click", label: "Só selecionar (clicar já testa a palavra)" }
    ] }),
    F("config.allowAny", "checkbox", "Aceitar qualquer palavra digitada do tamanho certo (também mostra a semelhança)")
  ],
  defaults: () => ({ config: { words: [], wordLength: 6, count: 10, tries: 4, scrubs: 1, header: "FORJA-OS v2.7 · ACESSO RESTRITO", newPassword: true, inputMode: "both", allowAny: false }, secret: { password: "" } }),
  normalize(def, warn, rng) {
    const len = int(def.config.wordLength, { min: 4, max: 8, def: 6 });
    const count = int(def.config.count, { min: 6, max: 16, def: 10 });
    let words = list(def.config.words, { max: 20, itemMax: 14 }).map(w => toBasicLatin(w).replace(/[^A-Z0-9]/g, "")).filter(Boolean);
    words = [...new Set(words)];
    const generated = words.length === 0;
    if (generated) words = shuffle(WORD_BANK[len], rng).slice(0, count);
    assert(words.length >= 3, "O terminal precisa de pelo menos 3 palavras diferentes.");
    for (const w of words) assert(w.length >= 3 && w.length <= 14, `A palavra “${w}” precisa ter de 3 a 14 letras.`);
    if (new Set(words.map(w => w.length)).size > 1) warn("As palavras têm tamanhos diferentes: o terminal fica mais fácil.");
    const pw = toBasicLatin(str(def.secret.password, { max: 14 })).replace(/[^A-Z0-9]/g, "");
    if (pw) assert(words.includes(pw), `A senha “${pw}” precisa estar na lista de palavras.`);
    def.config = {
      words, wordLength: len, count,
      tries: int(def.config.tries, { min: 1, max: 8, def: 4 }),
      scrubs: int(def.config.scrubs, { min: 0, max: 5, def: 1 }),
      header: str(def.config.header, { max: 80 }).trim() || "FORJA-OS v2.7 · ACESSO RESTRITO",
      newPassword: bool(def.config.newPassword, true),
      inputMode: oneOf(def.config.inputMode, ["both", "type", "click"], "both"),
      allowAny: bool(def.config.allowAny, false)
    };
    def.secret = { password: pw };
  },
  _round(def, rng, keepPw = null) {
    const n = def.config.words.length;
    const pw = def.secret.password ? def.config.words.indexOf(def.secret.password) : (keepPw ?? randInt(rng, n));
    const decoys = shuffle(def.config.words.map((_, i) => i).filter(i => i !== pw), rng);
    return {
      state: { guesses: [], removed: [], left: def.config.tries, scrubsLeft: def.config.scrubs, rounds: 0 },
      hidden: { pw, decoys, seed: randInt(rng, 1e9) }
    };
  },
  init(def, rng) { return terminal._round(def, rng); },
  view: def => ({ words: def.config.words, tries: def.config.tries, scrubs: def.config.scrubs, header: def.config.header, inputMode: def.config.inputMode, allowAny: def.config.allowAny }),
  act(def, s, action) {
    const st = s.state;
    const n = def.config.words.length;
    if (action.op === "scrub") {
      if (st.scrubsLeft <= 0) throw new ValidationError("Sem usos de “Remover isca” nesta rodada.");
      const next = s.hidden.decoys.find(i => !st.removed.includes(i) && !st.guesses.some(g => g.i === i));
      if (next === undefined) throw new ValidationError("Não há mais iscas para remover.");
      st.removed.push(next);
      st.scrubsLeft -= 1;
      return { ...s, notice: "Uma isca foi removida da memória." };
    }
    let i;
    if (action.op === "guess") {
      if (def.config.inputMode === "type") throw new ValidationError("Neste terminal é preciso digitar a senha.");
      i = index(action.i, n, "palavra");
    } else if (action.op === "type") {
      if (def.config.inputMode === "click") throw new ValidationError("Neste terminal é preciso selecionar uma palavra.");
      const text = toBasicLatin(str(action.text, { max: 32 })).replace(/[^A-Z0-9]/g, "");
      if (!text) throw new ValidationError("Digite uma palavra.");
      i = def.config.words.indexOf(text);
      if (i < 0) {
        const pwWord = def.config.words[s.hidden.pw];
        if (!def.config.allowAny) throw new ValidationError("> Palavra fora da memória. Escolha uma das palavras na tela.");
        if (text.length !== pwWord.length) throw new ValidationError(`> Tamanho inválido: a senha tem ${pwWord.length} caracteres.`);
        if (st.guesses.some(g => g.text === text)) throw new ValidationError("Essa palavra já foi testada.");
        st.guesses.push({ i: -1, text, like: likeness(text, pwWord) });
        st.left -= 1;
        return st.left > 0 ? s : terminal._lock(def, s);
      }
    } else throw new ValidationError("Ação desconhecida.");
    if (st.removed.includes(i)) throw new ValidationError("Essa palavra foi removida.");
    if (st.guesses.some(g => g.i === i)) throw new ValidationError("Essa palavra já foi testada.");
    if (i === s.hidden.pw) {
      st.guesses.push({ i, like: def.config.words[i].length, ok: true });
      return { ...s, outcome: "solved" };
    }
    st.guesses.push({ i, like: likeness(def.config.words[i], def.config.words[s.hidden.pw]) });
    st.left -= 1;
    if (st.left > 0) return s;
    return terminal._lock(def, s);
  },
  _lock(def, s) {
    const st = s.state;
    // Travou: nova rodada (a senha muda se for sorteada e o Mestre quiser).
    const rounds = st.rounds + 1;
    const seed = (s.hidden.seed * 1103515245 + 12345) >>> 0;
    const rng = () => { const x = Math.sin(seed + rounds * 97) * 10000; return x - Math.floor(x); };
    const fresh = terminal._round(def, rng, def.config.newPassword ? null : s.hidden.pw);
    fresh.state.rounds = rounds;
    fresh.state.lastLock = true;
    return { ...fresh, outcome: "failed" };
  }
};

/* ------------------------------------------------------------------ */
/* Matriz de códigos                                                   */
/* ------------------------------------------------------------------ */

export function containsSeq(buffer, seq) {
  if (!seq.length || seq.length > buffer.length) return false;
  outer: for (let i = 0; i <= buffer.length - seq.length; i++) {
    for (let j = 0; j < seq.length; j++) if (buffer[i + j] !== seq[j]) continue outer;
    return true;
  }
  return false;
}

/** Junta sequências aproveitando sobreposição (ex.: [A B] + [B C] = A B C). */
export function mergeSeqs(seqs) {
  let out = [];
  for (const s of seqs) {
    let k = Math.min(out.length, s.length);
    while (k > 0 && out.slice(out.length - k).join(" ") !== s.slice(0, k).join(" ")) k--;
    out = out.concat(s.slice(k));
  }
  return out;
}

export const codematrix = {
  id: "codematrix",
  family: "tech",
  theme: "neon",
  label: "Matriz de códigos",
  icon: "fa-solid fa-table-cells-large",
  description: "Escolha códigos alternando linha e coluna para montar as sequências pedidas no buffer, antes que ele encha.",
  fields: [
    F("config.size", "number", "Tamanho da matriz (4 a 7)", { min: 4, max: 7 }),
    F("config.buffer", "number", "Tamanho do buffer (3 a 10)", { min: 3, max: 10 }),
    F("config.codes", "text", "Códigos possíveis (separados por espaço)", { hint: "Ex.: 1C 55 BD E9 7A. Use de 3 a 8 códigos de até 3 caracteres." }),
    F("config.sequences", "list", "Sequências alvo (uma por linha, códigos separados por espaço)", { hint: "Deixe vazio para gerar sozinho." }),
    F("config.seqCount", "number", "Quantas sequências gerar (1 a 3)", { min: 1, max: 3 }),
    F("config.requireAll", "checkbox", "Exigir todas as sequências (desmarcado: basta uma)")
  ],
  defaults: () => ({ config: { size: 5, buffer: 6, codes: "1C 55 BD E9 7A", sequences: [], seqCount: 2, requireAll: true }, secret: {} }),
  normalize(def) {
    const size = int(def.config.size, { min: 4, max: 7, def: 5 });
    const buffer = int(def.config.buffer, { min: 3, max: 10, def: 6 });
    const codes = [...new Set(str(def.config.codes, { max: 80 }).toUpperCase().split(/[\s,;]+/).filter(Boolean))];
    assert(codes.length >= 3 && codes.length <= 8, "Use de 3 a 8 códigos diferentes.");
    for (const c of codes) assert(c.length <= 3, `O código “${c}” pode ter no máximo 3 caracteres.`);
    const sequences = list(def.config.sequences, { max: 3, itemMax: 60 }).map(l => l.toUpperCase().split(/[\s,;]+/).filter(Boolean));
    for (const sq of sequences) {
      assert(sq.length >= 2 && sq.length <= 5, "Cada sequência precisa ter de 2 a 5 códigos.");
      for (const c of sq) assert(codes.includes(c), `O código “${c}” da sequência não está na lista de códigos.`);
    }
    const requireAll = bool(def.config.requireAll, true);
    if (sequences.length) {
      const need = requireAll ? mergeSeqs(sequences).length : Math.min(...sequences.map(s => s.length));
      assert(need <= buffer, `O buffer (${buffer}) é pequeno demais para as sequências (precisa de ${need}).`);
    }
    def.config = { size, buffer, codes, sequences, seqCount: int(def.config.seqCount, { min: 1, max: 3, def: 2 }), requireAll };
    def.secret = {};
  },
  init(def, rng) {
    const { size, buffer, codes } = def.config;
    let seqs = def.config.sequences.map(s => s.slice());
    if (!seqs.length) {
      for (let k = 0; k < def.config.seqCount; k++) {
        const len = Math.min(2 + randInt(rng, 2), buffer);
        seqs.push(Array.from({ length: len }, () => codes[randInt(rng, codes.length)]));
      }
      // garante que cabem juntas no buffer
      while (seqs.length > 1 && mergeSeqs(seqs).length > buffer) seqs.pop();
    }
    const plant = def.config.requireAll || !def.config.sequences.length ? mergeSeqs(seqs) : seqs.slice().sort((a, b) => a.length - b.length)[0];
    const grid = Array.from({ length: size * size }, () => codes[randInt(rng, codes.length)]);
    // Planta um caminho válido (linha 0, depois coluna, depois linha...) com a solução.
    const used = new Set();
    let axis = "row", line = 0, pos = null;
    const start = randInt(rng, Math.max(1, buffer - plant.length + 1));
    const path = [];
    for (let step = 0; step < start + plant.length; step++) {
      const options = [];
      for (let k = 0; k < size; k++) {
        const idx = axis === "row" ? line * size + k : k * size + line;
        if (!used.has(idx)) options.push(idx);
      }
      const pick = options[randInt(rng, options.length)];
      used.add(pick);
      path.push(pick);
      pos = pick;
      if (axis === "row") { axis = "col"; line = pos % size; } else { axis = "row"; line = Math.floor(pos / size); }
    }
    plant.forEach((code, j) => { grid[path[start + j]] = code; });
    return { state: { grid, seqs, buffer: [], used: [], axis: "row", line: 0, done: seqs.map(() => false) }, hidden: {} };
  },
  view: def => ({ size: def.config.size, bufferSize: def.config.buffer, requireAll: def.config.requireAll }),
  act(def, s, action) {
    const st = s.state;
    const { size, buffer } = def.config;
    if (action.op === "clear") {
      Object.assign(st, { buffer: [], used: [], axis: "row", line: 0, done: st.seqs.map(() => false) });
      return s;
    }
    if (action.op !== "set") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, size * size, "código");
    const inLine = st.axis === "row" ? Math.floor(i / size) === st.line : i % size === st.line;
    if (!inLine) throw new ValidationError(st.axis === "row" ? "Escolha um código da linha destacada." : "Escolha um código da coluna destacada.");
    if (st.used.includes(i)) throw new ValidationError("Esse código já foi usado.");
    st.buffer.push(st.grid[i]);
    st.used.push(i);
    if (st.axis === "row") { st.axis = "col"; st.line = i % size; } else { st.axis = "row"; st.line = Math.floor(i / size); }
    st.done = st.seqs.map(sq => containsSeq(st.buffer, sq));
    const ok = def.config.requireAll ? st.done.every(Boolean) : st.done.some(Boolean);
    if (ok) return { ...s, outcome: "solved" };
    // Sem saída: buffer cheio ou nenhuma opção na linha atual.
    const free = [];
    for (let k = 0; k < size; k++) {
      const idx = st.axis === "row" ? st.line * size + k : k * size + st.line;
      if (!st.used.includes(idx)) free.push(idx);
    }
    if (st.buffer.length >= buffer || !free.length) {
      Object.assign(st, { buffer: [], used: [], axis: "row", line: 0, done: st.seqs.map(() => false) });
      return { ...s, outcome: "failed" };
    }
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Sintonizar sinal                                                    */
/* ------------------------------------------------------------------ */
export const SIGNAL_PARAMS = [
  { key: "freq", label: "Frequência" },
  { key: "amp", label: "Amplitude" },
  { key: "phase", label: "Fase" }
];

export const signal = {
  id: "signal",
  family: "tech",
  theme: "glacial",
  label: "Sintonizar sinal",
  icon: "fa-solid fa-wave-square",
  description: "Ajuste frequência, amplitude e fase até a sua onda ficar igual à onda alvo.",
  fields: [
    F("config.params", "select", "Controles", { options: [{ value: "2", label: "Frequência e amplitude" }, { value: "3", label: "Frequência, amplitude e fase" }] }),
    F("config.steps", "number", "Posições de cada controle (4 a 12)", { min: 4, max: 12 }),
    F("secret.target", "text", "Alvo (opcional)", { hint: "Ex.: 3, 5, 2. Deixe vazio para sortear a cada vez." }),
    F("config.noise", "checkbox", "Mostrar a onda alvo com interferência (mais difícil)")
  ],
  defaults: () => ({ config: { params: "3", steps: 8, noise: false }, secret: { target: "" } }),
  normalize(def) {
    const count = Number(oneOf(String(def.config.params), ["2", "3"], "3"));
    const steps = int(def.config.steps, { min: 4, max: 12, def: 8 });
    const raw = str(def.secret.target, { max: 40 }).trim();
    let target = [];
    if (raw) {
      target = raw.split(/[\s,;]+/).filter(Boolean).map(x => int(x, { def: NaN }));
      assert(target.length === count, `Informe ${count} números no alvo.`);
      for (const t of target) assert(Number.isInteger(t) && t >= 1 && t <= steps, `Cada número do alvo deve ir de 1 a ${steps}.`);
    }
    def.config = { params: String(count), steps, noise: bool(def.config.noise) };
    def.secret = { target: target.join(", "), values: target };
  },
  init(def, rng) {
    const count = Number(def.config.params);
    const steps = def.config.steps;
    const target = def.secret.values?.length ? def.secret.values.slice() : Array.from({ length: count }, () => 1 + randInt(rng, steps));
    let values;
    for (let t = 0; t < 20; t++) {
      values = Array.from({ length: count }, () => 1 + randInt(rng, steps));
      if (values.some((v, i) => v !== target[i])) break;
    }
    if (values.every((v, i) => v === target[i])) values[0] = values[0] % steps + 1;
    return { state: { values, target }, hidden: {} };
  },
  view: def => ({ count: Number(def.config.params), steps: def.config.steps, noise: def.config.noise }),
  act(def, s, action) {
    if (action.op !== "tune") throw new ValidationError("Ação desconhecida.");
    const count = Number(def.config.params);
    const i = index(action.i, count, "controle");
    const dir = action.dir === -1 ? -1 : 1;
    const steps = def.config.steps;
    s.state.values[i] = Math.min(steps, Math.max(1, s.state.values[i] + dir));
    return s;
  },
  isSolved: (def, s) => s.state.values.every((v, i) => v === s.state.target[i])
};

/* ------------------------------------------------------------------ */
/* Núcleos de energia                                                  */
/* ------------------------------------------------------------------ */
export function nodesNeighbors(i, size) {
  const r = Math.floor(i / size), c = i % size;
  const out = [i];
  if (r > 0) out.push(i - size);
  if (r < size - 1) out.push(i + size);
  if (c > 0) out.push(i - 1);
  if (c < size - 1) out.push(i + 1);
  return out;
}

export const nodes = {
  id: "nodes",
  family: "tech",
  theme: "neon",
  label: "Núcleos de energia",
  icon: "fa-solid fa-circle-nodes",
  description: "Cada núcleo, ao ser reiniciado, inverte ele mesmo e os vizinhos. Deixe todos os núcleos ligados.",
  fields: [
    F("config.size", "number", "Tamanho da grade (3 a 6)", { min: 3, max: 6 }),
    F("config.scramble", "number", "Dificuldade: núcleos embaralhados (2 a 20)", { min: 2, max: 20 })
  ],
  defaults: () => ({ config: { size: 4, scramble: 5 }, secret: {} }),
  normalize(def) {
    def.config = { size: int(def.config.size, { min: 3, max: 6, def: 4 }), scramble: int(def.config.scramble, { min: 2, max: 20, def: 5 }) };
    def.secret = {};
  },
  init(def, rng) {
    const { size, scramble } = def.config;
    const on = Array(size * size).fill(true);
    const picks = shuffle(on.map((_, i) => i), rng).slice(0, Math.min(scramble, size * size));
    for (const p of picks) for (const k of nodesNeighbors(p, size)) on[k] = !on[k];
    if (on.every(Boolean)) for (const k of nodesNeighbors(0, size)) on[k] = !on[k];
    return { state: { on }, hidden: {} };
  },
  view: def => ({ size: def.config.size }),
  act(def, s, action) {
    if (action.op !== "press") throw new ValidationError("Ação desconhecida.");
    const size = def.config.size;
    const i = index(action.i, size * size, "núcleo");
    for (const k of nodesNeighbors(i, size)) s.state.on[k] = !s.state.on[k];
    return s;
  },
  isSolved: (def, s) => s.state.on.every(Boolean)
};

/* ------------------------------------------------------------------ */
/* Interceptar pacotes (reflexo)                                       */
/* ------------------------------------------------------------------ */
export function packetsWindow(def, stats = {}) {
  let w = def.config.baseWindow;
  if (def.config.useInt) w += 2 * (Number(stats.int) || 0);
  if (def.config.tool) w += 6 * Math.max(0, Math.min(2, Number(stats.tools?.[def.config.tool]) || 0));
  w -= 4 * Math.max(0, Math.min(3, Number(stats.drunk) || 0));
  return Math.max(4, Math.min(60, w));
}

export const packets = {
  id: "packets",
  family: "tech",
  theme: "terminal",
  label: "Interceptar pacotes",
  icon: "fa-solid fa-satellite-dish",
  description: "Pacotes de dados passam pela linha. Capture o pacote marcado quando ele estiver dentro do scanner. Inteligência e uma ferramenta escolhida alargam o scanner.",
  fields: [
    F("config.captures", "number", "Capturas necessárias (1 a 10)", { min: 1, max: 10 }),
    F("config.speed", "number", "Velocidade (1 a 5)", { min: 1, max: 5 }),
    F("config.baseWindow", "number", "Largura base do scanner (% de 6 a 40)", { min: 6, max: 40 }),
    F("config.useInt", "checkbox", "Inteligência alarga o scanner (2% por ponto de modificador)"),
    F("config.tool", "text", "Ferramenta que ajuda (opcional, chave)", { hint: "Ex.: thief, tinker ou uma ferramenta criada no Custom D&D 5e. Proficiência +6%, especialização +12%." }),
    F("config.resetOnMiss", "checkbox", "Errar a captura perde o progresso")
  ],
  defaults: () => ({ config: { captures: 4, speed: 2, baseWindow: 16, useInt: true, tool: "", resetOnMiss: false }, secret: {} }),
  normalize(def) {
    def.config = {
      captures: int(def.config.captures, { min: 1, max: 10, def: 4 }),
      speed: int(def.config.speed, { min: 1, max: 5, def: 2 }),
      baseWindow: int(def.config.baseWindow, { min: 6, max: 40, def: 16 }),
      useInt: bool(def.config.useInt, true),
      tool: str(def.config.tool, { max: 40 }).trim(),
      resetOnMiss: bool(def.config.resetOnMiss)
    };
    def.secret = {};
  },
  init: () => ({ state: { got: 0, misses: 0 }, hidden: {} }),
  view: def => ({ captures: def.config.captures, speed: def.config.speed }),
  perUser: (def, stats) => ({ window: packetsWindow(def, stats) }),
  act(def, s, action) {
    if (action.op !== "capture") throw new ValidationError("Ação desconhecida.");
    // Como nas gazuas, o reflexo roda no cliente e o resultado é aceito como enviado.
    if (action.ok === true) {
      s.state.got = Math.min(def.config.captures, s.state.got + 1);
      if (s.state.got >= def.config.captures) return { ...s, outcome: "solved" };
      return s;
    }
    s.state.misses += 1;
    if (def.config.resetOnMiss) s.state.got = 0;
    return { ...s, outcome: "failed" };
  }
};
