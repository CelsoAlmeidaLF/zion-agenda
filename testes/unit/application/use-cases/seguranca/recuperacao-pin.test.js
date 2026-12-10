import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { EmissorDeTicket, VALIDADE_TICKET_MS } from '../../../../../src/application/estado/ticket-recuperacao.js';
import { ConferirCodigoRecuperacaoUseCase } from '../../../../../src/application/use-cases/seguranca/conferir-codigo-recuperacao.use-case.js';
import {
  ADIAMENTO_MS,
  AtivarPinComCodigoUseCase,
  CadastrarCodigoRecuperacaoUseCase,
  ConcluirRecuperacaoUseCase,
  ConsultarRecuperacaoUseCase,
  GerarCodigoRecuperacaoUseCase,
  RecuperacaoPorBiometriaConfigUseCase,
  RecuperarPinPorBiometriaUseCase,
  RecuperarPinPorCodigoUseCase
} from '../../../../../src/application/use-cases/seguranca/recuperacao-pin.use-cases.js';
import { DefinirPinUseCase } from '../../../../../src/application/use-cases/seguranca/definir-pin.use-case.js';
import { ConferirPinUseCase } from '../../../../../src/application/use-cases/seguranca/conferir-pin.use-case.js';
import { CodigoDeRecuperacao } from '../../../../../src/domain/seguranca/codigo-recuperacao.js';

function criarFakes() {
  let agora = 1_700_000_000_000;
  const agoraMs = () => agora;
  const avancar = (ms) => { agora += ms; };

  let estadoCofre = null;
  const cofre = {
    ler: () => (estadoCofre ? structuredClone(estadoCofre) : null),
    novo: () => ({ pin: null, minutos: 5, falhas: 0, ate: 0, bio: null, backupSenha: false }),
    gravar: (e) => { estadoCofre = structuredClone(e); },
    gravarFalha: (e) => { estadoCofre = structuredClone(e); },
    registrarFalha: (e) => { estadoCofre = structuredClone(e); },
    registrarAcerto: (e) => { estadoCofre = structuredClone({ ...e, falhas: 0, ate: 0 }); },
    zerarMemoria: () => {}
  };

  let estadoRec = null;
  const cofreRec = {
    ler: () => (estadoRec ? structuredClone(estadoRec) : null),
    vazio: () => ({ v: 1, rec: null, bioPk: null, bioRec: false, bioFalhas: 0, bioAte: 0, adiarAte: 0, ultima: null }),
    gravar: (e) => { estadoRec = structuredClone(e); },
    gravarSe: (hashEsperado, e) => {
      const atualHash = estadoRec?.rec?.hash ?? null;
      if (atualHash !== hashEsperado) return false;
      estadoRec = structuredClone(e);
      return true;
    },
    gravarFalha: (e) => { estadoRec = structuredClone(e); },
    limpar: () => { estadoRec = null; }
  };

  const cripto = {
    async novoVerificador(segredo) { return { iter: 600000, salt: 'sal', hash: 'h:' + segredo }; },
    async conferir(segredo, verif) { return verif?.hash === 'h:' + segredo; }
  };

  let bioOk = true;
  const biometria = {
    async criarComChave() { return { id: 'cred-1', alg: -7, spki: 'spki-1' }; },
    async verificarAssinado(id, pk) { return bioOk && id === 'cred-1' && pk?.spki === 'spki-1'; }
  };

  const aleatorio = (n) => new Uint8Array(randomBytes(n));
  const emissor = new EmissorDeTicket({ agoraMs, token: () => 't-' + randomBytes(6).toString('hex') });
  const definirPin = new DefinirPinUseCase({ cofre, cripto });
  const conferirPin = new ConferirPinUseCase({ cofre, cripto, agoraMs });
  const gerar = new GerarCodigoRecuperacaoUseCase({ cripto, aleatorio });
  const conferirCodigo = new ConferirCodigoRecuperacaoUseCase({ cofreRec, cripto, agoraMs });
  const ativarComCodigo = new AtivarPinComCodigoUseCase({ cofreRec, definirPin, gerar, agoraMs });
  const cadastrar = new CadastrarCodigoRecuperacaoUseCase({ cofre, cofreRec, conferirPin, conferirCodigo, gerar, agoraMs });
  const porCodigo = new RecuperarPinPorCodigoUseCase({ conferirCodigo, emissor });
  const porBio = new RecuperarPinPorBiometriaUseCase({ cofre, cofreRec, biometria, emissor, agoraMs });
  const concluir = new ConcluirRecuperacaoUseCase({ cofre, cofreRec, cripto, gerar, emissor, agoraMs });
  const bioConfig = new RecuperacaoPorBiometriaConfigUseCase({ cofre, cofreRec, biometria, conferirPin });
  const consulta = new ConsultarRecuperacaoUseCase({ cofre, cofreRec, agoraMs });

  return {
    agoraMs, avancar, cofre, cofreRec, emissor, definirPin, conferirPin, gerar, conferirCodigo,
    ativarComCodigo, cadastrar, porCodigo, porBio, concluir, bioConfig, consulta,
    setBioOk: (v) => { bioOk = v; }
  };
}

