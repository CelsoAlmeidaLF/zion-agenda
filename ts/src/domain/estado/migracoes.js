// @ts-nocheck
// Migrações de esquema v1 -> v6, em ordem. Backups antigos importam por aqui.
import { LEMBRETE_PADRAO } from '../catalogos.js';
import { SCHEMA, horarioPadrao, segurancaPadrao } from './estado-inicial.js';
import { invalido } from './validadores.js';
import { modelosIniciais } from '../mensagens/modelo-mensagem.js';
// Migrações de esquema, em ordem. v1 -> v2: acrescenta config (estabelecimento e quem usa).
export const MIGRACOES = [
    { de: 1, aplicar: d => ({ ...d, v: 2, config: d.config ?? { estabelecimento: 'ZION', usuario: '' } }) },
    // v2 -> v3: fechamentos ganham a lista de estornos (RN-10). Backup antigo importa com lista vazia.
    { de: 2, aplicar: d => ({ ...d, v: 3, fechamentos: Array.isArray(d.fechamentos) ? d.fechamentos.map(f => (f && typeof f === 'object' && !Array.isArray(f) ? { ...f, estornos: f.estornos ?? [] } : f)) : d.fechamentos }) },
    // v3 -> v4 (v0.4.0): horário de funcionamento e periodicidade (padrões = comportamento antigo), folga/almoço fixos do profissional,
    // % de comissão congelado (nulo nos itens já fechados: o que valeu na época está nos lançamentos de comissão) e regras de comissão.
    { de: 3, aplicar: d => {
            const cada = (l, fn) => (Array.isArray(l) ? l.map(x => (x && typeof x === 'object' && !Array.isArray(x) ? fn(x) : x)) : l);
            const cfg = d.config && typeof d.config === 'object' && !Array.isArray(d.config) ? { ...d.config, horario: d.config.horario ?? horarioPadrao(), comissaoPeriodo: d.config.comissaoPeriodo ?? 'mensal' } : d.config;
            return { ...d, v: 4, config: cfg,
                profissionais: cada(d.profissionais, p => ({ ...p, folgaDias: p.folgaDias ?? [], almoco: p.almoco ?? null })),
                agendamentos: cada(d.agendamentos, a => ({ ...a, comissaoPct: a.comissaoPct ?? null })),
                regrasComissao: d.regrasComissao ?? [] };
        } },
    // v4 -> v5 (v0.5.0): frequência do lembrete de backup (7 dias = comportamento antigo) e estado do bloqueio do app (desligado).
    { de: 4, aplicar: d => {
            const cfg = d.config && typeof d.config === 'object' && !Array.isArray(d.config) ? { ...d.config, lembreteBackupDias: d.config.lembreteBackupDias ?? LEMBRETE_PADRAO, seguranca: d.config.seguranca ?? segurancaPadrao() } : d.config;
            return { ...d, v: 5, config: cfg };
        } },
    // v5 -> v6 (v0.18.0): modelos de mensagem do WhatsApp (os 4 iniciais, editáveis) e a data da última mensagem aberta por cliente (vazia).
    { de: 5, aplicar: d => ({ ...d, v: 6, modelosMensagem: Array.isArray(d.modelosMensagem) ? d.modelosMensagem : modelosIniciais(),
            clientes: Array.isArray(d.clientes) ? d.clientes.map(c => (c && typeof c === 'object' && !Array.isArray(c) ? { ...c, ultimaMsg: c.ultimaMsg ?? '' } : c)) : d.clientes }) }
];
export function migrar(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d))
        invalido('o arquivo não é um backup do ZION Agenda');
    if (!Number.isInteger(d.v) || d.v < 1)
        invalido('versão de esquema ausente');
    if (d.v > SCHEMA)
        invalido('o arquivo é de uma versão mais nova do app');
    let x = d;
    while (x.v < SCHEMA) {
        const m = MIGRACOES.find(k => k.de === x.v);
        if (!m)
            invalido('versão de esquema sem migração');
        x = m.aplicar(x);
    }
    return x;
}
