import test from 'node:test';
import assert from 'node:assert/strict';
import { PlanilhasNavegador } from '../../../src/infrastructure/planilhas/planilhas.adapter.js';
import { CifraBackupWebCrypto } from '../../../src/infrastructure/seguranca/cifra-backup.adapter.js';
import { InstalacaoPwa } from '../../../src/infrastructure/navegador/instalacao-pwa.adapter.js';
import { ArmazenamentoPersistenteNavegador } from '../../../src/infrastructure/navegador/armazenamento-persistente.adapter.js';
import { ContatosNavegador } from '../../../src/infrastructure/navegador/contatos-celular.port-adapter.js';
import { registrarServiceWorker } from '../../../src/infrastructure/navegador/service-worker.registro.js';
import { ErroBackup as ErroDoDominio } from '../../../src/domain/seguranca/erro-backup.js';
import { ErroBackup as ErroDaInfra } from '../../../src/infrastructure/seguranca/backup-cifrado.js';

const arquivo = (nome, texto) => ({ name: nome, size: texto.length, arrayBuffer: async () => new TextEncoder().encode(texto).buffer });

test('PlanilhasNavegador.lerArquivo: CSV, JSON de clientes (e chaves proibidas) e vCard viram linhas', async () => {
  const p = new PlanilhasNavegador();
  assert.deepEqual(await p.lerArquivo(arquivo('c.csv', 'nome;celular\nAna;11999990000\n'), 'servicos'), [['nome', 'celular'], ['Ana', '11999990000']]);
  const j = await p.lerArquivo(arquivo('c.json', JSON.stringify({ clientes: [{ nome: 'Rita', telefone: '1188887777', obs: 'x' }] })), 'clientes');
  assert.deepEqual(j[0], ['nome', 'celular', 'aniversario', 'observacoes', 'criado_em']); assert.deepEqual(j[1].slice(0, 2), ['Rita', '1188887777']);
  await assert.rejects(p.lerArquivo(arquivo('c.json', '{lixo'), 'clientes'), /Arquivo JSON inválido\./);
  await assert.rejects(p.lerArquivo(arquivo('c.json', '{"clientes":[],"__proto__":{"x":1}}'), 'clientes'), /chaves não permitidas/);
  await assert.rejects(p.lerArquivo(arquivo('c.json', '{"x":1}'), 'clientes'), /JSON sem lista de clientes\./);
  const v = await p.lerArquivo(arquivo('c.vcf', 'BEGIN:VCARD\nVERSION:3.0\nFN:Maria Souza\nTEL;TYPE=CELL:(11) 98888-7777\nEND:VCARD\n'), 'clientes');
  assert.ok(v.length >= 2);
});

test('PlanilhasNavegador: modelos CSV e Excel; tipo inexistente devolve null', () => {
  const p = new PlanilhasNavegador();
  const m = p.gerarModeloCsv('clientes'); assert.ok(m.texto.length > 5); assert.match(m.arquivo, /\.csv$/); assert.ok(m.rotulo);
  assert.equal(p.gerarModeloCsv('nada'), null); assert.equal(p.gerarModeloCsv('__proto__'), null);
  const x = p.gerarModeloXlsx(); assert.ok(x instanceof Uint8Array); assert.equal(x[0], 0x50); assert.equal(x[1], 0x4B);
});

test('CifraBackupWebCrypto: ida e volta com senha, envelope validado e senha errada com ErroBackup.senhaErrada; ErroBackup é um só', async () => {
  const c = new CifraBackupWebCrypto({ appVersion: '9.9.9' });
  assert.equal(c.envelopeDe('{"v":5}'), null);
  const texto = JSON.stringify({ v: 5, a: 'ç' }), env = await c.cifrar(texto, 'frase secreta do estudio');
  const o = c.envelopeDe(env); assert.ok(o); assert.equal(o.app, '9.9.9'); c.validarEnvelope(o);
  assert.equal(await c.decifrar(o, 'frase secreta do estudio'), texto);
  await assert.rejects(c.decifrar(o, 'outra senha'), (e) => e instanceof ErroDoDominio && e.senhaErrada === true);
  assert.equal(ErroDoDominio, ErroDaInfra);
  assert.throws(() => c.validarEnvelope({ ...o, versao: 2 }), ErroDoDominio);
});

test('InstalacaoPwa: guarda o beforeinstallprompt, avisa os ouvintes, instala uma vez e limpa no appinstalled', async () => {
  const ouvintes = {}, janela = { addEventListener: (n, f) => { ouvintes[n] = f; } };
  const i = new InstalacaoPwa({ janela }), avisos = []; i.aoMudar((e) => avisos.push(e));
  assert.equal(i.podeInstalar(), false);
  let prevenido = false, pedido = false;
  ouvintes.beforeinstallprompt({ preventDefault: () => { prevenido = true; }, prompt: async () => { pedido = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  assert.equal(prevenido, true); assert.equal(i.podeInstalar(), true);
  await i.instalar(); assert.equal(pedido, true); assert.equal(i.podeInstalar(), false); await i.instalar();
  ouvintes.beforeinstallprompt({ preventDefault() {}, prompt: async () => { throw new Error('recusou'); }, userChoice: Promise.resolve({}) }); await i.instalar();
  ouvintes.appinstalled(); assert.deepEqual(avisos, ['instalavel', 'instalavel', 'instalado']);
  assert.equal(i.jaInstalado(), false, 'fora do navegador (sem matchMedia) não está instalado');
});

test('ArmazenamentoPersistenteNavegador: lê persisted, pede persist e trata navegador sem a API', async () => {
  const guardado = globalThis.navigator, pr = new ArmazenamentoPersistenteNavegador();
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { storage: { persisted: async () => true, persist: async () => false } }, configurable: true });
    assert.equal(await pr.estaProtegido(), true); assert.equal(await pr.pedirProtecao(), false); pr.pedirSilencioso();
    Object.defineProperty(globalThis, 'navigator', { value: { storage: {} }, configurable: true });
    assert.equal(await pr.estaProtegido(), 'indisponivel'); await assert.rejects(pr.pedirProtecao(), /não permite pedir proteção/); pr.pedirSilencioso();
    Object.defineProperty(globalThis, 'navigator', { value: { storage: { persisted: async () => { throw new Error('x'); } } }, configurable: true });
    assert.equal(await pr.estaProtegido(), 'indisponivel');
  } finally { Object.defineProperty(globalThis, 'navigator', { value: guardado, configurable: true }); }
});

test('ContatosNavegador e registrarServiceWorker: sem as APIs do navegador, nada quebra', () => {
  const c = new ContatosNavegador();
  assert.equal(c.suporta(), false); assert.equal(c.classificarErro(Object.assign(new Error('x'), { name: 'NotAllowedError' })), 'permissao');
  const ouvintes = {}, janela = { navigator: { serviceWorker: { register: () => Promise.reject(new Error('x')) } }, location: { protocol: 'https:' }, addEventListener: (n, f) => { ouvintes[n] = f; } };
  registrarServiceWorker(janela); assert.equal(typeof ouvintes.load, 'function'); ouvintes.load();
  const ouv2 = {}; registrarServiceWorker({ navigator: janela.navigator, location: { protocol: 'file:' }, addEventListener: (n, f) => { ouv2[n] = f; } }); assert.deepEqual(ouv2, {});
  registrarServiceWorker({ navigator: {}, location: { protocol: 'https:' }, addEventListener: () => assert.fail('sem SW não registra') });
});
