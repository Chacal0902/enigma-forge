/**
 * Tipos do motor de puzzles: blocos deslizantes, ordenar peças, espelhos e lasers,
 * balança/placas de peso, circuito de canos e quadrado latino (estilo sudoku).
 */
import { ValidationError, assert, int, num, str, bool, oneOf, list, randInt, shuffle, arraysEqual, index, parseGrid } from "./util.js";

const F = (path, kind, label, extra = {}) => ({ path, kind, label, ...extra });

/* ------------------------------------------------------------------ */
/* Blocos deslizantes                                                  */
/* ------------------------------------------------------------------ */
export function slidingSolved(tiles) {
  for (let i = 0; i < tiles.length - 1; i++) if (tiles[i] !== i + 1) return false;
  return tiles[tiles.length - 1] === 0;
}

export const sliding = {
  id: "sliding",
  family: "engine",
  label: "Blocos deslizantes",
  icon: "fa-solid fa-table-cells",
  description: "Monte a imagem (ou a sequência numérica) deslizando blocos para o espaço vazio.",
  fields: [
    F("config.size", "number", "Tamanho da grade (3 a 5)", { min: 3, max: 5 }),
    F("config.image", "file", "Imagem (opcional)", { hint: "Sem imagem, os blocos mostram números." }),
    F("config.shuffleMoves", "number", "Movimentos de embaralhamento", { min: 10, max: 1000 })
  ],
  defaults: () => ({ config: { size: 3, image: "", shuffleMoves: 120 }, secret: {} }),
  normalize(def) {
    def.config = {
      size: int(def.config.size, { min: 3, max: 5, def: 3 }),
      image: str(def.config.image, { max: 500 }).trim(),
      shuffleMoves: int(def.config.shuffleMoves, { min: 10, max: 1000, def: 120 })
    };
    def.secret = {};
  },
  init(def, rng) {
    const n = def.config.size;
    const tiles = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));
    // Embaralha só com movimentos válidos: o resultado sempre tem solução.
    for (let attempt = 0; attempt < 10 && slidingSolved(tiles); attempt++) {
      let blank = tiles.indexOf(0);
      let prev = -1;
      for (let m = 0; m < def.config.shuffleMoves; m++) {
        const r = Math.floor(blank / n), c = blank % n;
        const opts = [];
        if (r > 0) opts.push(blank - n);
        if (r < n - 1) opts.push(blank + n);
        if (c > 0) opts.push(blank - 1);
        if (c < n - 1) opts.push(blank + 1);
        const choices = opts.filter(o => o !== prev);
        const next = choices[randInt(rng, choices.length)];
        [tiles[blank], tiles[next]] = [tiles[next], tiles[blank]];
        prev = blank;
        blank = next;
      }
    }
    if (slidingSolved(tiles)) { // praticamente impossível, mas garantido
      const b = tiles.indexOf(0);
      const nb = b - 1;
      [tiles[b], tiles[nb]] = [tiles[nb], tiles[b]];
    }
    return { state: { tiles }, hidden: {} };
  },
  view: def => ({ size: def.config.size, image: def.config.image }),
  act(def, s, action) {
    if (action.op !== "move") throw new ValidationError("Ação desconhecida.");
    const n = def.config.size;
    const i = index(action.i, n * n, "bloco");
    const blank = s.state.tiles.indexOf(0);
    const dist = Math.abs(Math.floor(i / n) - Math.floor(blank / n)) + Math.abs((i % n) - (blank % n));
    if (dist !== 1) throw new ValidationError("Esse bloco não está ao lado do espaço vazio.");
    [s.state.tiles[i], s.state.tiles[blank]] = [s.state.tiles[blank], s.state.tiles[i]];
    return s;
  },
  isSolved: (def, s) => slidingSolved(s.state.tiles)
};

