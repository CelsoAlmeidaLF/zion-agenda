import test from 'node:test';
import assert from 'node:assert/strict';
import { EstadoDaAplicacao } from '../../../../src/application/estado/estado-da-aplicacao.js';
import { ConsultaEstado } from '../../../../src/domain/estado/consulta-estado.js';
import { estadoVazio } from '../../../../src/domain/estado/estado-inicial.js';

test('ConsultaEstado.precisaPrimeiroAcesso: ativa apenas em base virgem sem usuário, sem PIN e sem onboarding concluído', () => {
  const estado = new EstadoDaAplicacao();
  estado.db = estadoVazio();
  const consulta = new ConsultaEstado(estado);

  assert.equal(consulta.precisaPrimeiroAcesso({}, false), true);
  assert.equal(consulta.precisaPrimeiroAcesso({ onboardingFeito: true }, false), false);
  assert.equal(consulta.precisaPrimeiroAcesso({}, true), false);

  estado.db.config.usuario = 'Fabiane';
  assert.equal(consulta.precisaPrimeiroAcesso({}, false), false);

  estado.db = estadoVazio();
  estado.db.clientes.push({ id: 'c1', nome: 'Ana', tel: '(11) 99999-8888', obs: '', criadoEm: '', aniversario: '' });
  assert.equal(consulta.precisaPrimeiroAcesso({}, false), false);
});
