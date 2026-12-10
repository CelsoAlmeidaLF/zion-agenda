// @ts-nocheck
import { falha } from '../compartilhado/erros.js';
import { Telefone } from '../compartilhado/telefone.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { validarDisponibilidade } from '../agenda/disponibilidade.js';
/** Equipe: cadastro de profissional, vínculo com serviços (RN-47) e inativação (RN-30). Muta o estado; não grava. */
export class EquipeService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    #horario;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado, horario: import('../agenda/horario-funcionamento.js').HorarioFuncionamento}} deps */
    constructor({ estado, ids, relogio, consulta, horario }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; this.#horario = horario; }
    get #db() { return this.#estado.db; }
    /* RN-47: o profissional tem serviços (o vínculo é servicos[].profs, o mesmo de "Quem executa"); o almoço vem da grade de Configurações. */
    servicosDoProf(profId) { return this.#db.servicos.filter((s) => s.ativo && s.profs.includes(profId)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); }
    /** marca/desmarca o profissional nos serviços ATIVOS; serviços desativados em que ele já está não são tocados (continuam vinculados) */
    vincularServicos(profId, marcados) {
        for (const s of this.#db.servicos) {
            if (!s.ativo)
                continue;
            const tem = s.profs.includes(profId), quer = marcados.has(s.id);
            if (quer && !tem)
                s.profs.push(profId);
            else if (!quer && tem)
                s.profs = s.profs.filter((x) => x !== profId);
        }
    }
    /**
     * Valida o cadastro do profissional e devolve os dados limpos (não grava). A UI chama isto ANTES do aviso "sem serviços", para que
     * um erro de dados apareça antes dele (ordem da 0.8.0).
     * @param {{nome: string, comissao: number, cor: string, atende: boolean, folgaDias: number[], almoco: [number, number]|null, almocoIncompleto?: string|null}} d
     *   `almocoIncompleto`: campo (almocoIni ou almocoFim) quando só um dos dois horários do almoço foi preenchido na tela
     * @param {string|null} idAtual profissional sendo editado
     */
    validarProfissional({ nome, comissao, cor, atende, folgaDias, almoco, almocoIncompleto = null }, idAtual = null) {
        if (nome.length < 2)
            throw falha('Informe o nome.', 'nome');
        if (nome.length > 120)
            throw falha('Nome pode ter até 120 caracteres.', 'nome');
        if (!(comissao >= 0 && comissao <= 100) || Math.round(comissao * 100) / 100 !== comissao)
            throw falha('Comissão deve ficar entre 0 e 100%, com até 2 casas decimais.', 'comissao');
        if (almocoIncompleto)
            throw falha('Escolha o início e o fim do almoço, ou Sem almoço nos dois.', almocoIncompleto);
        const atual = idAtual ? this.#consulta.porId('profissionais', idAtual)?.almoco ?? null : null;
        const disp = validarDisponibilidade({ folgaDias, almoco }, atual, this.#horario.passo());
        return { nome, comissao, cor, atende, ...disp };
    }
    /**
     * Celular (opcional) e aniversário (opcional) do profissional, validados DEPOIS do aviso "sem serviços" (ordem da 0.11.0).
     * @returns {{tel: string, aniversario: string}} dados limpos; aniversário normalizado ('' se vazio)
     */
    validarContato({ tel = '', aniversario = '' }) {
        if (tel && !Telefone.RE.test(tel))
            throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX ou deixe em branco.', 'tel');
        const aniv = DataISO.normalizarAniversario(aniversario);
        if (aniv === null)
            throw falha('Aniversário inválido. Use dd/mm ou dd/mm/aaaa.', 'aniversario');
        return { tel, aniversario: aniv };
    }
    /** Grava (cria ou atualiza) o profissional e os vínculos com os serviços na mesma gravação. `dados`: o retorno de validarProfissional. */
    salvarProfissional(dados, id, marcados) {
        let pid = id;
        if (pid) {
            const pr = this.#consulta.porId('profissionais', pid);
            if (!pr)
                throw new Error('Profissional não encontrado.');
            Object.assign(pr, dados);
        }
        else {
            pid = this.#ids.novo();
            this.#db.profissionais.push({ id: pid, area: '', ...dados, tel: dados.tel ?? '', aniversario: dados.aniversario ?? '', anel: dados.cor, bg: '#f7f7f9', ativo: true });
        } // area: só para backups antigos; não é editada nem exibida
        this.vincularServicos(pid, marcados);
        return pid;
    }
    /* RN-30: inativar e reativar profissional. Inativo some da agenda e das listas de novo agendamento; histórico, comissões e extrato
       continuam. Quem inativa recebe antes a lista de atendimentos futuros ainda abertos (a tela avisa e pede confirmação). */
    futurosAbertosDoProf(profId) {
        const hoje = this.#relogio.hoje();
        return this.#db.agendamentos.filter((a) => a.profId === profId && a.data >= hoje && !a.fechamentoId && a.status !== 'cancelado').sort((x, y) => x.data.localeCompare(y.data) || x.inicio - y.inicio);
    }
    inativarProfissional(profId) {
        const p = this.#consulta.porId('profissionais', profId);
        if (!p)
            throw new Error('Profissional não encontrado.');
        p.ativo = false;
        return this.futurosAbertosDoProf(profId);
    }
    reativarProfissional(profId) {
        const p = this.#consulta.porId('profissionais', profId);
        if (!p)
            throw new Error('Profissional não encontrado.');
        p.ativo = true;
    }
}
