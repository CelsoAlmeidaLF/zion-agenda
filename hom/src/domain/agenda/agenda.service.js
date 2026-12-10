// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { Dinheiro, LIMITE_PRECO } from '../compartilhado/dinheiro.js';
import { falha } from '../compartilhado/erros.js';
import { STATUS_MANUAIS, MOTIVO_BLOQUEIO_PADRAO } from '../catalogos.js';
import { Agendamento } from './agendamento.js';
/** Regras da agenda: agendar, remarcar, mudar status, excluir item e bloquear horário (RN-01..04, 19..24). Muta o estado; não grava. */
export class AgendaService {
    #estado;
    #ids;
    #horario;
    #conflitos;
    #consulta;
    #relogio;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, horario: import('./horario-funcionamento.js').HorarioFuncionamento, conflitos: import('./politica-de-conflito.js').PoliticaDeConflito, consulta: import('../estado/consulta-estado.js').ConsultaEstado, relogio: import('../compartilhado/relogio.js').Relogio}} deps */
    constructor({ estado, ids, horario, conflitos, consulta, relogio }) { this.#estado = estado; this.#ids = ids; this.#horario = horario; this.#conflitos = conflitos; this.#consulta = consulta; this.#relogio = relogio; }
    criarAgendamento(dados) {
        const db = this.#estado.db, byId = (c, id) => this.#consulta.porId(c, id), passo = this.#horario.passo();
        if (!DataISO.ehValida(dados.data))
            throw falha('Data inválida.', 'data');
        if (!Number.isInteger(dados.inicio) || dados.inicio < 0 || dados.inicio > 1439)
            throw falha('Horário inválido.', 'inicio');
        if (!byId('clientes', dados.clienteId))
            throw falha('Cliente não encontrado.', 'cliente');
        const prof = byId('profissionais', dados.profId);
        if (!prof)
            throw falha('Profissional não encontrado.', 'prof');
        if (!prof.ativo)
            throw falha('Este profissional está inativo.', 'prof');
        if (!prof.atende)
            throw falha('Este profissional não atende na agenda.', 'prof');
        const s = byId('servicos', dados.servicoId);
        if (!s)
            throw falha('Serviço não encontrado.', 'servico');
        if (!s.ativo)
            throw falha('Este serviço está desativado.', 'servico');
        if (!s.profs.includes(prof.id))
            throw falha(`${prof.nome} não executa este serviço.`, 'servico');
        const st = dados.status || 'marcado';
        if (!STATUS_MANUAIS.includes(st))
            throw new Error('Status inicial inválido.');
        const obs = String(dados.obs ?? '');
        if (obs.length > 2000)
            throw new Error('Observação grande demais (máximo de 2000 caracteres).');
        const ag = { id: this.#ids.novo(), data: dados.data, clienteId: dados.clienteId, profId: prof.id, servicoId: s.id, inicio: dados.inicio, duracao: s.duracao, preco: s.preco, status: st, obs, fechamentoId: null, comissaoPct: null };
        if (ag.inicio % passo)
            throw falha(`Horário fora da grade de ${passo} min.`, 'inicio');
        const c = this.#conflitos.verificar(ag);
        if (c)
            throw falha(c, 'inicio');
        db.agendamentos.push(ag);
        return ag;
    }
    /* RN-19..22: editar/remarcar um agendamento ainda aberto. `dados`: {data, inicio, profId, servicoId, preco} (o que faltar fica como está).
       Duração e preço ficam congelados; só mudam se trocar o serviço (preço/duração do novo) ou se editar o preço. */
    editarAgendamento(id, dados) {
        const byId = (c, i) => this.#consulta.porId(c, i), passo = this.#horario.passo(), toC = Dinheiro.paraCentavos, fromC = Dinheiro.deCentavos;
        const a = byId('agendamentos', id);
        if (!a)
            throw new Error('Agendamento não encontrado.');
        const ent = new Agendamento(a);
        if (ent.estaFechado)
            throw new Error('Item já fechado: não pode ser editado. Para corrigir, use o estorno.');
        if (ent.estaCancelado)
            throw new Error('Item cancelado não pode ser editado: volte o status para Marcado antes.');
        const data = dados.data ?? a.data, inicio = dados.inicio ?? a.inicio, profId = dados.profId ?? a.profId, servicoId = dados.servicoId ?? a.servicoId;
        if (!DataISO.ehValida(data))
            throw falha('Data inválida.', 'data');
        if (!Number.isInteger(inicio) || inicio < 0 || inicio > 1439)
            throw falha('Horário inválido.', 'inicio');
        const prof = byId('profissionais', profId), s = byId('servicos', servicoId);
        if (!prof)
            throw falha('Profissional não encontrado.', 'prof');
        if (!s)
            throw falha('Serviço não encontrado.', 'servico');
        const trocouServico = servicoId !== a.servicoId, mudouAgenda = data !== a.data || inicio !== a.inicio || profId !== a.profId;
        if (trocouServico || profId !== a.profId) {
            if (!s.ativo)
                throw falha('Este serviço está desativado.', 'servico');
            if (!s.profs.includes(profId))
                throw falha(`${prof.nome} não executa este serviço.`, 'servico');
        }
        if (profId !== a.profId && !prof.ativo)
            throw falha('Este profissional está inativo.', 'prof');
        if (profId !== a.profId && !prof.atende)
            throw falha('Este profissional não atende na agenda.', 'prof');
        // RN-22: data passada é permitida (às vezes acontece); a tela pede confirmação antes de chamar esta função
        let preco = trocouServico ? s.preco : a.preco;
        if (dados.preco !== undefined) {
            const p = dados.preco;
            if (typeof p !== 'number' || !isFinite(p))
                throw falha('Preço inválido: use um valor de até R$ 1.000.000,00.', 'preco');
            if (!(toC(p) > 0 && toC(p) <= LIMITE_PRECO * 100))
                throw falha('O preço deve ser maior que zero e de até R$ 1.000.000,00.', 'preco');
            preco = fromC(toC(p));
        }
        const duracao = trocouServico ? s.duracao : a.duracao;
        const novo = { ...a, data, inicio, profId, servicoId, duracao, preco };
        // conflito e grade só valem se a agenda mudou (data, hora, profissional ou duração): editar só o preço de um item fora do novo horário é permitido
        if (mudouAgenda || duracao !== a.duracao) {
            if ((data !== a.data || inicio !== a.inicio) && inicio % passo)
                throw falha(`Horário fora da grade de ${passo} min.`, 'inicio');
            const c = this.#conflitos.verificar(novo, a.id);
            if (c)
                throw falha(c, 'inicio');
        }
        if (mudouAgenda && a.status === 'confirmado')
            novo.status = 'marcado'; // RN-21: mudou data, hora ou profissional: confirmar de novo com a cliente
        Object.assign(a, novo);
        return a;
    }
    /** RN-04: só status manuais; pago/pendente só por fechamento */
    mudarStatus(id, st) {
        const a = this.#consulta.porId('agendamentos', id);
        if (!a)
            return;
        if (new Agendamento(a).estaFechado)
            throw new Error('Item já fechado: o status não pode mais ser alterado.');
        if (!STATUS_MANUAIS.includes(st))
            throw new Error('Status inválido.');
        if (a.status === 'cancelado' && st !== 'cancelado') {
            const pr = this.#consulta.porId('profissionais', a.profId);
            if (!pr || !pr.ativo)
                throw new Error('Este profissional está inativo.');
            const c = this.#conflitos.verificar(a, a.id);
            if (c)
                throw new Error(c);
        }
        a.status = st;
    }
    /** Exclui um item aberto da comanda (antes a regra morava no controlador do clique "del-ag"). */
    excluirItem(id) {
        const x = this.#consulta.porId('agendamentos', id);
        if (!x)
            throw new Error('Agendamento não encontrado.');
        if (new Agendamento(x).estaFechado)
            throw new Error('Item fechado não pode ser excluído.');
        this.#estado.db.agendamentos = this.#estado.db.agendamentos.filter((y) => y.id !== id);
    }
    /** Quantos atendimentos futuros abertos ficam fora do horário de funcionamento vigente (aviso ao salvar o horário). */
    contarFuturosForaDoHorario() {
        const hoje = this.#relogio.hoje();
        return this.#estado.db.agendamentos.filter((a) => a.data >= hoje && !a.fechamentoId && a.status !== 'cancelado' && this.#horario.foraDoHorario(a.data, a.inicio, a.inicio + a.duracao)).length;
    }
    /* RN-23/24: bloqueio de agenda (folga, almoço). Início e fim no mesmo dia, fim depois do início, motivo até 60 (padrão "Ausência"). */
    validarBloqueio({ profId, data, inicio, fim, motivo }, atual = null) {
        const pr = this.#consulta.porId('profissionais', profId), passo = this.#horario.passo();
        if (!pr)
            throw falha('Escolha o profissional.', 'prof');
        if ((!atual || atual.profId !== profId) && !pr.ativo)
            throw falha('Este profissional está inativo.', 'prof');
        if (!DataISO.ehValida(data))
            throw falha('Data inválida.', 'data');
        if (!Number.isInteger(inicio) || !Number.isInteger(fim) || inicio < 0 || fim > 1440)
            throw falha('Horário inválido.', 'inicio');
        if (fim <= inicio)
            throw falha('O fim do bloqueio deve ser depois do início.', 'fim');
        if ((!atual || atual.inicio !== inicio) && inicio % passo)
            throw falha(`Horário fora da grade de ${passo} min.`, 'inicio');
        const m = String(motivo ?? '').trim() || MOTIVO_BLOQUEIO_PADRAO;
        if (m.length > 60)
            throw falha('O motivo pode ter até 60 caracteres.', 'motivo');
        return { profId, data, inicio, fim, motivo: m };
    }
    /** atendimentos já marcados (não cancelados) dentro do horário do bloqueio: a tela avisa antes de gravar (RN-24) */
    agendamentosNoBloqueio({ profId, data, inicio, fim }) {
        return this.#estado.db.agendamentos.filter((a) => a.data === data && a.profId === profId && a.status !== 'cancelado' && a.inicio < fim && inicio < a.inicio + a.duracao).sort((x, y) => x.inicio - y.inicio);
    }
    salvarBloqueio(dados, id = null) {
        const ex = id ? this.#consulta.porId('bloqueios', id) : null;
        if (id && !ex)
            throw new Error('Bloqueio não encontrado.');
        const b = this.validarBloqueio(dados, ex);
        if (!ex) {
            const novo = { id: this.#ids.novo(), ...b };
            this.#estado.db.bloqueios.push(novo);
            return novo;
        }
        return Object.assign(ex, b);
    }
    removerBloqueio(id) {
        if (!this.#consulta.porId('bloqueios', id))
            throw new Error('Bloqueio não encontrado.');
        this.#estado.db.bloqueios = this.#estado.db.bloqueios.filter((b) => b.id !== id);
    }
}
