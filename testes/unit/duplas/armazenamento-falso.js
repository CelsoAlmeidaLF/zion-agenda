/** Storage de teste (mesma interface do localStorage): getItem, setItem, removeItem, key, length. Pode falhar ao gravar. */
export class ArmazenamentoFalso {
  #m = new Map();
  falharAoGravar = false; falharAoLer = false;
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { if (this.falharAoLer) throw new Error('bloqueado'); return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) { if (this.falharAoGravar) throw new Error('cheio'); this.#m.set(k, String(v)); }
  removeItem(k) { this.#m.delete(k); }
}
