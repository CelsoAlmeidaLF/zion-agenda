import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCasos } from '../duplas/montar-casos.js';
import { SessaoDeBloqueio } from '../../../src/application/estado/sessao-de-bloqueio.js';
import { ExportarBackupUseCase, ExportarDadosOriginaisUseCase, ExportarCopiaAutomaticaUseCase, RegistrarBackupExportadoUseCase } from '../../../src/application/use-cases/backup/exportar-backup.use-cases.js';
import { AbrirBackupUseCase } from '../../../src/application/use-cases/backup/abrir-backup.use-case.js';
import { RestaurarBackupUseCase } from '../../../src/application/use-cases/backup/restaurar-backup.use-case.js';
import { ApagarTudoUseCase } from '../../../src/application/use-cases/backup/apagar-tudo.use-case.js';
import { ComecarVazioUseCase } from '../../../src/application/use-cases/backup/comecar-vazio.use-case.js';
import { CarregarDemoUseCase } from '../../../src/application/use-cases/backup/carregar-demo.use-case.js';
import { LerPlanilhaUseCase, PlanejarImportacaoPlanilhaUseCase, AplicarImportacaoPlanilhaUseCase, BaixarModeloPlanilhaUseCase } from '../../../src/application/use-cases/importacao/importacao.use-cases.js';
import { DadosDemoPadrao } from '../../../src/infrastructure/demo/dados-demo.js';
import { ErroBackup } from '../../../src/domain/seguranca/erro-backup.js';
import { CifraBackupPort } from '../../../src/application/ports/cifra-backup.port.js';
import { PlanilhasPort } from '../../../src/application/ports/planilhas.port.js';
import { estadoVazio } from '../../../src/domain/estado/estado-inicial.js';

const erro = (fn) => { try { fn(); return null; } catch (e) { return e; } };
const erroAsync = async (fn) => { try { await fn(); return null; } catch (e) { return e; } };

test('ExportarBackup: texto indentado e nome com a data; base bloqueada exporta o texto original; sem texto, null', () => {
  const c = montarCasos();
  const caso = new ExportarBackupUseCase({ estado: c.estado, relogio: c.relogio });
  const r = caso.executar(); assert.equal(r.nome, 'zion-agenda-backup-2026-12-03.json'); assert.equal(r.texto, JSON.stringify(c.estado.db, null, 2));
  c.estado.locked = { motivo: 'dados', raw: '{lixo', erro: 'x', resgate: null };
  assert.deepEqual(caso.executar(), { texto: '{lixo', nome: 'zion-agenda-dados-originais-2026-12-03.json' });
  assert.deepEqual(new ExportarDadosOriginaisUseCase({ estado: c.estado, relogio: c.relogio }).executar(), { texto: '{lixo', nome: 'zion-agenda-dados-originais-2026-12-03.json' });
  c.estado.locked = { motivo: 'storage', raw: null, erro: '', resgate: null };
  assert.equal(caso.executar(), null); assert.equal(new ExportarDadosOriginaisUseCase({ estado: c.estado, relogio: c.relogio }).executar(), null);
});

test('ExportarCopiaAutomatica: dados em texto ou objeto, nome com a data; sem cópia ou ilegível devolve null', () => {
  const c = montarCasos(), caso = new ExportarCopiaAutomaticaUseCase({ repositorio: c.repositorio });
  assert.equal(caso.executar(), null);
  c.repositorio.guardarCopiaAutomatica('antes-de-restaurar', '{"a":1}');
  assert.deepEqual(caso.executar(), { texto: '{"a":1}', nome: 'zion-agenda-copia-automatica-2026-12-03.json' });
  c.repositorio.guardarCopiaAutomatica('x', { a: 2 }); assert.equal(caso.executar().texto, '{"a":2}');
});

test('RegistrarBackupExportado: grava lastBackup, adia o lembrete e emite backup.exportado', () => {
  const c = montarCasos();
  new RegistrarBackupExportadoUseCase({ estado: c.estado, repositorio: c.repositorio, bus: c.bus, relogio: c.relogio }).executar({ comSenha: true });
  assert.equal(c.repositorio.meta.lastBackup, '2026-12-03T10:00:00.000Z'); assert.equal(c.estado.lembreteAdiado, true);
  assert.deepEqual(c.eventos.at(-1).dados, { comSenha: true }); assert.equal(c.eventos.at(-1).nome, 'backup.exportado');
});

