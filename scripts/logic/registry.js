import * as lockTypes from "./types-lock.js";
import * as engineTypes from "./types-engine.js";
import * as revealTypes from "./types-reveal.js";
import * as techTypes from "./types-tech.js";
import * as extraTypes from "./types-extra.js";

const ALL = [
  lockTypes.keypad, lockTypes.password, lockTypes.choice, lockTypes.cipher, lockTypes.dials,
  lockTypes.switches, lockTypes.sequence, extraTypes.colorcode,
  engineTypes.sliding, engineTypes.arrange, engineTypes.lasers, engineTypes.scales,
  engineTypes.pipes, engineTypes.latin, extraTypes.maze, extraTypes.hanoi, extraTypes.alchemy,
  revealTypes.seal, revealTypes.dust, revealTypes.trace, revealTypes.runematch, revealTypes.lockpick,
  techTypes.terminal, techTypes.codematrix, techTypes.signal, techTypes.nodes, techTypes.packets
];

export const TYPES = new Map(ALL.map(t => [t.id, t]));

export const FAMILIES = {
  lock: "Fechaduras",
  engine: "Motor de puzzles",
  reveal: "Revelações",
  tech: "Tecnologia"
};

export function getType(id) {
  return TYPES.get(id) ?? null;
}

/** Confere se cada tipo cumpre o contrato mínimo (usado nos testes e no carregamento). */
export function checkTypeContract(type) {
  const problems = [];
  for (const fn of ["normalize", "init", "view", "act", "defaults"]) {
    if (typeof type[fn] !== "function") problems.push(`${type.id}: falta ${fn}()`);
  }
  if (!Array.isArray(type.fields)) problems.push(`${type.id}: falta fields[]`);
  if (!FAMILIES[type.family]) problems.push(`${type.id}: família inválida`);
  return problems;
}
