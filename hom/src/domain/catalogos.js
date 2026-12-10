// @ts-nocheck
// Catálogos fixos do negócio: nomes de status, formas de pagamento, periodicidades e opções. São dados, não regras.
/** Nome de cada status do agendamento. As cores (var(--status-*)) são da tela: ui/shell/formatadores.js. */
export const STATUS_NOMES = Object.freeze({
    marcado: 'Marcado',
    confirmado: 'Confirmado',
    espera: 'Em espera',
    iniciado: 'Iniciado',
    atrasado: 'Atrasado',
    cancelado: 'Cancelado',
    pago: 'Pago',
    pendente: 'Fechado (pendente)'
});
/** RN-04: só estes status se escolhem à mão; "pago" e "pendente" vêm do fechamento. */
export const STATUS_MANUAIS = Object.freeze(['marcado', 'confirmado', 'espera', 'iniciado', 'atrasado', 'cancelado']);
/** Formas de pagamento. `sub` é a legenda da tela (é dado, não DOM). */
export const FORMAS = Object.freeze({
    pix: Object.freeze({ nome: 'Pix', sub: 'QR code / chave CNPJ' }),
    dinheiro: Object.freeze({ nome: 'Dinheiro', sub: 'Espécie no caixa' }),
    credito: Object.freeze({ nome: 'Crédito', sub: 'Maquininha' }),
    debito: Object.freeze({ nome: 'Débito', sub: 'Maquininha' }),
    conta: Object.freeze({ nome: 'Crédito do cliente', sub: 'Saldo da conta corrente' })
});
export const formaValida = (k) => typeof k === 'string' && Object.hasOwn(FORMAS, k);
/** Intervalo da grade de horários, em minutos (RN-11). */
export const PASSOS_GRADE = Object.freeze([15, 30, 60]);
export const PERIODOS_COMISSAO = Object.freeze({ semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' });
/** v0.5.0: frequência do lembrete de backup, em dias (0 = desligado). O padrão (7) é o comportamento das versões anteriores. */
export const LEMBRETE_OPCOES = Object.freeze([0, 7, 15, 30]);
export const LEMBRETE_PADRAO = 7;
export const NOME_DIA = Object.freeze(['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']);
export const DIAS_ORDEM = Object.freeze([1, 2, 3, 4, 5, 6, 0]); // segunda a domingo na tela
export const MOTIVO_BLOQUEIO_PADRAO = 'Ausência';