/* ------------------------------------------------------------------ */
/* Ordenar peças / anagrama                                            */
/* ------------------------------------------------------------------ */
export function splitArrange(answer, mode) {
  const text = String(answer ?? "").trim();
  if (mode === "chars") return [...text.replace(/\s+/g, "")];
  if (mode === "words") return text.split(/\s+/).filter(Boolean);
  return text.split(/\r?\n/).map(t => t.trim()).filter(Boolean);
}

export const arrange = {
  id: "arrange",
  family: "engine",
  label: "Ordenar peças / anagrama",
  icon: "fa-solid fa-shuffle",
  description: "As peças aparecem embaralhadas. Troque duas peças de lugar até formar a ordem certa.",
  fields: [
    F("config.split", "select", "Como dividir a resposta", { options: [
      { value: "chars", label: "Letras (anagrama)" },
      { value: "words", label: "Palavras" },
      { value: "lines", label: "Linhas (uma peça por linha)" }
    ] }),
    F("secret.answer", "textarea", "Resposta na ordem correta")
  ],
  defaults: () => ({ config: { split: "chars" }, secret: { answer: "DRAGAO" } }),
  normalize(def) {
    const split = oneOf(def.config.split, ["chars", "words", "lines"], "chars");
    const answer = str(def.secret.answer, { max: 600 });
    const items = splitArrange(answer, split);
    assert(items.length >= 2, "A resposta precisa ter pelo menos 2 peças.");
    assert(items.length <= 24, "Use no máximo 24 peças.");
    assert(new Set(items).size >= 2, "A resposta precisa ter pelo menos 2 peças diferentes.");
    for (const it of items) assert(it.length <= 60, "Cada peça pode ter no máximo 60 caracteres.");
    def.config = { split, count: items.length };
    def.secret = { answer, items };
  },
  init(def, rng) {
    let tiles = def.secret.items.slice();
    for (let t = 0; t < 50 && arraysEqual(tiles, def.secret.items); t++) tiles = shuffle(tiles, rng);
    if (arraysEqual(tiles, def.secret.items)) {
      const j = tiles.findIndex(x => x !== tiles[0]);
      [tiles[0], tiles[j]] = [tiles[j], tiles[0]];
    }
    return { state: { tiles }, hidden: {} };
  },
  view: def => ({ count: def.config.count, split: def.config.split }),
  act(def, s, action) {
    if (action.op !== "swap") throw new ValidationError("Ação desconhecida.");
    const n = s.state.tiles.length;
    const a = index(action.a, n, "peça"), b = index(action.b, n, "peça");
    [s.state.tiles[a], s.state.tiles[b]] = [s.state.tiles[b], s.state.tiles[a]];
    return s;
  },
  isSolved: (def, s) => arraysEqual(s.state.tiles, def.secret.items)
};

/* ------------------------------------------------------------------ */
/* Espelhos e lasers                                                   */
/* ------------------------------------------------------------------ */
// Direções: 0 = cima, 1 = direita, 2 = baixo, 3 = esquerda
const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const EMITTERS = { "^": 0, ">": 1, "v": 2, "<": 3 };
const REFLECT = {
  "/": [1, 0, 3, 2],   // cima→direita, direita→cima, baixo→esquerda, esquerda→baixo
  "\\": [3, 2, 1, 0]   // cima→esquerda, direita→baixo, baixo→direita, esquerda→cima
};

export function parseLaserGrid(text) {
  const g = parseGrid(text, { maxRows: 12, maxCols: 12 });
  assert(g.rows >= 2 && g.cols >= 2, "A grade de lasers precisa ter pelo menos 2×2.");
  const emitters = [], targets = [], rotatable = [];
  const allowed = new Set([".", "#", "/", "\\", "T", "R", "L", "^", ">", "v", "<"]);
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const ch = g.cells[r][c];
      if (!allowed.has(ch)) throw new ValidationError(`Caractere "${ch}" inválido na grade (linha ${r + 1}, coluna ${c + 1}).`);
      if (ch in EMITTERS) emitters.push({ r, c, dir: EMITTERS[ch] });
      if (ch === "T") targets.push({ r, c });
      if (ch === "R" || ch === "L") rotatable.push({ r, c, start: ch === "R" ? "/" : "\\" });
    }
  }
  return { rows: g.rows, cols: g.cols, cells: g.cells, emitters, targets, rotatable };
}

