import { EstadoDaAplicacao } from '../../../src/application/estado/estado-da-aplicacao.js';
import { UnidadeDeTrabalho } from '../../../src/application/estado/unidade-de-trabalho.js';
import { SessaoDeBloqueio } from '../../../src/application/estado/sessao-de-bloqueio.js';
import { EventBus } from '../../../src/application/eventos/event-bus.js';
import { EVENTOS } from '../../../src/application/eventos/nomes-eventos.js';
import { ArquivosPort } from '../../../src/application/ports/arquivos.port.js';
import { ValidadorDeEstado } from '../../../src/domain/estado/validador-estado.js';
import { ConsultaEstado } from '../../../src/domain/estado/consulta-estado.js';
import { HorarioFuncionamento } from '../../../src/domain/agenda/horario-funcionamento.js';
import { PoliticaDeConflito } from '../../../src/domain/agenda/politica-de-conflito.js';
import { AgendaService } from '../../../src/domain/agenda/agenda.service.js';
import { CalculoDeComissao } from '../../../src/domain/comissoes/calculo-de-comissao.js';
import { ComissoesService } from '../../../src/domain/comissoes/comissoes.service.js';
import { ClientesService } from '../../../src/domain/clientes/clientes.service.js';
import { FechamentoService } from '../../../src/domain/comanda/fechamento.service.js';
import { EstornoService } from '../../../src/domain/comanda/estorno.service.js';
import { CaixaService } from '../../../src/domain/caixa/caixa.service.js';
import { EquipeService } from '../../../src/domain/equipe/equipe.service.js';
import { ServicosService } from '../../../src/domain/servicos/servicos.service.js';
import { ConfiguracaoService } from '../../../src/domain/configuracao/configuracao.service.js';
import { ImportacaoPlanilhaService } from '../../../src/domain/importacao/importacao-planilha.service.js';
import { RepositorioEmMemoria } from './repositorio-em-memoria.js';
import { RelogioFixo } from './relogio-fixo.js';
import { IdsSequenciais } from './ids-sequenciais.js';
import { baseV5 } from './base-exemplo.js';

/** Arquivos de teste: guarda o que seria baixado. */
export class ArquivosEmMemoria extends ArquivosPort {
  baixados = [];
  baixar(conteudo, nome, mime) { this.baixados.push({ conteudo, nome, mime }); }
}

/** Monta a aplicação inteira em memória (estado, unidade de trabalho, serviços de domínio, barramento) sobre a base de exemplo. */
export function montarCasos({ hoje = '2026-12-03', hora = '10:00', db = baseV5() } = {}) {
  const estado = new EstadoDaAplicacao(); estado.db = db;
  const relogio = new RelogioFixo(hoje, hora), ids = new IdsSequenciais('x'), repositorio = new RepositorioEmMemoria(), bus = new EventBus();
  const eventos = []; for (const nome of Object.values(EVENTOS)) bus.on(nome, (e) => eventos.push(e));
  const validador = new ValidadorDeEstado(), uow = new UnidadeDeTrabalho({ estado, repositorio, bus, relogio, validador });
  const consulta = new ConsultaEstado(estado), horario = new HorarioFuncionamento(estado), conflitos = new PoliticaDeConflito({ estado, horario, consulta });
  const dep = { estado, ids, relogio, consulta };
  const agenda = new AgendaService({ ...dep, horario, conflitos });
  const calculo = new CalculoDeComissao(), comissoes = new ComissoesService(dep), clientes = new ClientesService(dep);
  const fechamentos = new FechamentoService({ ...dep, comissoes, calculo, clientes }), estornos = new EstornoService(dep), caixa = new CaixaService(dep);
  const equipe = new EquipeService({ ...dep, horario }), servicos = new ServicosService(dep), configuracao = new ConfiguracaoService(dep);
  const importacao = new ImportacaoPlanilhaService(dep);
  const sessao = new SessaoDeBloqueio({ agoraMs: () => relogio.agoraMs() }), arquivos = new ArquivosEmMemoria();
  const base = { uow, bus, relogio };
  return { estado, relogio, ids, repositorio, bus, eventos, nomes: () => eventos.map((e) => e.nome), validador, uow, consulta, horario, conflitos, agenda, comissoes, clientes, fechamentos, estornos, caixa, equipe, servicos, configuracao, importacao, sessao, arquivos, base, dep };
}
