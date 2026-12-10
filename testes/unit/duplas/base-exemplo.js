import { estadoVazio } from '../../../src/domain/estado/estado-inicial.js';

/** Base (esquema atual, v6) pequena e válida: 1 profissional, 1 serviço, 1 cliente, 1 agendamento fechado e pago (R$ 100,00 no Pix), 1 movimento, 1 comissão. */
export function baseV5() {
  const d = estadoVazio();
  d.seq = 1;
  d.profissionais.push({ id: 'p1', nome: 'Ana', area: '', cor: '#2a8ad6', anel: '#2a8ad6', bg: '#e9f3fb', comissao: 40, atende: true, ativo: true, folgaDias: [], almoco: null, tel: '', aniversario: '' });
  d.servicos.push({ id: 's1', categoria: 'Cabelos', nome: 'Corte', preco: 100, duracao: 60, profs: ['p1'], ativo: true });
  d.clientes.push({ id: 'c1', nome: 'Renata', tel: '(11) 91234-5678', obs: '', criadoEm: '2026-12-01', aniversario: '', ultimaMsg: '' });
  d.agendamentos.push({ id: 'a1', data: '2026-12-03', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 600, duracao: 60, preco: 100, status: 'pago', obs: '', fechamentoId: 'f1', comissaoPct: 40 });
  d.fechamentos.push({ id: 'f1', numero: '000001', data: '2026-12-03', hora: '11:00', clienteId: 'c1', dataAtendimento: '2026-12-03', itens: ['a1'], subtotal: 100, desconto: 0, gorjeta: 0, total: 100, forma: 'pix', status: 'pago', estornos: [] });
  d.movimentos.push({ id: 'm1', data: '2026-12-03', hora: '11:00', tipo: 'entrada', cat: 'Fechamento', titulo: 'Fechamento nº 000001', desc: 'Cliente: Renata', valor: 100, forma: 'pix' });
  d.comissoes.push({ id: 'k1', profId: 'p1', data: '2026-12-03', hora: '11:00', desc: 'Corte', ref: 'Fechamento nº 000001', cliente: 'Renata', valor: 40 });
  return d;
}
export const clonar = (o) => JSON.parse(JSON.stringify(o));
