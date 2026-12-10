import test from 'node:test';
import assert from 'node:assert/strict';
import { ConferirPinUseCase } from '../../../../src/application/use-cases/seguranca/conferir-pin.use-case.js';
import { DefinirPinUseCase } from '../../../../src/application/use-cases/seguranca/definir-pin.use-case.js';
import { DesligarPinUseCase } from '../../../../src/application/use-cases/seguranca/desligar-pin.use-case.js';
import { AlternarBackupSenhaUseCase } from '../../../../src/application/use-cases/seguranca/alternar-backup-senha.use-case.js';
import { AlternarBiometriaUseCase, DesbloquearPorBiometriaUseCase } from '../../../../src/application/use-cases/seguranca/biometria.use-cases.js';
import { EsqueciPinUseCase } from '../../../../src/application/use-cases/seguranca/esqueci-pin.use-case.js';
import { CofreBloqueioPort } from '../../../../src/application/ports/cofre-bloqueio.port.js';
import { CriptoPinPort } from '../../../../src/application/ports/cripto-pin.port.js';
import { BiometriaPort } from '../../../../src/application/ports/biometria.port.js';

/** cofre em memória; `falharAoGravar` simula armazenamento cheio */
class CofreFalso extends CofreBloqueioPort {
  est = null; falharAoGravar = false; log = [];
  ler() { return this.est && structuredClone(this.est); }
  novo() { return { v: 1, pin: null, bio: null, minutos: 5, backupSenha: false, falhas: 0, ate: 0 }; }
  gravar(e) { if (this.falharAoGravar) throw new Error('cheio'); this.est = structuredClone(e); this.log.push('gravar'); }
  gravarFalha(e) { this.est = structuredClone(e); this.log.push('gravarFalha'); }
  registrarAcerto(e) { this.est = { ...structuredClone(e), falhas: 0, ate: 0 }; this.log.push('acerto'); }
  zerarMemoria() { this.log.push('zerar'); }
}
class CriptoFalsa extends CriptoPinPort {
  constructor(certo = '820417') { super(); this.certo = certo; this.log = []; }
  async conferir(pin) { this.log.push('conferir'); return pin === this.certo; }
  async novoVerificador(pin) { return { iter: 600000, salt: 's', hash: `h-${pin}` }; }
}
class BioFalsa extends BiometriaPort {
  ok = true; criou = 'cred1';
  async criar() { return this.criou; }
  async verificar() { return this.ok; }
}
const comPin = (extra = {}) => { const c = new CofreFalso(); c.est = { ...c.novo(), pin: { iter: 600000, salt: 's', hash: 'h' }, ...extra }; return c; };
const agoraMs = () => 1000;

test('portas: métodos não implementados lançam ErroNaoImplementado', async () => {
  const c = new CofreBloqueioPort();
  for (const m of ['ler', 'novo', 'zerarMemoria']) assert.throws(() => c[m](), /não implementado|CofreBloqueioPort/i);
  for (const m of ['gravar', 'gravarFalha', 'registrarAcerto']) assert.throws(() => c[m]({}), /CofreBloqueioPort/);
  await assert.rejects(new CriptoPinPort().conferir('1', {}), /CriptoPinPort/);
  await assert.rejects(new CriptoPinPort().novoVerificador('1'), /CriptoPinPort/);
  for (const m of ['disponivel', 'criar', 'verificar']) await assert.rejects(new BiometriaPort()[m]('x'), /BiometriaPort/);
});

test('ConferirPin: sem cofre ou sem PIN libera; cofre corrompido trava com a mensagem de Esqueci o PIN', async () => {
  const cripto = new CriptoFalsa();
  assert.deepEqual(await new ConferirPinUseCase({ cofre: new CofreFalso(), cripto, agoraMs }).executar('x'), { ok: true });
  const semPin = new CofreFalso(); semPin.est = semPin.novo();
  assert.deepEqual(await new ConferirPinUseCase({ cofre: semPin, cripto, agoraMs }).executar('x'), { ok: true });
  const ruim = new CofreFalso(); ruim.est = { corrompido: true, pin: null };
  assert.match((await new ConferirPinUseCase({ cofre: ruim, cripto, agoraMs }).executar('820417')).msg, /ilegível/);
});

