import test from 'node:test';
import assert from 'node:assert/strict';
import { UnidadeDeTrabalho, MSG_OUTRA_ABA, MSG_ATUALIZADO_OUTRA_ABA } from '../../../src/application/estado/unidade-de-trabalho.js';
import { EstadoDaAplicacao } from '../../../src/application/estado/estado-da-aplicacao.js';
import { EventBus } from '../../../src/application/eventos/event-bus.js';
import { EventoDeDominio } from '../../../src/application/eventos/evento-de-dominio.js';
import { EVENTOS } from '../../../src/application/eventos/nomes-eventos.js';
import { ValidadorDeEstado } from '../../../src/domain/estado/validador-estado.js';
import { estadoVazio } from '../../../src/domain/estado/estado-inicial.js';
import { ConsultaEstado } from '../../../src/domain/estado/consulta-estado.js';
import { RepositorioEmMemoria } from '../duplas/repositorio-em-memoria.js';
import { RelogioFixo } from '../duplas/relogio-fixo.js';
import { baseV5, clonar } from '../duplas/base-exemplo.js';

function montar(prepara) {
  const repo = new RepositorioEmMemoria(); prepara?.(repo);
  const estado = new EstadoDaAplicacao(), bus = new EventBus(), eventos = [];
  for (const nome of Object.values(EVENTOS)) bus.on(nome, (e) => eventos.push(e));
  const uow = new UnidadeDeTrabalho({ estado, repositorio: repo, bus, relogio: new RelogioFixo(), validador: new ValidadorDeEstado() });
  return { repo, estado, bus, eventos, uow, nomes: () => eventos.map((e) => e.nome) };
}

test('EventBus: on devolve o desinscrever; erro em um handler não impede os outros nem o emissor', () => {
  const bus = new EventBus(), visto = [];
  const off = bus.on('x', (e) => visto.push(['a', e.dados.n]));
  bus.on('x', () => { throw new Error('boom'); });
  bus.on('x', (e) => visto.push(['c', e.dados.n]));
  const log = console.error; console.error = () => {};
  try { bus.emit(new EventoDeDominio('x', { n: 1 }, 't')); off(); bus.emit(new EventoDeDominio('x', { n: 2 }, 't')); } finally { console.error = log; }
  assert.deepEqual(visto, [['a', 1], ['c', 1], ['c', 2]]);
  assert.throws(() => bus.on('x', 'nao-e-funcao'), TypeError);
});

test('EventoDeDominio é congelado e EVENTOS segue contexto.fato-no-particípio', () => {
  const ev = new EventoDeDominio('estado.gravado', { a: 1 }, '2026-12-03T10:00:00.000Z');
  assert.throws(() => { 'use strict'; ev.nome = 'x'; }, TypeError);
  assert.throws(() => { 'use strict'; ev.dados.a = 2; }, TypeError);
  for (const nome of Object.values(EVENTOS)) assert.match(nome, /^[a-z]+\.[a-z]+(-[a-z]+)*$/);
  assert.equal(EVENTOS.FECHAMENTO_REALIZADO, 'fechamento.realizado');
});

test('carregar: primeira abertura vira base vazia e nada é gravado', () => {
  const t = montar(); t.uow.carregar();
  assert.deepEqual(t.estado.db, estadoVazio()); assert.equal(t.estado.revCarregada, 0); assert.equal(t.estado.locked, null);
  assert.equal(t.repo.gravacoes, 0);
});

test('carregar: base v5 válida entra com a revisão do disco', () => {
  const base = baseV5(), t = montar((r) => { r.atual = JSON.stringify({ ...base, rev: 7 }); });
  t.uow.carregar();
  assert.equal(t.estado.revCarregada, 7); assert.equal(t.estado.db.clientes[0].nome, 'Renata'); assert.equal(t.estado.db.rev, undefined);
});

test('carregar (B-03): texto ilegível NUNCA semeia exemplo: bloqueia, guarda resgate e não grava', () => {
  const t = montar((r) => { r.atual = '{isto nao e json'; }); t.uow.carregar();
  assert.equal(t.estado.locked.motivo, 'dados'); assert.equal(t.estado.locked.raw, '{isto nao e json'); assert.equal(t.estado.locked.resgate, 'resgate-1');
  assert.deepEqual(t.estado.db, estadoVazio());
  assert.equal(t.uow.salvar(), false); assert.equal(t.repo.atual, '{isto nao e json'); assert.equal(t.estado.saveFailed, true);
  assert.deepEqual(t.nomes(), [EVENTOS.ESTADO_GRAVACAO_FALHOU]);
});

