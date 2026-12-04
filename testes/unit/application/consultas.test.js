import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCasos } from '../duplas/montar-casos.js';
import { ConsultasAgenda } from '../../../src/application/consultas/consultas-agenda.js';
import { ConsultasCadastros } from '../../../src/application/consultas/consultas-cadastros.js';
import { ConsultasFinanceiro } from '../../../src/application/consultas/consultas-financeiro.js';
import { ConsultasSistema } from '../../../src/application/consultas/consultas-sistema.js';
import { CofreBloqueioPort } from '../../../src/application/ports/cofre-bloqueio.port.js';

class CofreEmMemoria extends CofreBloqueioPort {
  est = null;
  ler() { return this.est; } gravar(e) { this.est = e; } novo() { return { v: 1, pin: null, bio: null, minutos: 5, backupSenha: false, falhas: 0, ate: 0 }; }
  gravarFalha() {} registrarAcerto() {} zerarMemoria() {}
}

test('ConsultasAgenda: profissionais da agenda, janela, inícios, comanda e início padrão (hoje: próximo ponto da grade; outro dia: a partir das 9h)', () => {
  const c = montarCasos({ hora: '10:20' });
  c.estado.db.profissionais.push({ ...c.estado.db.profissionais[0], id: 'p2', nome: 'Fora', atende: false });
  const q = new ConsultasAgenda({ estado: c.estado, horario: c.horario, equipe: c.equipe, conflitos: c.conflitos, relogio: c.relogio });
  assert.deepEqual(q.profsAgenda().map((p) => p.id), ['p1']);
  assert.equal(q.passoGrade(), 15); assert.ok(q.faixasDoDia('2026-12-03').length > 0);
  const j = q.janelaDoDia('2026-12-03'); assert.ok(j.ini <= 480 && j.fim >= 1200);
  assert.equal(q.inicioPadrao('2026-12-03'), 630, '10:20 hoje -> 10:30'); assert.equal(q.inicioPadrao('2026-12-04'), 540);
  assert.equal(q.comandaItens('c1', '2026-12-03').length, 1); assert.equal(q.itensAbertos('c1', '2026-12-03').length, 0);
  assert.equal(q.agendamentosDoDia('2026-12-03').length, 1); assert.equal(q.foraDoHorario('2026-12-03', 600, 660), null);
  assert.equal(typeof q.horasDaGrade().length, 'number'); assert.ok('almocoDoEstudio' in q); assert.equal(q.iniciosDoDia('2026-12-03')[0], 480);
  assert.equal(q.conflito({ data: '2026-12-03', profId: 'p1', inicio: 600, duracao: 60, clienteId: 'c1' }, undefined) !== undefined, true);
  c.estado.db.config.horario.dias[4].aberto = false; assert.equal(q.inicioPadrao('2026-12-03'), null, 'dia fechado: sem início');
});

test('ConsultasCadastros e ConsultasFinanceiro: saldos, busca por nome ou telefone (sem termo: todos, em ordem), caixa e período', () => {
  const c = montarCasos();
  c.estado.db.clientes.push({ id: 'c2', nome: 'Ana Paula', tel: '(11) 90000-0001', obs: '', criadoEm: '2026-12-01', aniversario: '' });
  const q = new ConsultasCadastros({ estado: c.estado, clientes: c.clientes, equipe: c.equipe, servicos: c.servicos, comissoes: c.comissoes });
  assert.deepEqual(q.buscarClientes('').map((x) => x.nome), ['Ana Paula', 'Renata']);
  assert.deepEqual(q.buscarClientes(' ana ').map((x) => x.id), ['c2']); assert.deepEqual(q.buscarClientes('91234').map((x) => x.id), ['c1']); assert.deepEqual(q.buscarClientes('zzz'), []);
  assert.equal(q.saldoCliente('c1'), 0); assert.equal(q.saldoProf('p1'), 40); assert.equal(q.pctEfetivo('p1', 's1'), 40);
  assert.equal(q.clienteEmUso('c1'), true); assert.equal(q.clienteEmUso('c2'), false); assert.equal(q.servicoUsado('s1'), true);
  assert.deepEqual(q.servicosDoProf('p1').map((s) => s.id), ['s1']); assert.deepEqual(q.futurosAbertosDoProf('p1'), []);
  const f = new ConsultasFinanceiro({ caixa: c.caixa, comissoes: c.comissoes, estornos: c.estornos, fechamentos: c.fechamentos });
  const r = f.resumoCaixa('2026-12-03'); assert.equal(r.sEnt, 100); assert.equal(r.nEnt, 1);
  const per = f.periodoComissao('2026-12-03', 'mensal'); assert.equal(per.ini, '2026-12-01'); assert.equal(f.comissaoDoPeriodo('p1', per), 40);
  const fech = c.estado.db.fechamentos[0]; assert.equal(f.estornadoC(fech), 0); assert.equal(f.saldoEstornavel(fech), 100); assert.ok(Array.isArray(f.comissaoEstorno(fech, 3000)));
});

test('ConsultasSistema: lembrete de backup (N-03), cópia automática, cofre, primeiro acesso', () => {
  const c = montarCasos(), cofre = new CofreEmMemoria();
  const q = new ConsultasSistema({ estado: c.estado, repositorio: c.repositorio, cofre, consulta: c.consulta, relogio: c.relogio });
  assert.equal(q.lembreteBackup(), false, 'sem backup nem primeiro uso registrado: não avisa');
  c.repositorio.meta = { since: '2026-11-20' }; assert.equal(q.lembreteBackup(), true);
  c.estado.db.config.lembreteBackupDias = 0; assert.equal(q.lembreteBackup(), false, '0 desliga'); c.estado.db.config.lembreteBackupDias = 7;
  c.estado.lembreteAdiado = true; assert.equal(q.lembreteBackup(), false); c.estado.lembreteAdiado = false;
  c.estado.locked = { motivo: 'dados' }; assert.equal(q.lembreteBackup(), false); c.estado.locked = null;
  c.repositorio.meta = { lastBackup: '2026-12-02T12:00:00.000Z', since: '2026-11-20' }; assert.equal(q.lembreteBackup(), false);
  assert.equal(q.temCopiaAutomatica(), false); c.repositorio.guardarCopiaAutomatica('x', '{}'); assert.equal(q.temCopiaAutomatica(), true);
  assert.equal(q.segurancaAtiva(), false); assert.equal(q.senhaBackupLigada(), false); assert.equal(q.estadoDoCofre(), null); assert.equal(q.novoEstadoDoCofre().minutos, 5);
  cofre.est = { ...cofre.novo(), pin: { x: 1 }, backupSenha: true }; assert.equal(q.segurancaAtiva(), true); assert.equal(q.senhaBackupLigada(), true);
  cofre.est = { corrompido: true }; assert.equal(q.segurancaAtiva(), true);
  assert.equal(typeof q.precisaPrimeiroAcesso(), 'boolean'); assert.deepEqual(q.lerMeta(), c.repositorio.meta);
});
