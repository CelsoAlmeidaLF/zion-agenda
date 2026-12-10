import { EstadoDaAplicacao } from '../../../src/application/estado/estado-da-aplicacao.js';
import { ConsultaEstado } from '../../../src/domain/estado/consulta-estado.js';
import { CalculoDeComissao } from '../../../src/domain/comissoes/calculo-de-comissao.js';
import { ComissoesService } from '../../../src/domain/comissoes/comissoes.service.js';
import { ClientesService } from '../../../src/domain/clientes/clientes.service.js';
import { FechamentoService } from '../../../src/domain/comanda/fechamento.service.js';
import { EstornoService } from '../../../src/domain/comanda/estorno.service.js';
import { CaixaService } from '../../../src/domain/caixa/caixa.service.js';
import { RelogioFixo } from './relogio-fixo.js';
import { IdsSequenciais } from './ids-sequenciais.js';
import { baseV5 } from './base-exemplo.js';

/** Base de exemplo SEM o fechamento pronto (p1 Ana 40%, s1 Corte R$ 100, c1 Renata) + os serviços financeiros. */
export function montarFinanceiro(ajusta, { hoje = '2026-12-03', hora = '11:00' } = {}) {
  const estado = new EstadoDaAplicacao(), db = baseV5();
  Object.assign(db, { agendamentos: [], fechamentos: [], movimentos: [], comissoes: [], contaCliente: [], seq: 0 });
  estado.db = db; ajusta?.(db);
  const dep = { estado, ids: new IdsSequenciais(), relogio: new RelogioFixo(hoje, hora), consulta: new ConsultaEstado(estado) };
  const calculo = new CalculoDeComissao(), comissoes = new ComissoesService(dep), clientes = new ClientesService(dep);
  return { estado, dep, calculo, comissoes, clientes, fechamentos: new FechamentoService({ ...dep, comissoes, calculo, clientes }), estornos: new EstornoService(dep), caixa: new CaixaService(dep),
    /** agenda um item aberto direto no estado */
    item(id, extra = {}) { const a = { id, data: '2026-12-03', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 600, duracao: 60, preco: 100, status: 'marcado', obs: '', fechamentoId: null, comissaoPct: null, ...extra }; estado.db.agendamentos.push(a); return a; } };
}
export const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
