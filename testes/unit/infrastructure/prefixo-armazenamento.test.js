import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PREFIXO_PRODUCAO, PREFIXO_HOM, prefixoDoCaminho, chavesDe, CHAVES } from '../../../src/infrastructure/persistencia/prefixo-armazenamento.js';
import { LocalStorageCofreBloqueio, SEG_KEY } from '../../../src/infrastructure/seguranca/local-storage-cofre-bloqueio.adapter.js';
import { ArmazenamentoFalso } from '../duplas/armazenamento-falso.js';
import { gerarHom, arquivosPublicados } from '../../../tools/publicar-hom.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('ZA-SEC-02: prefixo pelo caminho: /hom/ usa o de homologação; produção e o resto usam o de produção', () => {
  assert.equal(prefixoDoCaminho('/zion-agenda/hom/'), PREFIXO_HOM);
  assert.equal(prefixoDoCaminho('/zion-agenda/hom/index.html'), PREFIXO_HOM);
  assert.equal(prefixoDoCaminho('/hom'), PREFIXO_HOM);
  for (const c of ['/zion-agenda/', '/', '', '/zion-agenda/homologacao/', '/zion-agenda/chomp/']) assert.equal(prefixoDoCaminho(c), PREFIXO_PRODUCAO, c);
  assert.equal(prefixoDoCaminho(), PREFIXO_PRODUCAO);
});

test('ZA-SEC-02: chavesDe monta todas as chaves do mesmo prefixo (dados, cópia, meta, resgate, PIN)', () => {
  assert.deepEqual({ ...chavesDe(PREFIXO_PRODUCAO) }, { prefixo: 'zion-agenda.', KEY: 'zion-agenda.v1', OLD_KEY: 'studioAgenda.v1', BAK_KEY: 'zion-agenda.bak', META_KEY: 'zion-agenda.meta', RESCUE_PREFIX: 'zion-agenda.corrompido.', SEG_KEY: 'zion-agenda.seg' });
  const h = chavesDe(PREFIXO_HOM);
  assert.equal(h.KEY, 'zion-agenda-hom.v1'); assert.equal(h.SEG_KEY, 'zion-agenda-hom.seg'); assert.equal(h.RESCUE_PREFIX, 'zion-agenda-hom.corrompido.');
  assert.throws(() => { h.KEY = 'x'; }, TypeError); // congelado
  assert.equal(CHAVES.KEY, 'zion-agenda.v1'); // no Node não há location: produção
  assert.equal(SEG_KEY, CHAVES.SEG_KEY);
});

test('ZA-SEC-02: o cofre do PIN grava na chave injetada e não toca na de produção', () => {
  const st = new ArmazenamentoFalso(), hom = new LocalStorageCofreBloqueio({ storage: st, chave: chavesDe(PREFIXO_HOM).SEG_KEY }), prod = new LocalStorageCofreBloqueio({ storage: st });
  hom.gravar({ ...hom.novo(), backupSenha: true });
  assert.notEqual(st.getItem('zion-agenda-hom.seg'), null); assert.equal(st.getItem('zion-agenda.seg'), null);
  assert.equal(hom.ler().backupSenha, true); assert.equal(prod.ler(), null);
});

test('ZA-SEC-02: publicar-hom gera a cópia com prefixo de hom (o módulo gerado resolve chaves de hom) e sem literal de produção', async () => {
  const destino = mkdtempSync(join(tmpdir(), 'hom-'));
  const { arquivos } = gerarHom({ raiz: RAIZ, destino });
  assert.ok(arquivos.includes('sw.js') && arquivos.includes('src/program.js') && arquivos.includes('src/infrastructure/persistencia/prefixo-armazenamento.js'));
  assert.deepEqual(arquivos.sort(), [...new Set(arquivosPublicados(RAIZ))].sort());
  for (const a of arquivos.filter((x) => /\.(js|html|css|webmanifest)$/.test(x))) assert.doesNotMatch(readFileSync(join(destino, a), 'utf8'), /zion-agenda\.(?!js\b|css\b)/, a);
  assert.match(readFileSync(join(destino, 'index.html'), 'utf8'), /\(HOMOLOGAÇÃO\)/);
  writeFileSync(join(destino, 'package.json'), '{"type":"module"}');
  const gerado = await import(pathToFileURL(join(destino, 'src/infrastructure/persistencia/prefixo-armazenamento.js')).href);
  assert.equal(gerado.CHAVES.KEY, 'zion-agenda-hom.v1'); assert.equal(gerado.CHAVES.SEG_KEY, 'zion-agenda-hom.seg');
});

test('ZA-SEC-02: publicar-hom FALHA se um arquivo ainda tiver o literal de produção ou sem destino', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'raiz-'));
  mkdirSync(join(raiz, 'src/infrastructure/persistencia'), { recursive: true });
  writeFileSync(join(raiz, 'sw.js'), "const SHELL = ['./', './index.html', './src/x.js', './src/infrastructure/persistencia/prefixo-armazenamento.js', './faltando.js'];");
  writeFileSync(join(raiz, 'index.html'), '<title>ZION Agenda</title>');
  writeFileSync(join(raiz, 'src/x.js'), "localStorage.getItem('zion-agenda.seg')");
  cpSync(join(RAIZ, 'src/infrastructure/persistencia/prefixo-armazenamento.js'), join(raiz, 'src/infrastructure/persistencia/prefixo-armazenamento.js'));
  assert.throws(() => gerarHom({ raiz, destino: mkdtempSync(join(tmpdir(), 'saida-')) }), (e) => /sobrou o literal/.test(e.message) && /src\/x\.js/.test(e.message) && /não existe: faltando\.js/.test(e.message));
  assert.throws(() => gerarHom({ raiz }), /Informe a pasta de destino/);
});

