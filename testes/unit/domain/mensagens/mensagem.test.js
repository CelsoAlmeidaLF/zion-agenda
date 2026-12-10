import test from 'node:test';
import assert from 'node:assert/strict';
import { Mensagem, WhatsAppLink, VARIAVEIS_MENSAGEM, ultimaMensagemTexto } from '../../../../src/domain/mensagens/mensagem.js';

const cli = { nome: '  Maria  Souza ', aniversario: '05/03/1990' };
const val = (extra = {}) => Mensagem.valoresDe({ cliente: cli, estabelecimento: 'ZION', ...extra });

test('renderizar: variáveis do cliente (nome, primeiro_nome, aniversario dd/mm mesmo com ano)', () => {
  assert.equal(Mensagem.renderizar('Oi {primeiro_nome}! {nome} faz anos em {aniversario}.', val()), 'Oi Maria! Maria  Souza faz anos em 05/03.');
});

test('renderizar: variáveis do agendamento (data, hora, servico, profissional, estabelecimento)', () => {
  const v = val({ agendamento: { data: '2026-12-11', inicio: 14 * 60 + 5 }, servico: { nome: 'Corte' }, profissional: { nome: 'Ana' } });
  assert.equal(Mensagem.renderizar('{data} {hora} {servico} {profissional} {estabelecimento}', v), '11/12/2026 14:05 Corte Ana ZION');
});

test('renderizar: variável desconhecida, com outra grafia ou herdada do Object fica como escrita', () => {
  assert.equal(Mensagem.renderizar('Oi {cidade} {Nome} {{x}} { nome } {constructor} {__proto__}', val()), 'Oi {cidade} {Nome} {{x}} { nome } {constructor} {__proto__}');
});

test('renderizar: passada única (valor com chave não é expandido de novo) e símbolos de regex no valor', () => {
  const v = Mensagem.valoresDe({ cliente: { nome: '$1 \\ {aniversario} {nome}', aniversario: '01/01' } });
  assert.equal(Mensagem.renderizar('Oi {nome}', v), 'Oi $1 \\ {aniversario} {nome}');
  assert.equal(Mensagem.renderizar('{{nome}}', val()), '{Maria  Souza}');
});

test('valoresDe: dados ausentes viram vazio (sem aniversário, sem agendamento, nome em branco, estúdio sem nome)', () => {
  const v = Mensagem.valoresDe({ cliente: { nome: '   ', aniversario: '' }, estabelecimento: '  ' });
  assert.deepEqual(v, { nome: '', primeiro_nome: '', aniversario: '', data: '', hora: '', servico: '', profissional: '', estabelecimento: '' });
  assert.equal(Mensagem.renderizar('Oi {primeiro_nome},|{data}', v), 'Oi ,|');
  assert.equal(Mensagem.valoresDe({}).nome, '');
});

test('valoresDe: aniversário 29/02 aparece como 29/02 e data inválida não vira texto', () => {
  assert.equal(Mensagem.valoresDe({ cliente: { nome: 'A', aniversario: '29/02' } }).aniversario, '29/02');
  assert.equal(Mensagem.valoresDe({ cliente: { nome: 'A' }, agendamento: { data: '2026-02-31', inicio: 0 } }).data, '');
  assert.equal(Mensagem.valoresDe({ cliente: { nome: 'A' }, agendamento: { data: '2026-12-01', inicio: 0 } }).hora, '00:00');
});

test('usaHorario e variaveisUsadas só olham variáveis conhecidas', () => {
  assert.equal(Mensagem.usaHorario('Oi {nome}'), false);
  assert.equal(Mensagem.usaHorario('Seu horário: {hora}'), true);
  assert.equal(Mensagem.usaHorario('{Hora} {cidade}'), false);
  assert.deepEqual(Mensagem.variaveisUsadas('{nome} {nome} {cidade} {data}'), ['nome', 'data']);
  assert.equal(VARIAVEIS_MENSAGEM.length, 8);
});

