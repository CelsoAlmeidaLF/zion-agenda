// @ts-nocheck
import { Relogio } from '../../domain/compartilhado/relogio.js';
import { DataISO } from '../../domain/compartilhado/data-iso.js';
import { Hora } from '../../domain/compartilhado/hora.js';
/** Relógio real do navegador. Lê `new Date()` a cada chamada (os testes que adiantam o relógio por CDP continuam valendo). */
export class RelogioSistema extends Relogio {
    hoje() { return DataISO.deDate(new Date()); }
    agoraMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    agoraHHMM() { return Hora.formatar(this.agoraMin()); }
    agoraIso() { return new Date().toISOString(); }
    agoraMs() { return Date.now(); }
}
