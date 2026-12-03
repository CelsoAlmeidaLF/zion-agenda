import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escolherMelhorTelefone,
  ehVCard,
  lerVCard,
  normalizarGoogleContatosCsv,
  contatosPickerParaLinhas,
} from '../../../../src/domain/clientes/contatos-externos.js';

test('escolherMelhorTelefone: prioriza celular BR 11 dígitos sobre fixo e separa :::', () => {
  assert.equal(escolherMelhorTelefone(['(11) 3322-4455', '+55 11 98765-4321']), '(11) 98765-4321');
  assert.equal(escolherMelhorTelefone(['(11) 3322-4455 ::: +55 (21) 99988-7766']), '(21) 99988-7766');
  assert.equal(escolherMelhorTelefone(['(11) 3322-4455']), '(11) 3322-4455');
  assert.equal(escolherMelhorTelefone(['', null, undefined]), '');
});

test('ehVCard: detecta cabeçalho vCard com ou sem BOM', () => {
  assert.equal(ehVCard('\uFEFFBEGIN:VCARD\r\nVERSION:3.0\r\nEND:VCARD'), true);
  assert.equal(ehVCard('nome,celular\nAna,11999998888'), false);
});

test('lerVCard: suporta vCard 2.1 QUOTED-PRINTABLE UTF-8, 3.0/4.0, unfolding, N/ORG fallback, BDAY e NOTE', () => {
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:2.1',
    'FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o =',
    'C=C3=A1ssio',
    'TEL;HOME:1132221100',
    'TEL;CELL:+55 11 98877-6655',
    'BDAY:1990-05-14',
    'NOTE:Prefere hor\\,ario\\nmanha',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Silva;Maria;Clara;;',
    'item1.TEL;TYPE=CELL:+55 (21) 97766-5544',
    'BDAY:--08-22',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:4.0',
    'ORG:Salão Aurora;Unidade 1',
    'TEL;VALUE=uri:tel:+5531991112222',
    'NOTE:Cliente VIP',
    ' de longa data',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Contato Somente Email',
    'EMAIL:sem@telefone.com',
    'END:VCARD',
  ].join('\r\n');

  const linhas = lerVCard(vcf);
  assert.deepEqual(linhas, [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['João Cássio', '(11) 98877-6655', '14/05/1990', 'Prefere hor,ario manha'],
    ['Maria Clara Silva', '(21) 97766-5544', '22/08', ''],
    ['Salão Aurora', '(31) 99111-2222', '', 'Cliente VIPde longa data'],
  ]);
});

test('lerVCard: lança erro quando nenhum contato possui telefone', () => {
  const vcf = 'BEGIN:VCARD\nVERSION:3.0\nFN:Sem Telefone\nEMAIL:a@b.com\nEND:VCARD';
  assert.throws(() => lerVCard(vcf), /Nenhum contato com telefone/);
});

test('normalizarGoogleContatosCsv: converte exportação EN do Google Contatos (incluindo ::: e fallback)', () => {
  const linhasGoogleEn = [
    ['First Name', 'Middle Name', 'Last Name', 'Organization Name', 'Birthday', 'Notes', 'Phone 1 - Value', 'Phone 2 - Value'],
    ['Ana', '', 'Paula', '', '1992-11-03', 'Alérgica a amônia', '(11) 3030-4040 ::: +55 11 91234-5678', ''],
    ['', '', '', 'Estúdio Bela', '--03-19', '', '', '21987654321'],
    ['Sem', '', 'Fone', '', '', '', '', ''],
  ];

  const out = normalizarGoogleContatosCsv(linhasGoogleEn);
  assert.deepEqual(out, [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Ana Paula', '(11) 91234-5678', '03/11/1992', 'Alérgica a amônia'],
    ['Estúdio Bela', '(21) 98765-4321', '19/03', ''],
  ]);
});

test('normalizarGoogleContatosCsv: converte exportação PT-BR do Google Contatos', () => {
  const linhasGooglePt = [
    ['Nome', 'Sobrenome', 'Telefone 1 - Valor', 'Aniversário', 'Observações'],
    ['Carla', 'Mendes', '+55 31 99876-5432', '1988-01-25', 'Indicação'],
  ];

  const out = normalizarGoogleContatosCsv(linhasGooglePt);
  assert.deepEqual(out, [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Carla Mendes', '(31) 99876-5432', '25/01/1988', 'Indicação'],
  ]);
});

test('normalizarGoogleContatosCsv: preserva CSV padrão do ZION Agenda intacto', () => {
  const padraoZion = [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Renata', '(11) 99999-8888', '10/04', 'VIP'],
  ];
  assert.strictEqual(normalizarGoogleContatosCsv(padraoZion), padraoZion);
});

test('contatosPickerParaLinhas: converte saída da Contact Picker API e valida telefones', () => {
  const out = contatosPickerParaLinhas([
    { name: ['Fernanda Lima'], tel: ['(11) 3000-1000', '+55 11 98111-2233'] },
    { name: ['Sem Telefone'], tel: [] },
    { name: ['Lucas'], tel: ['21988887777'] },
  ]);
  assert.deepEqual(out, [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Fernanda Lima', '(11) 98111-2233', '', ''],
    ['Lucas', '(21) 98888-7777', '', ''],
  ]);

  assert.throws(() => contatosPickerParaLinhas([]), /Nenhum contato selecionado/);
  assert.throws(() => contatosPickerParaLinhas([{ name: ['Só Nome'], tel: [] }]), /não possuem telefone/);
});

test('lerVCard: suporta formatos compactos de BDAY (YYYYMMDD, --MMDD), maxLinhas e EOF sem END:VCARD', () => {
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Beatriz Rocha',
    'TEL:1130302020',
    'BDAY:19950210',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Camila Alves',
    'TEL:+55 (11) 99123-4567',
    'BDAY:--0704',
  ].join('\n');

  assert.deepEqual(lerVCard(vcf), [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Beatriz Rocha', '(11) 3030-2020', '10/02/1995', ''],
    ['Camila Alves', '(11) 99123-4567', '04/07', ''],
  ]);

  assert.equal(lerVCard(vcf, 1).length, 2);
});

test('normalizarGoogleContatosCsv: aceita coluna Name direta e lança erro se não houver contato válido', () => {
  const comName = [
    ['Name', 'Phone 1 - Value', 'Notes'],
    ['Juliana Costa', '11 98765-1111', 'Cabelo cacheado'],
    ['', '', ''],
  ];
  assert.deepEqual(normalizarGoogleContatosCsv(comName), [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Juliana Costa', '(11) 98765-1111', '', 'Cabelo cacheado'],
  ]);

  const semValidos = [
    ['First Name', 'Last Name', 'Phone 1 - Value'],
    ['Sem', 'Fone', ''],
  ];
  assert.throws(() => normalizarGoogleContatosCsv(semValidos), /Nenhum contato com nome e telefone/);
});

test('contatosPickerParaLinhas: aceita strings escalares e respeita maxLinhas', () => {
  const out = contatosPickerParaLinhas(
    [
      { name: 'Patrícia', tel: '+55 11 98888-1111' },
      { name: ['Segunda'], tel: ['11977772222'] },
    ],
    1
  );
  assert.deepEqual(out, [
    ['nome', 'celular', 'aniversario', 'observacoes'],
    ['Patrícia', '(11) 98888-1111', '', ''],
  ]);
});
