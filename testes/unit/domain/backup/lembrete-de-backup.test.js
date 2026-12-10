import test from 'node:test';
import assert from 'node:assert/strict';

// O bug só aparece em fuso atrás do UTC: fixa Brasília antes de qualquer Date ser usada.
process.env.TZ = 'America/Sao_Paulo';
const {dataLocalDoInstante, lembreteDeBackupVencido} = await import('../../../../src/domain/backup/lembrete-de-backup.js');

test('dataLocalDoInstante: 23h em Brasilia (02h UTC do dia seguinte) continua no dia local', () => {
  assert.equal(dataLocalDoInstante('2026-12-04T02:30:00.000Z'), '2026-12-03');
  assert.equal(dataLocalDoInstante('2026-12-03T15:00:00.000Z'), '2026-12-03');
});

test('dataLocalDoInstante: texto invalido devolve null', () => {
  assert.equal(dataLocalDoInstante('lixo'), null);
});

test('lembreteDeBackupVencido: backup as 23h conta como do dia local, nao do dia UTC seguinte', () => {
  // backup em 03/12 23:30 local = 04/12 02:30 UTC; hoje 10/12 local: 7 dias, nao 6
  const base = {ultimoBackup: '2026-12-04T02:30:00.000Z', hoje: '2026-12-10'};
  assert.equal(lembreteDeBackupVencido({...base, dias: 6}), true);
  assert.equal(lembreteDeBackupVencido({...base, dias: 7}), false);
});

test('lembreteDeBackupVencido: sem backup usa a data do primeiro uso', () => {
  assert.equal(lembreteDeBackupVencido({desde: '2026-11-01', hoje: '2026-12-03', dias: 30}), true);
  assert.equal(lembreteDeBackupVencido({desde: '2026-11-20', hoje: '2026-12-03', dias: 30}), false);
});

test('lembreteDeBackupVencido: referencia ausente ou invalida nao avisa', () => {
  assert.equal(lembreteDeBackupVencido({hoje: '2026-12-03', dias: 30}), false);
  assert.equal(lembreteDeBackupVencido({ultimoBackup: 'lixo', hoje: '2026-12-03', dias: 30}), false);
  assert.equal(lembreteDeBackupVencido({desde: '2026-11-01', hoje: 'x', dias: 30}), false);
});
