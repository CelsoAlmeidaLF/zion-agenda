import test from 'node:test';
import assert from 'node:assert/strict';
import { ErroDeDominio } from '../../../../src/domain/compartilhado/erros.js';
import { Agendamento } from '../../../../src/domain/agenda/agendamento.js';
import { HorarioFuncionamento } from '../../../../src/domain/agenda/horario-funcionamento.js';
import { validarDisponibilidade, folgaFixa, almocoFixo } from '../../../../src/domain/agenda/disponibilidade.js';
import { horarioPadrao } from '../../../../src/domain/estado/estado-inicial.js';
import { montarAgenda } from '../../duplas/montar-dominio.js';

const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
const campo = (fn) => { try { fn(); return null; } catch (e) { assert.ok(e instanceof ErroDeDominio); return e.campo; } };
const novo = (o = {}) => ({ data: '2026-12-04', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 540, ...o }); // sexta 09:00, serviço de 60 min

test('Agendamento: fim, fechado, cancelado, aberto e RN-02 (encostar não é sobrepor)', () => {
  const r = { id: 'a', inicio: 600, duracao: 60, status: 'marcado', fechamentoId: null };
  const a = new Agendamento(r);
  assert.equal(a.id, 'a'); assert.equal(a.fim, 660); assert.equal(a.registro, r);
  assert.equal(a.estaAberto, true); assert.equal(a.sobrepoe(630, 700), true); assert.equal(a.sobrepoe(660, 700), false); assert.equal(a.sobrepoe(540, 600), false);
  r.status = 'cancelado'; assert.equal(a.estaCancelado, true); assert.equal(a.estaAberto, false);
  r.status = 'pago'; r.fechamentoId = 'f'; assert.equal(a.estaFechado, true); assert.equal(a.estaAberto, false);
});

test('RN-11: faixas, fora do horário, janela do dia e pontos de início', () => {
  const { horario } = montarAgenda((db) => {
    db.config.horario.dias[0].aberto = false; // domingo fechado
    db.config.horario.dias[5] = { aberto: true, entrada: 540, saida: 1080, almoco: [720, 780] }; // sexta 09-18, almoço 12-13
  });
  assert.equal(horario.passo(), 15);
  assert.deepEqual(horario.faixasDoDia('2026-12-04'), [[540, 720], [780, 1080]]);
  assert.deepEqual(horario.faixasDoDia('2026-12-06'), []);
  assert.equal(horario.foraDoHorario('2026-12-06', 600, 660), 'Fechado neste dia (domingo).');
  assert.equal(horario.foraDoHorario('2026-12-04', 600, 660), null);
  assert.equal(horario.foraDoHorario('2026-12-04', 690, 750), 'Fora do expediente (09:00–12:00 e 13:00–18:00).');
  assert.equal(horario.foraDoHorario('2026-12-04', 1050, 1110), 'Fora do expediente (09:00–12:00 e 13:00–18:00).');
  assert.equal(horario.foraDoHorario('2026-12-04', 780, 840), null); // encostar na faixa vale
  assert.equal(HorarioFuncionamento.formatarFaixas([[540, 720]]), '09:00–12:00');
  assert.deepEqual(horario.janelaDoDia('2026-12-04', [], []), { ini: 540, fim: 1080 });
  assert.deepEqual(horario.janelaDoDia('2026-12-04', [{ inicio: 450, duracao: 60 }], [{ inicio: 1100, fim: 1170 }]), { ini: 420, fim: 1200 }); // estende para nada ficar invisível
  assert.deepEqual(horario.janelaDoDia('2026-12-06', [], []), { ini: 480, fim: 1200 }); // dia fechado: menor e maior da semana
  assert.deepEqual(horario.iniciosDoDia('2026-12-04').slice(0, 3), [540, 555, 570]);
  assert.equal(horario.iniciosDoDia('2026-12-06').length, 0);
});

test('RN-11: janela com a semana toda fechada usa 08:00-20:00', () => {
  const { horario } = montarAgenda((db) => { db.config.horario.dias.forEach((d) => { d.aberto = false; }); });
  assert.deepEqual(horario.janelaDoDia('2026-12-04', [], []), { ini: 480, fim: 1200 });
  assert.deepEqual(horario.horasDaGrade().slice(0, 2), [480, 495]); assert.equal(horario.horasDaGrade().at(-1), 1200);
  assert.equal(horario.almocoDoEstudio(), null);
});

