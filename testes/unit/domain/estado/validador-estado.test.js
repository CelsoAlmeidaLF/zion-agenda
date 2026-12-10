import test from 'node:test';
import assert from 'node:assert/strict';
import { ValidadorDeEstado } from '../../../../src/domain/estado/validador-estado.js';
import { estadoVazio, SCHEMA, horarioPadrao, segurancaPadrao } from '../../../../src/domain/estado/estado-inicial.js';
import { migrar, MIGRACOES } from '../../../../src/domain/estado/migracoes.js';
import { DadosInvalidos } from '../../../../src/domain/compartilhado/erros.js';
import { ESQUEMA } from '../../../../src/domain/estado/esquema-v5.js';
import { V, temChaveProibida } from '../../../../src/domain/estado/validadores.js';
import { baseV5, clonar } from '../../duplas/base-exemplo.js';

const val = new ValidadorDeEstado();
const recusa = (fn, base = baseV5()) => { const o = clonar(base); fn(o); try { val.validar(o); return null; } catch (e) { assert.ok(e instanceof DadosInvalidos, String(e)); return e.message; } };

test('esquema: versão 6 e base vazia validam e voltam iguais', () => {
  assert.equal(SCHEMA, 6);
  assert.deepEqual(val.validar(estadoVazio()), estadoVazio());
  assert.equal(estadoVazio().config.lembreteBackupDias, 7);
  assert.deepEqual(estadoVazio().config.seguranca, { ativo: false });
});

test('ida e volta do v5: validar e serializar dá o mesmo texto da base (ordem dos campos do ESQUEMA)', () => {
  const base = baseV5();
  assert.equal(JSON.stringify(val.validar(clonar(base))), JSON.stringify(base));
  const duas = val.validar(clonar(val.validar(clonar(base))));
  assert.equal(JSON.stringify(duas), JSON.stringify(base));
});

test('a ordem dos campos do ESQUEMA é a do backup da 0.8.0', () => {
  assert.deepEqual(Object.keys(ESQUEMA), ['profissionais', 'servicos', 'clientes', 'agendamentos', 'bloqueios', 'fechamentos', 'movimentos', 'contaCliente', 'comissoes', 'regrasComissao', 'modelosMensagem']);
  assert.deepEqual(Object.keys(ESQUEMA.agendamentos), ['id', 'data', 'clienteId', 'profId', 'servicoId', 'inicio', 'duracao', 'preco', 'status', 'obs', 'fechamentoId', 'comissaoPct']);
  assert.deepEqual(Object.keys(ESQUEMA.fechamentos), ['id', 'numero', 'data', 'hora', 'clienteId', 'dataAtendimento', 'itens', 'subtotal', 'desconto', 'gorjeta', 'total', 'forma', 'status', 'estornos']);
});

test('migração: v1, v2, v3, v4 e v5 chegam ao v6 e ficam válidos', () => {
  const v5 = baseV5();
  const v1 = { v: 1, seq: v5.seq, profissionais: v5.profissionais.map(({ folgaDias, almoco, ...p }) => p), servicos: v5.servicos, clientes: v5.clientes,
    agendamentos: v5.agendamentos.map(({ comissaoPct, ...a }) => a), bloqueios: [], fechamentos: v5.fechamentos.map(({ estornos, ...f }) => f), movimentos: v5.movimentos, contaCliente: [], comissoes: v5.comissoes, caixaInicial: {} };
  const r = val.validar(clonar(v1));
  assert.equal(r.v, 6);
  assert.equal(r.config.estabelecimento, 'ZION');
  assert.equal(r.config.horario.passo, 15);
  assert.equal(r.config.comissaoPeriodo, 'mensal');
  assert.equal(r.config.lembreteBackupDias, 7);
  assert.deepEqual(r.fechamentos[0].estornos, []);
  assert.deepEqual(r.profissionais[0].folgaDias, []);
  assert.equal(r.agendamentos[0].comissaoPct, null);
  assert.deepEqual(r.regrasComissao, []);
  for (const v of [2, 3, 4, 5]) { const x = migrar(clonar({ ...v1, v, config: { estabelecimento: 'Meu', usuario: 'Fa' }, fechamentos: v1.fechamentos.map((f) => ({ ...f, estornos: [] })) })); assert.equal(x.v, 6); }
  assert.equal(MIGRACOES.length, 5);
});