class CifraFalsa extends CifraBackupPort {
  envelopeDe(t) { return t.startsWith('CIFRADO:') ? { texto: t.slice(8) } : null; }
  validarEnvelope(e) { if (e.texto === 'ruim') throw new ErroBackup('envelope ruim'); }
}

test('AbrirBackup: backup em claro passa direto; cifrado valida o envelope e pede a senha à tela', async () => {
  const caso = new AbrirBackupUseCase({ cifra: new CifraFalsa() });
  assert.equal(await caso.executar('{"v":5}', async () => { throw new Error('não deveria pedir senha'); }), '{"v":5}');
  assert.equal(await caso.executar('CIFRADO:ok', async (env) => `aberto:${env.texto}`), 'aberto:ok');
  assert.match((await erroAsync(() => caso.executar('CIFRADO:ruim', async () => ''))).message, /envelope ruim/);
});

function restaurador(c) { return new RestaurarBackupUseCase({ estado: c.estado, uow: c.uow, repositorio: c.repositorio, validador: c.validador, sessao: c.sessao, bus: c.bus, relogio: c.relogio }); }

test('RestaurarBackup.preparar: recusa app trancado, arquivo grande, JSON inválido e esquema inválido, com as mensagens da 0.8.0', () => {
  const c = montarCasos(), caso = restaurador(c), texto = JSON.stringify(estadoVazio());
  const ok = caso.preparar(texto, 100); assert.equal(ok.resumo, '0 clientes, 0 agendamentos, 0 fechamentos');
  c.sessao.bloqueado = true; assert.equal(erro(() => caso.preparar(texto)).message, 'O app está trancado. Digite o PIN primeiro.'); c.sessao.bloqueado = false;
  assert.equal(erro(() => caso.preparar(texto, 21e6)).message, 'Arquivo grande demais para ser um backup do ZION Agenda.');
  assert.equal(erro(() => caso.preparar('{lixo')).message, 'Arquivo de backup inválido. Nada foi alterado.');
  assert.match(erro(() => caso.preparar(JSON.stringify({ ...estadoVazio(), clientes: 'x' }))).message, /^Backup recusado: .* Nada foi alterado\.$/);
  assert.equal(erro(() => caso.preparar(JSON.stringify({ v: 5, __proto__x: 1 }))) !== null, true);
});

test('RestaurarBackup.executar: guarda a cópia, troca, grava e emite estado.substituido; com falha ao exibir, reverte', async () => {
  const c = montarCasos(), caso = restaurador(c), antes = c.estado.db, novo = estadoVazio(); novo.clientes.push({ id: 'cx', nome: 'Nova', tel: '(11) 90000-0000', obs: '', criadoEm: '2026-12-03', aniversario: '' });
  const calls = [];
  const ok = await caso.executar(novo, { confirmarBaixarCopia: async () => true, exportarAgora: async () => true, aoTrocar: () => calls.push('trocou'), aoReverter: () => calls.push('reverteu') });
  assert.equal(ok, true); assert.equal(c.estado.db.clientes[0].id, 'cx'); assert.equal(c.repositorio.copia.motivo, 'antes-de-restaurar');
  assert.equal(JSON.parse(c.repositorio.copia.dados).clientes[0].id, 'c1'); assert.deepEqual(calls, ['trocou']); assert.ok(c.nomes().includes('estado.substituido'));
  // reverte quando o redesenho falha
  const c2 = montarCasos(), caso2 = restaurador(c2), antes2 = c2.estado.db, log = console.error; console.error = () => {};
  try {
    const e = await erroAsync(() => caso2.executar(estadoVazio(), { confirmarBaixarCopia: async () => true, exportarAgora: async () => true, aoTrocar: () => { throw new Error('render'); }, aoReverter: () => calls.push('reverteu') }));
    assert.equal(e.message, 'O backup não pôde ser exibido. A base anterior foi restaurada.');
  } finally { console.error = log; }
  assert.equal(c2.estado.db, antes2); assert.ok(calls.includes('reverteu')); assert.ok(antes);
});

