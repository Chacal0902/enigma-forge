/**
 * Temas visuais da Forja de Enigmas. Cada tema é só um conjunto de variáveis CSS:
 * o arquivo de estilo usa essas variáveis em todos os lugares, então trocar o tema
 * troca a interface inteira (janelas, puzzles, fechaduras em fichas e links em journals).
 */

const FONT = {
  serif: '"Signika", "Palatino Linotype", "Book Antiqua", Georgia, serif',
  sans: '"Signika", "Segoe UI", Roboto, Arial, sans-serif',
  mono: '"Fira Code", "Cascadia Mono", Consolas, "Courier New", monospace',
  fantasy: '"Modesto Condensed", "Uncial Antiqua", "Papyrus", Georgia, serif',
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
};
export const FONTS = {
  theme: { label: "A do tema", css: null },
  serif: { label: "Serifada (clássica)", css: FONT.serif },
  sans: { label: "Sem serifa (limpa)", css: FONT.sans },
  fantasy: { label: "Fantasia", css: FONT.fantasy },
  mono: { label: "Monoespaçada (terminal)", css: FONT.mono },
  system: { label: "Do sistema operacional", css: FONT.system }
};

/** Base comum: o tema "Forja" original (pedra escura, latão e brilho arcano). */
const BASE = {
  bg: "#1c1a17", "bg-2": "#2b2720", panel: "#26231f", "panel-2": "#312d27", line: "#4a4238",
  text: "#ece3d0", muted: "#a89d88", brass: "#c9a25a", "brass-2": "#e7c47c",
  arcane: "#67d4e0", "arcane-glow": "rgba(103, 212, 224, 0.55)", ok: "#6fbf73", bad: "#d0605a",
  deep: "#0f0e0c", input: "#14120f", "btn-a": "#3a342c", "btn-b": "#2a2620",
  "primary-a": "#8a6a2f", "primary-b": "#5e4720", "primary-text": "#fff7e6",
  "tile-a": "#4a4034", "tile-b": "#2e2821", dim: "#6a6052", "dim-2": "#3a3329", grid: "#2a2620",
  wall: "#4b443a", beam: "#ff5a4f", mirror: "#dfe8ef",
  "piece-a": "#e8dcc0", "piece-b": "#c8b78f", "piece-text": "#2b2117", "piece-line": "#8c7650",
  "header-bg": "#0f0e0c", font: FONT.serif, "font-head": FONT.serif, "font-mono": FONT.mono, radius: "6px"
};

