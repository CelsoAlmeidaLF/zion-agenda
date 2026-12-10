// @ts-nocheck
// Valida o objeto inteiro de dados (backup importado ou lido do aparelho) e devolve uma cópia limpa, só com campos conhecidos.
// Lança DadosInvalidos. Não tem estado: uma instância serve para tudo.
import { Dinheiro } from '../compartilhado/dinheiro.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { PASSOS_GRADE, PERIODOS_COMISSAO, LEMBRETE_OPCOES } from '../catalogos.js';
import { estadoVazio } from './estado-inicial.js';
import { ESQUEMA, ESQUEMA_ESTORNO, ESQUEMA_COM_ESTORNO, COLECOES_OBRIGATORIAS } from './esquema-v5.js';
import { migrar } from './migracoes.js';
import { V, invalido, temChaveProibida } from './validadores.js';
export class ValidadorDeEstado {
    limparItem(item, esquema, onde) {
        if (!item || typeof item !== 'object' || Array.isArray(item))
            invalido(`${onde}: item inválido`);
        const out = {};
        for (const [campo, [ok, padrao]] of Object.entries(esquema)) {
            let val = item[campo];
            if (val === undefined && padrao !== undefined)
                val = padrao;
            if (!ok(val))
                invalido(`${onde}: campo "${campo}" inválido`);
            out[campo] = val;
        }
        return out;
    }
    /* Estornos: limpa cada item e confere a coerência com o fechamento (soma <= total; pendente não tem estorno; "estornado" = soma igual ao total). */
    limparEstornos(f, onde) {
        const estornos = f.estornos.map((e, j) => { const x = this.limparItem(e, ESQUEMA_ESTORNO, `${onde}.estornos[${j}]`); x.comissoes = x.comissoes.map((c, k) => this.limparItem(c, ESQUEMA_COM_ESTORNO, `${onde}.estornos[${j}].comissoes[${k}]`)); return x; });
        if (new Set(estornos.map(x => x.id)).size !== estornos.length)
            invalido(`${onde}: estornos com ids repetidos`);
        const somaE = Dinheiro.somarCentavos(estornos, e => e.valor), totalC = Dinheiro.paraCentavos(f.total);
        if (somaE > totalC)
            invalido(`${onde}: estornos somam mais que o total do fechamento`);
        if (estornos.length && f.status === 'pendente')
            invalido(`${onde}: fechamento pendente não pode ter estorno`);
        if ((f.status === 'estornado') !== (estornos.length > 0 && somaE === totalC))
            invalido(`${onde}: status "estornado" não confere com os estornos`);
        return { ...f, estornos };
    }
    /* RN-11: confere o horário de funcionamento inteiro (passo da grade, 7 dias, faixas ordenadas e sem sobreposição). */
    limparHorario(h) {
        if (!h || typeof h !== 'object' || Array.isArray(h))
            invalido('horário de funcionamento inválido');
        if (!PASSOS_GRADE.includes(h.passo))
            invalido('horário de funcionamento: intervalo da grade deve ser 15, 30 ou 60 min');
        if (!Array.isArray(h.dias) || h.dias.length !== 7)
            invalido('horário de funcionamento: faltam os 7 dias da semana');
        const dias = h.dias.map((dia, i) => {
            if (!dia || typeof dia !== 'object' || typeof dia.aberto !== 'boolean' || !V.int(0, 1440)(dia.entrada) || !V.int(0, 1440)(dia.saida) || dia.entrada >= dia.saida)
                invalido(`horário de funcionamento: dia ${i} inválido`);
            const al = dia.almoco ?? null;
            if (!V.almocoOuNulo(al) || (al && (al[0] <= dia.entrada || al[1] >= dia.saida)))
                invalido(`horário de funcionamento: almoço inválido no dia ${i}`);
            return { aberto: dia.aberto, entrada: dia.entrada, almoco: al ? [al[0], al[1]] : null, saida: dia.saida };
        });
        return { passo: h.passo, dias };
    }
    limparSeguranca(s) {
        if (!s || typeof s !== 'object' || Array.isArray(s) || typeof s.ativo !== 'boolean')
            invalido('configuração de segurança inválida');
        return { ativo: false };
    }
    /* Valida o objeto INTEIRO e devolve uma cópia limpa (só campos conhecidos). Lança DadosInvalidos. */
    validar(bruto) {
        if (temChaveProibida(bruto))
            invalido('contém chaves não permitidas');
        const d = migrar(bruto);
        for (const c of COLECOES_OBRIGATORIAS)
            if (!Array.isArray(d[c]))
                invalido(`faltam dados: "${c}"`);
        const out = estadoVazio();
        out.seq = Number.isInteger(d.seq) && d.seq >= 0 ? d.seq : invalido('contador "seq" inválido');
        const cfg = d.config;
        if (!cfg || typeof cfg !== 'object' || !V.txt(60)(cfg.estabelecimento ?? '') || !V.txt(60)(cfg.usuario ?? ''))
            invalido('configuração inválida');
        if (!Object.hasOwn(PERIODOS_COMISSAO, cfg.comissaoPeriodo))
            invalido('periodicidade das comissões inválida');
        if (!LEMBRETE_OPCOES.includes(cfg.lembreteBackupDias))
            invalido('frequência do lembrete de backup inválida (use 0, 7, 15 ou 30 dias)');
        out.config = { estabelecimento: cfg.estabelecimento || 'ZION', usuario: cfg.usuario || '', horario: this.limparHorario(cfg.horario), comissaoPeriodo: cfg.comissaoPeriodo, lembreteBackupDias: cfg.lembreteBackupDias, seguranca: this.limparSeguranca(cfg.seguranca) };
        for (const [col, esq] of Object.entries(ESQUEMA)) {
            const lista = d[col] ?? [];
            if (!Array.isArray(lista) || lista.length > 200000)
                invalido(`"${col}" inválido`);
            out[col] = lista.map((it, i) => this.limparItem(it, esq, `${col}[${i}]`));
            if (new Set(out[col].map(x => x.id)).size !== out[col].length)
                invalido(`"${col}" tem ids repetidos`);
        }
        out.fechamentos = out.fechamentos.map((f, i) => this.limparEstornos(f, `fechamentos[${i}]`)); // copia limpa (e nova) da lista de estornos
        out.bloqueios.forEach((b, i) => { if (b.inicio >= b.fim)
            invalido(`bloqueios[${i}]: fim deve ser depois do início`); });
        const ci = d.caixaInicial ?? {};
        if (!ci || typeof ci !== 'object' || Array.isArray(ci) || Object.keys(ci).length > 50000)
            invalido('"caixaInicial" inválido');
        for (const [k, v] of Object.entries(ci)) {
            if (!DataISO.ehValida(k) || !V.num(0, 1e9)(v))
                invalido('"caixaInicial" inválido');
            out.caixaInicial[k] = v;
        }
        // integridade referencial: o que a tela dereferencia sem checar
        const ids = col => new Set(out[col].map(x => x.id));
        const cli = ids('clientes'), prof = ids('profissionais'), srv = ids('servicos'), ag = ids('agendamentos'), fech = ids('fechamentos');
        const refs = [['agendamentos', 'clienteId', cli], ['agendamentos', 'profId', prof], ['agendamentos', 'servicoId', srv], ['bloqueios', 'profId', prof],
            ['fechamentos', 'clienteId', cli], ['contaCliente', 'clienteId', cli], ['comissoes', 'profId', prof]];
        refs.push(['regrasComissao', 'profId', prof], ['regrasComissao', 'servicoId', srv]);
        for (const [col, campo, set] of refs)
            out[col].forEach((x, i) => { if (!set.has(x[campo]))
                invalido(`${col}[${i}]: "${campo}" aponta para um registro que não existe`); });
        out.agendamentos.forEach((x, i) => { if (x.fechamentoId !== null && !fech.has(x.fechamentoId))
            invalido(`agendamentos[${i}]: "fechamentoId" aponta para um fechamento que não existe`); });
        out.fechamentos.forEach((x, i) => {
            if (x.itens.some(id => !ag.has(id)))
                invalido(`fechamentos[${i}]: "itens" aponta para um agendamento que não existe`);
            x.estornos.forEach((e, j) => { if (e.comissoes.some(c => !prof.has(c.profId)))
                invalido(`fechamentos[${i}].estornos[${j}]: "profId" aponta para um profissional que não existe`); });
        });
        out.servicos.forEach((x, i) => { if (x.profs.some(id => !prof.has(id)))
            invalido(`servicos[${i}]: "profs" aponta para um profissional que não existe`); });
        if (new Set(out.fechamentos.map(f => f.numero)).size !== out.fechamentos.length)
            invalido('"fechamentos" tem números repetidos');
        const maxNum = out.fechamentos.reduce((m, f) => (/^\d+$/.test(f.numero) ? Math.max(m, Number(f.numero)) : m), 0);
        if (maxNum > out.seq)
            out.seq = maxNum;
        if (new Set(out.regrasComissao.map(r => r.profId + '|' + r.servicoId)).size !== out.regrasComissao.length)
            invalido('"regrasComissao" tem regra repetida para o mesmo profissional e serviço');
        return out;
    }
}
