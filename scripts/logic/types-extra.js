/**
 * Tipos novos da v1.4: labirinto, código das cores, torres (Hanói) e mistura alquímica.
 * Mesmo contrato dos outros tipos (veja types-lock.js).
 */
import { ValidationError, assert, int, str, bool, oneOf, list, csv, randInt, shuffle, index } from "./util.js";

const F = (path, kind, label, extra = {}) => ({ path, kind, label, ...extra });

/* ------------------------------------------------------------------ */
/* Labirinto com névoa                                                 */
/* ------------------------------------------------------------------ */
// Paredes de cada casa em bits: N=1, L=2, S=4, O=8 (1 = parede).
export const DIRS = { N: [0, -1, 1, 4], E: [1, 0, 2, 8], S: [0, 1, 4, 1], W: [-1, 0, 8, 2] };

/** Gera um labirinto perfeito (sempre existe exatamente um caminho entre duas casas). */
export function generateMaze(w, h, rng) {
  const walls = new Array(w * h).fill(15);
  const seen = new Array(w * h).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const x = cur % w, y = Math.floor(cur / w);
    const options = shuffle(Object.values(DIRS), rng).filter(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy, bit, back] = options[0];
    const nxt = (y + dy) * w + (x + dx);
    walls[cur] &= ~bit;
    walls[nxt] &= ~back;
    seen[nxt] = true;
    stack.push(nxt);
  }
  return walls;
}

/** Distância (em passos) entre duas casas, por busca em largura. -1 se não houver caminho. */
export function mazeDistance(walls, w, h, from, to) {
  const dist = new Array(w * h).fill(-1);
  dist[from] = 0;
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur === to) return dist[cur];
    const x = cur % w, y = Math.floor(cur / w);
    for (const [dx, dy, bit] of Object.values(DIRS)) {
      if (walls[cur] & bit) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (dist[n] < 0) { dist[n] = dist[cur] + 1; q.push(n); }
    }
  }
  return -1;
}

