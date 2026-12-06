/**
 * Comunicação entre clientes.
 *  - Pedidos (req/res): jogador → GM responsável, com tempo limite e resposta.
 *  - Eventos (evt): GM → jogadores (estado novo, resultado, abrir janela…).
 *
 * O remetente é identificado pelo `senderId` que o SERVIDOR do Foundry entrega,
 * nunca por um campo da mensagem (que poderia ser forjado).
 */
import { SOCKET_NAME, log, compat } from "../constants.js";

const TIMEOUT_MS = 12000;
const PROTOCOL = 1;

class Rpc {
  constructor() {
    this.handlers = new Map();
    this.listeners = new Map();
    this.pending = new Map();
    this.ready = false;
  }

  init() {
    if (this.ready) return;
    game.socket.on(SOCKET_NAME, (msg, senderId) => {
      try { this._receive(msg, senderId); } catch (err) { log.error("Mensagem de socket inválida", err); }
    });
    this.ready = true;
  }

  /** Registra um tratador de pedidos (executado só no GM responsável). */
  handle(op, fn, { gmOnly = false } = {}) {
    this.handlers.set(op, { fn, gmOnly });
  }

  /** Registra um ouvinte de eventos vindos do GM. */
  on(name, fn) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name).add(fn);
  }

  /** Envia um pedido ao GM responsável e espera a resposta. */
  async request(op, data = {}) {
    const gm = compat.activeGM();
    if (!gm) throw new Error("Nenhum Mestre conectado. Os puzzles precisam de um GM online para validar as respostas.");
    if (gm.id === game.user.id) return this._runHandler(op, data, game.user);
    const id = foundry.utils.randomID(16);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("O Mestre não respondeu a tempo. Tente de novo."));
      }, TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer, to: gm.id });
      game.socket.emit(SOCKET_NAME, { p: PROTOCOL, t: "req", id, op, to: gm.id, data });
    });
  }

  /** GM → clientes. `to` = lista de ids de usuário, ou null para todos. */
  emit(name, data, { to = null } = {}) {
    if (!game.user.isGM) return;
    const payload = { p: PROTOCOL, t: "evt", name, to, data };
    game.socket.emit(SOCKET_NAME, payload);
    if (!to || to.includes(game.user.id)) this._dispatch(name, data, game.user);
  }

  async _runHandler(op, data, sender) {
    const h = this.handlers.get(op);
    if (!h) throw new Error(`Operação desconhecida: ${op}`);
    if (h.gmOnly && !sender.isGM) throw new Error("Somente o Mestre pode fazer isso.");
    return h.fn(data ?? {}, sender);
  }

  _receive(msg, senderId) {
    if (!msg || typeof msg !== "object" || msg.p !== PROTOCOL) return;
    const sender = senderId ? game.users.get(senderId) : null;
    if (!sender) return; // sem remetente confirmado pelo servidor: ignora
    switch (msg.t) {
      case "req": {
        if (msg.to !== game.user.id) return;
        if (!compat.isActiveGM()) {
          game.socket.emit(SOCKET_NAME, { p: PROTOCOL, t: "res", id: msg.id, to: sender.id, ok: false, error: "Este GM não é o responsável no momento. Tente de novo." });
          return;
        }
        this._runHandler(String(msg.op), msg.data, sender)
          .then(result => game.socket.emit(SOCKET_NAME, { p: PROTOCOL, t: "res", id: msg.id, to: sender.id, ok: true, data: result ?? null }))
          .catch(err => {
            if (err?.name !== "ValidationError") log.error(`Erro ao tratar ${msg.op}`, err);
            game.socket.emit(SOCKET_NAME, { p: PROTOCOL, t: "res", id: msg.id, to: sender.id, ok: false, error: String(err?.message ?? err) });
          });
        return;
      }
      case "res": {
        if (msg.to !== game.user.id) return;
        const pend = this.pending.get(msg.id);
        if (!pend) return;
        if (pend.to !== sender.id && !sender.isGM) return; // só aceita resposta de quem foi perguntado (ou de um GM)
        clearTimeout(pend.timer);
        this.pending.delete(msg.id);
        if (msg.ok) pend.resolve(msg.data);
        else pend.reject(new Error(msg.error || "Erro desconhecido."));
        return;
      }
      case "evt": {
        if (!sender.isGM) return; // eventos só valem se vierem de um GM
        if (Array.isArray(msg.to) && !msg.to.includes(game.user.id)) return;
        this._dispatch(String(msg.name), msg.data, sender);
        return;
      }
    }
  }

  _dispatch(name, data, sender) {
    for (const fn of this.listeners.get(name) ?? []) {
      try {
        const r = fn(data, sender);
        if (r instanceof Promise) r.catch(err => log.error(`Erro no evento ${name}`, err));
      } catch (err) {
        log.error(`Erro no evento ${name}`, err);
      }
    }
  }
}

export const rpc = new Rpc();
