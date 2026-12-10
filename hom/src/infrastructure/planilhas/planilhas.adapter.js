// @ts-nocheck
import { PlanilhasPort } from '../../application/ports/planilhas.port.js';
import { PLAN_MAX_LINHAS } from '../../domain/importacao/limites-planilha.js';
import { MODELOS_PLANILHA } from '../../domain/importacao/modelos-planilha.js';
import { ehVCard, lerVCard, normalizarGoogleContatosCsv } from '../../domain/clientes/contatos-externos.js';
import { temChaveProibida } from '../../domain/estado/validadores.js';
import { gerarCsv, lerCsv } from './csv.js';
import { gerarXlsx, lerXlsx } from './xlsx.js';
import { escolherAbaXlsx } from './leitor-planilha.js';
/** Leitura e geração de planilhas sobre CSV, ZIP/XLSX, vCard e JSON. Lógica movida do legado (lerArquivoPlanilha e modelos) sem alteração. */
export class PlanilhasNavegador extends PlanilhasPort {
    async lerArquivo(file, tipo) {
        const nm = (file.name || '').toLowerCase();
        const buf = await file.arrayBuffer();
        const u8 = new Uint8Array(buf);
        const ehZip = u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4B && u8[2] === 0x03 && u8[3] === 0x04;
        if (ehZip || nm.endsWith('.xlsx')) {
            const { abas } = await lerXlsx(buf);
            return escolherAbaXlsx(abas, tipo).linhas;
        }
        const txt = new TextDecoder('utf-8').decode(u8);
        const trim = txt.replace(/^﻿/, '').trim();
        if (tipo === 'clientes' && (nm.endsWith('.vcf') || nm.endsWith('.vcard') || ehVCard(trim)))
            return lerVCard(txt, PLAN_MAX_LINHAS);
        if (tipo === 'clientes' && (trim.startsWith('{') || trim.startsWith('['))) {
            let o;
            try {
                o = JSON.parse(trim);
            }
            catch {
                throw new Error('Arquivo JSON inválido.');
            }
            if (temChaveProibida(o))
                throw new Error('Arquivo JSON contém chaves não permitidas.');
            const lista = Array.isArray(o) ? o : (Array.isArray(o?.clientes) ? o.clientes : null);
            if (!lista)
                throw new Error('JSON sem lista de clientes.');
            const linhas = [['nome', 'celular', 'aniversario', 'observacoes', 'criado_em']];
            for (const c of lista.slice(0, PLAN_MAX_LINHAS)) {
                if (!c || typeof c !== 'object')
                    continue;
                linhas.push([c.nome ?? '', c.celular ?? c.telefone ?? c.tel ?? '', c.aniversario ?? '', c.obs ?? c.observacoes ?? '', c.criadoEm ?? c.criado_em ?? '']);
            }
            return linhas;
        }
        const csvLinhas = lerCsv(txt);
        return tipo === 'clientes' ? normalizarGoogleContatosCsv(csvLinhas) : csvLinhas;
    }
    gerarModeloXlsx() { return gerarXlsx(['profissionais', 'servicos', 'clientes'].map((k) => ({ nome: MODELOS_PLANILHA[k].aba, linhas: MODELOS_PLANILHA[k].linhas }))); }
    gerarModeloCsv(tipo) {
        const m = Object.hasOwn(MODELOS_PLANILHA, tipo) ? MODELOS_PLANILHA[tipo] : null;
        return m ? { texto: gerarCsv(m.linhas), arquivo: m.arquivo, rotulo: m.rotulo } : null;
    }
}
