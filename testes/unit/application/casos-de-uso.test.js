import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCasos } from '../duplas/montar-casos.js';
import { AgendarAtendimentoUseCase, EditarAgendamentoUseCase, MudarStatusUseCase, ExcluirItemComandaUseCase, SalvarBloqueioUseCase, RemoverBloqueioUseCase } from '../../../src/application/use-cases/agenda/agenda.use-cases.js';
import { FecharComandaUseCase, ReceberPendenteUseCase, PlanejarEstornoUseCase, EstornarFechamentoUseCase } from '../../../src/application/use-cases/comanda/comanda.use-cases.js';
import { SalvarClienteUseCase, ExcluirClienteUseCase, AdicionarCreditoUseCase } from '../../../src/application/use-cases/clientes/clientes.use-cases.js';
import { SalvarProfissionalUseCase, InativarProfissionalUseCase, ReativarProfissionalUseCase } from '../../../src/application/use-cases/equipe/equipe.use-cases.js';
import { SalvarServicoUseCase, AtivarServicoUseCase, ExcluirServicoUseCase } from '../../../src/application/use-cases/servicos/servicos.use-cases.js';
import { PagarComissoesUseCase, SalvarRegraComissaoUseCase, RemoverRegraComissaoUseCase } from '../../../src/application/use-cases/comissoes/comissoes.use-cases.js';
import { LancarMovimentoUseCase, DefinirCaixaInicialUseCase } from '../../../src/application/use-cases/caixa/caixa.use-cases.js';
import { SalvarIdentificacaoUseCase, IdentificarUsuarioUseCase, SalvarHorarioUseCase, SalvarPeriodoComissaoUseCase, SalvarLembreteBackupUseCase } from '../../../src/application/use-cases/configuracao/configuracao.use-cases.js';
import { MarcarPrimeiroAcessoFeitoUseCase, RegistrarPrimeiroUsoUseCase } from '../../../src/application/use-cases/configuracao/primeiro-acesso.use-cases.js';

const erro = (fn) => { try { fn(); return null; } catch (e) { return e; } };

test('AgendarAtendimento: cliente novo e agendamento na MESMA transação (B-07); conflito não cria nem o cliente nem evento', () => {
  const c = montarCasos();
  const caso = new AgendarAtendimentoUseCase({ ...c.base, agenda: c.agenda, clientes: c.clientes });
  const ag = caso.executar({ novoCliente: { nome: 'Marta Dias', tel: '(11) 98888-7777' }, data: '2026-12-04', profId: 'p1', servicoId: 's1', inicio: 600, status: 'marcado' });
  assert.equal(c.estado.db.clientes.length, 2); assert.equal(ag.clienteId, c.estado.db.clientes[1].id);
  assert.deepEqual(c.nomes(), ['estado.gravado', 'agendamento.criado']);
  const antes = c.eventos.length;
  const e = erro(() => caso.executar({ novoCliente: { nome: 'Outra Pessoa', tel: '(11) 97777-6666' }, data: '2026-12-04', profId: 'p1', servicoId: 's1', inicio: 600, status: 'marcado' }));
  assert.match(e.message, /./); assert.equal(c.estado.db.clientes.length, 2, 'o cliente novo foi desfeito junto');
  assert.equal(c.eventos.length, antes, 'rollback não emite evento');
  assert.ok(erro(() => caso.validarNovoCliente({ nome: '', tel: '' })), 'cadastro rápido inválido');
});

test('Agenda: editar, mudar status, excluir item, bloquear e remover bloqueio emitem o evento e gravam', () => {
  const c = montarCasos();
  const novo = new AgendarAtendimentoUseCase({ ...c.base, agenda: c.agenda, clientes: c.clientes }).executar({ clienteId: 'c1', data: '2026-12-04', profId: 'p1', servicoId: 's1', inicio: 600, status: 'marcado' });
  const ed = new EditarAgendamentoUseCase({ ...c.base, agenda: c.agenda }).executar(novo.id, { data: '2026-12-04', inicio: 720, profId: 'p1', servicoId: 's1', preco: 90 });
  assert.equal(ed.inicio, 720); assert.equal(ed.preco, 90);
  new MudarStatusUseCase({ ...c.base, agenda: c.agenda }).executar(novo.id, 'confirmado');
  assert.equal(c.estado.db.agendamentos.find((a) => a.id === novo.id).status, 'confirmado');
  const sb = new SalvarBloqueioUseCase({ ...c.base, agenda: c.agenda });
  const dados = { profId: 'p1', data: '2026-12-05', inicio: 600, fim: 660, motivo: 'Curso' };
  const { bloqueio, conflitos } = sb.verificar(dados); assert.equal(bloqueio.motivo, 'Curso'); assert.deepEqual(conflitos, []);
  const b = sb.executar(dados); assert.equal(c.estado.db.bloqueios.length, 1);
  new RemoverBloqueioUseCase({ ...c.base, agenda: c.agenda }).executar(c.estado.db.bloqueios[0].id); assert.equal(c.estado.db.bloqueios.length, 0);
  new ExcluirItemComandaUseCase({ ...c.base, agenda: c.agenda }).executar(novo.id); assert.ok(!c.estado.db.agendamentos.some((a) => a.id === novo.id));
  assert.ok(c.nomes().includes('agendamento.remarcado') && c.nomes().includes('agendamento.status-alterado') && c.nomes().includes('bloqueio.salvo') && c.nomes().includes('bloqueio.removido') && c.nomes().includes('agendamento.excluido'));
  assert.ok(b === undefined || typeof b === 'object');
  assert.ok(erro(() => sb.executar({ ...dados, inicio: 700, fim: 600 })), 'bloqueio inválido recusado');
});