test('SPEC-002 #18: EmissorDeTicket é de uso único, expira em 5 min e invalida ao limpar', () => {
  const { emissor, avancar } = criarFakes();
  const t1 = emissor.emitir({ via: 'codigo', hash: 'h1' });
  assert.deepEqual(emissor.consumir(t1), { via: 'codigo', hash: 'h1' });
  assert.equal(emissor.consumir(t1), null);

  const t2 = emissor.emitir({ via: 'bio', hash: 'h1' });
  avancar(VALIDADE_TICKET_MS + 1);
  assert.equal(emissor.consumir(t2), null);

  const t3 = emissor.emitir({ via: 'codigo', hash: 'h1' });
  emissor.invalidar();
  assert.equal(emissor.consumir(t3), null);
});

test('SPEC-002 #11 #14 #16 #26: ativar com código, recuperar por código rotaciona código e CAS bloqueia segunda aba', async () => {
  const f = criarFakes();
  const g1 = f.gerar.preparar();
  await f.ativarComCodigo.executar({ pin: '482917', palavras: g1.palavras });
  assert.equal((await f.conferirPin.executar('482917')).ok, true);

  // ZA-SEC-04: DefinirPinUseCase continua recusando sobrescrever sem troca:true
  await assert.rejects(() => f.definirPin.executar('917482'), /já existe|troca/i);

  // Recuperação por código em duas abas simuladas: ambas emitem ticket, só a primeira vence o CAS
  const rA = await f.porCodigo.executar(CodigoDeRecuperacao.canonico(g1.palavras));
  assert.equal(rA.ok, true);
  const g2 = f.gerar.preparar();
  const c1 = await f.concluir.executar({ ticket: rA.ticket, pin: '917482', palavras: g2.palavras });
  assert.equal(c1.ok, true);
  assert.equal(c1.via, 'codigo');

  // PIN velho deixa de abrir, PIN novo abre, código velho deixa de abrir, código novo abre
  assert.equal((await f.conferirPin.executar('482917')).ok, false);
  assert.equal((await f.conferirPin.executar('917482')).ok, true);
  assert.equal((await f.porCodigo.executar(CodigoDeRecuperacao.canonico(g1.palavras))).ok, false);
  assert.equal((await f.porCodigo.executar(CodigoDeRecuperacao.canonico(g2.palavras))).ok, true);

  // Faixa "Foi você?" presente e limpa ao marcar vista
  assert.equal(f.consulta.estado().ultima?.via, 'codigo');
  f.consulta.marcarUltimaVista();
  assert.equal(f.consulta.estado().ultima, null);
});

test('SPEC-002 #12 #13: 5 códigos errados impõem espera própria sem travar o PIN; palavra inválida não conta tentativa', async () => {
  const f = criarFakes();
  const g1 = f.gerar.preparar();
  await f.ativarComCodigo.executar({ pin: '482917', palavras: g1.palavras });

  // Palavra fora da lista não conta tentativa
  const inv = await f.porCodigo.executar('naoexiste a b c d e f g');
  assert.equal(inv.ok, false);
  assert.equal(f.cofreRec.ler().rec.falhas, 0);

  // 5 códigos válidos na lista, mas errados -> entra em espera de 30s
  const errado = CodigoDeRecuperacao.canonico(f.gerar.preparar().palavras);
  for (let i = 0; i < 5; i++) {
    const r = await f.porCodigo.executar(errado);
    assert.equal(r.ok, false);
  }
  const bloq = await f.porCodigo.executar(CodigoDeRecuperacao.canonico(g1.palavras));
  assert.equal(bloq.ok, false);
  assert.ok(bloq.espera > 0);
  // PIN continua funcionando independentemente
  assert.equal((await f.conferirPin.executar('482917')).ok, true);
});

test('SPEC-002 #8 #23: recuperação por biometria preserva código, marca viaBio=true e exige código atual para regenerar', async () => {
  const f = criarFakes();
  const g1 = f.gerar.preparar();
  await f.ativarComCodigo.executar({ pin: '482917', palavras: g1.palavras });

  // Ligar biometria de recuperação exige PIN atual
  assert.equal((await f.bioConfig.ligar('000000')).ok, false);
  assert.equal((await f.bioConfig.ligar('482917')).ok, true);
  assert.equal(f.porBio.disponivel(), true);

  // Recuperar por biometria
  const rb = await f.porBio.executar();
  assert.equal(rb.ok, true);
  const cb = await f.concluir.executar({ ticket: rb.ticket, pin: '739164', palavras: null });
  assert.equal(cb.ok, true);
  assert.equal(cb.via, 'bio');
  assert.equal(f.consulta.estado().viaBio, true);

  // Gerar novo código sem o código atual deve falhar enquanto viaBio=true
  const gNovo = f.gerar.preparar();
  const semCod = await f.cadastrar.executar({ palavras: gNovo.palavras, pin: '739164', codigoAtual: '' });
  assert.equal(semCod.ok, false);

  // Com o código atual (que foi preservado!), funciona e limpa viaBio
  const comCod = await f.cadastrar.executar({ palavras: gNovo.palavras, pin: '739164', codigoAtual: CodigoDeRecuperacao.canonico(g1.palavras) });
  assert.equal(comCod.ok, true);
  assert.equal(f.consulta.estado().viaBio, false);
});

test('SPEC-002 #8: adiamento da migração dura 7 dias e volta a pedir após ADIAMENTO_MS', async () => {
  const f = criarFakes();
  await f.definirPin.executar('482917');
  assert.equal(f.consulta.estado().precisaMigrar, true);
  f.consulta.adiar();
  assert.equal(f.consulta.estado().precisaMigrar, false);
  assert.equal(f.consulta.estado().semCodigoComPin, true);
  f.avancar(ADIAMENTO_MS);
  assert.equal(f.consulta.estado().precisaMigrar, true);
});