test('carregar (B-03): dados que não passam na validação também bloqueiam, com o motivo', () => {
  const ruim = baseV5(); ruim.clientes[0].id = 'id ruim';
  const t = montar((r) => { r.atual = JSON.stringify(ruim); }); t.uow.carregar();
  assert.equal(t.estado.locked.motivo, 'dados'); assert.match(t.estado.locked.erro, /"id" inválido/);
});

test('carregar: armazenamento bloqueado vira motivo "storage", sem resgate', () => {
  const t = montar((r) => { r.falharAoLer = true; }); t.uow.carregar();
  assert.equal(t.estado.locked.motivo, 'storage'); assert.equal(t.estado.locked.raw, null); assert.equal(t.estado.locked.resgate, null);
});

test('carregar (T-04): chave antiga é migrada, gravada na nova e só removida no save bom; guarda cópia', () => {
  const t = montar((r) => { r.antigo = JSON.stringify(baseV5()); }); t.uow.carregar();
  assert.equal(t.repo.antigo, null); assert.ok(t.repo.atual); assert.equal(t.estado.oldPendente, false);
  assert.equal(t.repo.copia.motivo, 'migracao-chave-antiga'); assert.equal(t.estado.revCarregada, 1);
  assert.deepEqual(t.nomes(), [EVENTOS.ESTADO_GRAVADO]);
});

test('carregar (T-04): se a gravação da chave antiga falha, a antiga continua e oldPendente fica ligado', () => {
  const t = montar((r) => { r.antigo = JSON.stringify(baseV5()); r.falharAoGravar = true; }); t.uow.carregar();
  assert.notEqual(t.repo.antigo, null); assert.equal(t.estado.oldPendente, true); assert.equal(t.estado.saveFailed, true); assert.equal(t.repo.copia, null);
});

test('carregar: esquema antigo guarda a cópia original ANTES de migrar, uma vez só', () => {
  const v4 = baseV5(); v4.v = 4; delete v4.config.lembreteBackupDias; delete v4.config.seguranca;
  const raw = JSON.stringify(v4), t = montar((r) => { r.atual = raw; });
  t.uow.carregar();
  assert.equal(t.repo.copia.motivo, 'migracao-esquema-v4'); assert.equal(t.repo.copia.dados, raw);
  assert.equal(t.estado.db.v, 5); assert.equal(t.repo.atual, raw); // abrir não grava: o disco continua v4 até a primeira alteração
  t.repo.copia = { ...t.repo.copia, motivo: 'outro' }; t.uow.carregar();
  assert.equal(t.repo.copia.motivo, 'outro'); // a cópia já era este texto: não regrava
});

test('salvar: incrementa a revisão, limpa saveFailed e emite estado.gravado', () => {
  const t = montar(); t.uow.carregar(); t.estado.saveFailed = true;
  assert.equal(t.uow.salvar(), true);
  assert.equal(t.estado.revCarregada, 1); assert.equal(t.estado.saveFailed, false); assert.equal(JSON.parse(t.repo.atual).rev, 1);
  assert.deepEqual(t.nomes(), [EVENTOS.ESTADO_GRAVADO]);
});

test('salvar (B-06): falha de gravação devolve false, marca saveFailed e emite estado.gravacao-falhou', () => {
  const t = montar(); t.uow.carregar(); t.repo.falharAoGravar = true;
  assert.equal(t.uow.salvar(), false); assert.equal(t.estado.saveFailed, true);
  assert.deepEqual(t.nomes(), [EVENTOS.ESTADO_GRAVACAO_FALHOU]);
});