test('limite de 2000 caracteres vale para o texto depois de trocar as variáveis', () => {
  assert.equal(Mensagem.LIMITE, 2000);
  assert.equal(Mensagem.dentroDoLimite('a'.repeat(2000)), true);
  assert.equal(Mensagem.dentroDoLimite('a'.repeat(2001)), false);
  const v = Mensagem.valoresDe({ cliente: { nome: 'N'.repeat(120) } });
  const texto = Mensagem.renderizar('{nome}'.repeat(20), v);
  assert.equal(texto.length, 2400); assert.equal(Mensagem.dentroDoLimite(texto), false);
});

test('WhatsAppLink.numero: 10 e 11 dígitos, com ou sem 55; recusa nono dígito ausente, DDD com zero e lixo', () => {
  assert.equal(WhatsAppLink.numero('(11) 91234-5678'), '5511912345678');
  assert.equal(WhatsAppLink.numero('+55 11 91234-5678'), '5511912345678');
  assert.equal(WhatsAppLink.numero('(11) 3333-4444'), '551133334444');
  for (const ruim of ['', '123', '(11) 81234-5678', '(01) 91234-5678', '119123456789012', 'abc', '+55', null, undefined]) assert.equal(WhatsAppLink.numero(ruim), null, String(ruim));
  assert.equal(WhatsAppLink.valido('(21) 98765-4321'), true);
});

test('WhatsAppLink.url: codifica UTF-8 (espaço %20, nunca +; quebra de linha %0A; & # + %)', () => {
  assert.equal(WhatsAppLink.url('(11) 91234-5678', 'Ação é ótimo'), 'https://wa.me/5511912345678?text=A%C3%A7%C3%A3o%20%C3%A9%20%C3%B3timo');
  assert.equal(WhatsAppLink.codificar('a\nb'), 'a%0Ab');
  assert.equal(WhatsAppLink.codificar('a\r\nb'), 'a%0D%0Ab');
  const url = WhatsAppLink.url('(11) 91234-5678', 'a&b=c#d+e 100% (ok)!');
  const consulta = url.split('?text=')[1];
  for (const c of ['&', '#', '+', ' ', '(', ')', '!']) assert.equal(consulta.includes(c), false, c);
  assert.equal(decodeURIComponent(consulta), 'a&b=c#d+e 100% (ok)!');
  assert.equal(url.split('?').length, 2);
});

test('WhatsAppLink.url: emoji de 4 bytes faz ida e volta e surrogate solto não derruba o envio', () => {
  const url = WhatsAppLink.url('(11) 91234-5678', 'Oi \u{1F600}');
  assert.ok(url.endsWith('%F0%9F%98%80'));
  assert.doesNotThrow(() => WhatsAppLink.url('(11) 91234-5678', 'Oi \uD83D x'));
});

test('WhatsAppLink.url: texto vazio abre só a conversa e celular inválido devolve null', () => {
  assert.equal(WhatsAppLink.url('(11) 91234-5678', ''), 'https://wa.me/5511912345678');
  assert.equal(WhatsAppLink.url('(11) 1234', 'Oi'), null);
});

test('texto de 2000 caracteres gera URL que volta igual', () => {
  const t = 'ã'.repeat(2000), url = WhatsAppLink.url('(11) 91234-5678', t);
  assert.equal(decodeURIComponent(url.split('?text=')[1]), t);
});

test('ultimaMensagemTexto: dd/mm no ano corrente, com ano nos outros, vazio se inválida', () => {
  assert.equal(ultimaMensagemTexto('2026-12-02', '2026-12-10'), '02/12');
  assert.equal(ultimaMensagemTexto('2025-12-31', '2026-12-10'), '31/12/2025');
  for (const x of ['lixo', '', null, undefined, '2026-02-31']) assert.equal(ultimaMensagemTexto(x, '2026-12-10'), '');
});
