import test from 'node:test';
import assert from 'node:assert/strict';
import { RelogioSistema } from '../../../src/infrastructure/navegador/relogio-sistema.adapter.js';
import { GeradorIdCripto } from '../../../src/infrastructure/navegador/gerador-id-cripto.adapter.js';
import { suportaSeletorContatos, selecionarContatosDoCelular, classificarErroSeletorContatos } from '../../../src/infrastructure/navegador/contatos-celular.adapter.js';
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

test('contatos-celular.adapter: detecta suporte, retorna contatos e trata cancelamento/indisponibilidade', async () => {
  const descOriginal = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const restaurar = () => {
    if (descOriginal) Object.defineProperty(globalThis, 'navigator', descOriginal);
    else delete globalThis.navigator;
  };
  const mockNavigator = (val) => Object.defineProperty(globalThis, 'navigator', { value: val, configurable: true });

  try {
    mockNavigator({});
    assert.equal(suportaSeletorContatos(), false);
    await assert.rejects(() => selecionarContatosDoCelular(), /SELETOR_INDISPONIVEL/);

    let argsRecebidos = null;
    mockNavigator({
      contacts: {
        select: async (props, opts) => {
          argsRecebidos = { props, opts };
          return [{ name: ['Ana'], tel: ['11999998888'] }];
        },
      },
    });
    assert.equal(suportaSeletorContatos(), true);
    const res = await selecionarContatosDoCelular();
    assert.deepEqual(argsRecebidos, { props: ['name', 'tel'], opts: { multiple: true } });
    assert.deepEqual(res, [{ name: ['Ana'], tel: ['11999998888'] }]);

    mockNavigator({ contacts: { select: async () => [] } });
    assert.equal(await selecionarContatosDoCelular(), null);

    mockNavigator({
      contacts: {
        select: async () => {
          const e = new Error('cancelado');
          e.name = 'AbortError';
          throw e;
        },
      },
    });
    assert.equal(await selecionarContatosDoCelular(), null);

    mockNavigator({
      contacts: {
        select: async () => {
          const e = new Error('bloqueado pelo PWA');
          e.name = 'NotAllowedError';
          throw e;
        },
      },
    });
    await assert.rejects(() => selecionarContatosDoCelular(), /bloqueado pelo PWA/);

    mockNavigator({
      contacts: {
        select: async () => {
          throw new Error('falha interna');
        },
      },
    });
    await assert.rejects(() => selecionarContatosDoCelular(), /falha interna/);

    assert.equal(classificarErroSeletorContatos({ code: 'SELETOR_INDISPONIVEL' }), 'indisponivel');
    assert.equal(classificarErroSeletorContatos({ name: 'NotAllowedError' }), 'permissao');
    assert.equal(classificarErroSeletorContatos({ name: 'InvalidStateError' }), 'ocupado');
    assert.equal(classificarErroSeletorContatos(new TypeError('Unable to open a contact selector')), 'bloqueado-so');
    assert.equal(classificarErroSeletorContatos(new Error('outro')), 'desconhecido');
  } finally {
    restaurar();
  }
});