test('executar (B-06): erro na regra ou falha ao gravar desfaz a memória e propaga', () => {
  const t = montar(); t.uow.carregar();
  assert.throws(() => t.uow.executar(() => { t.estado.db.clientes.push({ id: 'x' }); throw new Error('regra'); }), /regra/);
  assert.equal(t.estado.db.clientes.length, 0);
  t.repo.falharAoGravar = true;
  assert.throws(() => t.uow.executar(() => { t.estado.db.clientes.push({ id: 'x' }); }), (e) => e.falhaGravacao === true && /A alteração NÃO foi feita/.test(e.message));
  assert.equal(t.estado.db.clientes.length, 0);
});

test('executar: sucesso grava, devolve o resultado da função e emite o evento depois', () => {
  const t = montar(); t.uow.carregar();
  const r = t.uow.executar(() => { t.estado.db.seq = 3; return 'ok'; });
  assert.equal(r, 'ok'); assert.equal(JSON.parse(t.repo.atual).seq, 3); assert.deepEqual(t.nomes(), [EVENTOS.ESTADO_GRAVADO]);
});

test('duas abas (QA-B-05): gravar depois de outra aba recarrega, avisa e não sobrescreve', () => {
  const t = montar(); t.uow.carregar(); t.uow.salvar(); t.eventos.length = 0;
  const deOutra = baseV5(); t.repo.outraAbaGrava(deOutra);
  t.estado.db.config.estabelecimento = 'EDICAO-ESTA-ABA';
  assert.equal(t.uow.salvar(), false);
  assert.equal(t.estado.conflitoAba, true); assert.equal(t.estado.db.clientes[0].nome, 'Renata'); assert.notEqual(t.estado.db.config.estabelecimento, 'EDICAO-ESTA-ABA');
  assert.equal(t.estado.revCarregada, 2);
  const ev = t.eventos.at(-1); assert.equal(ev.nome, EVENTOS.ESTADO_ALTERADO_EM_OUTRA_ABA); assert.equal(ev.dados.mensagem, MSG_OUTRA_ABA);
});

test('duas abas: executar com conflito não desfaz por cima (o db já é o da outra aba) e lança falhaGravacao', () => {
  const t = montar(); t.uow.carregar(); t.uow.salvar();
  t.repo.outraAbaGrava(baseV5());
  assert.throws(() => t.uow.executar(() => { t.estado.db.seq = 99; }), (e) => e.falhaGravacao === true && e.message === MSG_OUTRA_ABA);
  assert.equal(t.estado.db.clientes[0].nome, 'Renata'); assert.notEqual(t.estado.db.seq, 99);
});

test('aoGravarOutraAba: recarrega só se a revisão mudou, não é nulo e a base não está trancada', () => {
  const t = montar(); t.uow.carregar(); t.uow.salvar(); t.eventos.length = 0;
  t.uow.aoGravarOutraAba(null); t.uow.aoGravarOutraAba(t.repo.atual); assert.equal(t.eventos.length, 0); // mesma revisão: é o eco da própria gravação
  t.repo.outraAbaGrava(baseV5()); t.uow.aoGravarOutraAba(t.repo.atual);
  assert.equal(t.estado.db.clientes.length, 1); assert.equal(t.eventos.at(-1).dados.mensagem, MSG_ATUALIZADO_OUTRA_ABA);
  const trancada = montar((r) => { r.atual = 'lixo'; }); trancada.uow.carregar(); trancada.repo.atual = JSON.stringify({ ...baseV5(), rev: 9 });
  trancada.uow.aoGravarOutraAba(trancada.repo.atual); assert.equal(trancada.estado.locked.motivo, 'dados');
});

test('ConsultaEstado: porId, nomeDoCliente e autor leem o estado atual (mesmo depois de trocar o db)', () => {
  const estado = new EstadoDaAplicacao(); estado.db = baseV5();
  const q = new ConsultaEstado(estado);
  assert.equal(q.porId('clientes', 'c1').nome, 'Renata'); assert.equal(q.porId('clientes', 'zzz'), undefined);
  assert.equal(q.nomeDoCliente({ clienteId: 'c1' }), 'Renata'); assert.equal(q.nomeDoCliente({ clienteId: 'zzz' }), '');
  assert.equal(q.autor(), 'ZION');
  estado.db = clonar(estado.db); estado.db.config.usuario = 'Fabiane';
  assert.equal(q.autor(), 'Fabiane');
  estado.db.config.usuario = ''; estado.db.config.estabelecimento = 'Studio'; assert.equal(q.autor(), 'Studio');
});