/** Simula os feixes. mirrors = array com a orientação atual de cada espelho giratório. */
export function simulateLasers(grid, mirrors) {
  const rotIndex = new Map(grid.rotatable.map((m, k) => [m.r * grid.cols + m.c, k]));
  const segments = [];
  const hit = new Set();
  for (const em of grid.emitters) {
    let r = em.r, c = em.c, dir = em.dir;
    const seen = new Set();
    for (let steps = 0; steps < 2000; steps++) {
      const nr = r + DR[dir], nc = c + DC[dir];
      if (nr < 0 || nc < 0 || nr >= grid.rows || nc >= grid.cols) { segments.push([r, c, nr, nc]); break; }
      segments.push([r, c, nr, nc]);
      r = nr; c = nc;
      const key = `${r},${c},${dir}`;
      if (seen.has(key)) break;
      seen.add(key);
      let ch = grid.cells[r][c];
      const k = rotIndex.get(r * grid.cols + c);
      if (k !== undefined) ch = mirrors[k];
      if (ch === "#" || ch in EMITTERS) break;
      if (ch === "T") { hit.add(`${r},${c}`); continue; }
      if (ch === "/" || ch === "\\") dir = REFLECT[ch][dir];
    }
  }
  const allHit = grid.targets.every(t => hit.has(`${t.r},${t.c}`));
  return { segments, hit: [...hit], allHit };
}

export function findLaserSolution(grid, limit = 16) {
  const k = grid.rotatable.length;
  if (k > limit) return { checked: false };
  for (let mask = 0; mask < (1 << k); mask++) {
    const mirrors = grid.rotatable.map((_, i) => ((mask >> i) & 1 ? "\\" : "/"));
    if (simulateLasers(grid, mirrors).allHit) return { checked: true, solution: mirrors };
  }
  return { checked: true, solution: null };
}

export const lasers = {
  id: "lasers",
  family: "engine",
  label: "Espelhos e lasers",
  icon: "fa-solid fa-sun",
  description: "Gire os espelhos para que o feixe de luz acenda todos os cristais-alvo.",
  fields: [
    F("config.grid", "grid", "Grade", {
      hint: "Uma linha por fileira.  .  vazio   #  parede   > < ^ v  fonte de luz   T  cristal-alvo   / \\  espelho fixo   R  espelho giratório (começa /)   L  espelho giratório (começa \\)"
    })
  ],
  defaults: () => ({ config: { grid: ">..R..\n.#....\n...L.T\n......" }, secret: {} }),
  normalize(def, warn) {
    const text = str(def.config.grid, { max: 400 });
    const grid = parseLaserGrid(text);
    assert(grid.emitters.length >= 1, "Coloque pelo menos uma fonte de luz (> < ^ v).");
    assert(grid.emitters.length <= 4, "Use no máximo 4 fontes de luz.");
    assert(grid.targets.length >= 1, "Coloque pelo menos um cristal-alvo (T).");
    assert(grid.rotatable.length >= 1, "Coloque pelo menos um espelho giratório (R ou L).");
    assert(grid.rotatable.length <= 30, "Use no máximo 30 espelhos giratórios.");
    const sol = findLaserSolution(grid);
    if (sol.checked && !sol.solution) throw new ValidationError("Nenhuma combinação de espelhos acende todos os alvos. Revise a grade.");
    if (!sol.checked) warn("Há muitos espelhos giratórios para conferir se existe solução. Teste o puzzle antes de usar.");
    if (simulateLasers(grid, grid.rotatable.map(m => m.start)).allHit) warn("A posição inicial já acende todos os alvos: o puzzle começa resolvido. Mude algum espelho para L/R.");
    def.config = { grid: grid.cells.map(row => row.join("")).join("\n") };
    def.secret = {};
  },
  init(def) {
    const grid = parseLaserGrid(def.config.grid);
    return { state: { mirrors: grid.rotatable.map(m => m.start) }, hidden: {} };
  },
  view: def => ({ grid: def.config.grid }),
  act(def, s, action) {
    if (action.op !== "rotate") throw new ValidationError("Ação desconhecida.");
    const k = index(action.k, s.state.mirrors.length, "espelho");
    s.state.mirrors[k] = s.state.mirrors[k] === "/" ? "\\" : "/";
    return s;
  },
  isSolved(def, s) {
    return simulateLasers(parseLaserGrid(def.config.grid), s.state.mirrors).allHit;
  }
};

