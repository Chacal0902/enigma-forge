/**
 * Efeitos sonoros da Forja de Enigmas.
 * Os sons são sintetizados na hora com a Web Audio API (nenhum arquivo de áudio de
 * terceiros). Cada "kit" muda o timbre; o Mestre pode trocar qualquer evento por um
 * arquivo próprio nas configurações de interface.
 */
import { compat, log } from "../constants.js";

export const SFX_EVENTS = {
  click: "Clique em botão",
  press: "Tecla / botão do puzzle",
  type: "Digitação",
  toggle: "Alavanca / interruptor",
  rotate: "Girar disco / anel / peça",
  slide: "Deslizar bloco",
  swap: "Trocar peças",
  select: "Selecionar / marcar",
  flip: "Virar carta",
  crack: "Golpe / rachadura no selo",
  scratch: "Limpar poeira",
  pick: "Gazua / pino / captura",
  glitch: "Falha digital (tecnologia)",
  hint: "Pista revelada",
  error: "Resposta errada",
  success: "Enigma resolvido",
  lockout: "Enigma bloqueado",
  locked: "Tentar abrir algo trancado",
  open: "Abrir janela do enigma",
  close: "Fechar janela do enigma",
  tick: "Contagem regressiva (últimos segundos)"
};

export const SFX_KITS = {
  mecanico: { label: "Mecânico (engrenagens e latão)", wave: "triangle", pitch: 1, noise: 1, echo: 0, gain: 1 },
  arcano: { label: "Arcano (sinos e cristais)", wave: "sine", pitch: 1.6, noise: 0.25, echo: 0.28, gain: 0.9 },
  digital: { label: "Digital (bipes eletrônicos)", wave: "square", pitch: 2, noise: 0, echo: 0, gain: 0.55 },
  suave: { label: "Suave (madeira e papel)", wave: "sine", pitch: 0.8, noise: 0.6, echo: 0.12, gain: 0.75 }
};

/** Qual som cada ação de puzzle faz. */
const OP_SOUND = {
  press: "press", back: "click", clear: "click", submit: "click", reset: "click",
  toggle: "toggle", rotate: "rotate", move: "slide", swap: "swap", set: "select",
  touch: "select", pin: "pick", lift: "pick", hit: "crack", wipe: "scratch", flip: "flip",
  guess: "press", scrub: "glitch", tune: "rotate", capture: "pick",
  type: "press", turn: "rotate", step: "slide", peg: "select", shift: "slide", add: "select", pour: "slide", undo: "click", code: "press", peek: "flip"
};
export function soundForOp(op) { return OP_SOUND[op] ?? "click"; }

/* ------------------------------ síntese ------------------------------ */

let ctx = null;
let master = null;
let echoIn = null;

function audio() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  // eco simples (usado pelos kits arcano e suave)
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.13;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  delay.connect(fb).connect(delay);
  delay.connect(master);
  echoIn = delay;
  return ctx;
}

function makePlayer(kit, volume) {
  const ac = audio();
  if (!ac) return null;
  if (ac.state === "suspended") ac.resume().catch(() => {});
  master.gain.value = 1;
  const t0 = ac.currentTime + 0.005;
  const out = ac.createGain();
  out.gain.value = Math.max(0, Math.min(1, volume)) * kit.gain;
  out.connect(master);
  if (kit.echo > 0) {
    const send = ac.createGain();
    send.gain.value = kit.echo;
    out.connect(send).connect(echoIn);
  }
  const env = (g, at, dur, peak, attack = 0.004) => {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, dur));
  };
  return {
    kit,
    /** tom: frequência (Hz), duração (s), opções */
    tone(freq, dur, { wave = kit.wave, gain = 0.35, to = null, delay = 0, attack = 0.004 } = {}) {
      const at = t0 + delay;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = wave;
      const f = freq * kit.pitch;
      o.frequency.setValueAtTime(f, at);
      if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to * kit.pitch), at + dur);
      env(g, at, dur, gain, attack);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + dur + 0.05);
    },
    /** ruído filtrado: duração (s), opções */
    noise(dur, { freq = 2000, q = 1, type = "bandpass", gain = 0.3, delay = 0, force = false } = {}) {
      const amount = force ? 1 : kit.noise;
      if (amount <= 0) return;
      const at = t0 + delay;
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ac.createGain();
      env(g, at, dur, gain * amount, 0.002);
      src.connect(filter).connect(g).connect(out);
      src.start(at);
      src.stop(at + dur + 0.02);
    }
  };
}