test('almoço do estúdio: o do primeiro dia aberto, de segunda a domingo; horas da grade respeitam o passo', () => {
  const { horario, estado } = montarAgenda((db) => { db.config.horario.dias[1].almoco = [720, 780]; db.config.horario.passo = 30; });
  assert.deepEqual(horario.almocoDoEstudio(), [720, 780]);
  assert.equal(horario.horasDaGrade()[1], 510);
  estado.db.config.horario.dias[1].aberto = false; assert.equal(horario.almocoDoEstudio(), null);
});

test('validarEdicao do horário: mensagens da 0.8.0 e normalização', () => {
  const ok = () => structuredClone(horarioPadrao());
  assert.equal(campo(() => HorarioFuncionamento.validarEdicao({ passo: 20, dias: [] })), 'passo');
  assert.equal(campo(() => HorarioFuncionamento.validarEdicao(null)), 'passo');
  assert.equal(msg(() => HorarioFuncionamento.validarEdicao({ passo: 15, dias: [] })), 'Horário incompleto: faltam dias da semana.');
  const t = (fn) => { const h = ok(); fn(h); return msg(() => HorarioFuncionamento.validarEdicao(h)); };
  assert.equal(t((h) => { h.dias[1].entrada = null; }), 'segunda-feira: preencha a entrada e o fechamento, ou marque o dia como fechado.');
  assert.equal(t((h) => { h.dias[2].saida = 480; }), 'terça-feira: o fechamento (08:00) deve ser depois da entrada (08:00), no mesmo dia.');
  assert.equal(t((h) => { h.dias[3].almoco = [720, null]; }), 'quarta-feira: preencha o início e o fim do almoço, ou retire o almoço.');
  assert.equal(t((h) => { h.dias[3].almoco = [780, 720]; }), 'quarta-feira: o fim do almoço (12:00) deve ser depois do início (13:00).');
  assert.equal(t((h) => { h.dias[3].almoco = [480, 720]; }), 'quarta-feira: o almoço deve ficar entre a entrada (08:00) e o fechamento (20:00).');
  assert.equal(t((h) => { h.dias[4].entrada = 485; }), 'quinta-feira: os horários devem ser múltiplos de 15 min (intervalo da grade).');
  assert.equal(t((h) => { h.dias[4].almoco = [720, 780]; }), null);
  const h = ok(); h.dias[0] = { aberto: false, entrada: null, saida: null }; // dia fechado: guarda o padrão para reabrir
  const r = HorarioFuncionamento.validarEdicao(h);
  assert.deepEqual(r.dias[0], { aberto: false, entrada: 480, saida: 1200, almoco: null });
});

test('RN-34: validarDisponibilidade, folga e almoço fixos', () => {
  assert.deepEqual(validarDisponibilidade({ folgaDias: [3, 1, 1], almoco: [720, 780] }, null, 15), { folgaDias: [1, 3], almoco: [720, 780] });
  assert.deepEqual(validarDisponibilidade({}, null, 15), { folgaDias: [], almoco: null });
  assert.equal(msg(() => validarDisponibilidade({ folgaDias: [9] }, null, 15)), 'Dias de folga inválidos.');
  assert.equal(campo(() => validarDisponibilidade({ almoco: [720, null] }, null, 15)), 'almocoIni');
  assert.equal(campo(() => validarDisponibilidade({ almoco: [780, 720] }, null, 15)), 'almocoFim');
  assert.equal(msg(() => validarDisponibilidade({ almoco: [725, 780] }, null, 15)), 'O almoço deve usar horários múltiplos de 15 min (intervalo da grade).');
  assert.deepEqual(validarDisponibilidade({ almoco: [725, 780] }, [725, 780], 15).almoco, [725, 780]); // RN-47: o já gravado pode ficar
  const pr = { folgaDias: [4], almoco: [720, 780] };
  assert.equal(folgaFixa(pr, '2026-12-03'), true); assert.equal(folgaFixa(pr, '2026-12-04'), false); assert.equal(folgaFixa(null, '2026-12-03'), false);
  assert.deepEqual(almocoFixo(pr), [720, 780]); assert.equal(almocoFixo(null), null); assert.equal(almocoFixo({}), null);
});