/* ------------------------------------------------------------------ */
/* Balança / placas de pressão por peso                                */
/* ------------------------------------------------------------------ */
export function parseWeights(value) {
  const lines = list(value, { max: 12, itemMax: 60 });
  return lines.map((line, i) => {
    const m = line.match(/^(.*?)[=:]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
    if (m) return { label: m[1].trim() || `Peso ${i + 1}`, w: num(m[2]) };
    const n = num(line, { def: NaN });
    if (!Number.isFinite(n)) throw new ValidationError(`Linha "${line}" não tem um peso numérico. Use "Nome = 5".`);
    return { label: String(n), w: n };
  });
}

export const scales = {
  id: "scales",
  family: "engine",
  label: "Balança / placas de peso",
  icon: "fa-solid fa-scale-balanced",
  description: "Coloque objetos na balança (ou pise nas placas) até somar o peso certo.",
  fields: [
    F("config.weights", "list", "Objetos e pesos (um por linha, “Nome = peso”)"),
    F("secret.target", "number", "Peso alvo"),
    F("config.showTarget", "checkbox", "Mostrar o peso alvo para os jogadores"),
    F("config.showTotal", "checkbox", "Mostrar o peso de cada objeto e o total na balança"),
    F("config.unit", "text", "Unidade (ex.: kg, pedras)")
  ],
  defaults: () => ({ config: { weights: ["Cálice = 2", "Crânio = 3", "Moeda de ouro = 1", "Ídolo = 5", "Adaga = 4"], showTarget: true, showTotal: true, unit: "kg" }, secret: { target: 9 } }),
  normalize(def) {
    const weights = parseWeights(def.config.weights);
    assert(weights.length >= 2, "Informe pelo menos 2 objetos.");
    const target = num(def.secret.target, { def: NaN });
    assert(Number.isFinite(target), "Informe o peso alvo.");
    // Confere se alguma combinação chega ao alvo (até 12 itens = 4096 combinações).
    let reachable = false;
    for (let mask = 1; mask < (1 << weights.length) && !reachable; mask++) {
      let sum = 0;
      for (let i = 0; i < weights.length; i++) if ((mask >> i) & 1) sum += weights[i].w;
      if (Math.abs(sum - target) < 1e-9) reachable = true;
    }
    assert(reachable, "Nenhuma combinação de objetos soma exatamente o peso alvo.");
    def.config = {
      weights: weights.map(w => `${w.label} = ${w.w}`),
      items: weights,
      showTarget: bool(def.config.showTarget, true),
      showTotal: bool(def.config.showTotal, true),
      unit: str(def.config.unit, { max: 20 })
    };
    def.secret = { target };
  },
  init: def => ({ state: { on: def.config.items.map(() => 0) }, hidden: {} }),
  view(def) {
    return {
      items: def.config.items.map(i => ({ label: i.label, w: def.config.showTotal ? i.w : null })),
      target: def.config.showTarget ? def.secret.target : null,
      showTotal: def.config.showTotal,
      unit: def.config.unit
    };
  },
  act(def, s, action) {
    if (action.op !== "toggle") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, s.state.on.length, "objeto");
    s.state.on[i] = s.state.on[i] ? 0 : 1;
    return s;
  },
  isSolved(def, s) {
    const sum = def.config.items.reduce((acc, it, i) => acc + (s.state.on[i] ? it.w : 0), 0);
    return s.state.on.some(Boolean) && Math.abs(sum - def.secret.target) < 1e-9;
  }
};