test('RestaurarBackup.executar: sem espaço para a cópia automática pede para baixar; recusar cancela sem alterar; falha de gravação mantém a base', async () => {
  const c = montarCasos(), caso = restaurador(c), antes = c.estado.db; c.repositorio.falharCopia = true;
  const g = (confirma, exporta) => ({ confirmarBaixarCopia: async () => confirma, exportarAgora: async () => exporta, aoTrocar() {}, aoReverter() {} });
  assert.equal(await caso.executar(estadoVazio(), g(false, true)), false); assert.equal(c.estado.db, antes);
  assert.equal(await caso.executar(estadoVazio(), g(true, false)), false); assert.equal(c.estado.db, antes);
  assert.equal(await caso.executar(estadoVazio(), g(true, true)), true);
  const c3 = montarCasos(), caso3 = restaurador(c3), antes3 = c3.estado.db; c3.repositorio.falharAoGravar = true;
  assert.equal((await erroAsync(() => caso3.executar(estadoVazio(), g(true, true)))).message, 'Não foi possível salvar o backup no aparelho. A base anterior foi mantida.');
  assert.equal(c3.estado.db, antes3);
});

test('RestaurarBackup.executar: com a base bloqueada, restaurar tira o bloqueio; outra aba gravando antes recusa com o aviso', async () => {
  const c = montarCasos(); c.estado.locked = { motivo: 'dados', raw: '{lixo', erro: 'x', resgate: 'r1' };
  assert.equal(await restaurador(c).executar(estadoVazio(), { confirmarBaixarCopia: async () => false, exportarAgora: async () => false, aoTrocar() {}, aoReverter() {} }), true);
  assert.equal(c.estado.locked, null); assert.equal(c.repositorio.copia, null, 'com a base bloqueada não há cópia da base atual');
  const c2 = montarCasos(); c2.estado.revCarregada = 0; c2.repositorio.outraAbaGrava(estadoVazio());
  const e = await erroAsync(() => restaurador(c2).executar(estadoVazio(), { confirmarBaixarCopia: async () => true, exportarAgora: async () => true, aoTrocar() {}, aoReverter() {} }));
  assert.match(e.message, /outra aba/);
});

test('ApagarTudo: recusa app trancado e base bloqueada; exige cópia automática ou backup exportado; zera dados, meta e lembrete', () => {
  const c = montarCasos(), caso = new ApagarTudoUseCase({ estado: c.estado, uow: c.uow, repositorio: c.repositorio, sessao: c.sessao, bus: c.bus, relogio: c.relogio });
  c.sessao.bloqueado = true; assert.equal(erro(() => caso.executar()).message, 'O app está trancado. Digite o PIN primeiro.'); c.sessao.bloqueado = false;
  c.estado.locked = { motivo: 'dados' }; assert.equal(erro(() => caso.executar()).message, 'Os dados estão bloqueados. Resolva a tela de recuperação antes.'); c.estado.locked = null;
  c.repositorio.falharCopia = true; assert.equal(erro(() => caso.executar()).message, 'Sem espaço para a cópia automática. Exporte um backup antes de apagar.'); assert.equal(c.estado.db.clientes.length, 1);
  c.repositorio.meta = { lastBackup: 'x' }; c.estado.lembreteAdiado = true;
  caso.executar({ exportado: true });
  assert.equal(c.estado.db.clientes.length, 0); assert.equal(c.repositorio.meta.since, '2026-12-03'); assert.equal(c.repositorio.meta.lastBackup, undefined); assert.equal(c.estado.lembreteAdiado, false);
  assert.ok(c.nomes().includes('estado.substituido'));
});

test('ApagarTudo: falha de gravação mantém os dados e marca falhaGravacao', () => {
  const c = montarCasos(), caso = new ApagarTudoUseCase({ estado: c.estado, uow: c.uow, repositorio: c.repositorio, sessao: c.sessao, bus: c.bus, relogio: c.relogio });
  c.repositorio.falharAoGravar = true;
  const e = erro(() => caso.executar()); assert.equal(e.falhaGravacao, true); assert.equal(e.message, 'Não foi possível apagar os dados. Nada foi alterado.'); assert.equal(c.estado.db.clientes.length, 1);
});

test('ComecarVazio: só com a base bloqueada; sem resgate baixa o texto original; falha de gravação volta ao bloqueio', async () => {
  const c = montarCasos(), caso = new ComecarVazioUseCase({ estado: c.estado, uow: c.uow, arquivos: c.arquivos, sessao: c.sessao, bus: c.bus, relogio: c.relogio });
  assert.equal(await caso.executar({ confirmar: async () => true }), 'ignorado');
  c.estado.locked = { motivo: 'dados', raw: '{lixo', erro: 'x', resgate: null };
  assert.equal(await caso.executar({ confirmar: async () => false }), 'cancelado'); assert.equal(c.arquivos.baixados.length, 0);
  c.repositorio.falharAoGravar = true; assert.equal(await caso.executar({ confirmar: async () => true }), 'falhou'); assert.ok(c.estado.locked); c.repositorio.falharAoGravar = false;
  assert.equal(await caso.executar({ confirmar: async () => true }), 'ok'); assert.equal(c.estado.locked, null); assert.equal(c.estado.db.clientes.length, 0);
  assert.equal(c.arquivos.baixados.at(-1).nome, 'zion-agenda-dados-originais-2026-12-03.json');
  c.estado.locked = { motivo: 'dados', raw: '{lixo', erro: 'x', resgate: 'r1' }; const n = c.arquivos.baixados.length;
  assert.equal(await caso.executar({ confirmar: async () => true }), 'ok'); assert.equal(c.arquivos.baixados.length, n, 'com resgate não baixa de novo');
});

