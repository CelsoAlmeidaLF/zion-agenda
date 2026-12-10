import test from 'node:test';
import assert from 'node:assert/strict';
import { validarModelo, modelosIniciais, TITULO_MAX, CORPO_MAX } from '../../../../src/domain/mensagens/modelo-mensagem.js';
import { Mensagem } from '../../../../src/domain/mensagens/mensagem.js';

test('modelos iniciais: Confirmação, Lembrete, Aniversário e Promoção, com ids fixos e válidos', () => {
  const m = modelosIniciais();
  assert.deepEqual(m.map((x) => x.titulo), ['Confirmação de horário', 'Lembrete de horário', 'Aniversário', 'Promoção']);
  assert.equal(new Set(m.map((x) => x.id)).size, 4);
  for (const x of m) { assert.ok(x.corpo.length <= CORPO_MAX); assert.ok(x.titulo.length <= TITULO_MAX); validarModelo(x, [], x.id); }
  assert.ok(Mensagem.usaHorario(m[0].corpo) && Mensagem.usaHorario(m[1].corpo));
  assert.equal(Mensagem.usaHorario(m[2].corpo), false);
});

test('validarModelo: apara, exige título e texto, respeita limites e recusa título repetido (outro id)', () => {
  assert.deepEqual(validarModelo({ titulo: '  Oi  ', corpo: ' texto ' }), { titulo: 'Oi', corpo: 'texto' });
  assert.equal(((f) => { try { f(); } catch (e) { return e.campo; } })(() => validarModelo({ titulo: 'A', corpo: 'x' })), 'titulo');
  assert.equal(((f) => { try { f(); } catch (e) { return e.campo; } })(() => validarModelo({ titulo: 'Ok', corpo: '   ' })), 'corpo');
  assert.throws(() => validarModelo({ titulo: 'T'.repeat(61), corpo: 'x' }), /até 60/);
  assert.throws(() => validarModelo({ titulo: 'Ok', corpo: 'x'.repeat(1001) }), /até 1000/);
  const ex = [{ id: 'a', titulo: 'Promoção' }];
  assert.throws(() => validarModelo({ titulo: ' promoção ', corpo: 'x' }, ex), /Já existe/);
  assert.doesNotThrow(() => validarModelo({ titulo: 'Promoção', corpo: 'x' }, ex, 'a'));
});
