import test from 'node:test';
import assert from 'node:assert/strict';
import { PoliticaDePin, MINUTOS_OPCOES, MINUTOS_PADRAO, TENTATIVAS_LIVRES, ESPERAS_S, PIN_FRACO } from '../../../../src/domain/seguranca/politica-pin.js';
import { validarSenhaBackup, SENHA_BACKUP_MIN } from '../../../../src/domain/seguranca/politica-senha-backup.js';
import { SEG_PIN_ITER, BACKUP_ITER, BACKUP_ITER_MIN, BACKUP_ITER_MAX, BACKUP_FORMATO } from '../../../../src/domain/seguranca/parametros-cripto.js';

test('parametros-cripto: valores da 0.8.0 (mudar quebra PIN e backups existentes; revisão do Pedro)', () => {
  assert.equal(SEG_PIN_ITER, 600000);
  assert.equal(BACKUP_ITER, 1000000); assert.equal(BACKUP_ITER_MIN, 100000); assert.equal(BACKUP_ITER_MAX, 3000000);
  assert.equal(BACKUP_FORMATO, 'zion-agenda-backup-cifrado');
});

test('RN-41: validarNovo aceita 6 números e recusa formato errado', () => {
  assert.equal(PoliticaDePin.validarNovo('820417'), '');
  for (const ruim of ['12345', '1234567', 'abcdef', '12 456', '']) assert.equal(PoliticaDePin.validarNovo(ruim), 'O PIN tem exatamente 6 números.');
});

test('RN-41: validarNovo recusa PIN fraco (repetido, sequência, par/trio repetido)', () => {
  for (const fraco of ['111111', '123456', '654321', '121212', '123123', '987654', '012345', '000000']) {
    assert.match(PoliticaDePin.validarNovo(fraco), /fácil de adivinhar/, fraco);
  }
  assert.equal(PIN_FRACO.test('820417'), false);
});

test('RN-42: esperaMs só vale depois das tentativas livres e respeita o teto (relógio adiantado)', () => {
  assert.equal(PoliticaDePin.esperaMs({ falhas: TENTATIVAS_LIVRES - 1, ate: 99999 }, 0), 0);
  assert.equal(PoliticaDePin.esperaMs({ falhas: 5, ate: 10000 }, 4000), 6000);
  assert.equal(PoliticaDePin.esperaMs({ falhas: 5, ate: 1000 }, 4000), 0);
  assert.equal(PoliticaDePin.esperaMs({ falhas: 9, ate: 1e15 }, 0), ESPERAS_S.at(-1) * 1000);
});

test('RN-42: registrarFalha conta e escala a espera (30 s, 1, 5, 15, 30 min, teto)', () => {
  const est = { falhas: 0, ate: 0 };
  for (let i = 1; i <= 4; i++) { PoliticaDePin.registrarFalha(est, 1000); assert.equal(est.ate, 0); }
  assert.equal(PoliticaDePin.registrarFalha(est, 1000), est); // devolve o mesmo objeto (muta)
  assert.equal(est.ate, 1000 + 30000);
  PoliticaDePin.registrarFalha(est, 0); assert.equal(est.ate, 60000);
  PoliticaDePin.registrarFalha(est, 0); assert.equal(est.ate, 300000);
  PoliticaDePin.registrarFalha(est, 0); assert.equal(est.ate, 900000);
  PoliticaDePin.registrarFalha(est, 0); assert.equal(est.ate, 1800000);
  PoliticaDePin.registrarFalha(est, 0); assert.equal(est.ate, 1800000); // teto
});

test('formatarEspera: segundos e minutos', () => {
  assert.equal(PoliticaDePin.formatarEspera(45000), '45 s');
  assert.equal(PoliticaDePin.formatarEspera(150000), '2 min 30 s');
  assert.equal(PoliticaDePin.formatarEspera(120000), '2 min');
  assert.equal(PoliticaDePin.formatarEspera(100), '1 s');
});

test('opções de bloqueio automático e padrão', () => {
  assert.deepEqual([...MINUTOS_OPCOES], [1, 5, 15, 30, 0]);
  assert.equal(MINUTOS_PADRAO, 5);
  assert.throws(() => { MINUTOS_OPCOES.push(9); }, TypeError);
});

test('RN-44: validarSenhaBackup recusa curta, longa, repetida e só números; aceita frase', () => {
  assert.equal(SENHA_BACKUP_MIN, 10);
  assert.match(validarSenhaBackup('curta'), /pelo menos 10/);
  assert.match(validarSenhaBackup('x'.repeat(201)), /longa demais/);
  assert.match(validarSenhaBackup('aaaaaaaaaaaa'), /mesmo caractere/);
  assert.match(validarSenhaBackup('1234567890123'), /só números/i);
  assert.equal(validarSenhaBackup('minha frase longa 7'), '');
});
