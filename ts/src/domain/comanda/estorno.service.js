// @ts-nocheck
import { Dinheiro } from '../compartilhado/dinheiro.js';
import { falha } from '../compartilhado/erros.js';
import { FORMAS } from '../catalogos.js';
const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;
/** RN-10: estorno de fechamento pago (total ou parcial, valor editável). Tudo em centavos. Muta o estado; não grava. */
export class EstornoService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    /** centavos já estornados do fechamento */
    estornadoC(f) { return somaC(f.estornos || [], (e) => e.valor); }
    /** reais que ainda podem ser estornados */
    saldoEstornavel(f) { return fromC(toC(f.total) - this.estornadoC(f)); }
    referencia(f) { return `Estorno do fechamento nº ${f.numero}`; }
    /* RN-10: comissão de cada profissional neste fechamento e a devolução SUGERIDA para um estorno de `vC` centavos (o estorno já somado ao que
       foi estornado antes): proporcional ao estornado acumulado, com arredondamento acumulado por profissional; no estorno que zera o fechamento,
       a sugestão é devolver tudo o que falta. É só sugestão: o gestor decide o valor final por profissional (de 0 até `faltaC`). Tudo em centavos. */
    comissaoEstorno(f, vC) {
        const ref = this.referencia(f), recebido = new Map(), devolvido = new Map(); // profId -> centavos (ordem = primeira aparição)
        for (const c of this.#db.comissoes) {
            if (c.ref === `Fechamento nº ${f.numero}` && c.valor > 0)
                recebido.set(c.profId, (recebido.get(c.profId) || 0) + toC(c.valor));
            else if (c.ref === ref && c.valor < 0)
                devolvido.set(c.profId, (devolvido.get(c.profId) || 0) - toC(c.valor));
        }
        const totC = toC(f.total);
        if (totC <= 0)
            return [];
        const estC = this.estornadoC(f) + vC, zera = estC >= totC;
        return [...recebido].map(([profId, recC]) => {
            const dev = devolvido.get(profId) || 0, faltaC = recC - dev;
            const sugC = Math.max(0, Math.min(zera ? faltaC : Dinheiro.rateio(recC, estC, totC) - dev, faltaC));
            return { profId, recC, devC: dev, faltaC, sugC };
        });
    }
    /** Só valida (não grava): serve ao diálogo, para conferir ANTES da confirmação final, e ao estornar(). */
    planejar(fechamentoId, { valor, forma, motivo, comissoes }) {
        const f = this.#consulta.porId('fechamentos', fechamentoId);
        if (!f)
            throw new Error('Fechamento não encontrado.');
        if (f.status === 'pendente')
            throw new Error('Fechamento pendente não tem estorno: ainda não entrou dinheiro.');
        if (f.status === 'estornado')
            throw new Error('Este fechamento já foi estornado por inteiro.');
        const saldoC = toC(f.total) - this.estornadoC(f);
        if (f.status !== 'pago' || saldoC <= 0)
            throw new Error('Não há valor a estornar neste fechamento.');
        if (typeof valor !== 'number' || !isFinite(valor))
            throw falha('Informe o valor do estorno.', 'valor');
        const vC = toC(valor);
        if (vC < 1)
            throw falha('O valor do estorno deve ser de pelo menos R$ 0,01.', 'valor');
        if (vC > saldoC)
            throw falha(`O valor passa do máximo que ainda pode ser estornado (${Dinheiro.formatar(fromC(saldoC))}).`, 'valor');
        if (typeof forma !== 'string' || !Object.hasOwn(FORMAS, forma))
            throw falha('Escolha como o valor será devolvido.', 'forma');
        const m = String(motivo ?? '').trim();
        if (m.length < 3 || m.length > 200)
            throw falha('Informe o motivo do estorno (de 3 a 200 caracteres).', 'motivo');
        // comissão a devolver por profissional: o que o gestor escolheu (`comissoes`: {profId: reais}) ou, sem escolha, a sugestão proporcional
        const lista = this.comissaoEstorno(f, vC), escolha = new Map(lista.map((c) => [c.profId, c.sugC]));
        if (comissoes !== undefined && comissoes !== null) {
            if (typeof comissoes !== 'object' || Array.isArray(comissoes))
                throw falha('Comissões a devolver inválidas.', 'comissoes');
            for (const [pid, v] of Object.entries(comissoes)) {
                const c = lista.find((x) => x.profId === pid), nome = this.#consulta.porId('profissionais', pid)?.nome || 'profissional';
                if (!c)
                    throw falha('Comissão de um profissional que não recebeu neste fechamento.', 'comissoes');
                if (typeof v !== 'number' || !isFinite(v))
                    throw falha(`Valor inválido na comissão de ${nome}.`, 'com-' + pid);
                const dC = toC(v);
                if (dC < 0)
                    throw falha(`A comissão a devolver de ${nome} não pode ser negativa.`, 'com-' + pid);
                if (dC > c.faltaC)
                    throw falha(`A comissão a devolver de ${nome} passa do que ainda não foi devolvido (${Dinheiro.formatar(fromC(c.faltaC))}).`, 'com-' + pid);
                escolha.set(pid, dC);
            }
        }
        return { f, vC, saldoC, forma, motivo: m, comissoes: lista.map((c) => ({ ...c, escolhidoC: escolha.get(c.profId) })) };
    }
    estornar(fechamentoId, dados, { data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM() } = {}) {
        const db = this.#db, autor = this.#consulta.autor();
        const { f, vC, saldoC, forma, motivo, comissoes } = this.planejar(fechamentoId, dados);
        const ref = this.referencia(f), valor = fromC(vC);
        // RN-10: o estorno guarda quanto de comissão o gestor mandou devolver por profissional (a sugestão proporcional é só o ponto de partida)
        const e = { id: this.#ids.novo(), data, hora, valor, forma, motivo, por: autor, comissoes: comissoes.filter((c) => c.escolhidoC > 0).map((c) => ({ profId: c.profId, valor: fromC(c.escolhidoC) })) };
        f.estornos = [...(f.estornos || []), e];
        if (vC === saldoC)
            f.status = 'estornado'; // os agendamentos mantêm o status: o atendimento aconteceu
        if (forma === 'conta')
            db.contaCliente.push({ id: this.#ids.novo(), clienteId: f.clienteId, data, hora, desc: `${ref} · ${motivo}`.slice(0, 300), por: autor, valor, forma: 'conta' });
        else
            db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'saida', cat: 'Estorno', titulo: ref, desc: motivo, valor, forma });
        for (const c of comissoes)
            if (c.escolhidoC > 0)
                db.comissoes.push({ id: this.#ids.novo(), profId: c.profId, data, hora, desc: ref, ref, cliente: this.#consulta.nomeDoCliente(f), valor: -fromC(c.escolhidoC) });
        return e;
    }
}
