import test from 'node:test';
import assert from 'node:assert/strict';
import { DataISO } from '../../../../src/domain/compartilhado/data-iso.js';

test('DataISO.ehValida: só datas que existem no calendário', () => {
  for (const s of ['2026-12-03', '2028-02-29', '2026-01-31', '2000-02-29']) assert.equal(DataISO.ehValida(s), true, s);
  for (const s of ['2027-02-29', '2026-02-31', '2026-13-01', '2026-00-10', '2026-12-3', '03/12/2026', '', null, undefined, 20261203, '1900-02-29']) assert.equal(DataISO.ehValida(s), false, String(s));
});

test('DataISO.somarDias: vira mês, ano e ano bissexto', () => {
  assert.equal(DataISO.somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(DataISO.somarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(DataISO.somarDias('2027-02-28', 1), '2027-03-01');
  assert.equal(DataISO.somarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(DataISO.somarDias('2026-12-03', 0), '2026-12-03');
});

test('DataISO.somarDias: horário de verão não pula nem repete dia (calendário civil)', () => {
  const tz = process.env.TZ;
  process.env.TZ = 'America/New_York'; // tem horário de verão (em 2026: 8/mar e 1/nov)
  try {
    assert.equal(DataISO.somarDias('2026-03-07', 1), '2026-03-08');
    assert.equal(DataISO.somarDias('2026-03-08', 1), '2026-03-09');
    assert.equal(DataISO.somarDias('2026-10-31', 2), '2026-11-02');
    assert.equal(DataISO.somarDias('2026-11-01', -1), '2026-10-31');
  } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});

test('DataISO.deDate / paraDate: ida e volta e dia da semana', () => {
  assert.equal(DataISO.deDate(new Date(2026, 11, 3)), '2026-12-03');
  assert.equal(DataISO.deDate(DataISO.paraDate('2026-02-09')), '2026-02-09');
  assert.equal(DataISO.diaDaSemana('2026-12-06'), 0); // domingo
  assert.equal(DataISO.diaDaSemana('2026-12-03'), 4); // quinta
});

test('DataISO.limpar: data inválida vira o hoje recebido (o domínio não lê o relógio)', () => {
  assert.equal(DataISO.limpar('2026-12-03', '2030-01-01'), '2026-12-03');
  assert.equal(DataISO.limpar('lixo', '2030-01-01'), '2030-01-01');
  assert.equal(DataISO.limpar(undefined, '2030-01-01'), '2030-01-01');
});