/* ------------------------------------------------------------------ */
/* Circuito de canos / runas conectadas                                */
/* ------------------------------------------------------------------ */
// Bits: 1 = cima, 2 = direita, 4 = baixo, 8 = esquerda
export function rotateMask(m) { return ((m << 1) | (m >> 3)) & 15; }
const OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };

export function generatePipes(rows, cols, rng) {
  const n = rows * cols;
  const masks = new Array(n).fill(0);
  const visited = new Array(n).fill(false);
  const start = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
  const stack = [start];
  visited[start] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const r = Math.floor(cur / cols), c = cur % cols;
    const nbrs = [];
    if (r > 0 && !visited[cur - cols]) nbrs.push([cur - cols, 1]);
    if (c < cols - 1 && !visited[cur + 1]) nbrs.push([cur + 1, 2]);
    if (r < rows - 1 && !visited[cur + cols]) nbrs.push([cur + cols, 4]);
    if (c > 0 && !visited[cur - 1]) nbrs.push([cur - 1, 8]);
    if (!nbrs.length) { stack.pop(); continue; }
    const [nx, bit] = nbrs[randInt(rng, nbrs.length)];
    masks[cur] |= bit;
    masks[nx] |= OPP[bit];
    visited[nx] = true;
    stack.push(nx);
  }
  return { masks, source: start };
}

export function pipesConnected(masks, rows, cols, source) {
  const n = rows * cols;
  // Toda ligação precisa ter par do outro lado e nada pode apontar para fora.
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols, m = masks[i];
    if (m & 1) { if (r === 0 || !(masks[i - cols] & 4)) return false; }
    if (m & 2) { if (c === cols - 1 || !(masks[i + 1] & 8)) return false; }
    if (m & 4) { if (r === rows - 1 || !(masks[i + cols] & 1)) return false; }
    if (m & 8) { if (c === 0 || !(masks[i - 1] & 2)) return false; }
  }
  return pipesPowered(masks, rows, cols, source).length === n;
}

/** Índices alcançados a partir da fonte (para colorir o que está energizado). */
export function pipesPowered(masks, rows, cols, source) {
  const seen = new Set([source]);
  const queue = [source];
  while (queue.length) {
    const i = queue.shift();
    const r = Math.floor(i / cols), c = i % cols, m = masks[i];
    const tryGo = (cond, j, bitHere, bitThere) => {
      if (cond && (m & bitHere) && (masks[j] & bitThere) && !seen.has(j)) { seen.add(j); queue.push(j); }
    };
    tryGo(r > 0, i - cols, 1, 4);
    tryGo(c < cols - 1, i + 1, 2, 8);
    tryGo(r < rows - 1, i + cols, 4, 1);
    tryGo(c > 0, i - 1, 8, 2);
  }
  return [...seen];
}

