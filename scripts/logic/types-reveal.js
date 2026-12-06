/**
 * Revelações interativas (antes de entregar item, journal ou recompensa):
 * quebrar o selo, limpar a poeira, traçar o círculo mágico, pares de runas e gazuas.
 */
import { ValidationError, assert, int, str, bool, oneOf, list, csv, randInt, shuffle, index } from "./util.js";
import { RUNES } from "./types-lock.js";

const F = (path, kind, label, extra = {}) => ({ path, kind, label, ...extra });

/* ------------------------------------------------------------------ */
/* Quebrar o selo                                                      */
/* ------------------------------------------------------------------ */
export const seal = {
  id: "seal",
  family: "reveal",
  label: "Quebrar o selo",
  icon: "fa-solid fa-stamp",
  description: "Golpeie o selo até ele rachar. A Força do personagem pode acelerar.",
  fields: [
    F("config.hits", "number", "Golpes necessários", { min: 1, max: 60 }),
    F("config.useStrength", "checkbox", "Somar o modificador de Força a cada golpe"),
    F("config.sealLabel", "text", "Texto no selo (ex.: um brasão)"),
    F("config.color", "color", "Cor do lacre")
  ],
  defaults: () => ({ config: { hits: 8, useStrength: true, sealLabel: "✠", color: "#8b1e1e" }, secret: {} }),
  normalize(def) {
    const color = /^#[0-9a-fA-F]{6}$/.test(String(def.config.color ?? "")) ? def.config.color : "#8b1e1e";
    def.config = { hits: int(def.config.hits, { min: 1, max: 60, def: 8 }), useStrength: bool(def.config.useStrength, true), sealLabel: str(def.config.sealLabel, { max: 4 }), color };
    def.secret = {};
  },
  init: () => ({ state: { cracks: 0 }, hidden: {} }),
  view: def => ({ hits: def.config.hits, sealLabel: def.config.sealLabel, color: def.config.color }),
  act(def, s, action, ctx) {
    if (action.op !== "hit") throw new ValidationError("Ação desconhecida.");
    const bonus = def.config.useStrength ? Math.max(0, int(ctx?.stats?.str, { min: -5, max: 10, def: 0 })) : 0;
    s.state.cracks = Math.min(def.config.hits, s.state.cracks + 1 + bonus);
    if (s.state.cracks >= def.config.hits) return { ...s, outcome: "solved" };
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Limpar a poeira (raspadinha compartilhada)                          */
/* ------------------------------------------------------------------ */
export const dust = {
  id: "dust",
  family: "reveal",
  label: "Limpar a poeira",
  icon: "fa-solid fa-broom",
  description: "Arraste o mouse para tirar a poeira e revelar a imagem por baixo. Todos limpam juntos.",
  fields: [
    F("config.image", "file", "Imagem escondida sob a poeira"),
    F("config.threshold", "number", "Porcentagem que precisa ser limpa (30 a 100)", { min: 30, max: 100 }),
    F("config.grain", "select", "Tamanho do pincel", { options: [
      { value: "coarse", label: "Grande" }, { value: "normal", label: "Normal" }, { value: "fine", label: "Fino" }
    ] })
  ],
  defaults: () => ({ config: { image: "icons/svg/chest.svg", threshold: 70, grain: "normal" }, secret: {} }),
  normalize(def) {
    const grain = oneOf(def.config.grain, ["coarse", "normal", "fine"], "normal");
    const dims = { coarse: [12, 9], normal: [20, 15], fine: [28, 21] }[grain];
    def.config = { image: str(def.config.image, { max: 500 }).trim(), threshold: int(def.config.threshold, { min: 30, max: 100, def: 70 }), grain, cols: dims[0], rows: dims[1] };
    assert(def.config.image.length > 0, "Escolha a imagem que fica sob a poeira.");
    def.secret = {};
  },
  init: def => ({ state: { cleared: "0".repeat(def.config.cols * def.config.rows) }, hidden: {} }),
  view: def => ({ image: def.config.image, cols: def.config.cols, rows: def.config.rows, threshold: def.config.threshold }),
  act(def, s, action) {
    if (action.op !== "wipe") throw new ValidationError("Ação desconhecida.");
    const n = def.config.cols * def.config.rows;
    if (!Array.isArray(action.cells) || action.cells.length > 200) throw new ValidationError("Ação inválida.");
    const bits = s.state.cleared.split("");
    for (const c of action.cells) {
      const i = index(c, n, "casa");
      bits[i] = "1";
    }
    s.state.cleared = bits.join("");
    const done = bits.filter(b => b === "1").length / n * 100;
    if (done >= def.config.threshold) return { ...s, outcome: "solved" };
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Traçar o círculo mágico                                             */
/* ------------------------------------------------------------------ */
const PRESETS = {
  triangle: { points: 3, edges: "1-2, 2-3, 3-1" },
  square: { points: 4, edges: "1-2, 2-3, 3-4, 4-1, 1-3" },
  pentagram: { points: 5, edges: "1-3, 3-5, 5-2, 2-4, 4-1" },
  hexagram: { points: 6, edges: "1-3, 3-5, 5-1, 2-4, 4-6, 6-2" },
  heptagram: { points: 7, edges: "1-3, 3-5, 5-7, 7-2, 2-4, 4-6, 6-1" }
};

export function edgeKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }

export const trace = {
  id: "trace",
  family: "reveal",
  label: "Traçar o círculo mágico",
  icon: "fa-solid fa-star",
  description: "Ligue os pontos do círculo na forma da runa. Um traço errado desfaz o desenho.",
  fields: [
    F("config.preset", "select", "Forma", { options: [
      { value: "pentagram", label: "Pentagrama" }, { value: "hexagram", label: "Hexagrama" },
      { value: "heptagram", label: "Heptagrama" }, { value: "triangle", label: "Triângulo" },
      { value: "square", label: "Quadrado cruzado" }, { value: "custom", label: "Personalizada" }
    ] }),
    F("config.points", "number", "Pontos no círculo (forma personalizada)", { min: 3, max: 12 }),
    F("secret.edges", "text", "Ligações (forma personalizada)", { hint: "Pares de pontos numerados de 1 em diante. Ex.: 1-3, 3-5, 5-2" }),
    F("config.showGuide", "checkbox", "Mostrar o desenho-guia apagado (sem guia, a forma vira segredo)"),
    F("config.wrongFails", "checkbox", "Traço errado conta como falha")
  ],
  defaults: () => ({ config: { preset: "pentagram", points: 5, showGuide: true, wrongFails: false }, secret: { edges: "" } }),
  normalize(def) {
    const preset = oneOf(def.config.preset, ["custom", ...Object.keys(PRESETS)], "pentagram");
    let points = int(def.config.points, { min: 3, max: 12, def: 5 });
    let edgesText = str(def.secret.edges, { max: 300 });
    if (preset !== "custom") { points = PRESETS[preset].points; edgesText = PRESETS[preset].edges; }
    const edges = csv(edgesText, { max: 40 }).map(pair => {
      const m = pair.match(/^(\d+)\s*-\s*(\d+)$/);
      if (!m) throw new ValidationError(`Ligação "${pair}" inválida. Use o formato 1-3.`);
      const a = Number(m[1]) - 1, b = Number(m[2]) - 1;
      assert(a >= 0 && b >= 0 && a < points && b < points, `A ligação "${pair}" usa um ponto que não existe.`);
      assert(a !== b, `A ligação "${pair}" liga um ponto a ele mesmo.`);
      return edgeKey(a, b);
    });
    const unique = [...new Set(edges)];
    assert(unique.length >= 1, "Informe pelo menos uma ligação.");
    def.config = { preset, points, showGuide: bool(def.config.showGuide, true), wrongFails: bool(def.config.wrongFails) };
    def.secret = { edges: edgesText, keys: unique };
  },
  init: () => ({ state: { edges: [], last: null }, hidden: {} }),
  view: def => ({ points: def.config.points, guide: def.config.showGuide ? def.secret.keys : null, total: def.secret.keys.length }),
  act(def, s, action) {
    const st = s.state;
    if (action.op === "reset") { st.edges = []; st.last = null; return s; }
    if (action.op === "lift") { st.last = null; return s; }
    if (action.op !== "touch") throw new ValidationError("Ação desconhecida.");
    const p = index(action.p, def.config.points, "ponto");
    if (st.last === null || st.last === p) { st.last = p; return s; }
    const key = edgeKey(st.last, p);
    if (!def.secret.keys.includes(key)) {
      st.edges = []; st.last = null;
      return def.config.wrongFails ? { ...s, outcome: "failed" } : { ...s, notice: "O traço se desfaz: essa ligação não faz parte da runa." };
    }
    if (!st.edges.includes(key)) st.edges.push(key);
    st.last = p;
    if (def.secret.keys.every(k => st.edges.includes(k))) return { ...s, outcome: "solved" };
    return s;
  }
};

/* ------------------------------------------------------------------ */
/* Pares de runas (memória)                                            */
/* ------------------------------------------------------------------ */
export const runematch = {
  id: "runematch",
  family: "reveal",
  label: "Pares de runas",
  icon: "fa-solid fa-clone",
  description: "Vire duas pedras por vez e encontre todos os pares de runas.",
  fields: [
    F("config.pairs", "number", "Quantidade de pares (2 a 12)", { min: 2, max: 12 }),
    F("config.symbols", "list", "Símbolos (opcional, um por linha)"),
    F("config.mismatchFails", "checkbox", "Errar um par conta como falha")
  ],
  defaults: () => ({ config: { pairs: 6, symbols: [], mismatchFails: false }, secret: {} }),
  normalize(def) {
    const pairs = int(def.config.pairs, { min: 2, max: 12, def: 6 });
    let symbols = list(def.config.symbols, { max: 26, itemMax: 8 });
    if (symbols.length === 0) symbols = RUNES.slice();
    assert(new Set(symbols).size === symbols.length, "Os símbolos não podem se repetir.");
    assert(symbols.length >= pairs, `Informe pelo menos ${pairs} símbolos (um por par).`);
    def.config = { pairs, symbols, mismatchFails: bool(def.config.mismatchFails) };
    def.secret = {};
  },
  init(def, rng) {
    const chosen = shuffle(def.config.symbols, rng).slice(0, def.config.pairs);
    const layout = shuffle([...chosen, ...chosen], rng);
    return { state: { matched: layout.map(() => 0), up: [], faces: {} }, hidden: { layout } };
  },
  view: def => ({ cards: def.config.pairs * 2 }),
  act(def, s, action) {
    const st = s.state;
    const n = s.hidden.layout.length;
    if (action.op === "_hide") {
      for (const i of st.up) if (!st.matched[i]) delete st.faces[i];
      st.up = [];
      return s;
    }
    if (action.op !== "flip") throw new ValidationError("Ação desconhecida.");
    const i = index(action.i, n, "pedra");
    if (st.up.length >= 2) throw new ValidationError("Espere as pedras virarem de volta.");
    if (st.matched[i] || st.up.includes(i)) return s;
    st.up.push(i);
    st.faces[i] = s.hidden.layout[i];
    if (st.up.length < 2) return s;
    const [a, b] = st.up;
    if (s.hidden.layout[a] === s.hidden.layout[b]) {
      st.matched[a] = 1; st.matched[b] = 1; st.up = [];
      if (st.matched.every(Boolean)) return { ...s, outcome: "solved" };
      return s;
    }
    const res = { ...s, schedule: { ms: 1100, action: { op: "_hide" } } };
    if (def.config.mismatchFails) res.outcome = "failed";
    return res;
  }
};

/* ------------------------------------------------------------------ */
/* Gazuas (destreza + Ferramentas de Ladrão)                           */
/* ------------------------------------------------------------------ */
export function lockpickWindow(def, stats) {
  let w = def.config.baseWindow;
  if (def.config.useDex) w += 3 * int(stats?.dex, { min: -5, max: 10, def: 0 });
  if (def.config.useTools) w += 6 * Math.max(0, Math.min(2, Number(stats?.thief) || 0));
  w -= 4 * Math.max(0, Math.min(3, Number(stats?.drunk) || 0)); // embriaguez (Alcohol system)
  return Math.max(4, Math.min(60, w));
}

export const lockpick = {
  id: "lockpick",
  family: "reveal",
  label: "Gazuas (abrir a fechadura)",
  icon: "fa-solid fa-unlock-keyhole",
  description: "Prenda cada pino no momento certo. Destreza e Ferramentas de Ladrão alargam a janela de acerto.",
  fields: [
    F("config.pins", "number", "Pinos (1 a 8)", { min: 1, max: 8 }),
    F("config.speed", "number", "Velocidade (1 a 5)", { min: 1, max: 5 }),
    F("config.baseWindow", "number", "Janela de acerto base (% de 4 a 40)", { min: 4, max: 40 }),
    F("config.useDex", "checkbox", "Destreza alarga a janela (3% por ponto de modificador)"),
    F("config.useTools", "checkbox", "Proficiência em Ferramentas de Ladrão alarga a janela (6%, ou 12% com especialização)"),
    F("config.resetOnBreak", "checkbox", "Gazua quebrada solta todos os pinos")
  ],
  defaults: () => ({ config: { pins: 4, speed: 2, baseWindow: 14, useDex: true, useTools: true, resetOnBreak: true }, secret: {} }),
  normalize(def) {
    def.config = {
      pins: int(def.config.pins, { min: 1, max: 8, def: 4 }),
      speed: int(def.config.speed, { min: 1, max: 5, def: 2 }),
      baseWindow: int(def.config.baseWindow, { min: 4, max: 40, def: 14 }),
      useDex: bool(def.config.useDex, true),
      useTools: bool(def.config.useTools, true),
      resetOnBreak: bool(def.config.resetOnBreak, true)
    };
    def.secret = {};
  },
  init: () => ({ state: { set: 0, broken: 0 }, hidden: {} }),
  view: def => ({ pins: def.config.pins, speed: def.config.speed }),
  perUser: (def, stats) => ({ window: lockpickWindow(def, stats) }),
  act(def, s, action) {
    if (action.op !== "pin") throw new ValidationError("Ação desconhecida.");
    // O minigame de reflexo roda no cliente: o resultado de cada pino é aceito como enviado.
    if (action.ok === true) {
      s.state.set = Math.min(def.config.pins, s.state.set + 1);
      if (s.state.set >= def.config.pins) return { ...s, outcome: "solved" };
      return s;
    }
    s.state.broken += 1;
    if (def.config.resetOnBreak) s.state.set = 0;
    return { ...s, outcome: "failed" };
  }
};
