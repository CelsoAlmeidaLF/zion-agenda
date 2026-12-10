// @ts-nocheck
// Estado inicial: versão do esquema e base vazia.
import { LEMBRETE_PADRAO } from '../catalogos.js';
import { modelosIniciais } from '../mensagens/modelo-mensagem.js';
export const SCHEMA = 6; // versão do esquema dos dados, gravada em db.v (B-13)
export const segurancaPadrao = () => ({ ativo: false });
export const horarioPadrao = () => ({ passo: 15, dias: Array.from({ length: 7 }, () => ({ aberto: true, entrada: 8 * 60, almoco: null, saida: 20 * 60 })) });
export function estadoVazio() {
    return { v: SCHEMA, seq: 0, config: { estabelecimento: 'ZION', usuario: '', horario: horarioPadrao(), comissaoPeriodo: 'mensal', lembreteBackupDias: LEMBRETE_PADRAO, seguranca: segurancaPadrao() }, profissionais: [], servicos: [], clientes: [], agendamentos: [], bloqueios: [], fechamentos: [], movimentos: [], contaCliente: [], comissoes: [], regrasComissao: [], modelosMensagem: modelosIniciais(), caixaInicial: {} };
}
