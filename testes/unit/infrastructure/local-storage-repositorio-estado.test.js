import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalStorageRepositorioEstado, KEY, OLD_KEY, BAK_KEY, META_KEY, RESCUE_PREFIX } from '../../../src/infrastructure/persistencia/local-storage-repositorio-estado.adapter.js';
import { SincronizacaoAbas } from '../../../src/infrastructure/persistencia/sincronizacao-abas.adapter.js';
import { RepositorioEstadoPort } from '../../../src/application/ports/repositorio-estado.port.js';
import { ErroNaoImplementado } from '../../../src/domain/compartilhado/erros.js';
import { ArmazenamentoFalso } from '../duplas/armazenamento-falso.js';
import { RelogioFixo } from '../duplas/relogio-fixo.js';

const montar = () => { const ls = new ArmazenamentoFalso(); return { ls, repo: new LocalStorageRepositorioEstado({ storage: () => ls, relogio: new RelogioFixo('2026-12-03', '10:00') }) }; };

test('chaves de localStorage são as da 0.8.0 (compatibilidade com os dados reais)', () => {
  assert.deepEqual([KEY, OLD_KEY, BAK_KEY, META_KEY, RESCUE_PREFIX], ['zion-agenda.v1', 'studioAgenda.v1', 'zion-agenda.bak', 'zion-agenda.meta', 'zion-agenda.corrompido.']);
});

test('porta abstrata: todo método lança ErroNaoImplementado', () => {
  const p = new RepositorioEstadoPort();
  for (const m of ['lerBruto', 'revisaoDe', 'gravar', 'removerChaveAntiga', 'guardarResgate', 'guardarCopiaAutomatica', 'temCopiaAutomatica', 'lerCopiaAutomatica', 'lerMeta', 'gravarMeta', 'gravarBruto', 'lerBrutoAtual', 'apagarTudoDoApp']) assert.throws(() => p[m](), ErroNaoImplementado, m);
});

test('lerBruto: prefere a chave atual, cai na antiga e distingue qual', () => {
  const { ls, repo } = montar();
  assert.deepEqual(repo.lerBruto(), { raw: null, chave: 'antiga' });
  ls.setItem(OLD_KEY, 'velho'); assert.deepEqual(repo.lerBruto(), { raw: 'velho', chave: 'antiga' });
  ls.setItem(KEY, 'novo'); assert.deepEqual(repo.lerBruto(), { raw: 'novo', chave: 'atual' });
  ls.falharAoLer = true; assert.throws(() => repo.lerBruto());
});

test('gravar: o campo "rev" fica só no disco; conflito de revisão é recusado sem gravar', () => {
  const { ls, repo } = montar();
  assert.deepEqual(repo.gravar({ v: 5 }, 0), { status: 'ok', rev: 1 });
  assert.deepEqual(JSON.parse(ls.getItem(KEY)), { v: 5, rev: 1 });
  assert.deepEqual(repo.gravar({ v: 5, x: 1 }, 1), { status: 'ok', rev: 2 });
  assert.deepEqual(repo.gravar({ v: 5, x: 2 }, 1), { status: 'conflito-aba' });
  assert.equal(JSON.parse(ls.getItem(KEY)).x, 1);
  ls.falharAoGravar = true; assert.throws(() => repo.gravar({ v: 5 }, 2));
});

test('revisaoDe: 0 para texto sem rev, inválido ou negativo', () => {
  const { repo } = montar();
  assert.equal(repo.revisaoDe('{"rev":4}'), 4);
  for (const t of ['{}', 'lixo', '{"rev":-1}', '{"rev":1.5}', 'null']) assert.equal(repo.revisaoDe(t), 0, t);
});

test('resgate: guarda o texto ilegível, reaproveita a cópia igual e devolve null se não couber', () => {
  const { ls, repo } = montar();
  const k = repo.guardarResgate('texto ruim');
  assert.equal(k, RESCUE_PREFIX + '20261203100000'); assert.equal(ls.getItem(k), 'texto ruim');
  assert.equal(repo.guardarResgate('texto ruim'), k);
  ls.falharAoGravar = true; assert.equal(repo.guardarResgate('outro'), null);
});

test('cópia automática e meta: gravar, ler, tolerar falha e texto inválido', () => {
  const { ls, repo } = montar();
  assert.equal(repo.temCopiaAutomatica(), false); assert.equal(repo.lerCopiaAutomatica(), null);
  assert.equal(repo.guardarCopiaAutomatica('antes-de-restaurar', '{"a":1}'), true);
  assert.deepEqual(repo.lerCopiaAutomatica(), { em: '2026-12-03T10:00:00.000Z', motivo: 'antes-de-restaurar', dados: '{"a":1}' });
  assert.equal(repo.temCopiaAutomatica(), true);
  ls.falharAoGravar = true; assert.equal(repo.guardarCopiaAutomatica('x', 'y'), false); repo.gravarMeta({ a: 1 }); // não lança
  ls.falharAoGravar = false; repo.gravarMeta({ since: '2026-12-03' }); repo.gravarMeta({ lastBackup: 'x' });
  assert.deepEqual(repo.lerMeta(), { since: '2026-12-03', lastBackup: 'x' });
  ls.setItem(META_KEY, 'lixo'); assert.deepEqual(repo.lerMeta(), {});
});

test('removerChaveAntiga e apagarTudoDoApp (Esqueci o PIN): só mexe em chaves do ZION', () => {
  const { ls, repo } = montar();
  for (const k of [KEY, OLD_KEY, BAK_KEY, META_KEY, 'zion-agenda.seg', RESCUE_PREFIX + '1', 'outro-app.v1']) ls.setItem(k, 'x');
  assert.equal(repo.removerChaveAntiga(), true); assert.equal(ls.getItem(OLD_KEY), null);
  repo.apagarTudoDoApp();
  assert.equal(ls.length, 1); assert.equal(ls.getItem('outro-app.v1'), 'x');
});

test('SincronizacaoAbas: só repassa o evento storage da chave de dados do próprio localStorage', () => {
  const ls = new ArmazenamentoFalso(), outro = new ArmazenamentoFalso(), ouvintes = [], recebidos = [];
  const janela = { addEventListener: (n, f) => ouvintes.push([n, f]) };
  new SincronizacaoAbas({ janela, storage: () => ls, unidadeDeTrabalho: { aoGravarOutraAba: (v) => recebidos.push(v) } }).iniciar();
  assert.equal(ouvintes[0][0], 'storage');
  const [, f] = ouvintes[0];
  f({ storageArea: ls, key: KEY, newValue: 'a' }); f({ storageArea: ls, key: 'outra', newValue: 'b' }); f({ storageArea: outro, key: KEY, newValue: 'c' }); f({ storageArea: ls, key: KEY, newValue: null });
  assert.deepEqual(recebidos, ['a', null]);
});