test('CarregarDemo: trancado ou bloqueado ignora; com dados pede confirmação e guarda cópia; monta a demo de verdade e grava', async () => {
  const c = montarCasos();
  const demo = new DadosDemoPadrao({ estado: c.estado, ids: c.ids, relogio: c.relogio, agenda: c.agenda, fechamentos: c.fechamentos });
  const caso = new CarregarDemoUseCase({ estado: c.estado, uow: c.uow, repositorio: c.repositorio, demo, sessao: c.sessao, bus: c.bus, relogio: c.relogio });
  c.sessao.bloqueado = true; assert.equal(await caso.executar({ confirmar: async () => true }), 'ignorado'); c.sessao.bloqueado = false;
  assert.equal(await caso.executar({ confirmar: async () => false }), 'cancelado'); assert.equal(c.estado.db.clientes.length, 1);
  c.repositorio.falharCopia = true; assert.equal(await caso.executar({ confirmar: async () => true }), 'sem-espaco'); c.repositorio.falharCopia = false;
  assert.equal(await caso.executar({ confirmar: async () => true }), 'ok');
  const db = c.estado.db; assert.equal(db.profissionais.length, 8); assert.equal(db.servicos.length, 19); assert.equal(db.clientes.length, 15);
  assert.ok(db.agendamentos.length > 20); assert.equal(db.fechamentos.length, 4); assert.equal(c.repositorio.copia.motivo, 'antes-da-demo');
  assert.equal(JSON.parse(c.repositorio.atual).clientes.length, 15);
  // base vazia: não pede confirmação
  const v = montarCasos({ db: estadoVazio() }), demo2 = new DadosDemoPadrao({ estado: v.estado, ids: v.ids, relogio: v.relogio, agenda: v.agenda, fechamentos: v.fechamentos });
  const caso2 = new CarregarDemoUseCase({ estado: v.estado, uow: v.uow, repositorio: v.repositorio, demo: demo2, sessao: v.sessao, bus: v.bus, relogio: v.relogio });
  assert.equal(await caso2.executar({ confirmar: async () => { throw new Error('não deveria confirmar'); } }), 'ok');
  // falha ao gravar mantém a base anterior
  const f = montarCasos(), demo3 = new DadosDemoPadrao({ estado: f.estado, ids: f.ids, relogio: f.relogio, agenda: f.agenda, fechamentos: f.fechamentos }), antes = f.estado.db; f.repositorio.falharAoGravar = true;
  const caso3 = new CarregarDemoUseCase({ estado: f.estado, uow: f.uow, repositorio: f.repositorio, demo: demo3, sessao: f.sessao, bus: f.bus, relogio: f.relogio });
  assert.equal(await caso3.executar({ confirmar: async () => true }), 'falhou'); assert.equal(f.estado.db, antes);
});

class PlanilhasFalsas extends PlanilhasPort {
  async lerArquivo(arq, tipo) { return [['nome', 'celular'], [`de ${arq.name}`, '(11) 94444-3333']]; }
  gerarModeloXlsx() { return new Uint8Array([1, 2, 3]); }
  gerarModeloCsv(tipo) { return tipo === 'servicos' ? { texto: 'a;b', arquivo: 'modelo-servicos.csv', rotulo: 'Serviços' } : null; }
}