test('Comanda: fechar emite fechamento.realizado; receber pendente quita; planejar não grava; estornar emite e desfaz saldo', () => {
  const c = montarCasos({ db: (() => { const d = JSON.parse(JSON.stringify(montarCasos().estado.db)); Object.assign(d, { agendamentos: [], fechamentos: [], movimentos: [], comissoes: [], contaCliente: [], seq: 0 }); return d; })() });
  const db = c.estado.db;
  db.agendamentos.push({ id: 'a9', data: '2026-12-03', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 600, duracao: 60, preco: 100, status: 'marcado', obs: '', fechamentoId: null, comissaoPct: null, criadoEm: '2026-12-03' });
  const fechar = new FecharComandaUseCase({ ...c.base, fechamentos: c.fechamentos });
  const f = fechar.executar({ clienteId: 'c1', data: '2026-12-03', desconto: 0, forma: 'pix' });
  assert.equal(f.total, 100); assert.ok(c.nomes().includes('fechamento.realizado'));
  const plano = new PlanejarEstornoUseCase({ estornos: c.estornos }).executar(f.id, { valor: 30, forma: 'pix', motivo: 'Cliente desistiu' });
  assert.equal(plano.vC, 3000); assert.equal(db.fechamentos[0].estornos?.length ?? 0, 0, 'planejar não grava');
  new EstornarFechamentoUseCase({ ...c.base, estornos: c.estornos }).executar(f.id, { valor: 30, forma: 'pix', motivo: 'Cliente desistiu' });
  assert.equal(db.fechamentos[0].estornos.length, 1); assert.ok(c.nomes().includes('estorno.registrado'));
  assert.ok(erro(() => fechar.executar({ clienteId: 'c1', data: '2026-12-03', desconto: 0, forma: 'pix' })), 'nada para fechar');
  c.estado.db.agendamentos.push({ id: 'a10', data: '2026-12-03', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 720, duracao: 60, preco: 50, status: 'marcado', obs: '', fechamentoId: null, comissaoPct: null, criadoEm: '2026-12-03' });
  const pend = fechar.executar({ clienteId: 'c1', data: '2026-12-03', desconto: 0, pagarAgora: false });
  assert.equal(pend.status, 'pendente');
  new ReceberPendenteUseCase({ ...c.base, fechamentos: c.fechamentos }).executar(pend.id, 'dinheiro');
  assert.equal(c.estado.db.fechamentos.find((x) => x.id === pend.id).status, 'pago'); assert.ok(c.nomes().includes('fechamento.quitado'));
});

test('Clientes: salvar valida antes, cadastra e edita; excluir recusa cliente em uso; crédito soma no saldo', () => {
  const c = montarCasos();
  const salvar = new SalvarClienteUseCase({ ...c.base, clientes: c.clientes });
  assert.ok(erro(() => salvar.executar({ nome: '', tel: '', obs: '', aniversario: '' })));
  const r = salvar.executar({ nome: 'Joana Lima', tel: '(11) 95555-4444', obs: '', aniversario: '15/03' }); assert.equal(r.novo, true);
  assert.equal(c.estado.db.clientes.find((x) => x.id === r.id).aniversario, '15/03');
  const e = salvar.executar({ nome: 'Joana L. Lima', tel: '(11) 95555-4444', obs: 'x', aniversario: '' }, r.id); assert.deepEqual(e, { id: r.id, novo: false });
  assert.equal(c.estado.db.clientes.find((x) => x.id === r.id).nome, 'Joana L. Lima');
  const excluir = new ExcluirClienteUseCase({ ...c.base, clientes: c.clientes });
  assert.equal(excluir.emUso('c1'), true); assert.ok(erro(() => excluir.executar('c1')));
  excluir.executar(r.id); assert.ok(!c.estado.db.clientes.some((x) => x.id === r.id));
  new AdicionarCreditoUseCase({ ...c.base, clientes: c.clientes }).executar('c1', 50, 'pix', 'Sinal');
  assert.equal(c.clientes.saldo('c1'), 50);
});

