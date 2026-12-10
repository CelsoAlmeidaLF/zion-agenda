import test from 'node:test';
import assert from 'node:assert/strict';
import { FilaEnvio } from '../../../../src/domain/mensagens/fila-envio.js';

const it = (...ids) => ids.map((c) => ({ clienteId: c, agendamentoId: null }));

test('criar: fila vazia não existe e repetidos saem (vale o primeiro)', () => {
  assert.equal(FilaEnvio.criar([]), null);
  assert.equal(FilaEnvio.criar(null), null);
  const f = FilaEnvio.criar([{ clienteId: 'a', agendamentoId: 'x' }, { clienteId: 'a', agendamentoId: 'y' }, ...it('b')]);
  assert.equal(f.total, 2); assert.equal(f.atual.agendamentoId, 'x');
});

test('ciclo: abrir, Próximo, Pular e fim da fila, sempre um a um', () => {
  let f = FilaEnvio.criar(it('a', 'b', 'c', 'd'));
  assert.equal(f.posicao, 1); assert.equal(f.atual.clienteId, 'a'); assert.equal(f.proximo.clienteId, 'b'); assert.equal(f.aberto, false);
  f = f.abrirAtual(); assert.equal(f.aberto, true); assert.equal(f.abertos, 1);
  assert.equal(f.abrirAtual().abertos, 1, 'abrir de novo o mesmo não conta duas vezes');
  f = f.avancar(); assert.equal(f.atual.clienteId, 'b'); assert.equal(f.aberto, false); assert.equal(f.posicao, 2);
  f = f.abrirAtual().pular(); // enviou para b; pula c
  assert.equal(f.atual.clienteId, 'd'); assert.equal(f.pulados, 1); assert.equal(f.aberto, false);
  f = f.abrirAtual(); assert.equal(f.temProximo, false);
  f = f.pular(); assert.equal(f.encerrada, true); assert.equal(f.atual, null); assert.equal(f.posicao, 4); assert.equal(f.abertos, 3);
});

test('pular sem próximo só encerra; pularAtual descarta quem ainda não foi aberto', () => {
  const um = FilaEnvio.criar(it('a'));
  assert.equal(um.abrirAtual().pular().encerrada, true);
  const f = FilaEnvio.criar(it('a', 'b')).pularAtual();
  assert.equal(f.atual.clienteId, 'b'); assert.equal(f.pulados, 1);
});

test('parar encerra; depois de encerrada nada muda', () => {
  const f = FilaEnvio.criar(it('a', 'b')).abrirAtual().parar();
  assert.equal(f.encerrada, true); assert.equal(f.parada, true);
  assert.equal(f.avancar(), f); assert.equal(f.abrirAtual(), f); assert.equal(f.pular(), f);
});

test('desfazerAbertura: envio cancelado na folha de compartilhar não conta', () => {
  const f = FilaEnvio.criar(it('a', 'b')).abrirAtual().desfazerAbertura();
  assert.equal(f.aberto, false); assert.equal(f.abertos, 0);
  assert.equal(f.desfazerAbertura(), f);
});

test('imutável: as operações devolvem outra fila e a original não muda', () => {
  const f = FilaEnvio.criar(it('a', 'b'));
  const g = f.abrirAtual();
  assert.notEqual(f, g); assert.equal(f.aberto, false);
  assert.throws(() => { 'use strict'; f.indice = 5; }, TypeError);
});

test('sessão: guarda só ids e contadores (nunca texto) e restaura; dado inválido vira null', () => {
  const f = FilaEnvio.criar([{ clienteId: 'a', agendamentoId: 'x' }, ...it('b', 'c')], { modeloId: 'm1', comImagem: true }).abrirAtual().avancar().abrirAtual();
  const s = f.paraSessao();
  assert.deepEqual(Object.keys(s).sort(), ['abertos', 'aberto', 'comImagem', 'indice', 'itens', 'modeloId', 'parada', 'pulados'].sort());
  assert.equal(JSON.stringify(s).includes('corpo'), false);
  const r = FilaEnvio.restaurar(JSON.parse(JSON.stringify(s)));
  assert.equal(r.indice, 1); assert.equal(r.aberto, true); assert.equal(r.modeloId, 'm1'); assert.equal(r.comImagem, false, 'a imagem nunca é restaurada');
  for (const ruim of [null, {}, { itens: [] }, { itens: [{ clienteId: 1 }] }, { ...s, indice: 99 }, { ...s, abertos: -1 }]) assert.equal(FilaEnvio.restaurar(ruim), null);
});

test('toString não expõe ids de cliente', () => {
  assert.doesNotMatch(String(FilaEnvio.criar(it('cliente-secreto'))), /secreto/);
});