export const pipes = {
  id: "pipes",
  family: "engine",
  label: "Circuito arcano (canos)",
  icon: "fa-solid fa-diagram-project",
  description: "Gire as peças até que a energia da pedra central chegue a todas as runas, sem pontas soltas.",
  fields: [
    F("config.rows", "number", "Linhas (3 a 8)", { min: 3, max: 8 }),
    F("config.cols", "number", "Colunas (3 a 8)", { min: 3, max: 8 })
  ],
  defaults: () => ({ config: { rows: 4, cols: 4 }, secret: {} }),
  normalize(def) {
    def.config = { rows: int(def.config.rows, { min: 3, max: 8, def: 4 }), cols: int(def.config.cols, { min: 3, max: 8, def: 4 }) };
    def.secret = {};
  },
  init(def, rng) {
    const { rows, cols } = def.config;
    const { masks, source } = generatePipes(rows, cols, rng);
    const cells = masks.slice();
    for (let t = 0; t < 20 && pipesConnected(cells, rows, cols, source); t++) {
      for (let i = 0; i < cells.length; i++) {
        const turns = randInt(rng, 4);
        for (let k = 0; k < turns; k++) cells[i] = rotateMask(cells[i]);
      }
    }
    if (pipesConnected(cells, rows, cols, source)) {
      const i = cells.findIndex(m => rotateMask(m) !== m);
      cells[i] = rotateMask(cells[i]);
    }
    return { state: { cells, source }, hidden: {} };
  },
  view: def => ({ rows: def.config.rows, cols: def.config.cols }),
  act(def, s, action) {
    if (action.op !== "rotate") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, s.state.cells.length, "peça");
    s.state.cells[i] = rotateMask(s.state.cells[i]);
    return s;
  },
  isSolved: (def, s) => pipesConnected(s.state.cells, def.config.rows, def.config.cols, s.state.source)
};

/* ------------------------------------------------------------------ */
/* Quadrado latino / sudoku                                            */
/* ------------------------------------------------------------------ */
const BOX = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };

export function latinValid(cells, size, { allowEmpty = false } = {}) {
  const [br, bc] = BOX[size];
  const groups = [];
  for (let r = 0; r < size; r++) groups.push(Array.from({ length: size }, (_, c) => r * size + c));
  for (let c = 0; c < size; c++) groups.push(Array.from({ length: size }, (_, r) => r * size + c));
  for (let R = 0; R < size; R += br) for (let C = 0; C < size; C += bc) {
    const g = [];
    for (let r = R; r < R + br; r++) for (let c = C; c < C + bc; c++) g.push(r * size + c);
    groups.push(g);
  }
  for (const g of groups) {
    const seen = new Set();
    for (const i of g) {
      const v = cells[i];
      if (v === 0) { if (!allowEmpty) return false; continue; }
      if (v < 1 || v > size || seen.has(v)) return false;
      seen.add(v);
    }
  }
  return true;
}

/** Backtracking com limite de passos. Devolve a grade resolvida ou null. */
export function solveLatin(cells, size, rng = null, limit = 200000) {
  const grid = cells.slice();
  const [br, bc] = BOX[size];
  let steps = 0;
  const can = (i, v) => {
    const r = Math.floor(i / size), c = i % size;
    for (let k = 0; k < size; k++) if (grid[r * size + k] === v || grid[k * size + c] === v) return false;
    const R = r - (r % br), C = c - (c % bc);
    for (let rr = R; rr < R + br; rr++) for (let cc = C; cc < C + bc; cc++) if (grid[rr * size + cc] === v) return false;
    return true;
  };
  const rec = () => {
    if (++steps > limit) throw new Error("limit");
    const i = grid.indexOf(0);
    if (i < 0) return true;
    let vals = Array.from({ length: size }, (_, k) => k + 1);
    if (rng) vals = shuffle(vals, rng);
    for (const v of vals) {
      if (!can(i, v)) continue;
      grid[i] = v;
      if (rec()) return true;
      grid[i] = 0;
    }
    return false;
  };
  try { return rec() ? grid : null; } catch { return null; }
}

