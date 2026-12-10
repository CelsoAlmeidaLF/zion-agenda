// @ts-nocheck
// Mensagem de WhatsApp: troca de variáveis, limite de tamanho e montagem do link wa.me. Porta as regras do APK ZION Clientes (Mensagem.kt).
import { Hora } from '../compartilhado/hora.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { Telefone } from '../compartilhado/telefone.js';
/** Variáveis que o texto de um modelo pode usar. As de horário só têm valor quando a mensagem nasce de um agendamento. */
export const VARIAVEIS_MENSAGEM = Object.freeze([
    { nome: 'nome', grupo: 'cliente', descricao: 'nome completo do cliente' },
    { nome: 'primeiro_nome', grupo: 'cliente', descricao: 'só o primeiro nome' },
    { nome: 'aniversario', grupo: 'cliente', descricao: 'dia e mês do aniversário (dd/mm)' },
    { nome: 'data', grupo: 'horario', descricao: 'data do agendamento (dd/mm/aaaa)' },
    { nome: 'hora', grupo: 'horario', descricao: 'hora do agendamento (hh:mm)' },
    { nome: 'servico', grupo: 'horario', descricao: 'nome do serviço' },
    { nome: 'profissional', grupo: 'horario', descricao: 'nome do profissional' },
    { nome: 'estabelecimento', grupo: 'estudio', descricao: 'nome do estúdio (Configurações)' }
]);
const VARIAVEIS_DE_HORARIO = new Set(['data', 'hora', 'servico', 'profissional']);
const VARIAVEL = /\{([a-z_]+)\}/g;
export class Mensagem {
    /** Tamanho máximo do texto final, depois de trocar as variáveis (evita estourar o limite da URL do wa.me). */
    static LIMITE = 2000;
    /**
     * Troca as variáveis conhecidas. Variável desconhecida (ou com outra grafia, como {Nome}) fica exatamente como escrita.
     * Valor ausente vira texto vazio. Passada única: um valor que traga "{nome}" não é expandido de novo.
     * @param {string} corpo
     * @param {Record<string,string>} valores
     */
    static renderizar(corpo, valores) {
        return String(corpo ?? '').replace(VARIAVEL, (achado, nome) => (Object.hasOwn(valores, nome) ? String(valores[nome] ?? '') : achado));
    }
    /** O texto usa alguma variável do horário ({data}, {hora}, {servico}, {profissional})? */
    static usaHorario(corpo) {
        return [...String(corpo ?? '').matchAll(VARIAVEL)].some((m) => VARIAVEIS_DE_HORARIO.has(m[1]));
    }
    /** Quais variáveis conhecidas o texto usa, sem repetir. */
    static variaveisUsadas(corpo) {
        return [...new Set([...String(corpo ?? '').matchAll(VARIAVEL)].map((m) => m[1]).filter((n) => VARIAVEIS_MENSAGEM.some((v) => v.nome === n)))];
    }
    /** Valores das variáveis. Tudo opcional: o que faltar vira vazio. `agendamento.data` é AAAA-MM-DD e `inicio` são minutos desde 00:00. */
    static valoresDe({ cliente, agendamento = null, servico = null, profissional = null, estabelecimento = '' } = {}) {
        const nome = String(cliente?.nome ?? '').trim();
        const aniv = String(cliente?.aniversario ?? '');
        const dataOk = agendamento && DataISO.ehValida(agendamento.data);
        return {
            nome,
            primeiro_nome: nome.split(/\s+/)[0] ?? '',
            aniversario: DataISO.ehAniversarioValido(aniv) ? aniv.slice(0, 5) : '',
            data: dataOk ? agendamento.data.split('-').reverse().join('/') : '',
            hora: agendamento && Number.isInteger(agendamento.inicio) ? Hora.formatar(agendamento.inicio) : '',
            servico: String(servico?.nome ?? ''),
            profissional: String(profissional?.nome ?? ''),
            estabelecimento: String(estabelecimento ?? '').trim()
        };
    }
    static dentroDoLimite(texto) { return String(texto ?? '').length <= Mensagem.LIMITE; }
}
export class WhatsAppLink {
    /**
     * Número internacional "55DDNNNNNNNNN" ou null. Aceita 10 ou 11 dígitos (com ou sem 55 na frente).
     * 11 dígitos exigem o nono dígito 9 (11 812345678 não é celular); o DDD não começa com 0.
     */
    static numero(tel) {
        let d = Telefone.digitos(tel);
        if ((d.length === 12 || d.length === 13) && d.startsWith('55'))
            d = d.slice(2);
        if (d.length !== 10 && d.length !== 11)
            return null;
        if (!/^[1-9]\d/.test(d))
            return null;
        if (d.length === 11 && d[2] !== '9')
            return null;
        return `55${d}`;
    }
    static valido(tel) { return WhatsAppLink.numero(tel) !== null; }
    /** Percent-encoding UTF-8: espaço vira %20 (nunca +), quebra de linha %0A, & + # viram %26 %2B %23. */
    static codificar(texto) {
        // encodeURIComponent lança em substituto solto (surrogate órfão): troca por U+FFFD em vez de derrubar o envio
        return encodeURIComponent(String(texto ?? '').toWellFormed()).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    }
    /** Link da conversa com o texto pronto; null se o celular for inválido. Texto vazio abre só a conversa. */
    static url(tel, texto) {
        const n = WhatsAppLink.numero(tel);
        if (!n)
            return null;
        return texto ? `https://wa.me/${n}?text=${WhatsAppLink.codificar(texto)}` : `https://wa.me/${n}`;
    }
}
/** "02/12" (dd/mm); com ano ("02/12/2025") quando não for o ano de `hoje`. '' se a data for inválida ou ausente. */
export function ultimaMensagemTexto(dataIso, hoje) {
    if (!DataISO.ehValida(dataIso))
        return '';
    const [a, m, d] = dataIso.split('-');
    return a === String(hoje).slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`;
}