/** Receitas: as mesmas para todos os kits, o kit muda timbre, altura e textura. */
const RECIPES = {
  click: p => { p.noise(0.025, { freq: 2600, q: 2, gain: 0.25 }); p.tone(520, 0.04, { gain: 0.12 }); },
  press: p => { p.noise(0.03, { freq: 1800, q: 3, gain: 0.3 }); p.tone(330, 0.07, { gain: 0.22 }); },
  type: p => { p.noise(0.015, { freq: 4200, q: 1.5, gain: 0.12 }); p.tone(900, 0.02, { gain: 0.05 }); },
  toggle: p => { p.tone(95, 0.12, { wave: "sine", gain: 0.4, to: 70 }); p.noise(0.05, { freq: 900, q: 2, gain: 0.35 }); p.tone(240, 0.05, { gain: 0.15, delay: 0.03 }); },
  rotate: p => { for (let i = 0; i < 3; i++) { p.noise(0.018, { freq: 3000 - i * 400, q: 4, gain: 0.25, delay: i * 0.035 }); p.tone(700 - i * 60, 0.025, { gain: 0.08, delay: i * 0.035 }); } },
  slide: p => { p.noise(0.14, { freq: 700, q: 0.8, type: "lowpass", gain: 0.35, force: p.kit.noise === 0 }); p.tone(180, 0.12, { gain: 0.1, to: 140 }); },
  swap: p => { p.tone(400, 0.05, { gain: 0.18 }); p.tone(600, 0.06, { gain: 0.18, delay: 0.06 }); p.noise(0.03, { freq: 2200, gain: 0.2 }); },
  select: p => { p.tone(660, 0.06, { gain: 0.2 }); p.tone(990, 0.05, { gain: 0.08, delay: 0.02 }); },
  flip: p => { p.noise(0.06, { freq: 3500, q: 0.7, type: "highpass", gain: 0.25 }); p.tone(500, 0.06, { gain: 0.12, to: 800 }); },
  crack: p => { p.noise(0.12, { freq: 900, q: 0.9, gain: 0.55, force: true }); p.tone(70, 0.18, { wave: "sine", gain: 0.5, to: 45 }); },
  scratch: p => { p.noise(0.08, { freq: 5000, q: 0.6, type: "highpass", gain: 0.12, force: true }); },
  glitch: p => { for (let i = 0; i < 4; i++) p.tone(200 + Math.random() * 1400, 0.03, { wave: "square", gain: 0.08, delay: i * 0.03 }); p.noise(0.1, { freq: 3000, q: 0.5, gain: 0.15, force: true }); },
  pick: p => { p.tone(2400, 0.05, { wave: "sine", gain: 0.12 }); p.noise(0.02, { freq: 6000, gain: 0.15 }); },
  hint: p => { [880, 1320, 1760].forEach((f, i) => p.tone(f, 0.25, { wave: "sine", gain: 0.14, delay: i * 0.07 })); },
  error: p => { p.tone(150, 0.28, { wave: "sawtooth", gain: 0.18, to: 95 }); p.tone(110, 0.3, { wave: "square", gain: 0.08, delay: 0.05, to: 80 }); },
  success: p => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => p.tone(f, 0.45, { gain: 0.2, delay: i * 0.09 }));
    p.tone(1568, 0.8, { wave: "sine", gain: 0.08, delay: 0.36 });
    p.noise(0.08, { freq: 1200, gain: 0.25 });
  },
  lockout: p => { [392, 311.13, 233.08].forEach((f, i) => p.tone(f, 0.4, { gain: 0.22, delay: i * 0.16, to: f * 0.94 })); p.tone(60, 0.6, { wave: "sine", gain: 0.35, delay: 0.32 }); },
  locked: p => { for (let i = 0; i < 3; i++) p.noise(0.04, { freq: 1500, q: 3, gain: 0.35, delay: i * 0.07, force: true }); p.tone(140, 0.08, { gain: 0.15 }); },
  open: p => { p.noise(0.05, { freq: 1600, q: 2, gain: 0.25 }); p.tone(260, 0.12, { gain: 0.16, to: 390 }); },
  close: p => { p.tone(300, 0.1, { gain: 0.14, to: 180 }); p.noise(0.04, { freq: 1000, gain: 0.2, delay: 0.05 }); },
  tick: p => { p.tone(1500, 0.03, { wave: "square", gain: 0.06 }); p.noise(0.01, { freq: 5000, gain: 0.1 }); }
};

/* ------------------------------ controle ------------------------------ */

let settingsFn = () => ({ sfx: true, sfxVolume: 60, sfxKit: "theme", theme: "forja", soundFiles: {} });
export function configureSfx(getter) { settingsFn = getter; }

const lastAt = new Map();
const THROTTLE = { scratch: 110, type: 25, tick: 400 };

function globalInterfaceVolume() {
  try {
    const v = game.settings.get("core", "globalInterfaceVolume");
    return Number.isFinite(v) ? v : 1;
  } catch { return 1; }
}

/**
 * Toca um evento sonoro.
 * @param {string} event  chave de SFX_EVENTS
 * @param {object} opts   { kit, theme, volume, force }
 */
export function playSfx(event, opts = {}) {
  try {
    const cfg = settingsFn();
    if (!opts.force && !cfg.sfx) return;
    if (!RECIPES[event]) return;
    const now = performance.now();
    const gap = THROTTLE[event] ?? 30;
    if (!opts.force && now - (lastAt.get(event) ?? -1e9) < gap) return;
    lastAt.set(event, now);
    const volume = (opts.volume ?? (cfg.sfxVolume ?? 60) / 100) * globalInterfaceVolume();
    if (volume <= 0) return;

    const file = cfg.soundFiles?.[event];
    if (file) {
      compat.AudioHelper?.play?.({ src: file, volume, autoplay: true, loop: false }, false);
      return;
    }
    let kitId = opts.kit && opts.kit !== "theme" ? opts.kit : cfg.sfxKit;
    if (!kitId || kitId === "theme") kitId = opts.themeKit ?? "mecanico";
    const kit = SFX_KITS[kitId] ?? SFX_KITS.mecanico;
    const p = makePlayer(kit, volume);
    if (p) RECIPES[event](p);
  } catch (err) {
    log.debug("Som falhou", err);
  }
}