export const THEMES = {
  forja: { label: "Forja (pedra e latão)", kit: "mecanico", vars: {} },
  arcano: {
    label: "Arcano (violeta e cristal)", kit: "arcano",
    vars: {
      bg: "#17132a", "bg-2": "#2a2050", panel: "#211b3a", "panel-2": "#2c2450", line: "#4d3f86", text: "#ece6ff", muted: "#a59bc9",
      brass: "#a98bff", "brass-2": "#d2c2ff", arcane: "#5ef0ff", "arcane-glow": "rgba(94, 240, 255, .55)", deep: "#0c0918", input: "#110d22",
      "btn-a": "#352a62", "btn-b": "#231c42", "primary-a": "#7b4fe0", "primary-b": "#4b2c9c", "primary-text": "#f6f0ff",
      "tile-a": "#3e3370", "tile-b": "#271f4a", dim: "#5d5390", "dim-2": "#332a5c", grid: "#2a2248", wall: "#4a3f7a", beam: "#ff6bd6", mirror: "#e9e3ff",
      "piece-a": "#e4dcff", "piece-b": "#b9a8f0", "piece-text": "#21183f", "piece-line": "#7d68c8", "header-bg": "#0c0918"
    }
  },
  pergaminho: {
    label: "Pergaminho (claro)", kit: "suave",
    vars: {
      bg: "#efe3c6", "bg-2": "#f8efda", panel: "#e6d6b0", "panel-2": "#dcc89c", line: "#a88d5c", text: "#3a2a17", muted: "#7a6545",
      brass: "#8b5a1f", "brass-2": "#6b3f10", arcane: "#1f6f8b", "arcane-glow": "rgba(31, 111, 139, .35)", ok: "#3d7a3a", bad: "#a63a2f",
      deep: "#d6c398", input: "#fbf5e6", "btn-a": "#f3e7c9", "btn-b": "#dcc699", "primary-a": "#9c6a2a", "primary-b": "#6e4516", "primary-text": "#fffaf0",
      "tile-a": "#e9d8ae", "tile-b": "#cdb582", dim: "#a8926a", "dim-2": "#c9b48a", grid: "#c4ad80", wall: "#8f7650", beam: "#c0392b", mirror: "#4a5560",
      "piece-a": "#fffaf0", "piece-b": "#eadbb8", "piece-text": "#3a2a17", "piece-line": "#a88d5c", "header-bg": "#d9c59a",
      font: FONT.serif, "font-head": FONT.fantasy
    }
  },
  floresta: {
    label: "Floresta élfica (verde e ouro)", kit: "suave",
    vars: {
      bg: "#121a14", "bg-2": "#1f2e22", panel: "#18241b", "panel-2": "#213224", line: "#3d5a42", text: "#e6f0df", muted: "#9db59f",
      brass: "#c8b45a", "brass-2": "#e8d886", arcane: "#8ef07a", "arcane-glow": "rgba(142, 240, 122, .5)", deep: "#0a100b", input: "#0e1610",
      "btn-a": "#29402d", "btn-b": "#1a2a1d", "primary-a": "#4f7a2f", "primary-b": "#33521d", "primary-text": "#f6ffe9",
      "tile-a": "#35503a", "tile-b": "#213325", dim: "#57735b", "dim-2": "#2e4532", grid: "#223426", wall: "#3e5843", beam: "#ffd35a", mirror: "#eef7e8",
      "piece-a": "#edf2d8", "piece-b": "#c9d6a3", "piece-text": "#1e2a14", "piece-line": "#7f9658", "header-bg": "#0a100b"
    }
  },
  infernal: {
    label: "Infernal (brasa e obsidiana)", kit: "mecanico",
    vars: {
      bg: "#160c0b", "bg-2": "#2e1310", panel: "#211110", "panel-2": "#2e1714", line: "#5e2a22", text: "#f6e4dc", muted: "#c09488",
      brass: "#e0632f", "brass-2": "#ff9a5c", arcane: "#ffcf4a", "arcane-glow": "rgba(255, 207, 74, .55)", ok: "#9bd16a", bad: "#ff4b3e",
      deep: "#0b0505", input: "#120807", "btn-a": "#3d1a15", "btn-b": "#260f0c", "primary-a": "#b23a1a", "primary-b": "#7a210d", "primary-text": "#fff1e8",
      "tile-a": "#4a1f18", "tile-b": "#2c120e", dim: "#6e3a30", "dim-2": "#3e1d18", grid: "#2a1310", wall: "#4e2620", beam: "#ffe066", mirror: "#ffe7dc",
      "piece-a": "#f7d9c8", "piece-b": "#d9a283", "piece-text": "#2a0f08", "piece-line": "#9a5236", "header-bg": "#0b0505"
    }
  },
  glacial: {
    label: "Glacial (gelo e prata)", kit: "arcano",
    vars: {
      bg: "#0f1820", "bg-2": "#1c2d3c", panel: "#152331", "panel-2": "#1d3042", line: "#3d5e7a", text: "#e8f4ff", muted: "#9cb6cc",
      brass: "#a9c7e0", "brass-2": "#dcefff", arcane: "#7ae1ff", "arcane-glow": "rgba(122, 225, 255, .55)", deep: "#08111a", input: "#0b1620",
      "btn-a": "#26405a", "btn-b": "#182b3d", "primary-a": "#3d78a8", "primary-b": "#24527a", "primary-text": "#f2faff",
      "tile-a": "#2f4b66", "tile-b": "#1c3043", dim: "#55748f", "dim-2": "#2b4359", grid: "#1d3043", wall: "#3a5670", beam: "#9cf6ff", mirror: "#ffffff",
      "piece-a": "#eef7ff", "piece-b": "#c4dcef", "piece-text": "#13293d", "piece-line": "#7ea3c2", "header-bg": "#08111a"
    }
  },
  abissal: {
    label: "Abissal (fundo do mar)", kit: "arcano",
    vars: {
      bg: "#06171a", "bg-2": "#0c2f33", panel: "#0b2226", "panel-2": "#113035", line: "#1f5a5c", text: "#dff7f0", muted: "#8fbdb4",
      brass: "#5fc4a8", "brass-2": "#9ff0d4", arcane: "#b07cff", "arcane-glow": "rgba(176, 124, 255, .5)", ok: "#6fe0a0", bad: "#ff6a6a",
      deep: "#030d0f", input: "#051315", "btn-a": "#123b3e", "btn-b": "#0b2628", "primary-a": "#1f7d72", "primary-b": "#12554d", "primary-text": "#ecfffa",
      "tile-a": "#174a4b", "tile-b": "#0e3032", dim: "#2f6d6a", "dim-2": "#143c3d", grid: "#0f2d30", wall: "#1d4a4b", beam: "#7dffcf", mirror: "#e6fff8",
      "piece-a": "#d8f5ec", "piece-b": "#a3d9c8", "piece-text": "#082522", "piece-line": "#4b9a87", "header-bg": "#030d0f"
    }
  },
  steampunk: {
    label: "Steampunk (cobre e vapor)", kit: "mecanico",
    vars: {
      bg: "#1d1712", "bg-2": "#33271c", panel: "#2a2018", "panel-2": "#362a1f", line: "#6b4c32", text: "#f2e2cc", muted: "#b39a7c",
      brass: "#c77a3a", "brass-2": "#f0a868", arcane: "#7fd6c2", "arcane-glow": "rgba(127, 214, 194, .5)", deep: "#120d09", input: "#17110c",
      "btn-a": "#4a3524", "btn-b": "#2f2217", "primary-a": "#a5582a", "primary-b": "#6e3816", "primary-text": "#fff2e4",
      "tile-a": "#5a4029", "tile-b": "#38281a", dim: "#7a5a3c", "dim-2": "#46331f", grid: "#2f2318", wall: "#5a4330", beam: "#ffb14a", mirror: "#f2e8da",
      "piece-a": "#efdcbf", "piece-b": "#cfac7f", "piece-text": "#2b1b0e", "piece-line": "#956a3e", "header-bg": "#120d09"
    }
  },
  neon: {
    label: "Neon (cyberpunk)", kit: "digital",
    vars: {
      bg: "#0b0a16", "bg-2": "#1a1036", panel: "#130f26", "panel-2": "#1c1638", line: "#3b2d73", text: "#f1edff", muted: "#9d93c7",
      brass: "#ff3fb4", "brass-2": "#ff8ad6", arcane: "#22f3ff", "arcane-glow": "rgba(34, 243, 255, .6)", ok: "#39ff88", bad: "#ff3355",
      deep: "#05040c", input: "#08061a", "btn-a": "#241a4a", "btn-b": "#150f30", "primary-a": "#c2188a", "primary-b": "#7a0f58", "primary-text": "#fff0fb",
      "tile-a": "#2a1f5a", "tile-b": "#181239", dim: "#4c3f86", "dim-2": "#241c4c", grid: "#1b1540", wall: "#3a2d70", beam: "#fff04a", mirror: "#e9fbff",
      "piece-a": "#1d1640", "piece-b": "#120d2c", "piece-text": "#22f3ff", "piece-line": "#ff3fb4", "header-bg": "#05040c",
      font: FONT.sans, "font-head": FONT.sans, radius: "3px"
    }
  },
  terminal: {
    label: "Terminal (fósforo verde)", kit: "digital",
    vars: {
      bg: "#020a04", "bg-2": "#06180b", panel: "#041008", "panel-2": "#07180c", line: "#1d5a2c", text: "#b6ffbf", muted: "#5fae6c",
      brass: "#3cff6b", "brass-2": "#9dffb2", arcane: "#d6ff4a", "arcane-glow": "rgba(214, 255, 74, .45)", ok: "#3cff6b", bad: "#ff5a3c",
      deep: "#000502", input: "#010803", "btn-a": "#0a2612", "btn-b": "#05160a", "primary-a": "#14702d", "primary-b": "#0a4419", "primary-text": "#e6ffe9",
      "tile-a": "#0c3317", "tile-b": "#06200d", dim: "#1f6b33", "dim-2": "#0c2c14", grid: "#072010", wall: "#155226", beam: "#d6ff4a", mirror: "#d8ffe0",
      "piece-a": "#041d0a", "piece-b": "#021305", "piece-text": "#9dffb2", "piece-line": "#3cff6b", "header-bg": "#000502",
      font: FONT.mono, "font-head": FONT.mono, radius: "0px"
    }
  },
  sombrio: {
    label: "Sombrio (neutro, alto contraste)", kit: "suave",
    vars: {
      bg: "#121212", "bg-2": "#1e1e1e", panel: "#1a1a1a", "panel-2": "#242424", line: "#4a4a4a", text: "#f5f5f5", muted: "#b0b0b0",
      brass: "#e0e0e0", "brass-2": "#ffffff", arcane: "#ffd400", "arcane-glow": "rgba(255, 212, 0, .5)", ok: "#4cd964", bad: "#ff453a",
      deep: "#080808", input: "#0d0d0d", "btn-a": "#333333", "btn-b": "#222222", "primary-a": "#5a5a5a", "primary-b": "#3a3a3a", "primary-text": "#ffffff",
      "tile-a": "#3a3a3a", "tile-b": "#262626", dim: "#666666", "dim-2": "#333333", grid: "#262626", wall: "#4a4a4a", beam: "#ffd400", mirror: "#ffffff",
      "piece-a": "#f0f0f0", "piece-b": "#cfcfcf", "piece-text": "#111111", "piece-line": "#888888", "header-bg": "#080808",
      font: FONT.sans, "font-head": FONT.sans
    }
  }
};

export function themeVars(id) {
  return { ...BASE, ...(THEMES[id]?.vars ?? {}) };
}

function block(selector, vars) {
  return `${selector} {\n${Object.entries(vars).map(([k, v]) => `  --ef-${k}: ${v};`).join("\n")}\n}`;
}

/** CSS de todos os temas. O padrão vai no :root para tudo funcionar antes do init. */
export function themesCSS() {
  const out = [block(":root", themeVars("forja"))];
  for (const id of Object.keys(THEMES)) out.push(block(`.ef-theme-${id}`, themeVars(id)));
  return out.join("\n");
}