export const latin = {
  id: "latin",
  family: "engine",
  label: "Quadrado de runas (sudoku)",
  icon: "fa-solid fa-border-all",
  description: "Preencha a grade sem repetir símbolos em linha, coluna ou bloco. Qualquer solução válida vale.",
  fields: [
    F("config.size", "select", "Tamanho", { options: [
      { value: "4", label: "4×4 (fácil)" }, { value: "6", label: "6×6" }, { value: "9", label: "9×9 (sudoku)" }
    ] }),
    F("config.difficulty", "select", "Quantas casas ficam vazias", { options: [
      { value: "easy", label: "Poucas" }, { value: "medium", label: "Médio" }, { value: "hard", label: "Muitas" }
    ] }),
    F("config.symbols", "text", "Símbolos (opcional, um caractere por número)", { hint: "Ex.: ᚨᛒᚲᛞ para 4×4. Vazio usa números." }),
    F("config.givens", "grid", "Grade inicial (opcional)", { hint: "Use 0 ou . para casas vazias. Deixe vazio para gerar automaticamente. Para gerar de novo, apague e salve." })
  ],
  defaults: () => ({ config: { size: "4", difficulty: "easy", symbols: "", givens: "" }, secret: {} }),
  normalize(def, warn, rng) {
    const size = int(def.config.size, { def: 4 });
    assert(BOX[size], "Tamanho inválido: use 4, 6 ou 9.");
    const difficulty = oneOf(def.config.difficulty, ["easy", "medium", "hard"], "easy");
    const symbols = [...str(def.config.symbols, { max: 40 }).replace(/\s/g, "")];
    assert(symbols.length === 0 || symbols.length === size, `Informe exatamente ${size} símbolos, ou deixe vazio.`);
    assert(new Set(symbols).size === symbols.length, "Os símbolos não podem se repetir.");
    const raw = str(def.config.givens, { max: 400 }).replace(/\r/g, "").split("\n").map(l => l.replace(/\s/g, "")).filter(Boolean);
    let givens;
    if (raw.length) {
      assert(raw.length === size && raw.every(l => [...l].length === size), `A grade inicial precisa ter ${size} linhas com ${size} casas.`);
      givens = raw.join("").split("").map(ch => {
        if (ch === "0" || ch === ".") return 0;
        const si = symbols.indexOf(ch);
        if (si >= 0) return si + 1;
        const v = Number.parseInt(ch, 10);
        if (!Number.isInteger(v) || v < 1 || v > size) throw new ValidationError(`Valor "${ch}" inválido na grade inicial.`);
        return v;
      });
      assert(latinValid(givens, size, { allowEmpty: true }), "A grade inicial já repete símbolos.");
      assert(givens.some(v => v === 0), "A grade inicial não tem casas vazias.");
      assert(solveLatin(givens, size), "A grade inicial não tem solução.");
    } else {
      const full = solveLatin(new Array(size * size).fill(0), size, rng);
      assert(full, "Falha ao gerar a grade. Tente de novo.");
      const frac = { easy: 0.4, medium: 0.55, hard: 0.65 }[difficulty];
      const holes = Math.round(size * size * frac);
      givens = full.slice();
      for (const i of shuffle(givens.map((_, i) => i), rng).slice(0, holes)) givens[i] = 0;
    }
    const toChar = v => (v === 0 ? "." : (symbols[v - 1] ?? String(v)));
    const lines = [];
    for (let r = 0; r < size; r++) lines.push(givens.slice(r * size, r * size + size).map(toChar).join(""));
    def.config = { size: String(size), difficulty, symbols: symbols.join(""), givens: lines.join("\n"), cells: givens };
    def.secret = {};
  },
  init: def => ({ state: { cells: def.config.cells.slice() }, hidden: {} }),
  view: def => ({ size: Number(def.config.size), symbols: [...def.config.symbols], givens: def.config.cells }),
  act(def, s, action) {
    if (action.op !== "set") throw new ValidationError("Ação desconhecida.");
    const size = Number(def.config.size);
    const i = index(action.i, size * size, "casa");
    if (def.config.cells[i] !== 0) throw new ValidationError("Essa casa é fixa.");
    const v = int(action.v, { min: 0, max: size, def: -1 });
    if (v < 0) throw new ValidationError("Valor inválido.");
    s.state.cells[i] = v;
    return s;
  },
  isSolved(def, s) {
    const size = Number(def.config.size);
    if (s.state.cells.some(v => v === 0)) return false;
    for (let i = 0; i < s.state.cells.length; i++) if (def.config.cells[i] !== 0 && def.config.cells[i] !== s.state.cells[i]) return false;
    return latinValid(s.state.cells, size);
  }
};
