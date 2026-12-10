// @ts-nocheck
import { Dinheiro, LIMITE_PRECO } from '../compartilhado/dinheiro.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { Hora } from '../compartilhado/hora.js';
import { Telefone } from '../compartilhado/telefone.js';
import { Percentual } from '../compartilhado/percentual.js';
import { normalizarTexto as normTxt, normalizarCabecalho as normCab } from '../compartilhado/texto.js';
import { COR_RE } from '../estado/validadores.js';
import { validarDisponibilidade } from '../agenda/disponibilidade.js';
import { parseBoolPlan, parseFolgasPlan, colIdx } from './celulas.js';
import { PALETA_PROF } from './limites-planilha.js';
import { TIPOS_PLANILHA } from './modelos-planilha.js';
const toC = Dinheiro.paraCentavos, fromC = Dinheiro.deCentavos, parseMoney = Dinheiro.interpretar, parsePct = Percentual.interpretar;
const isDate = DataISO.ehValida, toMin = Hora.paraMinutos, HORA_RE = Hora.RE, normalizarCelularImport = Telefone.normalizarImportado;
/**
 * Importação em massa (Excel, CSV, ZION Clientes): planeja (sem gravar) e aplica a mutação do plano.
 * A tranca, o bloqueio por recuperação, a cópia automática e a gravação ficam no caso de uso / na tela.
 */
