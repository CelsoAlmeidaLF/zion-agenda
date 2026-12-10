// @ts-nocheck
// Fila de envio um a um (imutável). Nada é aberto sozinho: cada abertura do WhatsApp parte de um toque da pessoa.
// Ciclo: `indice` aponta o destinatário atual. Depois de abrir o WhatsApp dele (abrirAtual), o app pergunta
// "Enviado para X? Próximo: Y" e a pessoa escolhe avancar (Próximo), pular (descarta o próximo) ou parar.
var _a;
export class FilaEnvio {
    /** Cada item é {clienteId, agendamentoId|null}. O texto NÃO fica na fila: ela guarda só ids, para nunca persistir mensagem. */
    constructor({ itens, modeloId = null, indice = 0, aberto = false, abertos = 0, pulados = 0, parada = false, comImagem = false }) {
        this.itens = Object.freeze(itens.map((i) => Object.freeze({ clienteId: i.clienteId, agendamentoId: i.agendamentoId ?? null })));
        this.modeloId = modeloId;
        this.indice = indice;
        this.aberto = aberto;
        this.abertos = abertos;
        this.pulados = pulados;
        this.parada = parada;
        this.comImagem = comImagem;
        Object.freeze(this);
    }
    /** Fila nova, ou null se não houver ninguém. Repetidos (mesmo cliente) são removidos: vale o primeiro. */
    static criar(itens, { modeloId = null, comImagem = false } = {}) {
        const vistos = new Set(), unicos = [];
        for (const i of itens ?? [])
            if (i?.clienteId && !vistos.has(i.clienteId)) {
                vistos.add(i.clienteId);
                unicos.push(i);
            }
        return unicos.length ? new _a({ itens: unicos, modeloId, comImagem }) : null;
    }
    /** Restaura do que foi guardado na sessão (só ids e contadores); inválido vira null. */
    static restaurar(bruto) {
        if (!bruto || typeof bruto !== 'object' || !Array.isArray(bruto.itens) || !bruto.itens.length || bruto.itens.length > 5000)
            return null;
        const ok = bruto.itens.every((i) => i && typeof i.clienteId === 'string' && (i.agendamentoId === null || typeof i.agendamentoId === 'string'));
        const n = bruto.itens.length, num = (v) => Number.isInteger(v) && v >= 0 && v <= n;
        if (!ok || !num(bruto.indice) || !num(bruto.abertos) || !num(bruto.pulados))
            return null;
        return new _a({ ...bruto, modeloId: typeof bruto.modeloId === 'string' ? bruto.modeloId : null, aberto: bruto.aberto === true, parada: bruto.parada === true, comImagem: false });
    }
    /** O que vai para a sessão: ids, índice, contadores e se havia imagem. Nunca o texto nem a imagem. */
    paraSessao() {
        return { itens: this.itens.map((i) => ({ ...i })), modeloId: this.modeloId, indice: this.indice, aberto: this.aberto, abertos: this.abertos, pulados: this.pulados, parada: this.parada, comImagem: this.comImagem };
    }
    /** Nunca expõe nomes ou telefones num toString acidental. */
    toString() { return `FilaEnvio(total=${this.total}, indice=${this.indice})`; }
    get total() { return this.itens.length; }
    get encerrada() { return this.parada || this.indice >= this.total; }
    get atual() { return this.encerrada ? null : this.itens[this.indice]; }
    get temProximo() { return !this.encerrada && this.indice + 1 < this.total; }
    get proximo() { return this.temProximo ? this.itens[this.indice + 1] : null; }
    /** Posição para exibir ("2 de 15"), nunca acima do total. */
    get posicao() { return Math.min(this.indice + 1, this.total); }
    #com(patch) { return new _a({ ...this, itens: this.itens, ...patch }); }
    /** Registra que o WhatsApp do atual foi aberto (aguardando a confirmação ao voltar). Abrir de novo o mesmo não conta duas vezes. */
    abrirAtual() { return this.encerrada || this.aberto ? this : this.#com({ aberto: true, abertos: this.abertos + 1 }); }
    /** Desfaz abrirAtual quando a abertura não aconteceu (envio cancelado na folha de compartilhar). */
    desfazerAbertura() { return this.aberto ? this.#com({ aberto: false, abertos: Math.max(0, this.abertos - 1) }) : this; }
    /** Próximo: vai para o seguinte. Ao passar do último, a fila termina. */
    avancar() { return this.encerrada ? this : this.#com({ indice: this.indice + 1, aberto: false }); }
    /** Pular: descarta o próximo e vai para o seguinte a ele. Sem próximo, só encerra. */
    pular() {
        if (this.encerrada)
            return this;
        return this.temProximo ? this.#com({ indice: this.indice + 2, aberto: false, pulados: this.pulados + 1 }) : this.#com({ indice: this.total, aberto: false });
    }
    /** Pular o atual (ainda não aberto): é o "Pular" da tela de espera. */
    pularAtual() { return this.encerrada ? this : this.#com({ indice: this.indice + 1, aberto: false, pulados: this.pulados + 1 }); }
    parar() { return this.#com({ parada: true }); }
}
_a = FilaEnvio;