test('migração v4 -> v6 preserva tudo o que já existia e só acrescenta lembrete, segurança, modelos de mensagem e data da última mensagem', () => {
  const v5 = baseV5();
  const v4 = clonar(v5); v4.v = 4; delete v4.config.lembreteBackupDias; delete v4.config.seguranca; delete v4.modelosMensagem; v4.clientes.forEach(c => { delete c.ultimaMsg; }); v4.config.estabelecimento = 'Studio'; v4.config.usuario = 'Fa';
  const r = val.validar(v4);
  assert.deepEqual({ ...r, config: null }, { ...v5, config: null });
  assert.equal(r.config.estabelecimento, 'Studio');
  assert.equal(r.config.lembreteBackupDias, 7);
  assert.deepEqual(r.config.seguranca, segurancaPadrao());
});

test('migrar: recusa versão ausente, nova demais e arquivo que não é objeto', () => {
  for (const x of [null, [], 'x', 5]) assert.throws(() => migrar(x), DadosInvalidos);
  assert.throws(() => migrar({ v: 0 }), /versão de esquema ausente/);
  assert.throws(() => migrar({ v: 1.5 }), /versão de esquema ausente/);
  assert.throws(() => migrar({ v: 7 }), /mais nova/);
});

test('SEC-07: valores negativos, bloqueio invertido, referências órfãs, números duplicados e seq ajustado', () => {
  assert.match(recusa((o) => { o.fechamentos[0].total = -10; }), /total/);
  assert.match(recusa((o) => { o.movimentos[0].valor = -5; }), /valor/);
  assert.match(recusa((o) => { o.bloqueios.push({ id: 'b1', data: '2026-12-03', profId: 'p1', inicio: 720, fim: 660, motivo: 'x' }); }), /fim deve ser depois do início/);
  assert.match(recusa((o) => { o.agendamentos[0].fechamentoId = 'naoexiste'; }), /fechamento que não existe/);
  assert.match(recusa((o) => { o.fechamentos[0].itens.push('naoexiste'); }), /agendamento que não existe/);
  assert.match(recusa((o) => { o.servicos[0].profs.push('naoexiste'); }), /profissional que não existe/);
  assert.match(recusa((o) => { o.fechamentos[0].estornos = [{ id: 'e1', data: '2026-12-03', hora: '10:00', valor: 10, forma: 'pix', motivo: 'abc', por: 'x', comissoes: [{ profId: 'naoexiste', valor: 5 }] }]; }), /profissional que não existe/);
  assert.match(recusa((o) => { o.fechamentos.push({ ...o.fechamentos[0], id: 'fdup' }); }), /números repetidos/);
  const o = baseV5(); o.seq = 0; o.fechamentos[0].numero = '000042';
  assert.equal(val.validar(o).seq, 42);
});

