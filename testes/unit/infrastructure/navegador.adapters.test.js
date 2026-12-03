import test from 'node:test';
import assert from 'node:assert/strict';
import { RelogioSistema } from '../../../src/infrastructure/navegador/relogio-sistema.adapter.js';
import { GeradorIdCripto } from '../../../src/infrastructure/navegador/gerador-id-cripto.adapter.js';
import { Relogio } from '../../../src/domain/compartilhado/relogio.js';
import { GeradorDeId } from '../../../src/domain/compartilhado/gerador-id.js';
import { DataISO } from '../../../src/domain/compartilhado/data-iso.js';

test('RelogioSistema: é um Relogio e lê o relógio a cada chamada', () => {
  const r = new RelogioSistema();
  assert.ok(r instanceof Relogio);
  assert.equal(r.hoje(), DataISO.deDate(new Date()));
  assert.match(r.agoraHHMM(), /^([01]\d|2[0-3]):[0-5]\d$/);
  assert.ok(r.agoraMin() >= 0 && r.agoraMin() < 1440);
  assert.match(r.agoraIso(), /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(Math.abs(r.agoraMs() - Date.now()) < 1000);
});

test('GeradorIdCripto: ids válidos para o esquema (/^[A-Za-z0-9_-]{1,40}$/) e sem repetição', () => {
  const g = new GeradorIdCripto();
  assert.ok(g instanceof GeradorDeId);
  const vistos = new Set();
  for (let i = 0; i < 2000; i++) { const id = g.novo(); assert.match(id, /^[A-Za-z0-9_-]{1,40}$/); vistos.add(id); }
  assert.equal(vistos.size, 2000);
});