test('Equipe, serviços, comissões e caixa: cada caso de uso grava numa transação', () => {
  const c = montarCasos();
  const prof = new SalvarProfissionalUseCase({ ...c.base, equipe: c.equipe });
  const campos = { nome: 'Bia Souza', comissao: 35, cor: '#2f9a83', atende: true, folgaDias: [0], almoco: null };
  const dados = { ...prof.validar(campos), ...prof.validarContato({ tel: '', aniversario: '' }) };
  prof.executar(dados, null, new Set(['s1']));
  const bia = c.estado.db.profissionais.find((p) => p.nome === 'Bia Souza'); assert.ok(bia); assert.ok(c.estado.db.servicos[0].profs.includes(bia.id));
  new InativarProfissionalUseCase({ ...c.base, equipe: c.equipe }).executar(bia.id); assert.equal(bia.ativo, false);
  new ReativarProfissionalUseCase({ ...c.base, equipe: c.equipe }).executar(bia.id); assert.equal(bia.ativo, true);
  const sv = new SalvarServicoUseCase({ ...c.base, servicos: c.servicos }).executar({ nome: 'Escova', categoria: 'Cabelos', preco: 70, duracao: 45, profs: ['p1'] });
  const novo = c.estado.db.servicos.find((s) => s.nome === 'Escova'); assert.ok(novo); assert.ok(sv === undefined || typeof sv === 'object');
  new AtivarServicoUseCase({ ...c.base, servicos: c.servicos }).executar(novo.id, false); assert.equal(novo.ativo, false);
  new ExcluirServicoUseCase({ ...c.base, servicos: c.servicos }).executar(novo.id); assert.ok(!c.estado.db.servicos.some((s) => s.id === novo.id));
  const regra = new SalvarRegraComissaoUseCase({ ...c.base, comissoes: c.comissoes });
  regra.executar({ profId: 'p1', servicoId: 's1', pct: 12.5 }); const rid = c.estado.db.regrasComissao[0].id; assert.equal(c.comissoes.pctEfetivo('p1', 's1'), 12.5);
  new RemoverRegraComissaoUseCase({ ...c.base, comissoes: c.comissoes }).executar(rid); assert.equal(c.comissoes.pctEfetivo('p1', 's1'), 40);
  new PagarComissoesUseCase({ ...c.base, comissoes: c.comissoes }).executar('p1', 'pix', 10, 'vale'); assert.ok(c.nomes().includes('comissao.paga'));
  new LancarMovimentoUseCase({ ...c.base, caixa: c.caixa }).executar({ data: '2026-12-03', tipo: 'saida', titulo: 'Materiais', valor: 20, forma: 'pix' });
  assert.equal(c.estado.db.movimentos.at(-1).titulo, 'Materiais');
  new DefinirCaixaInicialUseCase({ ...c.base, caixa: c.caixa }).executar('2026-12-03', 80); assert.equal(c.estado.db.caixaInicial['2026-12-03'], 80);
  assert.ok(erro(() => new LancarMovimentoUseCase({ ...c.base, caixa: c.caixa }).executar({ data: '2026-12-03', tipo: 'saida', titulo: '', valor: 20, forma: 'pix' })), 'movimento inválido recusado');
});

test('Configuração: identificação, primeiro acesso, horário (conta os futuros fora), período e lembrete', () => {
  const c = montarCasos();
  new SalvarIdentificacaoUseCase({ ...c.base, configuracao: c.configuracao }).executar({ estabelecimento: 'Studio Zion', usuario: 'Fabiane' });
  assert.equal(c.estado.db.config.estabelecimento, 'Studio Zion');
  const ident = new IdentificarUsuarioUseCase({ ...c.base, configuracao: c.configuracao });
  const e1 = erro(() => ident.executar({ estabelecimento: ' ', usuario: 'Ana' })); assert.equal(e1.campo, 'estabelecimento'); assert.equal(e1.message, 'Informe o nome do estúdio ou negócio.');
  const e2 = erro(() => ident.executar({ estabelecimento: 'Studio', usuario: 'A' })); assert.equal(e2.campo, 'usuario'); assert.equal(e2.message, 'Informe quem vai usar o aplicativo.');
  ident.executar({ estabelecimento: '  Meu Estúdio  ', usuario: ' Fabi ' }); assert.equal(c.estado.db.config.usuario, 'Fabi');
  const h = JSON.parse(JSON.stringify(c.estado.db.config.horario)); h.dias[5].saida = 18 * 60;
  const fora = new SalvarHorarioUseCase({ ...c.base, configuracao: c.configuracao, agenda: c.agenda }).executar(h); assert.equal(typeof fora, 'number');
  new SalvarPeriodoComissaoUseCase({ ...c.base, configuracao: c.configuracao }).executar('quinzenal'); assert.equal(c.estado.db.config.comissaoPeriodo, 'quinzenal');
  const lem = new SalvarLembreteBackupUseCase({ ...c.base, configuracao: c.configuracao }); lem.executar(15); assert.equal(c.estado.db.config.lembreteBackupDias, 15);
  assert.ok(erro(() => lem.executar(3)), 'só 7, 15, 30 ou desligado');
  new MarcarPrimeiroAcessoFeitoUseCase({ repositorio: c.repositorio }).executar(); assert.equal(c.repositorio.meta.onboardingFeito, true);
  const uso = new RegistrarPrimeiroUsoUseCase({ repositorio: c.repositorio, relogio: c.relogio }); uso.executar(); c.relogio.definir('2026-12-09'); uso.executar();
  assert.equal(c.repositorio.meta.since, '2026-12-03', 'a data do primeiro uso não é sobrescrita');
});
