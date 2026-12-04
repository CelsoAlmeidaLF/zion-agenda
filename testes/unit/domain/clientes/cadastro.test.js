import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../../duplas/montar-cadastros.js';

const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
const campo = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };
const ok = { nome: 'Joana Silva', tel: '(11) 98888-7777', obs: '' };

test('RN-30/31 cadastro: validarCadastro recusa nome curto/longo, obs grande, celular inválido e duplicado', () => {
  const { clientes } = montarCadastros();
  assert.equal(clientes.validarCadastro(ok), ''); // devolve o aniversário normalizado ('' se vazio)
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, nome: 'Jo' })), 'Nome deve ter ao menos 3 caracteres.');
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, nome: 'x'.repeat(121) })), 'Nome pode ter até 120 caracteres.');
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, obs: 'x'.repeat(5001) })), 'Observação pode ter até 5000 caracteres.');
  assert.equal(campo(() => clientes.validarCadastro({ ...ok, obs: 'x'.repeat(5001) })), 'obs');
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, tel: '1234' })), 'Celular inválido. Use (DDD) 9XXXX-XXXX.');
  assert.equal(campo(() => clientes.validarCadastro({ ...ok, tel: '1234' })), 'tel');
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, tel: '(11) 91234-5678' })), 'Celular já cadastrado para Renata.');
  assert.equal(clientes.validarCadastro({ ...ok, tel: '(11) 91234-5678' }, 'c1'), ''); // o próprio cliente pode manter o celular
});

test('aniversário (0.11.0): vazio, dd/mm e dd/mm/aaaa valem; ISO é normalizado; inválido recusa com campo aniversario', () => {
  const { clientes } = montarCadastros();
  assert.equal(clientes.validarCadastro({ ...ok, aniversario: '12/05' }), '12/05');
  assert.equal(clientes.validarCadastro({ ...ok, aniversario: '1990-05-12' }), '12/05/1990');
  assert.equal(msg(() => clientes.validarCadastro({ ...ok, aniversario: '31/02' })), 'Aniversário inválido. Use dd/mm ou dd/mm/aaaa.');
  assert.equal(campo(() => clientes.validarCadastro({ ...ok, aniversario: 'abc' })), 'aniversario');
  const c = clientes.cadastrar({ ...ok, aniversario: '12/05' });
  assert.equal(c.aniversario, '12/05');
  assert.equal(clientes.editar(c.id, { ...ok, aniversario: '' }).aniversario, '');
});

test('cadastrar e editar: gravam com id, data de criação e devolvem o registro', () => {
  const { clientes, estado } = montarCadastros();
  const c = clientes.cadastrar(ok);
  assert.deepEqual(c, { id: 'n1', nome: 'Joana Silva', tel: '(11) 98888-7777', obs: '', criadoEm: '2026-12-03', aniversario: '' }); // nasce completo
  assert.equal(estado.db.clientes.at(-1), c);
  assert.equal(clientes.cadastrar({ nome: 'Maria', tel: '(11) 97777-6666' }).obs, '');
  assert.equal(clientes.editar('n1', { nome: 'Joana S.', tel: ok.tel, obs: 'vip' }).nome, 'Joana S.'); assert.equal(c.obs, 'vip');
  assert.equal(msg(() => clientes.editar('zzz', ok)), 'Cliente não encontrado.');
});

test('cliente novo no agendamento: mensagens e campos do diálogo de agendar', () => {
  const { clientes } = montarCadastros();
  assert.equal(clientes.validarNovoNoAgendamento({ nome: 'Joana', tel: ok.tel }), undefined);
  assert.equal(msg(() => clientes.validarNovoNoAgendamento({ nome: 'Jo', tel: ok.tel })), 'Informe o nome do novo cliente.');
  assert.equal(campo(() => clientes.validarNovoNoAgendamento({ nome: 'Jo', tel: ok.tel })), 'novoNome');
  assert.equal(msg(() => clientes.validarNovoNoAgendamento({ nome: 'x'.repeat(121), tel: ok.tel })), 'Nome pode ter até 120 caracteres.');
  assert.equal(campo(() => clientes.validarNovoNoAgendamento({ nome: 'Joana', tel: 'x' })), 'novoTel');
  assert.equal(msg(() => clientes.validarNovoNoAgendamento({ nome: 'Joana', tel: '(11) 91234-5678' })), 'Celular já cadastrado para Renata.');
});
