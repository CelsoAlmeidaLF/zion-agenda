// @ts-nocheck
// Celular/telefone brasileiro no formato de tela "(DDD) 9XXXX-XXXX" (ou fixo "(DDD) XXXX-XXXX").
export class Telefone {
    static RE = /^\(\d{2}\) 9?\d{4}-\d{4}$/;
    /** só os dígitos */
    static digitos(s) { return String(s ?? '').replace(/\D/g, ''); }
    /** máscara enquanto digita (legado: maskTel) */
    static mascarar(v) {
        const d = v.replace(/\D/g, '').slice(0, 11);
        if (d.length <= 2)
            return d ? `(${d}` : '';
        if (d.length <= 6)
            return `(${d.slice(0, 2)}) ${d.slice(2)}`;
        if (d.length <= 10)
            return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
        return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    }
    static ehValido(s) { return Telefone.RE.test(s); }
    /** Celular vindo de planilha: tira o +55, exige 10 ou 11 dígitos. {tel, dig} ou null (legado: normalizarCelularImport) */
    static normalizarImportado(raw) {
        let d = String(raw ?? '').replace(/\D/g, '');
        if ((d.length === 12 || d.length === 13) && d.startsWith('55'))
            d = d.slice(2);
        if (d.length < 10 || d.length > 11)
            return null;
        const fmt = Telefone.mascarar(d);
        return Telefone.RE.test(fmt) ? { tel: fmt, dig: d } : null;
    }
    /** Link oficial wa.me com DDI 55 para abrir conversa direta no WhatsApp. Devolve '' se o número for inválido. */
    static linkWhatsApp(raw) {
        let d = Telefone.digitos(raw);
        if ((d.length === 12 || d.length === 13) && d.startsWith('55'))
            d = d.slice(2);
        if (d.length < 10 || d.length > 11)
            return '';
        return `https://wa.me/55${d}`;
    }
}