test('ConferirPin: formato inválido não conta tentativa; acerto zera; erro conta e avisa quantas restam', async () => {
  const cofre = comPin(), cripto = new CriptoFalsa(), uc = new ConferirPinUseCase({ cofre, cripto, agoraMs });
  assert.equal((await uc.executar('12')).msg, 'Digite os 6 números do PIN.');
  assert.equal(cofre.est.falhas, 0); assert.deepEqual(cripto.log, []);
  const r = await uc.executar('111222');
  assert.equal(r.ok, false); assert.match(r.msg, /Mais 4 tentativas/);
  assert.equal(cofre.est.falhas, 1);
  assert.deepEqual(await uc.executar('820417'), { ok: true });
  assert.equal(cofre.est.falhas, 0);
});

test('ConferirPin (RN-42): a falha é gravada ANTES de derivar o hash', async () => {
  const cofre = comPin(), ordem = [];
  const cripto = { async conferir() { ordem.push(cofre.est.falhas); return false; } };
  await new ConferirPinUseCase({ cofre, cripto, agoraMs }).executar('111222');
  assert.deepEqual(ordem, [1]);
});

test('ConferirPin: na 5a falha fixa a espera; durante a espera nem confere; 1 tentativa restante usa singular', async () => {
  const cofre = comPin({ falhas: 3 }), cripto = new CriptoFalsa(), uc = new ConferirPinUseCase({ cofre, cripto, agoraMs });
  assert.match((await uc.executar('111222')).msg, /Mais 1 tentativa antes/);
  const r = await uc.executar('111222');
  assert.equal(r.espera, 30000); assert.equal(r.curto, 'PIN incorreto.'); assert.match(r.msg, /Aguarde 30 s/);
  const n = cripto.log.length, r2 = await uc.executar('820417');
  assert.equal(r2.ok, false); assert.equal(r2.curto, 'Muitas tentativas erradas.'); assert.equal(cripto.log.length, n); // não derivou
});

test('ConferirPin: conferência simultânea é recusada', async () => {
  const cofre = comPin();
  let solta; const cripto = { conferir: () => new Promise((r) => { solta = r; }) };
  const uc = new ConferirPinUseCase({ cofre, cripto, agoraMs });
  const a = uc.executar('820417');
  assert.equal((await uc.executar('820417')).msg, 'Aguarde a conferência em andamento.');
  solta(true); assert.deepEqual(await a, { ok: true });
});

test('DefinirPin: grava o verificador e zera falhas; preserva opções; cofre corrompido recomeça; falha de gravação avisa', async () => {
  const cofre = comPin({ falhas: 3, ate: 9, minutos: 15, backupSenha: true });
  await new DefinirPinUseCase({ cofre, cripto: new CriptoFalsa() }).executar('820417', { troca: true });
  assert.equal(cofre.est.pin.hash, 'h-820417'); assert.equal(cofre.est.falhas, 0); assert.equal(cofre.est.minutos, 15); assert.equal(cofre.est.backupSenha, true);
  const ruim = new CofreFalso(); ruim.est = { corrompido: true, minutos: 99 };
  await new DefinirPinUseCase({ cofre: ruim, cripto: new CriptoFalsa() }).executar('820417');
  assert.equal(ruim.est.minutos, 5);
  const cheio = new CofreFalso(); cheio.falharAoGravar = true;
  await assert.rejects(new DefinirPinUseCase({ cofre: cheio, cripto: new CriptoFalsa() }).executar('820417'), /NÃO foi ativado/);
});

