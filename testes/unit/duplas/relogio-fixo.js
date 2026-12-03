import { Relogio } from '../../../src/domain/compartilhado/relogio.js';

/** Relógio de teste: data e hora fixas, que o teste pode adiantar. */
export class RelogioFixo extends Relogio {
  #data; #min;
  /** @param {string} data "AAAA-MM-DD" @param {string} hhmm "HH:MM" */
  constructor(data = '2026-12-03', hhmm = '10:00') { super(); this.#data = data; this.#min = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)); }
  definir(data, hhmm) { this.#data = data; if (hhmm) this.#min = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)); }
  hoje() { return this.#data; }
  agoraMin() { return this.#min; }
  agoraHHMM() { return `${String(Math.floor(this.#min / 60)).padStart(2, '0')}:${String(this.#min % 60).padStart(2, '0')}`; }
  agoraIso() { return `${this.#data}T${this.agoraHHMM()}:00.000Z`; }
  agoraMs() { return Date.parse(this.agoraIso()); }
}