test('RN-01/02/03: conflitos com agendamento, encostar, cancelado, bloqueio, folga e almoço', () => {
  const { conflitos, agenda, estado } = montarAgenda();
  const em = (inicio, extra = {}) => ({ data: '2026-12-03', profId: 'p1', inicio, duracao: 60, ...extra });
  assert.equal(conflitos.verificar(em(630)), 'Conflito com Renata às 10:00.');
  assert.equal(conflitos.verificar(em(660)), null); // encosta no fim
  assert.equal(conflitos.verificar(em(540)), null); // encosta no começo
  assert.equal(conflitos.verificar(em(630), 'a1'), null); // ignora a si mesmo
  assert.equal(conflitos.verificar(em(630, { profId: 'outro' })), null);
  estado.db.agendamentos[0].status = 'cancelado'; assert.equal(conflitos.verificar(em(630)), null);
  agenda.salvarBloqueio({ profId: 'p1', data: '2026-12-03', inicio: 840, fim: 900, motivo: 'Dentista' });
  assert.equal(conflitos.verificar(em(870)), 'Profissional bloqueado: Dentista (14:00–15:00).');
  estado.db.profissionais[0].folgaDias = [4];
  assert.equal(conflitos.verificar(em(480)), 'Profissional bloqueado: folga fixa (quinta-feira).');
  estado.db.profissionais[0].folgaDias = []; estado.db.profissionais[0].almoco = [720, 780];
  assert.equal(conflitos.verificar(em(690)), 'Profissional bloqueado: almoço (12:00–13:00).');
  assert.equal(conflitos.verificar(em(1200)), 'Fora do expediente (08:00–20:00).');
  assert.equal(conflitos.verificar({ ...em(630), clienteId: 'zzz' }), null);
  estado.db.agendamentos[0].status = 'marcado'; estado.db.agendamentos[0].clienteId = 'zzz';
  assert.equal(conflitos.verificar(em(630)), 'Conflito com outro cliente às 10:00.');
});

test('criarAgendamento: grava com preço e duração do serviço; recusa cada entrada inválida com a mensagem e o campo certos', () => {
  const { agenda, estado } = montarAgenda();
  const a = agenda.criarAgendamento(novo({ obs: 'trazer foto' }));
  assert.deepEqual(a, { id: 'id1', data: '2026-12-04', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 540, duracao: 60, preco: 100, status: 'marcado', obs: 'trazer foto', fechamentoId: null, comissaoPct: null });
  assert.equal(estado.db.agendamentos.at(-1), a);
  const erro = (extra, esperado, c) => { const e = (() => { try { agenda.criarAgendamento(novo(extra)); } catch (x) { return x; } })(); assert.equal(e.message, esperado); if (c) assert.equal(e.campo, c); };
  erro({ data: '2026-02-30' }, 'Data inválida.', 'data');
  erro({ inicio: 1440 }, 'Horário inválido.', 'inicio'); erro({ inicio: 'x' }, 'Horário inválido.', 'inicio');
  erro({ clienteId: 'zzz' }, 'Cliente não encontrado.', 'cliente');
  erro({ profId: 'zzz' }, 'Profissional não encontrado.', 'prof');
  erro({ servicoId: 'zzz' }, 'Serviço não encontrado.', 'servico');
  erro({ status: 'pago' }, 'Status inicial inválido.');
  erro({ obs: 'x'.repeat(2001) }, 'Observação grande demais (máximo de 2000 caracteres).');
  erro({ inicio: 541 }, 'Horário fora da grade de 15 min.', 'inicio');
  erro({ inicio: 1200 }, 'Fora do expediente (08:00–20:00).', 'inicio');
  estado.db.profissionais[0].atende = false; erro({}, 'Este profissional não atende na agenda.', 'prof');
  estado.db.profissionais[0].ativo = false; erro({}, 'Este profissional está inativo.', 'prof');
  estado.db.profissionais[0].ativo = true; estado.db.profissionais[0].atende = true;
  estado.db.servicos[0].profs = []; erro({}, 'Ana não executa este serviço.', 'servico');
  estado.db.servicos[0].profs = ['p1']; estado.db.servicos[0].ativo = false; erro({}, 'Este serviço está desativado.', 'servico');
});