test('DesligarPin: remove PIN e biometria; sem estado prévio usa cofre novo; erro de gravação avisa', () => {
  const cofre = comPin({ bio: { id: 'x' }, falhas: 2 });
  new DesligarPinUseCase({ cofre }).executar();
  assert.equal(cofre.est.pin, null); assert.equal(cofre.est.bio, null); assert.equal(cofre.est.falhas, 0);
  const vazio = new CofreFalso(); new DesligarPinUseCase({ cofre: vazio }).executar(); assert.equal(vazio.est.pin, null);
  const cheio = comPin(); cheio.falharAoGravar = true;
  assert.throws(() => new DesligarPinUseCase({ cofre: cheio }).executar(), /O PIN continua ligado/);
});

test('AlternarBackupSenha (RN-44): ligar, desligar, consultar e falhas', () => {
  const cofre = new CofreFalso(), uc = new AlternarBackupSenhaUseCase({ cofre });
  assert.equal(uc.ligado(), false);
  uc.ligar(); assert.equal(uc.ligado(), true);
  assert.equal(uc.desligar(), true); assert.equal(uc.ligado(), false);
  const ruim = new CofreFalso(); ruim.est = { corrompido: true };
  assert.throws(() => new AlternarBackupSenhaUseCase({ cofre: ruim }).ligar(), /ilegível/);
  const cheio = new CofreFalso(); cheio.falharAoGravar = true;
  assert.throws(() => new AlternarBackupSenhaUseCase({ cofre: cheio }).ligar(), /Não foi possível gravar/);
  const cheio2 = comPin(); cheio2.falharAoGravar = true;
  assert.equal(new AlternarBackupSenhaUseCase({ cofre: cheio2 }).desligar(), false);
});

test('Biometria (RN-45): estado atual, ativar, cancelar, desligar', async () => {
  const bio = new BioFalsa(), cofre = new CofreFalso(), uc = new AlternarBiometriaUseCase({ cofre, biometria: bio });
  assert.equal(uc.estadoAtual(), 'sem-pin');
  cofre.est = comPin().est; assert.equal(uc.estadoAtual(), 'desligada');
  assert.equal(await uc.ativar(), 'ativada'); assert.equal(uc.estadoAtual(), 'ligada'); assert.deepEqual(cofre.est.bio, { id: 'cred1' });
  assert.equal(uc.desligar(), true); assert.equal(cofre.est.bio, null);
  bio.ok = false; await assert.rejects(uc.ativar(), /não confirmada/);
  bio.ok = true; cofre.est = cofre.novo(); assert.equal(await uc.ativar(), 'pin-inativo');
  const cheio = comPin(); cheio.falharAoGravar = true;
  assert.equal(new AlternarBiometriaUseCase({ cofre: cheio, biometria: bio }).desligar(), false);
});

test('DesbloquearPorBiometria: sem biometria, liberado (zera tentativas) e não confirmada', async () => {
  const bio = new BioFalsa(), cofre = new CofreFalso(), uc = new DesbloquearPorBiometriaUseCase({ cofre, biometria: bio });
  assert.equal(await uc.executar(), 'sem-biometria');
  cofre.est = comPin({ bio: { id: 'c' }, falhas: 2 }).est;
  assert.equal(await uc.executar(), 'liberado'); assert.equal(cofre.est.falhas, 0);
  bio.ok = false; assert.equal(await uc.executar(), 'nao-confirmada');
});

test('EsqueciPin (RN-46): zera a memória do cofre e apaga tudo do app', () => {
  const cofre = new CofreFalso(); let apagou = 0;
  new EsqueciPinUseCase({ repositorio: { apagarTudoDoApp() { apagou++; } }, cofre }).executar();
  assert.deepEqual(cofre.log, ['zerar']); assert.equal(apagou, 1);
});

test('ZA-SEC-04: DefinirPin recusa sobrescrever um PIN existente sem troca confirmada', async () => {
  const cofre = new CofreFalso();
  const uc = new DefinirPinUseCase({ cofre, cripto: new CriptoFalsa() });
  await uc.executar('820417');
  const antes = JSON.stringify(cofre.ler());
  await assert.rejects(uc.executar('999111'), /Já existe um PIN/);
  assert.equal(JSON.stringify(cofre.ler()), antes);
  await uc.executar('999111', { troca: true });
  assert.notEqual(JSON.stringify(cofre.ler()), antes);
});