export const maze = {
  id: "maze",
  family: "engine",
  label: "Labirinto",
  icon: "fa-solid fa-route",
  description: "Leve o marcador da entrada até a saída. Com névoa, as paredes só aparecem quando alguém passa por perto. Cada sessão gera um labirinto novo.",
  fields: [
    F("config.width", "number", "Largura (4 a 14 casas)", { min: 4, max: 14 }),
    F("config.height", "number", "Altura (4 a 14 casas)", { min: 4, max: 14 }),
    F("config.fog", "checkbox", "Névoa: só mostra as paredes das casas já visitadas"),
    F("config.stepSlack", "number", "Passos extras permitidos além do caminho mais curto (0 = sem limite)", { min: 0, max: 200, hint: "Ao passar do limite, conta um erro e o marcador volta à entrada." }),
    F("config.bumpFails", "checkbox", "Bater numa parede conta como erro"),
    F("config.marker", "text", "Símbolo do marcador (ex.: ☺, ⚔, 🕯)")
  ],
  defaults: () => ({ config: { width: 7, height: 7, fog: true, stepSlack: 0, bumpFails: false, marker: "⚔" }, secret: {} }),
  normalize(def) {
    def.config = {
      width: int(def.config.width, { min: 4, max: 14, def: 7 }),
      height: int(def.config.height, { min: 4, max: 14, def: 7 }),
      fog: bool(def.config.fog, true),
      stepSlack: int(def.config.stepSlack, { min: 0, max: 200, def: 0 }),
      bumpFails: bool(def.config.bumpFails, false),
      marker: str(def.config.marker, { max: 4 }).trim() || "⚔"
    };
    def.secret = {};
  },
  init(def, rng) {
    const { width: w, height: h } = def.config;
    const walls = generateMaze(w, h, rng);
    const exit = w * h - 1;
    const shortest = mazeDistance(walls, w, h, 0, exit);
    const known = {};
    if (def.config.fog) known[0] = walls[0];
    else walls.forEach((b, i) => { known[i] = b; });
    return { state: { pos: 0, known, steps: 0, bumps: 0, limit: def.config.stepSlack ? shortest + def.config.stepSlack : 0 }, hidden: { walls, shortest } };
  },
  view: def => ({ width: def.config.width, height: def.config.height, fog: def.config.fog, marker: def.config.marker, exit: def.config.width * def.config.height - 1 }),
  act(def, s, action) {
    if (action.op !== "step") throw new ValidationError("Ação desconhecida.");
    const d = DIRS[action.dir];
    if (!d) throw new ValidationError("Ação inválida: direção desconhecida.");
    const { width: w, height: h } = def.config;
    const st = s.state;
    const cur = st.pos;
    const [dx, dy, bit] = d;
    st.known[cur] = s.hidden.walls[cur];
    if (s.hidden.walls[cur] & bit) {
      st.bumps += 1;
      st.bump = { at: cur, dir: action.dir, n: st.bumps };
      if (def.config.bumpFails) return { ...s, outcome: "failed" };
      return s;
    }
    const x = cur % w + dx, y = Math.floor(cur / w) + dy;
    if (x < 0 || y < 0 || x >= w || y >= h) throw new ValidationError("Não dá para sair do labirinto por aí.");
    st.pos = y * w + x;
    st.steps += 1;
    st.known[st.pos] = s.hidden.walls[st.pos];
    if (st.pos === w * h - 1) return { ...s, outcome: "solved" };
    if (st.limit && st.steps >= st.limit) {
      st.pos = 0;
      st.steps = 0;
      st.lost = (st.lost ?? 0) + 1;
      return { ...s, outcome: "failed", notice: "Vocês se perderam e voltaram à entrada." };
    }
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Código das cores (senha com retorno de acertos)                     */
/* ------------------------------------------------------------------ */
export const GEM_COLORS = ["#d23c3c", "#3a6fd8", "#2f9e5b", "#e0b52c", "#8f4fc9", "#e07b2c", "#e5e5e5", "#3a3a3a"];

/** Acertos exatos (cor e lugar) e parciais (cor certa no lugar errado). */
export function codeFeedback(guess, code) {
  let exact = 0;
  const restG = {}, restC = {};
  for (let i = 0; i < code.length; i++) {
    if (guess[i] === code[i]) exact++;
    else { restG[guess[i]] = (restG[guess[i]] ?? 0) + 1; restC[code[i]] = (restC[code[i]] ?? 0) + 1; }
  }
  let near = 0;
  for (const k of Object.keys(restG)) near += Math.min(restG[k], restC[k] ?? 0);
  return { exact, near };
}

export const colorcode = {
  id: "colorcode",
  family: "lock",
  label: "Código das cores",
  icon: "fa-solid fa-gem",
  description: "Monte a combinação de pedras. A cada palpite, a fechadura mostra quantas estão na cor e no lugar certos e quantas têm a cor certa no lugar errado.",
  fields: [
    F("config.symbols", "list", "Pedras (uma por linha, 3 a 8)", { hint: "As cores seguem a ordem: vermelho, azul, verde, amarelo, roxo, laranja, branco, preto." }),
    F("config.length", "number", "Tamanho da combinação (3 a 6)", { min: 3, max: 6 }),
    F("secret.code", "text", "Combinação (opcional, números das pedras separados por vírgula)", { hint: "Ex.: 1, 3, 3, 2. Deixe vazio para sortear a cada sessão." }),
    F("config.repeat", "checkbox", "A combinação sorteada pode repetir pedras"),
    F("config.guesses", "number", "Palpites por rodada (3 a 15)", { min: 3, max: 15, hint: "Quando acabam, conta um erro e a rodada recomeça (com outra combinação, se for sorteada)." })
  ],
  defaults: () => ({ config: { symbols: ["Rubi", "Safira", "Esmeralda", "Topázio", "Ametista", "Âmbar"], length: 4, repeat: false, guesses: 8 }, secret: { code: "" } }),
  normalize(def) {
    const symbols = list(def.config.symbols, { max: 8, itemMax: 24 });
    assert(symbols.length >= 3, "Use pelo menos 3 pedras.");
    const length = int(def.config.length, { min: 3, max: 6, def: 4 });
    const repeat = bool(def.config.repeat, false);
    const raw = str(def.secret.code, { max: 60 }).trim();
    let code = [];
    if (raw) {
      code = csv(raw).map(x => Number.parseInt(x, 10) - 1);
      assert(code.length === length, `A combinação precisa ter ${length} pedras.`);
      assert(code.every(n => Number.isInteger(n) && n >= 0 && n < symbols.length), `Use números de 1 a ${symbols.length} na combinação.`);
    } else if (!repeat) assert(length <= symbols.length, "Sem repetir pedras, a combinação não pode ser maior que o número de pedras.");
    def.config = { symbols, length, repeat, guesses: int(def.config.guesses, { min: 3, max: 15, def: 8 }) };
    def.secret = { code: raw ? code.map(n => n + 1).join(", ") : "", indices: code };
  },
  _code(def, rng) {
    if (def.secret.indices?.length) return [...def.secret.indices];
    const n = def.config.symbols.length;
    if (def.config.repeat) return Array.from({ length: def.config.length }, () => randInt(rng, n));
    return shuffle([...Array(n).keys()], rng).slice(0, def.config.length);
  },
  init(def, rng) {
    return { state: { rows: [], round: 0 }, hidden: { code: colorcode._code(def, rng), seed: randInt(rng, 1e9) } };
  },
  view: def => ({ symbols: def.config.symbols, length: def.config.length, guesses: def.config.guesses, colors: GEM_COLORS.slice(0, def.config.symbols.length) }),
  act(def, s, action) {
    if (action.op !== "code") throw new ValidationError("Ação desconhecida.");
    const pegs = Array.isArray(action.pegs) ? action.pegs : [];
    if (pegs.length !== def.config.length) throw new ValidationError(`Escolha ${def.config.length} pedras.`);
    const guess = pegs.map(p => index(p, def.config.symbols.length, "pedra"));
    const fb = codeFeedback(guess, s.hidden.code);
    s.state.rows.push({ pegs: guess, ...fb });
    if (fb.exact === def.config.length) return { ...s, outcome: "solved" };
    if (s.state.rows.length < def.config.guesses) return s;
    // Fim da rodada: conta um erro e recomeça.
    const round = s.state.round + 1;
    let seed = (s.hidden.seed + round * 7919) >>> 0;
    const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    s.state = { rows: [], round, lastRound: s.state.rows.slice(-1) };
    s.hidden = { code: colorcode._code(def, rng), seed: s.hidden.seed };
    return { ...s, outcome: "failed", notice: "A fechadura se reajustou. Nova rodada." };
  }
};

/* ------------------------------------------------------------------ */
/* Torres (Hanói)                                                      */
/* ------------------------------------------------------------------ */
export const hanoi = {
  id: "hanoi",
  family: "engine",
  label: "Torres (discos e pilares)",
  icon: "fa-solid fa-layer-group",
  description: "Leve todos os discos para o pilar marcado. Só dá para mover o disco de cima, e nunca um disco maior sobre um menor.",
  fields: [
    F("config.discs", "number", "Discos (3 a 7)", { min: 3, max: 7, hint: "O mínimo de movimentos é 2ⁿ − 1: 7 com 3 discos, 31 com 5, 127 com 7." }),
    F("config.target", "select", "Pilar de destino", { options: [{ value: "2", label: "Pilar da direita" }, { value: "1", label: "Pilar do meio" }] }),
    F("config.slack", "number", "Movimentos extras permitidos além do mínimo (0 = sem limite)", { min: 0, max: 200, hint: "Ao passar do limite, conta um erro e os discos voltam ao começo." }),
    F("config.labels", "list", "Nomes dos discos (opcional, do menor para o maior)")
  ],
  defaults: () => ({ config: { discs: 4, target: "2", slack: 0, labels: [] }, secret: {} }),
  normalize(def) {
    const discs = int(def.config.discs, { min: 3, max: 7, def: 4 });
    def.config = {
      discs,
      target: oneOf(String(def.config.target ?? "2"), ["1", "2"], "2"),
      slack: int(def.config.slack, { min: 0, max: 200, def: 0 }),
      labels: list(def.config.labels, { max: 7, itemMax: 16 })
    };
    def.secret = {};
  },
  _fresh(def) {
    return [Array.from({ length: def.config.discs }, (_, i) => def.config.discs - i), [], []];
  },
  init(def) {
    const min = 2 ** def.config.discs - 1;
    return { state: { pegs: hanoi._fresh(def), moves: 0, min, limit: def.config.slack ? min + def.config.slack : 0 }, hidden: {} };
  },
  view: def => ({ discs: def.config.discs, target: Number(def.config.target), labels: def.config.labels }),
  isSolved: (def, s) => s.state.pegs[Number(def.config.target)].length === def.config.discs,
  act(def, s, action) {
    if (action.op !== "shift") throw new ValidationError("Ação desconhecida.");
    const from = index(action.from, 3, "pilar"), to = index(action.to, 3, "pilar");
    if (from === to) return s;
    const pegs = s.state.pegs;
    const disc = pegs[from].at(-1);
    if (disc === undefined) throw new ValidationError("Esse pilar está vazio.");
    const top = pegs[to].at(-1);
    if (top !== undefined && top < disc) throw new ValidationError("Um disco maior não pode ficar sobre um menor.");
    pegs[from].pop();
    pegs[to].push(disc);
    s.state.moves += 1;
    if (hanoi.isSolved(def, s)) return { ...s, outcome: "solved" };
    if (s.state.limit && s.state.moves >= s.state.limit) {
      s.state.pegs = hanoi._fresh(def);
      s.state.moves = 0;
      return { ...s, outcome: "failed", notice: "Movimentos demais: os discos voltaram ao começo." };
    }
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Mistura alquímica                                                   */
/* ------------------------------------------------------------------ */
function parseIngredient(line, props) {
  const m = /^(.+?)\s*=\s*(.+)$/.exec(line);
  assert(m, `Ingrediente “${line}” sem valores. Use “Nome = 1, 0, 2”.`);
  const values = csv(m[2]).map(x => Number.parseInt(x, 10));
  assert(values.length === props && values.every(v => Number.isInteger(v) && v >= -9 && v <= 9), `“${m[1].trim()}” precisa de ${props} números de −9 a 9.`);
  return { label: m[1].trim().slice(0, 30), values };
}

/** Procura uma mistura (com repetição) de até maxDoses que chegue exatamente no alvo. */
export function findMixture(ings, target, maxDoses) {
  const n = ings.length;
  const props = target.length;
  let found = null;
  const counts = new Array(n).fill(0);
  const rec = (start, doses, cur) => {
    if (found) return;
    if (doses > 0 && cur.every((v, k) => v === target[k])) { found = [...counts]; return; }
    if (doses === maxDoses) return;
    for (let i = start; i < n; i++) {
      counts[i]++;
      rec(i, doses + 1, cur.map((v, k) => v + ings[i].values[k]));
      counts[i]--;
      if (found) return;
    }
  };
  rec(0, 0, new Array(props).fill(0));
  return found;
}

export const alchemy = {
  id: "alchemy",
  family: "engine",
  label: "Mistura alquímica",
  icon: "fa-solid fa-flask",
  description: "Cada ingrediente muda as propriedades da poção. Acerte exatamente os valores pedidos sem passar do número de doses.",
  fields: [
    F("config.props", "text", "Propriedades (2 ou 3, separadas por vírgula)", { hint: "Ex.: Calor, Brilho, Essência" }),
    F("config.ingredients", "list", "Ingredientes (um por linha: Nome = valores)", { hint: "Ex.: Pó de fênix = 2, 1, 0. Valores de −9 a 9, um por propriedade." }),
    F("secret.target", "text", "Valores da poção pronta (separados por vírgula)", { hint: "Ex.: 5, 3, 3. O editor confere se dá para chegar nele." }),
    F("config.maxDoses", "number", "Doses no caldeirão (2 a 10)", { min: 2, max: 10 }),
    F("config.showTarget", "checkbox", "Mostrar os valores pedidos (desligado, a receita vem só do texto ou das pistas)")
  ],
  defaults: () => ({ config: { props: "Calor, Brilho, Essência", ingredients: ["Pó de fênix = 2, 1, 0", "Orvalho lunar = 0, 2, 1", "Raiz de mandrágora = 1, -1, 2", "Sal de enxofre = 3, 0, -1"], maxDoses: 5, showTarget: true }, secret: { target: "5, 3, 3" } }),
  normalize(def) {
    const props = csv(str(def.config.props, { max: 120 })).map(p => p.slice(0, 20)).filter(Boolean);
    assert(props.length >= 2 && props.length <= 3, "Use 2 ou 3 propriedades.");
    const ings = list(def.config.ingredients, { max: 8, itemMax: 80 }).map(l => parseIngredient(l, props.length));
    assert(ings.length >= 2, "Use pelo menos 2 ingredientes.");
    const target = csv(str(def.secret.target, { max: 60 })).map(x => Number.parseInt(x, 10));
    assert(target.length === props.length && target.every(Number.isInteger), `O alvo precisa de ${props.length} números.`);
    const maxDoses = int(def.config.maxDoses, { min: 2, max: 10, def: 5 });
    assert(findMixture(ings, target, maxDoses), "Não existe mistura que chegue nesses valores com essas doses. Mude o alvo, os ingredientes ou as doses.");
    def.config = { props, ingredients: ings.map(i => `${i.label} = ${i.values.join(", ")}`), parsed: ings, maxDoses, showTarget: bool(def.config.showTarget, true) };
    def.secret = { target: target.join(", "), values: target };
  },
  init: () => ({ state: { added: [] }, hidden: {} }),
  view: def => ({ props: def.config.props, ingredients: def.config.parsed, maxDoses: def.config.maxDoses, target: def.config.showTarget ? def.secret.values : null }),
  _totals(def, added) {
    const out = new Array(def.config.props.length).fill(0);
    for (const i of added) def.config.parsed[i].values.forEach((v, k) => { out[k] += v; });
    return out;
  },
  act(def, s, action) {
    const st = s.state;
    if (action.op === "undo") { st.added.pop(); return s; }
    if (action.op === "clear") { st.added = []; return s; }
    if (action.op === "add") {
      if (st.added.length >= def.config.maxDoses) throw new ValidationError("O caldeirão está cheio. Despeje para provar ou desfaça uma dose.");
      st.added.push(index(action.i, def.config.parsed.length, "ingrediente"));
      return s;
    }
    if (action.op === "pour") {
      if (!st.added.length) throw new ValidationError("O caldeirão está vazio.");
      const totals = alchemy._totals(def, st.added);
      const ok = totals.every((v, k) => v === def.secret.values[k]);
      st.last = { totals, ok, n: (st.last?.n ?? 0) + 1 };
      if (ok) return { ...s, outcome: "solved" };
      st.added = [];
      return { ...s, outcome: "failed", notice: "A poção borbulhou e ficou turva. O caldeirão foi esvaziado." };
    }
    throw new ValidationError("Ação desconhecida.");
  }
};