test('RN-19..22: editarAgendamento remarca, congela preço, volta confirmado para marcado e valida', () => {
  const { agenda, estado } = montarAgenda();
  const ag = agenda.criarAgendamento(novo({ status: 'confirmado' }));
  const r = agenda.editarAgendamento(ag.id, { inicio: 600 });
  assert.equal(r.inicio, 600); assert.equal(r.status, 'marcado'); assert.equal(r.preco, 100); assert.equal(r.duracao, 60);
  agenda.mudarStatus(ag.id, 'confirmado');
  agenda.editarAgendamento(ag.id, { preco: 80.5 }); assert.equal(ag.preco, 80.5); assert.equal(ag.status, 'confirmado'); // só o preço: mantém o status
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { preco: 0 })), 'O preço deve ser maior que zero e de até R$ 1.000.000,00.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { preco: 1e6 + 1 })), 'O preço deve ser maior que zero e de até R$ 1.000.000,00.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { preco: NaN })), 'Preço inválido: use um valor de até R$ 1.000.000,00.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { inicio: 601 })), 'Horário fora da grade de 15 min.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { data: 'x' })), 'Data inválida.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { inicio: 2000 })), 'Horário inválido.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { profId: 'zzz' })), 'Profissional não encontrado.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { servicoId: 'zzz' })), 'Serviço não encontrado.');
  assert.equal(msg(() => agenda.editarAgendamento('zzz', {})), 'Agendamento não encontrado.');
  assert.equal(msg(() => agenda.editarAgendamento('a1', { inicio: 540 })), 'Item já fechado: não pode ser editado. Para corrigir, use o estorno.');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { data: '2026-12-03', inicio: 630 })), 'Conflito com Renata às 10:00.');
  agenda.mudarStatus(ag.id, 'cancelado');
  assert.equal(msg(() => agenda.editarAgendamento(ag.id, { inicio: 540 })), 'Item cancelado não pode ser editado: volte o status para Marcado antes.');
  agenda.mudarStatus(ag.id, 'marcado');
  estado.db.servicos.push({ id: 's2', categoria: 'Cabelos', nome: 'Escova', preco: 50, duracao: 30, profs: ['p1'], ativo: true });
  const t = agenda.editarAgendamento(ag.id, { servicoId: 's2' }); assert.equal(t.preco, 50); assert.equal(t.duracao, 30); // trocar o serviço traz preço e duração novos
  estado.db.servicos[0].profs = []; assert.equal(msg(() => agenda.editarAgendamento(ag.id, { servicoId: 's1', inicio: 570 })), 'Ana não executa este serviço.');
});

test('editar só o preço de item fora do novo horário é permitido (a agenda não mudou)', () => {
  const { agenda, estado } = montarAgenda();
  const ag = agenda.criarAgendamento(novo());
  estado.db.config.horario.dias[5] = { aberto: true, entrada: 600, saida: 660, almoco: null }; // o item de 09:00 ficou fora
  assert.equal(agenda.editarAgendamento(ag.id, { preco: 90 }).preco, 90);
  assert.match(msg(() => agenda.editarAgendamento(ag.id, { inicio: 555 })), /Fora do expediente/);
});

test('RN-04: mudarStatus só aceita manuais, bloqueia item fechado e reativar cancelado revalida conflito e profissional', () => {
  const { agenda, estado } = montarAgenda();
  const ag = agenda.criarAgendamento(novo());
  agenda.mudarStatus(ag.id, 'espera'); assert.equal(ag.status, 'espera');
  assert.equal(msg(() => agenda.mudarStatus(ag.id, 'pago')), 'Status inválido.');
  assert.equal(msg(() => agenda.mudarStatus('a1', 'marcado')), 'Item já fechado: o status não pode mais ser alterado.');
  assert.equal(agenda.mudarStatus('zzz', 'marcado'), undefined);
  agenda.mudarStatus(ag.id, 'cancelado');
  const outro = agenda.criarAgendamento(novo()); // ocupa o mesmo horário agora livre
  assert.equal(msg(() => agenda.mudarStatus(ag.id, 'marcado')), 'Conflito com Renata às 09:00.');
  estado.db.agendamentos = estado.db.agendamentos.filter((x) => x.id !== outro.id);
  estado.db.profissionais[0].ativo = false; assert.equal(msg(() => agenda.mudarStatus(ag.id, 'marcado')), 'Este profissional está inativo.');
  estado.db.profissionais[0].ativo = true; agenda.mudarStatus(ag.id, 'marcado'); assert.equal(ag.status, 'marcado');
});