export class ImportacaoPlanilhaService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    /** @returns {{tipo: string, novos: object[], existentes: number, erros: string[], totalLinhas: number}} */
    planejar(tipo, linhas) {
        const db = this.#db;
        if (!TIPOS_PLANILHA.includes(tipo))
            throw new Error('Tipo de importação inválido.');
        if (!Array.isArray(linhas) || linhas.length < 2)
            throw new Error('A planilha está vazia ou sem linhas de dados.');
        const cab = linhas[0].map(normCab);
        const novos = [], erros = [];
        let existentes = 0;
        if (tipo === 'clientes') {
            const iNome = colIdx(cab, 'nome', 'cliente', 'nome_completo');
            const iCel = colIdx(cab, 'celular', 'telefone', 'tel', 'whatsapp', 'fone');
            if (iNome < 0 || iCel < 0)
                throw new Error('Cabeçalho inválido: a planilha de clientes precisa das colunas "nome" e "celular".');
            const iObs = colIdx(cab, 'observacoes', 'observacao', 'obs', 'notas');
            const iNiv = colIdx(cab, 'aniversario', 'nascimento', 'data_nascimento');
            const iCri = colIdx(cab, 'criado_em', 'criadoem');
            const vistos = new Set(db.clientes.map(c => c.tel.replace(/\D/g, '')));
            for (let r = 1; r < linhas.length; r++) {
                const row = linhas[r], ln = r + 1;
                const nome = String(row[iNome] ?? '').trim();
                const cel = normalizarCelularImport(row[iCel]);
                if (nome.length < 2 || nome.length > 120) {
                    erros.push(`Linha ${ln}: nome inválido ("${nome.slice(0, 30)}").`);
                    continue;
                }
                if (!cel) {
                    erros.push(`Linha ${ln} (${nome}): celular inválido ("${String(row[iCel] ?? '').slice(0, 25)}").`);
                    continue;
                }
                if (vistos.has(cel.dig)) {
                    existentes++;
                    continue;
                }
                let obs = iObs >= 0 ? String(row[iObs] ?? '').trim() : '';
                const niv = iNiv >= 0 ? String(row[iNiv] ?? '').trim() : '';
                const anivOk = DataISO.normalizarAniversario(niv);
                if (niv && anivOk === null && !obs.toLowerCase().includes('anivers'))
                    obs = obs ? `${obs} | Aniversário: ${niv}` : `Aniversário: ${niv}`;
                obs = obs.slice(0, 5000);
                const criRaw = iCri >= 0 ? String(row[iCri] ?? '').trim().slice(0, 10) : '';
                vistos.add(cel.dig);
                novos.push({ nome, tel: cel.tel, obs, criadoEm: isDate(criRaw) ? criRaw : this.#relogio.hoje(), aniversario: anivOk || '' });
            }
        }
        else if (tipo === 'profissionais') {
            const iNome = colIdx(cab, 'nome', 'profissional');
            if (iNome < 0)
                throw new Error('Cabeçalho inválido: a planilha de profissionais precisa da coluna "nome".');
            const iCom = colIdx(cab, 'comissao', 'comissao_pct', 'percentual');
            const iCor = colIdx(cab, 'cor');
            const iAt = colIdx(cab, 'atende', 'agenda', 'aparece_na_agenda');
            const iFol = colIdx(cab, 'folgas', 'folga', 'folga_dias');
            const iAi = colIdx(cab, 'almoco_inicio', 'almoco_ini');
            const iAf = colIdx(cab, 'almoco_fim');
            const iSrv = colIdx(cab, 'servicos', 'servicos_que_faz');
            const vistos = new Set(db.profissionais.map(p => normTxt(p.nome)));
            const srvPorNome = new Map(db.servicos.filter(s => s.ativo).map(s => [normTxt(s.nome), s.id]));
            for (let r = 1; r < linhas.length; r++) {
                const row = linhas[r], ln = r + 1;
                const nome = String(row[iNome] ?? '').trim();
                if (nome.length < 2 || nome.length > 120) {
                    erros.push(`Linha ${ln}: nome inválido.`);
                    continue;
                }
                const chave = normTxt(nome);
                if (vistos.has(chave)) {
                    existentes++;
                    continue;
                }
                const comRaw = iCom >= 0 ? String(row[iCom] ?? '').trim() : '';
                const com = comRaw === '' ? 40 : parsePct(comRaw);
                if (isNaN(com)) {
                    erros.push(`Linha ${ln} (${nome}): comissão inválida ("${comRaw}").`);
                    continue;
                }
                const corRaw = iCor >= 0 ? String(row[iCor] ?? '').trim() : '';
                const cor = COR_RE.test(corRaw) ? corRaw : PALETA_PROF[(db.profissionais.length + novos.length) % PALETA_PROF.length];
                const atende = iAt >= 0 ? parseBoolPlan(row[iAt], true) : true;
                if (atende === null) {
                    erros.push(`Linha ${ln} (${nome}): campo "atende" inválido.`);
                    continue;
                }
                const folgaDias = iFol >= 0 ? parseFolgasPlan(row[iFol]) : [];
                if (folgaDias === null) {
                    erros.push(`Linha ${ln} (${nome}): folgas inválidas.`);
                    continue;
                }
                const ai = iAi >= 0 ? String(row[iAi] ?? '').trim() : '', af = iAf >= 0 ? String(row[iAf] ?? '').trim() : '';
                let disp;
                try {
                    if ((ai === '') !== (af === ''))
                        throw new Error('almoço incompleto');
                    const almoco = ai ? (HORA_RE.test(ai) && HORA_RE.test(af) ? [toMin(ai), toMin(af)] : (() => { throw new Error('horário de almoço inválido (use HH:MM)'); })()) : null;
                    disp = validarDisponibilidade({ folgaDias, almoco });
                }
                catch (e) {
                    erros.push(`Linha ${ln} (${nome}): ${e.message}`);
                    continue;
                }
                const servIds = [];
                if (iSrv >= 0 && String(row[iSrv] ?? '').trim()) {
                    for (const nm of String(row[iSrv]).split(/[,|]+/).map(normTxt).filter(Boolean)) {
                        if (srvPorNome.has(nm))
                            servIds.push(srvPorNome.get(nm));
                    }
                }
                vistos.add(chave);
                novos.push({ nome, comissao: com, cor, atende, ...disp, servIds: [...new Set(servIds)] });
            }
        }
        else {
            const iNome = colIdx(cab, 'nome', 'servico');
            const iCat = colIdx(cab, 'categoria', 'grupo');
            const iPre = colIdx(cab, 'preco', 'preco_r', 'valor');
            const iDur = colIdx(cab, 'duracao', 'duracao_min', 'minutos', 'tempo');
            if (iNome < 0 || iCat < 0 || iPre < 0 || iDur < 0)
                throw new Error('Cabeçalho inválido: a planilha de serviços precisa das colunas "nome", "categoria", "preco" e "duracao".');
            const iPro = colIdx(cab, 'profissionais', 'profs', 'quem_executa');
            const vistos = new Set(db.servicos.map(s => normTxt(s.categoria) + '|' + normTxt(s.nome)));
            const profPorNome = new Map(db.profissionais.map(p => [normTxt(p.nome), p.id]));
            for (let r = 1; r < linhas.length; r++) {
                const row = linhas[r], ln = r + 1;
                const nome = String(row[iNome] ?? '').trim(), categoria = String(row[iCat] ?? '').trim();
                if (nome.length < 2 || nome.length > 120) {
                    erros.push(`Linha ${ln}: nome de serviço inválido.`);
                    continue;
                }
                if (!categoria || categoria.length > 80) {
                    erros.push(`Linha ${ln} (${nome}): categoria inválida.`);
                    continue;
                }
                const chave = normTxt(categoria) + '|' + normTxt(nome);
                if (vistos.has(chave)) {
                    existentes++;
                    continue;
                }
                const preco = parseMoney(row[iPre]);
                if (isNaN(preco) || !(toC(preco) > 0 && toC(preco) <= LIMITE_PRECO * 100)) {
                    erros.push(`Linha ${ln} (${nome}): preço inválido ("${String(row[iPre] ?? '').slice(0, 20)}").`);
                    continue;
                }
                const dur = Number(String(row[iDur] ?? '').trim().replace(/\s*min$/i, ''));
                if (!Number.isInteger(dur) || dur < 5 || dur > 720 || dur % 5) {
                    erros.push(`Linha ${ln} (${nome}): duração inválida (5 a 720, de 5 em 5).`);
                    continue;
                }
                let profs = [];
                const pRaw = iPro >= 0 ? String(row[iPro] ?? '').trim() : '';
                if (pRaw) {
                    if (normTxt(pRaw) === 'todos' || pRaw === '*')
                        profs = profsAgenda().map(p => p.id);
                    else {
                        const falt = [];
                        for (const nm of pRaw.split(/[,|]+/).map(x => x.trim()).filter(Boolean)) {
                            const id = profPorNome.get(normTxt(nm));
                            if (id)
                                profs.push(id);
                            else
                                falt.push(nm);
                        }
                        if (falt.length && !profs.length) {
                            erros.push(`Linha ${ln} (${nome}): profissional não encontrado (${falt.join(', ')}).`);
                            continue;
                        }
                    }
                }
                vistos.add(chave);
                novos.push({ nome, categoria, preco: fromC(toC(preco)), duracao: dur, profs: [...new Set(profs)] });
            }
        }
        return { tipo, novos, existentes, erros, totalLinhas: linhas.length - 1 };
    }
    /** aplica a mutação do plano (quem chama já checou a tranca, fez a cópia automática e abre a transação) @returns {number} quantos registros entraram */
    aplicar(plano) {
        const db = this.#db;
        if (!plano?.novos?.length)
            return 0;
        if (plano.tipo === 'clientes') {
            for (const c of plano.novos)
                db.clientes.push({ id: this.#ids.novo(), nome: c.nome, tel: c.tel, obs: c.obs, criadoEm: c.criadoEm, aniversario: c.aniversario || '' });
        }
        else if (plano.tipo === 'profissionais') {
            for (const p of plano.novos) {
                const pid = this.#ids.novo();
                db.profissionais.push({ id: pid, nome: p.nome, area: '', cor: p.cor, anel: p.cor, bg: '#f7f7f9', comissao: p.comissao, atende: p.atende, ativo: true, folgaDias: p.folgaDias, almoco: p.almoco, tel: '', aniversario: '' });
                for (const sid of p.servIds) {
                    const s = this.#consulta.porId('servicos', sid);
                    if (s && !s.profs.includes(pid))
                        s.profs.push(pid);
                }
            }
        }
        else {
            for (const s of plano.novos)
                db.servicos.push({ id: this.#ids.novo(), categoria: s.categoria, nome: s.nome, preco: s.preco, duracao: s.duracao, profs: s.profs, ativo: true });
        }
        return plano.novos.length;
    }
}