test('adulterações de estorno (t7): soma maior que o total, pendente com estorno, status incoerente, tipos errados, valor negativo ou em texto', () => {
  const comEstorno = (valor, status) => { const o = baseV5(); o.fechamentos[0].estornos = [{ id: 'e1', data: '2026-12-03', hora: '12:00', valor, forma: 'pix', motivo: 'teste', por: 'Fa', comissoes: [] }]; o.fechamentos[0].status = status; return o; };
  assert.equal(recusa(() => {}, comEstorno(40, 'pago')), null);
  assert.equal(recusa(() => {}, comEstorno(100, 'estornado')), null);
  assert.match(recusa((o) => { o.fechamentos[0].estornos.push({ ...o.fechamentos[0].estornos[0], id: 'x1', valor: 80 }); }, comEstorno(40, 'pago')), /somam mais/);
  assert.match(recusa((o) => { o.fechamentos[0].status = 'pendente'; }, comEstorno(40, 'pago')), /pendente não pode ter estorno/);
  assert.match(recusa(() => {}, comEstorno(100, 'pago')), /não confere/);
  assert.match(recusa((o) => { o.fechamentos[0].estornos[0].id = 'e1'; o.fechamentos[0].estornos.push(clonar(o.fechamentos[0].estornos[0])); }, comEstorno(10, 'pago')), /ids repetidos/);
  for (const ruim of ['abc', { 0: {} }, null, 5]) assert.ok(recusa((o) => { o.fechamentos[0].estornos = ruim; }));
  assert.ok(recusa((o) => { o.fechamentos[0].estornos[0].valor = -5; }, comEstorno(40, 'pago')));
  assert.ok(recusa((o) => { o.fechamentos[0].estornos[0].valor = '46.5'; }, comEstorno(40, 'pago')));
  assert.ok(recusa((o) => { o.fechamentos[0].estornos[0].motivo = 'ab'; }, comEstorno(40, 'pago')));
});

test('chaves proibidas (__proto__, constructor, prototype) e aninhamento excessivo são recusados', () => {
  assert.equal(temChaveProibida(JSON.parse('{"a":{"__proto__":{"x":1}}}')), true);
  assert.equal(temChaveProibida({ a: [{ constructor: 1 }] }), true);
  assert.equal(temChaveProibida({ a: { b: 1 } }), false);
  let fundo = {}; const raiz = fundo; for (let i = 0; i < 20; i++) fundo = fundo.x = {};
  assert.equal(temChaveProibida(raiz), true);
  assert.match(recusa((o) => { o.clientes[0].prototype = 1; }), /chaves não permitidas/);
  assert.match(recusa(() => {}, JSON.parse('{"v":5,"__proto__":{"x":1}}')), /chaves não permitidas/);
});

test('campos: cada validador do esquema recusa o inválido e aceita o limite', () => {
  assert.match(recusa((o) => { o.clientes[0].id = 'id com espaço'; }), /"id" inválido/);
  assert.match(recusa((o) => { o.clientes[0].nome = 'x'.repeat(121); }), /"nome" inválido/);
  assert.equal(recusa((o) => { o.clientes[0].nome = 'x'.repeat(120); }), null);
  assert.match(recusa((o) => { o.agendamentos[0].data = '2026-02-31'; }), /"data" inválido/);
  assert.match(recusa((o) => { o.agendamentos[0].inicio = 1440; }), /"inicio" inválido/);
  assert.match(recusa((o) => { o.agendamentos[0].status = 'voando'; }), /"status" inválido/);
  assert.match(recusa((o) => { o.agendamentos[0].comissaoPct = 40.555; }), /"comissaoPct" inválido/);
  assert.match(recusa((o) => { o.profissionais[0].cor = 'azul'; }), /"cor" inválido/);
  assert.match(recusa((o) => { o.profissionais[0].folgaDias = [1, 1]; }), /"folgaDias" inválido/);
  assert.match(recusa((o) => { o.profissionais[0].almoco = [720, 660]; }), /"almoco" inválido/);
  assert.match(recusa((o) => { o.movimentos[0].forma = 'boleto'; }), /"forma" inválido/);
  assert.match(recusa((o) => { o.servicos[0].preco = 1e6 + 1; }), /"preco" inválido/);
  assert.equal(recusa((o) => { o.movimentos[0].valor = 1e9; }), null);
  assert.match(recusa((o) => { o.movimentos[0].valor = 1e9 + 1; }), /"valor" inválido/);
  assert.match(recusa((o) => { delete o.clientes[0].nome; }), /"nome" inválido/);
  assert.match(recusa((o) => { o.clientes.push(clonar(o.clientes[0])); }), /ids repetidos/);
  assert.match(recusa((o) => { o.agendamentos[0].clienteId = 'zzz'; }), /aponta para um registro que não existe/);
});

