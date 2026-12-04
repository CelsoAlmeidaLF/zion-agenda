import { PERIODOS_COMISSAO, LEMBRETE_OPCOES } from '../catalogos.js';
import { HorarioFuncionamento } from '../agenda/horario-funcionamento.js';

/** Configurações do estabelecimento: horário (RN-11), periodicidade das comissões (RN-36), lembrete de backup e identificação. Muta o estado; não grava. */
export class ConfiguracaoService {
  #estado;
  /** @param {{estado: {db: object}}} deps */
  constructor({ estado }) { this.#estado = estado; }
  get #cfg() { return this.#estado.db.config; }

  /** valida (HorarioFuncionamento.validarEdicao) e grava o horário de funcionamento; devolve o horário gravado */
  salvarHorario(h) { this.#cfg.horario = HorarioFuncionamento.validarEdicao(h); return this.#cfg.horario; }

  salvarPeriodoComissao(tipo) {
    if (!Object.hasOwn(PERIODOS_COMISSAO, tipo)) throw new Error('Escolha semanal, quinzenal ou mensal.');
    this.#cfg.comissaoPeriodo = tipo;
  }

  salvarLembreteBackup(dias) {
    if (!LEMBRETE_OPCOES.includes(dias)) throw new Error('Escolha 7, 15 ou 30 dias, ou desligue o lembrete.');
    this.#cfg.lembreteBackupDias = dias;
  }

  /** nome do estabelecimento (mínimo 2, corta em 60) e do usuário; preserva horário e periodicidade */
  salvarIdentificacao({ estabelecimento, usuario }) {
    if (estabelecimento.length < 2) throw new Error('Informe o nome do estabelecimento.');
    Object.assign(this.#cfg, { estabelecimento: estabelecimento.slice(0, 60), usuario: usuario.slice(0, 60) });
  }
}
