// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): shell/atalhos. Veja docs/arquitetura sobre o contexto da UI.
import { Dinheiro } from '../../domain/compartilhado/dinheiro.js';
import { DataISO } from '../../domain/compartilhado/data-iso.js';
import { Hora } from '../../domain/compartilhado/hora.js';
import { Telefone } from '../../domain/compartilhado/telefone.js';
import { Percentual } from '../../domain/compartilhado/percentual.js';
import { iniciais, normalizarTexto, normalizarCabecalho } from '../../domain/compartilhado/texto.js';
import { ErroDeDominio } from '../../domain/compartilhado/erros.js';
import { STATUS_NOMES } from '../../domain/catalogos.js';
import { ids, registrar, relogio } from '../contexto.js';
const brl = Dinheiro.formatar, toC = Dinheiro.paraCentavos, fromC = Dinheiro.deCentavos, somaC = Dinheiro.somarCentavos, rateio = Dinheiro.rateio, rateio2 = Dinheiro.rateioAcumulado, parseMoney = Dinheiro.interpretar;
const iso = DataISO.deDate, isDate = DataISO.ehValida, DATE_RE = DataISO.RE, addDays = DataISO.somarDias, dateObj = DataISO.paraDate;
const today = () => relogio.hoje(), cleanDate = s => DataISO.limpar(s, today());
const hhmm = Hora.formatar, toMin = Hora.paraMinutos, HORA_RE = Hora.RE, nowMin = () => relogio.agoraMin(), nowHHMM = () => relogio.agoraHHMM();
const TEL_RE = Telefone.RE, maskTel = Telefone.mascarar, normalizarCelularImport = Telefone.normalizarImportado;
const parsePct = Percentual.interpretar, initials = iniciais, normTxt = normalizarTexto, normCab = normalizarCabecalho;
const uid = () => ids.novo();
const falha = (msg, campo) => new ErroDeDominio(msg, { campo });
const STATUS = Object.fromEntries(Object.entries(STATUS_NOMES).map(([k, nome]) => [k, { nome, cor: `var(--status-${k === 'pendente' ? 'flag' : k})` }]));
registrar({ brl, toC, fromC, somaC, rateio, rateio2, parseMoney, iso, isDate, DATE_RE, addDays, dateObj, today, cleanDate, hhmm, toMin, HORA_RE, nowMin, nowHHMM, TEL_RE, maskTel, normalizarCelularImport, parsePct, initials, normTxt, normCab, uid, falha, STATUS });
