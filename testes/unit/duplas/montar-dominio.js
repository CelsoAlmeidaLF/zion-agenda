import { EstadoDaAplicacao } from '../../../src/application/estado/estado-da-aplicacao.js';
import { ConsultaEstado } from '../../../src/domain/estado/consulta-estado.js';
import { HorarioFuncionamento } from '../../../src/domain/agenda/horario-funcionamento.js';
import { PoliticaDeConflito } from '../../../src/domain/agenda/politica-de-conflito.js';
import { AgendaService } from '../../../src/domain/agenda/agenda.service.js';
import { RelogioFixo } from './relogio-fixo.js';
import { IdsSequenciais } from './ids-sequenciais.js';
import { baseV5 } from './base-exemplo.js';

/** Monta estado + serviços de agenda sobre a base de exemplo. `ajusta(db)` altera a base antes. */
export function montarAgenda(ajusta, hoje = '2026-12-03') {
  const estado = new EstadoDaAplicacao(); estado.db = baseV5(); ajusta?.(estado.db);
  const consulta = new ConsultaEstado(estado), horario = new HorarioFuncionamento(estado);
  const conflitos = new PoliticaDeConflito({ estado, horario, consulta });
  const agenda = new AgendaService({ estado, ids: new IdsSequenciais(), horario, conflitos, consulta, relogio: new RelogioFixo(hoje, '10:00') });
  return { estado, consulta, horario, conflitos, agenda };
}
