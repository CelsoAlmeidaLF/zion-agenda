import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../../duplas/montar-cadastros.js';
import { horarioPadrao } from '../../../../src/domain/estado/estado-inicial.js';

const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

test('salvarHorario valida e grava; erro não altera o que estava gravado', () => {
  const { configuracao, estado } = montarCadastros();
  const h = horarioPadrao(); h.passo = 30; h.dias[2].aberto = false;
  const r = configuracao.salvarHorario(h); assert.equal(estado.db.config.horario, r); assert.equal(r.passo, 30); assert.equal(r.dias[2].aberto, false);
  assert.equal(msg(() => configuracao.salvarHorario({ passo: 7, dias: [] })), 'Escolha o intervalo da grade: 15, 30 ou 60 minutos.'); assert.equal(estado.db.config.horario.passo, 30);
});

test('periodicidade das comissões e lembrete de backup aceitam só as opções do catálogo', () => {
  const { configuracao, estado } = montarCadastros();
  for (const p of ['semanal', 'quinzenal', 'mensal']) { configuracao.salvarPeriodoComissao(p); assert.equal(estado.db.config.comissaoPeriodo, p); }
  for (const p of ['anual', 'toString', undefined]) assert.equal(msg(() => configuracao.salvarPeriodoComissao(p)), 'Escolha semanal, quinzenal ou mensal.');
  for (const d of [0, 7, 15, 30]) { configuracao.salvarLembreteBackup(d); assert.equal(estado.db.config.lembreteBackupDias, d); }
  for (const d of [1, '7', null]) assert.equal(msg(() => configuracao.salvarLembreteBackup(d)), 'Escolha 7, 15 ou 30 dias, ou desligue o lembrete.');
});

test('identificação: mínimo de 2, corta em 60 e preserva horário e periodicidade', () => {
  const { configuracao, estado } = montarCadastros();
  const horario = estado.db.config.horario, periodo = estado.db.config.comissaoPeriodo;
  assert.equal(msg(() => configuracao.salvarIdentificacao({ estabelecimento: 'A', usuario: 'x' })), 'Informe o nome do estabelecimento.');
  configuracao.salvarIdentificacao({ estabelecimento: 'x'.repeat(70), usuario: 'y'.repeat(70) });
  assert.equal(estado.db.config.estabelecimento.length, 60); assert.equal(estado.db.config.usuario.length, 60);
  assert.equal(estado.db.config.horario, horario); assert.equal(estado.db.config.comissaoPeriodo, periodo);
});
