// @ts-nocheck
// Modelo de mensagem reutilizável (Configurações > Mensagens). Os quatro iniciais são editáveis e excluíveis, como no APK.
import { falha } from '../compartilhado/erros.js';
export const TITULO_MAX = 60;
export const CORPO_MAX = 1000;
export const ID_MODELO_CONFIRMACAO = 'modelo-confirmacao';
export const ID_MODELO_LEMBRETE = 'modelo-lembrete';
export const ID_MODELO_ANIVERSARIO = 'modelo-aniversario';
export const ID_MODELO_PROMOCAO = 'modelo-promocao';
/** Modelos que vêm com o app (estado vazio e migração v5 -> v6). `criadoEm` não é guardado: o que importa é o texto. */
export const modelosIniciais = () => [
    { id: ID_MODELO_CONFIRMACAO, titulo: 'Confirmação de horário', corpo: 'Oi, {primeiro_nome}! Seu horário no {estabelecimento} está marcado para {data}, às {hora} ({servico} com {profissional}). Pode confirmar com um "sim"?' },
    { id: ID_MODELO_LEMBRETE, titulo: 'Lembrete de horário', corpo: 'Oi, {primeiro_nome}! Passando para lembrar do seu horário em {data}, às {hora} ({servico}). Se precisar remarcar, é só responder esta mensagem.' },
    { id: ID_MODELO_ANIVERSARIO, titulo: 'Aniversário', corpo: 'Oi, {primeiro_nome}! Hoje é o seu dia, {aniversario}. A equipe do {estabelecimento} deseja muita saúde e alegria. Parabéns!' },
    { id: ID_MODELO_PROMOCAO, titulo: 'Promoção', corpo: 'Oi, {primeiro_nome}! Estamos com uma condição especial no {estabelecimento} neste mês. Responda esta mensagem para saber os detalhes.' }
];
/** Valida e limpa título e texto. Devolve {titulo, corpo} aparados. O erro traz o campo para a tela destacar. */
export function validarModelo({ titulo, corpo }, existentes = [], idAtual = null) {
    const t = String(titulo ?? '').trim(), c = String(corpo ?? '').trim();
    if (t.length < 2)
        throw falha('Dê um título ao modelo (ao menos 2 letras).', 'titulo');
    if (t.length > TITULO_MAX)
        throw falha(`O título pode ter até ${TITULO_MAX} caracteres.`, 'titulo');
    if (!c)
        throw falha('Escreva o texto da mensagem.', 'corpo');
    if (c.length > CORPO_MAX)
        throw falha(`O texto do modelo pode ter até ${CORPO_MAX} caracteres.`, 'corpo');
    if (existentes.some((m) => m.id !== idAtual && m.titulo.trim().toLowerCase() === t.toLowerCase()))
        throw falha('Já existe um modelo com este título.', 'titulo');
    return { titulo: t, corpo: c };
}
