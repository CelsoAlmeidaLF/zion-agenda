import { RepositorioEstadoPort } from '../../../src/application/ports/repositorio-estado.port.js';

/** Repositório de teste: guarda o texto bruto em memória, com a mesma regra de revisão do adaptador real. */
export class RepositorioEmMemoria extends RepositorioEstadoPort {
  atual = null; antigo = null; copia = null; meta = {}; resgates = [];
  falharAoGravar = false; falharAoLer = false; falharCopia = false;
  gravacoes = 0;
  lerBruto() {
    if (this.falharAoLer) throw new Error('storage bloqueado');
    if (this.atual !== null) return { raw: this.atual, chave: 'atual' };
    return { raw: this.antigo, chave: 'antiga' };
  }
  revisaoDe(raw) { try { const r = JSON.parse(raw)?.rev; return Number.isInteger(r) && r >= 0 ? r : 0; } catch { return 0; } }
  gravar(dados, revCarregada) {
    if (this.falharAoGravar) throw new Error('quota');
    if (this.atual !== null && this.revisaoDe(this.atual) !== revCarregada) return { status: 'conflito-aba' };
    this.gravacoes++;
    this.atual = JSON.stringify({ ...dados, rev: revCarregada + 1 });
    return { status: 'ok', rev: revCarregada + 1 };
  }
  removerChaveAntiga() { this.antigo = null; return true; }
  guardarResgate(raw) { this.resgates.push(raw); return 'resgate-' + this.resgates.length; }
  guardarCopiaAutomatica(motivo, conteudo) { if (this.falharCopia) return false; this.copia = { em: '2026-12-03T10:00:00.000Z', motivo, dados: conteudo }; return true; }
  temCopiaAutomatica() { return this.copia !== null; }
  lerCopiaAutomatica() { return this.copia; }
  lerMeta() { return this.meta; }
  gravarMeta(p) { this.meta = { ...this.meta, ...p }; }
  gravarBruto(raw) { this.atual = raw; }
  lerBrutoAtual() { return this.atual; }
  apagarTudoDoApp() { this.atual = this.antigo = this.copia = null; this.meta = {}; this.resgates = []; }
  /** simula OUTRA aba gravando: muda o texto e a revisão por fora */
  outraAbaGrava(dados) { const rev = this.atual === null ? 1 : this.revisaoDe(this.atual) + 1; this.atual = JSON.stringify({ ...dados, rev }); }
}
