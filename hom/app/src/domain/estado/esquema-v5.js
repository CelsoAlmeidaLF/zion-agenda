// @ts-nocheck
// Esquema v5 dos dados: campo -> [validador, padrão]. A ORDEM dos campos define a ordem no backup: não reordenar.
import { LIMITE_DINHEIRO } from '../compartilhado/dinheiro.js';
import { STATUS_NOMES, FORMAS } from '../catalogos.js';
import { V } from './validadores.js';
export const DIN = V.num(-LIMITE_DINHEIRO, LIMITE_DINHEIRO);
export const DIN_POS = V.num(0, LIMITE_DINHEIRO);
export const ESQUEMA = {
    profissionais: { id: [V.id], nome: [V.txt(120)], area: [V.txt(60)], cor: [V.cor], anel: [V.cor], bg: [V.cor], comissao: [V.num(0, 100)], atende: [V.bool], ativo: [V.bool], folgaDias: [V.diasSemana, []], almoco: [V.almocoOuNulo, null], tel: [V.txt(30), ''], aniversario: [V.aniversarioOuVazio, ''] }, // v4 (RN-34): folga e almoço fixos; v0.11.0: celular e aniversário opcionais
    servicos: { id: [V.id], categoria: [V.txt(80)], nome: [V.txt(120)], preco: [V.num(0, 1e6)], duracao: [V.int(1, 1440)], profs: [V.ids], ativo: [V.bool] },
    clientes: { id: [V.id], nome: [V.txt(120)], tel: [V.txt(30)], obs: [V.txt(5000), ''], criadoEm: [V.dataOuVazia, ''], aniversario: [V.aniversarioOuVazio, ''], ultimaMsg: [V.dataOuVazia, ''] }, // v6 (v0.18.0): só a DATA em que o WhatsApp foi aberto, nunca o texto
    // v4: comissaoPct é o % de comissão congelado quando o item fecha (RN-33; nulo = item aberto ou fechado antes da v0.4.0)
    agendamentos: { id: [V.id], data: [V.data], clienteId: [V.id], profId: [V.id], servicoId: [V.id], inicio: [V.int(0, 1439)], duracao: [V.int(1, 1440)], preco: [V.num(0, 1e6)], status: [V.em(Object.keys(STATUS_NOMES))], obs: [V.txt(2000), ''], fechamentoId: [V.idOuNulo, null], comissaoPct: [V.pctOuNulo, null] },
    bloqueios: { id: [V.id], data: [V.data], profId: [V.id], inicio: [V.int(0, 1440)], fim: [V.int(0, 1440)], motivo: [V.txt(200), ''] },
    fechamentos: { id: [V.id], numero: [V.txt(12)], data: [V.data], hora: [V.hora], clienteId: [V.id], dataAtendimento: [V.data], itens: [V.ids], subtotal: [DIN_POS], desconto: [DIN_POS], gorjeta: [DIN_POS], total: [DIN_POS], forma: [V.formaOuNula], status: [V.em(['pago', 'pendente', 'estornado'])], estornos: [V.lista(500), []] },
    movimentos: { id: [V.id], data: [V.data], hora: [V.hora], tipo: [V.em(['entrada', 'saida'])], cat: [V.txt(60)], titulo: [V.txt(200)], desc: [V.txt(300), ''], valor: [DIN_POS], forma: [V.em(Object.keys(FORMAS))] },
    contaCliente: { id: [V.id], clienteId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], por: [V.txt(120), ''], valor: [DIN], forma: [V.formaOuNula, null] },
    comissoes: { id: [V.id], profId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], ref: [V.txt(300), ''], cliente: [V.txt(120), ''], valor: [DIN] },
    // v4 (RN-32): % específico de um profissional para um serviço; sobrepõe o % padrão do profissional
    regrasComissao: { id: [V.id], profId: [V.id], servicoId: [V.id], pct: [V.pct] },
    // v6 (v0.18.0): modelos de mensagem do WhatsApp (Configurações > Mensagens)
    modelosMensagem: { id: [V.id], titulo: [V.txt(60)], corpo: [V.txt(1000)] }
};
// RN-10: cada estorno guardado no fechamento
export const ESQUEMA_ESTORNO = { id: [V.id], data: [V.data], hora: [V.hora], valor: [V.num(0.01, 1e9)], forma: [V.em(Object.keys(FORMAS))], motivo: [V.motivo], por: [V.txt(120), ''], comissoes: [V.lista(50), []] };
export const ESQUEMA_COM_ESTORNO = { profId: [V.id], valor: [V.num(0.01, 1e9)] }; // v4: comissão devolvida por profissional neste estorno
export const COLECOES_OBRIGATORIAS = ['profissionais', 'servicos', 'clientes', 'agendamentos'];