test('campos com padrão: o que falta no item é preenchido (obs, criadoEm, folgaDias, almoco)', () => {
  const o = baseV5(); delete o.clientes[0].obs; delete o.clientes[0].criadoEm; delete o.profissionais[0].folgaDias; delete o.profissionais[0].almoco;
  const r = val.validar(o);
  assert.equal(r.clientes[0].obs, ''); assert.equal(r.clientes[0].criadoEm, '');
  assert.deepEqual(r.profissionais[0].folgaDias, []); assert.equal(r.profissionais[0].almoco, null);
});

test('config: nome, periodicidade, lembrete e segurança (um PIN em claro no backup é descartado)', () => {
  assert.match(recusa((o) => { o.config.comissaoPeriodo = 'anual'; }), /periodicidade/);
  assert.match(recusa((o) => { o.config.lembreteBackupDias = 10; }), /lembrete de backup/);
  assert.match(recusa((o) => { o.config.estabelecimento = 'x'.repeat(61); }), /configuração inválida/);
  assert.match(recusa((o) => { o.config.seguranca = 'x'; }), /segurança/);
  const o = baseV5(); o.config.seguranca = { ativo: true, pin: '123456' };
  assert.deepEqual(val.validar(o).config.seguranca, { ativo: false });
  const v = baseV5(); v.config.estabelecimento = ''; assert.equal(val.validar(v).config.estabelecimento, 'ZION');
});

test('horário de funcionamento (RN-11): passo da grade, 7 dias, faixas ordenadas', () => {
  assert.equal(recusa((o) => { o.config.horario = horarioPadrao(); }), null);
  assert.match(recusa((o) => { o.config.horario.passo = 20; }), /15, 30 ou 60/);
  assert.match(recusa((o) => { o.config.horario.dias.pop(); }), /7 dias/);
  assert.match(recusa((o) => { o.config.horario.dias[2].entrada = 1200; }), /dia 2 inválido/);
  assert.match(recusa((o) => { o.config.horario.dias[1].almoco = [400, 500]; }), /almoço inválido no dia 1/);
  assert.equal(recusa((o) => { o.config.horario.dias[1].almoco = [720, 780]; }), null);
});

test('caixaInicial e contadores: chave precisa ser data válida; seq inválido é recusado; seq sobe até o maior número', () => {
  assert.match(recusa((o) => { o.caixaInicial = { 'hoje': 10 }; }), /caixaInicial/);
  assert.match(recusa((o) => { o.caixaInicial = { '2026-12-03': -1 }; }), /caixaInicial/);
  assert.equal(recusa((o) => { o.caixaInicial = { '2026-12-03': 50 }; }), null);
  assert.match(recusa((o) => { o.seq = -1; }), /seq/);
  assert.match(recusa((o) => { delete o.agendamentos; }), /faltam dados/);
  assert.match(recusa((o) => { o.regrasComissao = [{ id: 'r1', profId: 'p1', servicoId: 's1', pct: 50 }, { id: 'r2', profId: 'p1', servicoId: 's1', pct: 60 }]; }), /regra repetida/);
});

test('V: validadores primitivos', () => {
  assert.equal(V.pct(12.5), true); assert.equal(V.pct(100.5), false); assert.equal(V.pctOuNulo(null), true);
  assert.equal(V.motivo('abc'), true); assert.equal(V.motivo('ab'), false);
  assert.equal(V.dataOuVazia(''), true); assert.equal(V.hora('24:00'), false); assert.equal(V.cor('#aabbcc'), true);
  assert.equal(V.ids(['a', 'b']), true); assert.equal(V.ids(['a b']), false);
  assert.equal(V.almocoOuNulo(null), true); assert.equal(V.diasSemana([0, 6]), true); assert.equal(V.diasSemana([7]), false);
});