test('ZA-SEC-06: a chave antiga é por ambiente: produção studioAgenda.v1, hom zion-agenda-hom.antigo', () => {
  assert.equal(chavesDe(PREFIXO_PRODUCAO).OLD_KEY, 'studioAgenda.v1');
  assert.equal(chavesDe(PREFIXO_HOM).OLD_KEY, 'zion-agenda-hom.antigo');
  assert.equal(CHAVES.OLD_KEY, 'studioAgenda.v1'); // no Node: produção
});

test('ZA-SEC-06/07: a cópia hom não tem a chave antiga de produção e o sw.js da cópia fixa zionhom-', async () => {
  const destino = mkdtempSync(join(tmpdir(), 'hom2-'));
  gerarHom({ raiz: RAIZ, destino });
  writeFileSync(join(destino, 'package.json'), '{"type":"module"}');
  const gerado = await import(pathToFileURL(join(destino, 'src/infrastructure/persistencia/prefixo-armazenamento.js')).href);
  assert.equal(gerado.CHAVES.OLD_KEY, 'zion-agenda-hom.antigo');
  const sw = readFileSync(join(destino, 'sw.js'), 'utf8');
  assert.match(sw, /^const PREFIXO = 'zionhom-';/m);
  assert.doesNotMatch(sw, /self\.location\.pathname/);
  assert.doesNotMatch(readFileSync(join(destino, 'src/infrastructure/persistencia/local-storage-repositorio-estado.adapter.js'), 'utf8'), /studioAgenda/);
});

test('ZA-SEC-06/07: publicar-hom FALHA com studioAgenda.v1 plantado ou sem a linha const PREFIXO no sw.js', () => {
  const montar = (sw, extra) => {
    const raiz = mkdtempSync(join(tmpdir(), 'raiz2-'));
    mkdirSync(join(raiz, 'src/infrastructure/persistencia'), { recursive: true });
    writeFileSync(join(raiz, 'sw.js'), sw);
    writeFileSync(join(raiz, 'index.html'), '<title>ZION Agenda</title>');
    writeFileSync(join(raiz, 'src/x.js'), extra);
    cpSync(join(RAIZ, 'src/infrastructure/persistencia/prefixo-armazenamento.js'), join(raiz, 'src/infrastructure/persistencia/prefixo-armazenamento.js'));
    return raiz;
  };
  const SHELL = "const SHELL = ['./', './index.html', './src/x.js', './src/infrastructure/persistencia/prefixo-armazenamento.js'];";
  const ok = `const PREFIXO = 'a';\n${SHELL}`;
  assert.throws(() => gerarHom({ raiz: montar(ok, "localStorage.removeItem('studioAgenda.v1')"), destino: mkdtempSync(join(tmpdir(), 's-')) }), /src\/x\.js: sobrou o literal/);
  assert.throws(() => gerarHom({ raiz: montar(SHELL, '//'), destino: mkdtempSync(join(tmpdir(), 's-')) }), /const PREFIXO.*não encontrada/);
  assert.doesNotThrow(() => gerarHom({ raiz: montar(ok, '//'), destino: mkdtempSync(join(tmpdir(), 's-')) }));
});

test('HOM-03: publicar-hom falho NÃO deixa a pasta de destino (nem temporária); sucesso substitui o destino antigo', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'raiz3-'));
  mkdirSync(join(raiz, 'src/infrastructure/persistencia'), { recursive: true });
  writeFileSync(join(raiz, 'sw.js'), "const PREFIXO = 'a';\nconst SHELL = ['./', './index.html', './src/x.js', './src/infrastructure/persistencia/prefixo-armazenamento.js'];");
  writeFileSync(join(raiz, 'index.html'), '<title>ZION Agenda</title>');
  cpSync(join(RAIZ, 'src/infrastructure/persistencia/prefixo-armazenamento.js'), join(raiz, 'src/infrastructure/persistencia/prefixo-armazenamento.js'));
  const pai = mkdtempSync(join(tmpdir(), 'pai-')), destino = join(pai, 'hom');
  writeFileSync(join(raiz, 'src/x.js'), "localStorage.getItem('studioAgenda.v1')");
  assert.throws(() => gerarHom({ raiz, destino }), /sobrou o literal/);
  assert.deepEqual(readdirSync(pai), [], 'nada ficou: nem hom/ nem o diretório temporário');
  writeFileSync(join(raiz, 'src/x.js'), '//');
  mkdirSync(destino); writeFileSync(join(destino, 'velho.txt'), 'x');
  gerarHom({ raiz, destino });
  assert.deepEqual(readdirSync(pai), ['hom']); assert.ok(readdirSync(destino).includes('index.html')); assert.ok(!readdirSync(destino).includes('velho.txt'));
});

test('HOM-02: EH_HOMOLOGACAO só vale para o caminho /hom/ (fora do navegador: produção)', async () => {
  const { EH_HOMOLOGACAO, prefixoDoCaminho, PREFIXO_HOM } = await import('../../../src/infrastructure/persistencia/prefixo-armazenamento.js');
  assert.equal(EH_HOMOLOGACAO, false);
  assert.equal(prefixoDoCaminho('/zion-agenda/hom/index.html'), PREFIXO_HOM);
});