test('excluirItem: remove item aberto; recusa inexistente e fechado, com as mesmas mensagens', () => {
  const { agenda, estado } = montarAgenda();
  const ag = agenda.criarAgendamento(novo()); const antes = estado.db.agendamentos.length;
  agenda.excluirItem(ag.id); assert.equal(estado.db.agendamentos.length, antes - 1);
  assert.equal(msg(() => agenda.excluirItem(ag.id)), 'Agendamento não encontrado.');
  assert.equal(msg(() => agenda.excluirItem('a1')), 'Item fechado não pode ser excluído.');
  assert.equal(estado.db.agendamentos.length, antes - 1);
});

test('contarFuturosForaDoHorario: só abertos, de hoje em diante', () => {
  const { agenda, estado } = montarAgenda();
  agenda.criarAgendamento(novo({ data: '2026-12-04', inicio: 540 }));
  agenda.criarAgendamento(novo({ data: '2026-12-05', inicio: 540 }));
  const c = agenda.criarAgendamento(novo({ data: '2026-12-07', inicio: 540 })); agenda.mudarStatus(c.id, 'cancelado');
  estado.db.agendamentos.push({ ...estado.db.agendamentos[0], id: 'passado', data: '2026-12-01', fechamentoId: null, status: 'marcado', inicio: 540 });
  assert.equal(agenda.contarFuturosForaDoHorario(), 0);
  estado.db.config.horario.dias[5].entrada = 600; estado.db.config.horario.dias[6].aberto = false;
  assert.equal(agenda.contarFuturosForaDoHorario(), 2); // sexta (09:00 < 10:00) e sábado (fechado); o cancelado e o passado não contam
});

test('RN-23/24: bloqueios: validar, salvar, editar, remover e agendamentos atingidos', () => {
  const { agenda, estado } = montarAgenda();
  const b = agenda.salvarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 600, fim: 660, motivo: '  ' });
  assert.equal(b.motivo, 'Ausência'); assert.equal(estado.db.bloqueios.length, 1);
  const e = agenda.salvarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 600, fim: 720, motivo: 'Médico' }, b.id);
  assert.equal(e, b); assert.equal(b.fim, 720); assert.equal(estado.db.bloqueios.length, 1);
  const x = agenda.criarAgendamento(novo({ data: '2026-12-05', inicio: 600 }));
  assert.deepEqual(agenda.agendamentosNoBloqueio({ profId: 'p1', data: '2026-12-05', inicio: 630, fim: 700 }).map((a) => a.id), [x.id]);
  assert.deepEqual(agenda.agendamentosNoBloqueio({ profId: 'p1', data: '2026-12-05', inicio: 660, fim: 700 }), []);
  const v = (extra) => msg(() => agenda.validarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 600, fim: 660, ...extra }));
  assert.equal(v({ profId: 'zzz' }), 'Escolha o profissional.');
  assert.equal(v({ data: 'x' }), 'Data inválida.');
  assert.equal(v({ inicio: -1 }), 'Horário inválido.'); assert.equal(v({ fim: 1441 }), 'Horário inválido.'); assert.equal(v({ inicio: 1.5 }), 'Horário inválido.');
  assert.equal(v({ fim: 600 }), 'O fim do bloqueio deve ser depois do início.');
  assert.equal(v({ inicio: 601 }), 'Horário fora da grade de 15 min.');
  assert.equal(v({ motivo: 'x'.repeat(61) }), 'O motivo pode ter até 60 caracteres.');
  assert.equal(v({ inicio: 601 }, null), 'Horário fora da grade de 15 min.');
  assert.equal(agenda.validarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 601, fim: 660 }, { profId: 'p1', inicio: 601 }).inicio, 601); // editar sem mudar o início já gravado fora da grade
  estado.db.profissionais[0].ativo = false;
  assert.equal(v({}), 'Este profissional está inativo.');
  assert.equal(agenda.validarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 600, fim: 660 }, { profId: 'p1', inicio: 600 }).inicio, 600); // quem já era dele continua editável
  assert.equal(msg(() => agenda.salvarBloqueio({ profId: 'p1', data: '2026-12-04', inicio: 600, fim: 660 }, 'zzz')), 'Bloqueio não encontrado.');
  agenda.removerBloqueio(b.id); assert.equal(estado.db.bloqueios.length, 0);
  assert.equal(msg(() => agenda.removerBloqueio(b.id)), 'Bloqueio não encontrado.');
});