test('Importação: ler recusa trancado e arquivo > 10 MB; planejar e aplicar clientes; aplicar checa tranca, base bloqueada e plano vazio', async () => {
  const c = montarCasos(), planilhas = new PlanilhasFalsas();
  const ler = new LerPlanilhaUseCase({ planilhas, sessao: c.sessao });
  assert.deepEqual((await ler.executar({ name: 'c.csv', size: 10 }, 'clientes'))[1], ['de c.csv', '(11) 94444-3333']);
  assert.equal((await erroAsync(() => ler.executar({ name: 'g.csv', size: 11 * 1024 * 1024 }, 'clientes'))).message, 'Arquivo grande demais (máximo 10 MB).');
  c.sessao.bloqueado = true; assert.equal((await erroAsync(() => ler.executar({ size: 1 }, 'clientes'))).message, 'O app está trancado. Digite o PIN primeiro.'); c.sessao.bloqueado = false;
  const plano = new PlanejarImportacaoPlanilhaUseCase({ importacao: c.importacao }).executar('clientes', await ler.executar({ name: 'c.csv', size: 10 }, 'clientes'));
  assert.equal(plano.novos.length, 1);
  const aplicar = new AplicarImportacaoPlanilhaUseCase({ estado: c.estado, uow: c.uow, repositorio: c.repositorio, importacao: c.importacao, sessao: c.sessao });
  assert.equal(aplicar.executar({ tipo: 'clientes', novos: [] }), 0); assert.equal(c.repositorio.copia, null);
  c.estado.locked = { motivo: 'dados' }; assert.equal(erro(() => aplicar.executar(plano)).message, 'Os dados estão bloqueados. Resolva a tela de recuperação antes.'); c.estado.locked = null;
  c.sessao.bloqueado = true; assert.equal(erro(() => aplicar.executar(plano)).message, 'O app está trancado. Digite o PIN primeiro.'); c.sessao.bloqueado = false;
  assert.equal(aplicar.executar(plano), 1); assert.equal(c.estado.db.clientes.length, 2); assert.equal(c.repositorio.copia.motivo, 'antes-de-importar-planilha');
  const plano2 = new PlanejarImportacaoPlanilhaUseCase({ importacao: c.importacao }).executar('clientes', [['nome', 'celular'], ['de c.csv', '(11) 94444-3333']]);
  assert.equal(plano2.novos.length, 0); assert.equal(plano2.existentes, 1, 'telefone repetido é ignorado');
});

test('Importação: contatos do celular viram plano de clientes; modelos Excel e CSV baixam pelo arquivo', () => {
  const c = montarCasos();
  const plano = new PlanejarImportacaoPlanilhaUseCase({ importacao: c.importacao }).executarContatos([{ name: ['Rita Alves'], tel: ['11 97777-1111'] }]);
  assert.equal(plano.novos.length, 1); assert.equal(plano.novos[0].nome, 'Rita Alves');
  const baixar = new BaixarModeloPlanilhaUseCase({ planilhas: new PlanilhasFalsas(), arquivos: c.arquivos, sessao: c.sessao });
  assert.equal(baixar.excel(), 'ok'); assert.equal(c.arquivos.baixados[0].nome, 'zion-agenda-modelo.xlsx');
  assert.deepEqual(baixar.csv('servicos'), { situacao: 'ok', rotulo: 'Serviços' }); assert.equal(c.arquivos.baixados[1].mime, 'text/csv;charset=utf-8');
  assert.deepEqual(baixar.csv('nada'), { situacao: 'invalido' });
  c.sessao.bloqueado = true; assert.equal(baixar.excel(), 'trancado'); assert.deepEqual(baixar.csv('servicos'), { situacao: 'trancado' });
});

test('SessaoDeBloqueio: só tranca com PIN (ou cofre ilegível) e depois dos minutos sem atividade; atividade não conta trancado', () => {
  let agora = 1_000_000; const s = new SessaoDeBloqueio({ agoraMs: () => agora });
  assert.equal(s.devePrecisarTrancar(null), false); assert.equal(s.devePrecisarTrancar({ pin: null }), false);
  const est = { pin: { x: 1 }, minutos: 5 };
  agora += 4 * 60000; assert.equal(s.devePrecisarTrancar(est), false);
  agora += 60000; assert.equal(s.devePrecisarTrancar(est), true);
  s.registrarAtividade(); assert.equal(s.devePrecisarTrancar(est), false);
  assert.equal(s.devePrecisarTrancar({ corrompido: true, minutos: 0 }), true, 'cofre ilegível: fail-closed');
  assert.equal(s.devePrecisarTrancar({ pin: {}, minutos: 0 }), false, '0 = nunca (só ao abrir)');
  s.bloqueado = true; const t = s.ultimaAtividade; agora += 99; s.registrarAtividade(); assert.equal(s.ultimaAtividade, t); assert.equal(s.devePrecisarTrancar(est), false);
});
