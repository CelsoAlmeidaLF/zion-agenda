import test from 'node:test';
import assert from 'node:assert/strict';
import { Aniversariantes, ocorrenciaEm, lerAniversario } from '../../../../src/domain/mensagens/aniversariantes.js';

const c = (id, nome, aniversario) => ({ id, nome, aniversario });

test('lerAniversario: com e sem ano; inválido e vazio viram null', () => {
  assert.deepEqual(lerAniversario('05/03'), { dia: 5, mes: 3, ano: null });
  assert.deepEqual(lerAniversario('05/03/1990'), { dia: 5, mes: 3, ano: 1990 });
  for (const x of ['', '31/02', 'abc', undefined, null, '5/3']) assert.equal(lerAniversario(x), null);
});

test('29/02 cai em 28/02 nos anos não bissextos e em 29/02 nos bissextos (inclusive 2100 não bissexto e 2000 bissexto)', () => {
  assert.equal(ocorrenciaEm('29/02', 2027), '2027-02-28');
  assert.equal(ocorrenciaEm('29/02/1992', 2028), '2028-02-29');
  assert.equal(ocorrenciaEm('29/02', 2100), '2100-02-28');
  assert.equal(ocorrenciaEm('29/02', 2000), '2000-02-29');
  assert.equal(ocorrenciaEm('', 2026), null);
});

test('deHoje: ignora o ano de nascimento, ordena por nome e inclui quem nasceu em 29/02 no dia 28/02 de ano comum', () => {
  const l = [c(1, 'Zélia', '10/12/1980'), c(2, 'Ana', '10/12'), c(3, 'Bia', '11/12'), c(4, 'Sem', '')];
  assert.deepEqual(Aniversariantes.deHoje(l, '2026-12-10').map((x) => x.nome), ['Ana', 'Zélia']);
  const bis = [c(1, 'Leo', '29/02/2000')];
  assert.equal(Aniversariantes.deHoje(bis, '2027-02-28').length, 1);
  assert.equal(Aniversariantes.deHoje(bis, '2027-03-01').length, 0);
  assert.equal(Aniversariantes.deHoje(bis, '2028-02-28').length, 0);
  assert.equal(Aniversariantes.deHoje(bis, '2028-02-29').length, 1);
});

test('daSemana: hoje e os 6 dias seguintes (o 7º dia fica fora), agrupado por data', () => {
  const l = [c(1, 'A', '10/12'), c(2, 'B', '16/12'), c(3, 'C', '17/12'), c(4, 'D', '09/12'), c(5, 'E', '10/12/1970')];
  const s = Aniversariantes.daSemana(l, '2026-12-10');
  assert.deepEqual(s.map((g) => g.data), ['2026-12-10', '2026-12-16']);
  assert.deepEqual(s[0].clientes.map((x) => x.nome), ['A', 'E']);
});

test('daSemana atravessa a virada do ano: 28/12 a 03/01', () => {
  const l = [c(1, 'Fim', '31/12'), c(2, 'Ano Novo', '01/01/1999'), c(3, 'Dia 3', '03/01'), c(4, 'Dia 4', '04/01')];
  const s = Aniversariantes.daSemana(l, '2026-12-28');
  assert.deepEqual(s.map((g) => g.data), ['2026-12-31', '2027-01-01', '2027-01-03']);
});

test('daSemana com 29/02: quem nasceu nesse dia aparece em 28/02 do ano comum', () => {
  const l = [c(1, 'Leo', '29/02/2000')];
  assert.deepEqual(Aniversariantes.daSemana(l, '2027-02-24').map((g) => g.data), ['2027-02-28']);
  assert.deepEqual(Aniversariantes.daSemana(l, '2028-02-24').map((g) => g.data), ['2028-02-29']);
});
