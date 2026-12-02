'use strict';
/* =========================================================
   ZION Agenda — MVP (HTML + PWA, sem dependências)
   Camadas: utils → store (localStorage) → domínio (regras) → views → eventos
   ========================================================= */

/* ---------- utils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = v => (v < 0 ? '-' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
// Dinheiro: todo cálculo é feito em CENTAVOS INTEIROS (sem somar float); o armazenamento segue em reais com 2 casas.
const toC = v => Math.round(v * 100 + 1e-9 * Math.sign(v));
const fromC = c => c / 100;
const somaC = (arr, f) => arr.reduce((s, x) => s + toC(f(x)), 0);
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = s => { if (typeof s !== 'string' || !DATE_RE.test(s)) return false; const [y, m, d] = s.split('-').map(Number); const o = new Date(y, m - 1, d); return o.getFullYear() === y && o.getMonth() === m - 1 && o.getDate() === d; };
const cleanDate = s => (isDate(s) ? s : today());
const hex = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const hhmm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nowHHMM = () => hhmm(nowMin());
const MES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const DIA = ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
const dateObj = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
function dayLabel(s, withYear = false) {
  const d = dateObj(s), t = today();
  const base = `${d.getDate()} ${MES[d.getMonth()]}` + (withYear ? ` ${d.getFullYear()}` : '');
  if (s === t) return {strong: 'Hoje', rest: base};
  if (s === addDays(t, 1)) return {strong: 'Amanhã', rest: base};
  if (s === addDays(t, -1)) return {strong: 'Ontem', rest: base};
  return {strong: DIA[d.getDay()], rest: base};
}
const dayText = (s, y) => { const l = dayLabel(s, y); return `${l.strong}, ${l.rest}`; };
const initials = n => { const p = n.trim().split(/\s+/); return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : p[0].slice(0, 2).replace(/^./, c => c.toUpperCase()); };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const TEL_RE = /^\(\d{2}\) 9?\d{4}-\d{4}$/;
function maskTel(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
const formaNome = k => esc(FORMAS[k]?.nome ?? '');
/* Valor digitado -> número em reais (2 casas). Vazio vale 0; texto fora do formato vale NaN (nunca adivinha).
   Aceita: "1.234,56", "1234,56", "73,5" (vírgula decimal, ponto só como milhar em grupos de 3), "1.234" (milhar completo)
   e um único ponto decimal sem vírgula com 1 ou 2 casas ("73.5", "73.50"). Sinal "-" e prefixo "R$" são tolerados. */
const LIMITE_DINHEIRO = 1e9; // mesmo teto do validador (DIN, estorno, caixaInicial): o que passa daqui não pode ser gravado
const MSG_LIMITE = 'Valor inválido: use um valor de até R$ 1.000.000.000,00.';
function parseMoney(v) {
  const s = String(v ?? '').trim().replace(/^(-?)\s*R\$\s*/i, '$1');
  if (s === '') return 0;
  let n;
  if (/^-?(\d{1,3}(\.\d{3})+|\d*),\d+$/.test(s)) n = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) n = s.replace(/\./g, '');
  else if (/^-?(\d+|\d*\.\d{1,2})$/.test(s)) n = s;
  else return NaN;
  n = Number(n);
  return isFinite(n) && Math.abs(n) <= LIMITE_DINHEIRO ? fromC(toC(n)) : NaN; // acima do limite do validador = inválido (QA-B-07)
}
const ICON = {
  back: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4M10 6l-6 6 6 6"/></svg>',
  prev: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  plus: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  close: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  undo: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  edit: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  chevDown: '<svg class="i caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  check: '<svg class="i ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  down: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 13l6 6 6-6"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11l6-6 6 6"/></svg>',
  wa: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7z"/></svg>',
  chev: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;color:var(--text-disabled)"><path d="M9 6l6 6-6 6"/></svg>'
};

/* ---------- constantes de domínio ---------- */
const EXPEDIENTE = {inicio: 8 * 60, fim: 20 * 60, passo: 15};
const STATUS = {
  marcado:    {nome: 'Marcado',    cor: 'var(--status-marcado)'},
  confirmado: {nome: 'Confirmado', cor: 'var(--status-confirmado)'},
  espera:     {nome: 'Em espera',  cor: 'var(--status-espera)'},
  iniciado:   {nome: 'Iniciado',   cor: 'var(--status-iniciado)'},
  atrasado:   {nome: 'Atrasado',   cor: 'var(--status-atrasado)'},
  cancelado:  {nome: 'Cancelado',  cor: 'var(--status-cancelado)'},
  pago:       {nome: 'Pago',       cor: 'var(--status-pago)'},
  pendente:   {nome: 'Fechado (pendente)', cor: 'var(--status-flag)'}
};
const STATUS_MANUAIS = ['marcado', 'confirmado', 'espera', 'iniciado', 'atrasado', 'cancelado'];
const FORMAS = {
  pix: {nome: 'Pix', sub: 'QR code / chave CNPJ'},
  dinheiro: {nome: 'Dinheiro', sub: 'Espécie no caixa'},
  credito: {nome: 'Crédito', sub: 'Maquininha'},
  debito: {nome: 'Débito', sub: 'Maquininha'},
  conta: {nome: 'Crédito do cliente', sub: 'Saldo da conta corrente'}
};

/* ---------- store ---------- */
const APP_VERSION = '0.3.0';        // única fonte da versão do app (sw.js e README seguem; ver tools/verifica-versao.mjs)
const SCHEMA = 3;                   // versão do esquema dos dados, gravada em db.v (B-13)
const KEY = 'zion-agenda-hom.v1';       // chave de dados (T-04); o esquema real fica em db.v
const OLD_KEY = 'zion-agenda-hom.antigo';  // chave antiga: migrada automaticamente e só então removida
const BAK_KEY = 'zion-agenda-hom.bak';  // cópia automática antes de operações destrutivas (restaurar, demo, migração)
const META_KEY = 'zion-agenda-hom.meta';
const RESCUE_PREFIX = 'zion-agenda-hom.corrompido.';
let db;
let revCarregada = 0;   // revisão dos dados que ESTA aba carregou/gravou por último (proteção contra duas abas, QA-B-05)
let conflitoAba = false; // o último save() foi recusado porque outra aba gravou antes
const MSG_OUTRA_ABA = 'Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação.';
let locked = null;       // {motivo, raw, erro, resgate}: leitura falhou, gravações bloqueadas (B-03)
let saveFailed = false;  // última gravação falhou (B-06)
let oldPendente = false; // chave antiga ainda a remover
let lembreteAdiado = false;

function emptyDb() {
  return {v: SCHEMA, seq: 0, config: {estabelecimento: 'ZION', usuario: ''}, profissionais: [], servicos: [], clientes: [], agendamentos: [], bloqueios: [], fechamentos: [], movimentos: [], contaCliente: [], comissoes: [], caixaInicial: {}};
}

/* ---------- validação e migração dos dados (S-02, S-04, B-03, B-13) ---------- */
class DadosInvalidos extends Error {}
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const COR_RE = /^#[0-9a-fA-F]{6}$/;
const CHAVES_PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
const V = {
  id: v => typeof v === 'string' && ID_RE.test(v),
  idOuNulo: v => v === null || (typeof v === 'string' && ID_RE.test(v)),
  ids: v => Array.isArray(v) && v.length <= 500 && v.every(x => typeof x === 'string' && ID_RE.test(x)),
  txt: max => v => typeof v === 'string' && v.length <= max,
  data: isDate,
  dataOuVazia: v => v === '' || isDate(v),
  hora: v => typeof v === 'string' && HORA_RE.test(v),
  cor: v => typeof v === 'string' && COR_RE.test(v),
  bool: v => typeof v === 'boolean',
  int: (min, max) => v => Number.isInteger(v) && v >= min && v <= max,
  num: (min, max) => v => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max,
  em: lista => v => lista.includes(v),
  formaOuNula: v => v === null || (typeof v === 'string' && Object.hasOwn(FORMAS, v)),
  motivo: v => typeof v === 'string' && v.length >= 3 && v.length <= 200,
  lista: max => v => Array.isArray(v) && v.length <= max // só o formato da lista; cada item é limpo em limparEstornos
};
const DIN = V.num(-LIMITE_DINHEIRO, LIMITE_DINHEIRO);
// campo: [validador, padrão]. Sem padrão = obrigatório.
const ESQUEMA = {
  profissionais: {id: [V.id], nome: [V.txt(120)], area: [V.txt(60)], cor: [V.cor], anel: [V.cor], bg: [V.cor], comissao: [V.num(0, 100)], atende: [V.bool], ativo: [V.bool]},
  servicos: {id: [V.id], categoria: [V.txt(80)], nome: [V.txt(120)], preco: [V.num(0, 1e6)], duracao: [V.int(1, 1440)], profs: [V.ids], ativo: [V.bool]},
  clientes: {id: [V.id], nome: [V.txt(120)], tel: [V.txt(30)], obs: [V.txt(5000), ''], criadoEm: [V.dataOuVazia, '']},
  agendamentos: {id: [V.id], data: [V.data], clienteId: [V.id], profId: [V.id], servicoId: [V.id], inicio: [V.int(0, 1439)], duracao: [V.int(1, 1440)], preco: [V.num(0, 1e6)], status: [V.em(Object.keys(STATUS))], obs: [V.txt(2000), ''], fechamentoId: [V.idOuNulo, null]},
  bloqueios: {id: [V.id], data: [V.data], profId: [V.id], inicio: [V.int(0, 1440)], fim: [V.int(0, 1440)], motivo: [V.txt(200), '']},
  fechamentos: {id: [V.id], numero: [V.txt(12)], data: [V.data], hora: [V.hora], clienteId: [V.id], dataAtendimento: [V.data], itens: [V.ids], subtotal: [DIN], desconto: [DIN], gorjeta: [DIN], total: [DIN], forma: [V.formaOuNula], status: [V.em(['pago', 'pendente', 'estornado'])], estornos: [V.lista(500), []]},
  movimentos: {id: [V.id], data: [V.data], hora: [V.hora], tipo: [V.em(['entrada', 'saida'])], cat: [V.txt(60)], titulo: [V.txt(200)], desc: [V.txt(300), ''], valor: [DIN], forma: [V.em(Object.keys(FORMAS))]},
  contaCliente: {id: [V.id], clienteId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], por: [V.txt(120), ''], valor: [DIN], forma: [V.formaOuNula, null]},
  comissoes: {id: [V.id], profId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], ref: [V.txt(300), ''], cliente: [V.txt(120), ''], valor: [DIN]}
};
// RN-10: cada estorno guardado no fechamento
const ESQUEMA_ESTORNO = {id: [V.id], data: [V.data], hora: [V.hora], valor: [V.num(0.01, 1e9)], forma: [V.em(Object.keys(FORMAS))], motivo: [V.motivo], por: [V.txt(120), '']};
const COLECOES_OBRIGATORIAS = ['profissionais', 'servicos', 'clientes', 'agendamentos'];
const invalido = msg => { throw new DadosInvalidos(msg); };

function temChaveProibida(x, nivel = 0) {
  if (nivel > 12) return true;
  if (Array.isArray(x)) return x.some(i => temChaveProibida(i, nivel + 1));
  if (x && typeof x === 'object') return Object.keys(x).some(k => CHAVES_PROIBIDAS.has(k) || temChaveProibida(x[k], nivel + 1));
  return false;
}
function limparItem(item, esquema, onde) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) invalido(`${onde}: item inválido`);
  const out = {};
  for (const [campo, [ok, padrao]] of Object.entries(esquema)) {
    let val = item[campo];
    if (val === undefined && padrao !== undefined) val = padrao;
    if (!ok(val)) invalido(`${onde}: campo "${campo}" inválido`);
    out[campo] = val;
  }
  return out;
}
/* Estornos: limpa cada item e confere a coerência com o fechamento (soma <= total; pendente não tem estorno; "estornado" = soma igual ao total). */
function limparEstornos(f, onde) {
  const estornos = f.estornos.map((e, j) => limparItem(e, ESQUEMA_ESTORNO, `${onde}.estornos[${j}]`));
  if (new Set(estornos.map(x => x.id)).size !== estornos.length) invalido(`${onde}: estornos com ids repetidos`);
  const somaE = somaC(estornos, e => e.valor), totalC = toC(f.total);
  if (somaE > totalC) invalido(`${onde}: estornos somam mais que o total do fechamento`);
  if (estornos.length && f.status === 'pendente') invalido(`${onde}: fechamento pendente não pode ter estorno`);
  if ((f.status === 'estornado') !== (estornos.length > 0 && somaE === totalC)) invalido(`${onde}: status "estornado" não confere com os estornos`);
  return {...f, estornos};
}
// Migrações de esquema, em ordem. v1 -> v2: acrescenta config (estabelecimento e quem usa).
const MIGRACOES = [
  {de: 1, aplicar: d => ({...d, v: 2, config: d.config ?? {estabelecimento: 'ZION', usuario: ''}})},
  // v2 -> v3: fechamentos ganham a lista de estornos (RN-10). Backup antigo importa com lista vazia.
  {de: 2, aplicar: d => ({...d, v: 3, fechamentos: Array.isArray(d.fechamentos) ? d.fechamentos.map(f => (f && typeof f === 'object' && !Array.isArray(f) ? {...f, estornos: f.estornos ?? []} : f)) : d.fechamentos})}
];
function migrar(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) invalido('o arquivo não é um backup do ZION Agenda');
  if (!Number.isInteger(d.v) || d.v < 1) invalido('versão de esquema ausente');
  if (d.v > SCHEMA) invalido('o arquivo é de uma versão mais nova do app');
  let x = d;
  while (x.v < SCHEMA) { const m = MIGRACOES.find(k => k.de === x.v); if (!m) invalido('versão de esquema sem migração'); x = m.aplicar(x); }
  return x;
}
/* Valida o objeto INTEIRO e devolve uma cópia limpa (só campos conhecidos). Lança DadosInvalidos. */
function validarDb(bruto) {
  if (temChaveProibida(bruto)) invalido('contém chaves não permitidas');
  const d = migrar(bruto);
  for (const c of COLECOES_OBRIGATORIAS) if (!Array.isArray(d[c])) invalido(`faltam dados: "${c}"`);
  const out = emptyDb();
  out.seq = Number.isInteger(d.seq) && d.seq >= 0 ? d.seq : invalido('contador "seq" inválido');
  const cfg = d.config;
  if (!cfg || typeof cfg !== 'object' || !V.txt(60)(cfg.estabelecimento ?? '') || !V.txt(60)(cfg.usuario ?? '')) invalido('configuração inválida');
  out.config = {estabelecimento: cfg.estabelecimento || 'ZION', usuario: cfg.usuario || ''};
  for (const [col, esq] of Object.entries(ESQUEMA)) {
    const lista = d[col] ?? [];
    if (!Array.isArray(lista) || lista.length > 200000) invalido(`"${col}" inválido`);
    out[col] = lista.map((it, i) => limparItem(it, esq, `${col}[${i}]`));
    if (new Set(out[col].map(x => x.id)).size !== out[col].length) invalido(`"${col}" tem ids repetidos`);
  }
  out.fechamentos = out.fechamentos.map((f, i) => limparEstornos(f, `fechamentos[${i}]`)); // copia limpa (e nova) da lista de estornos
  const ci = d.caixaInicial ?? {};
  if (!ci || typeof ci !== 'object' || Array.isArray(ci)) invalido('"caixaInicial" inválido');
  for (const [k, v] of Object.entries(ci)) { if (!isDate(k) || !V.num(0, 1e9)(v)) invalido('"caixaInicial" inválido'); out.caixaInicial[k] = v; }
  // integridade referencial: o que a tela dereferencia sem checar
  const ids = col => new Set(out[col].map(x => x.id));
  const cli = ids('clientes'), prof = ids('profissionais'), srv = ids('servicos');
  const refs = [['agendamentos', 'clienteId', cli], ['agendamentos', 'profId', prof], ['agendamentos', 'servicoId', srv], ['bloqueios', 'profId', prof],
    ['fechamentos', 'clienteId', cli], ['contaCliente', 'clienteId', cli], ['comissoes', 'profId', prof]];
  for (const [col, campo, set] of refs) out[col].forEach((x, i) => { if (!set.has(x[campo])) invalido(`${col}[${i}]: "${campo}" aponta para um registro que não existe`); });
  return out;
}

/* ---------- persistência ---------- */
function lerMeta() { try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch { return {}; } }
function gravarMeta(patch) { try { localStorage.setItem(META_KEY, JSON.stringify({...lerMeta(), ...patch})); } catch { /* meta é só conveniência */ } }
function guardarResgate(raw) {
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(RESCUE_PREFIX) && localStorage.getItem(k) === raw) return k; }
    const k = RESCUE_PREFIX + new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    localStorage.setItem(k, raw);
    return k;
  } catch { return null; }
}
/* Revisão gravada junto com os dados (campo "rev" só no localStorage: não entra no db em memória nem no backup exportado). */
function revDe(raw) { try { const r = JSON.parse(raw)?.rev; return Number.isInteger(r) && r >= 0 ? r : 0; } catch { return 0; } }
function bloquear(motivo, raw, erro) {
  revCarregada = raw !== null ? revDe(raw) : 0;
  db = emptyDb();
  locked = {motivo, raw, erro: erro ? erro.message : '', resgate: raw !== null ? guardarResgate(raw) : null};
}
function backupAutomatico(motivo, conteudo = JSON.stringify(db)) {
  try { localStorage.setItem(BAK_KEY, JSON.stringify({em: new Date().toISOString(), motivo, dados: conteudo})); return true; } catch { return false; }
}
const temBackupAutomatico = () => { try { return localStorage.getItem(BAK_KEY) !== null; } catch { return false; } };
/* B-03: NUNCA semeia dados de exemplo ao falhar a leitura. Preserva o texto bruto e bloqueia gravações. */
function load() {
  let raw = null, chave = KEY;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) { raw = localStorage.getItem(OLD_KEY); chave = OLD_KEY; }
  } catch { bloquear('storage', null); return; }
  if (raw === null) { db = emptyDb(); revCarregada = 0; return; } // primeira abertura: base vazia
  let bruto;
  try { bruto = JSON.parse(raw); db = validarDb(bruto); } catch (e) { bloquear('dados', raw, e); return; }
  revCarregada = chave === KEY ? revDe(raw) : 0;
  // Antes de migrar o esquema (v1/v2 -> v3) guarda o texto original em zion-agenda.bak (uma vez: não repete se a cópia já é esta)
  if (chave === KEY && bruto.v < SCHEMA) {
    let jaTem = false;
    try { jaTem = JSON.parse(localStorage.getItem(BAK_KEY))?.dados === raw; } catch { /* sem cópia legível: grava */ }
    if (!jaTem) backupAutomatico(`migracao-esquema-v${bruto.v}`, raw);
  }
  if (chave === OLD_KEY) { // T-04: ler, gravar na nova, conferir; só então remover a antiga (no próximo save bem-sucedido)
    oldPendente = true;
    if (save()) backupAutomatico('migracao-chave-antiga', raw);
  }
}
/* Duas abas (QA-B-05): cada gravação leva um contador de revisão. Se o armazenamento já está numa revisão diferente da que
   esta aba carregou, outra aba gravou antes: recusa, recarrega os dados e avisa (nunca sobrescreve em silêncio). */
function gravarBase(dados) {
  const atual = localStorage.getItem(KEY);
  if (atual !== null && revDe(atual) !== revCarregada) return false;
  const prox = revCarregada + 1;
  localStorage.setItem(KEY, JSON.stringify({...dados, rev: prox}));
  revCarregada = prox;
  return true;
}
function recarregarDeOutraAba() {
  locked = null; oldPendente = false;
  load();
  if (typeof renderSafe === 'function' && $('#view')) renderSafe();
}
function save() {
  conflitoAba = false;
  if (locked) { saveFailed = true; renderAlertas(); return false; }
  try {
    if (!gravarBase(db)) { conflitoAba = true; recarregarDeOutraAba(); saveFailed = false; renderAlertas(); toast(MSG_OUTRA_ABA); return false; }
  } catch { saveFailed = true; renderAlertas(); return false; }
  saveFailed = false;
  if (oldPendente) { try { localStorage.removeItem(OLD_KEY); oldPendente = false; } catch { /* tenta de novo no próximo save */ } }
  renderAlertas();
  return true;
}
/* Mutação atômica (B-06, B-07): se a regra lançar erro ou a gravação falhar, a memória volta ao estado anterior. */
function tx(fn) {
  const antes = JSON.stringify(db);
  let r;
  try { r = fn(); } catch (e) { db = JSON.parse(antes); throw e; }
  if (!save()) {
    if (conflitoAba) throw Object.assign(new Error(MSG_OUTRA_ABA), {falhaGravacao: true}); // db já é o recarregado da outra aba: não desfazer por cima
    db = JSON.parse(antes); throw Object.assign(new Error('Não foi possível salvar no aparelho. A alteração NÃO foi feita.'), {falhaGravacao: true}); }
  return r;
}
const byId = (col, id) => db[col].find(x => x.id === id);
const autor = () => db.config.usuario || db.config.estabelecimento || 'ZION';

/* ---------- domínio / regras de negócio ---------- */
// RN-01..03: conflitos de horário
function conflito(ag, ignoreId) {
  const fim = ag.inicio + ag.duracao;
  if (ag.inicio < EXPEDIENTE.inicio || fim > EXPEDIENTE.fim) return `Fora do expediente (${hhmm(EXPEDIENTE.inicio)}–${hhmm(EXPEDIENTE.fim)}).`;
  const choque = db.agendamentos.find(a => a.id !== ignoreId && a.data === ag.data && a.profId === ag.profId && a.status !== 'cancelado' && a.inicio < fim && ag.inicio < a.inicio + a.duracao);
  if (choque) return `Conflito com ${byId('clientes', choque.clienteId)?.nome || 'outro cliente'} às ${hhmm(choque.inicio)}.`;
  const b = db.bloqueios.find(x => x.data === ag.data && x.profId === ag.profId && x.inicio < fim && ag.inicio < x.fim);
  if (b) return `Profissional bloqueado: ${b.motivo} (${hhmm(b.inicio)}–${hhmm(b.fim)}).`;
  return null;
}
function criarAgendamento(dados) {
  const s = byId('servicos', dados.servicoId);
  const ag = {id: uid(), data: dados.data, clienteId: dados.clienteId, profId: dados.profId, servicoId: s.id, inicio: dados.inicio, duracao: s.duracao, preco: s.preco, status: dados.status || 'marcado', obs: dados.obs || '', fechamentoId: null};
  const c = conflito(ag);
  if (c) throw new Error(c);
  db.agendamentos.push(ag);
  return ag;
}
// RN-04: só status manuais; pago/pendente só por fechamento
function mudarStatus(id, st) {
  const a = byId('agendamentos', id);
  if (!a) return;
  if (a.fechamentoId) throw new Error('Item já fechado: o status não pode mais ser alterado.');
  if (!STATUS_MANUAIS.includes(st)) throw new Error('Status inválido.');
  a.status = st;
}
const comandaItens = (cid, data) => db.agendamentos.filter(a => a.clienteId === cid && a.data === data).sort((a, b) => a.inicio - b.inicio);
const itensAbertos = (cid, data) => comandaItens(cid, data).filter(a => !a.fechamentoId && a.status !== 'cancelado');
const saldoCliente = cid => fromC(somaC(db.contaCliente.filter(x => x.clienteId === cid), x => x.valor));
const saldoProf = pid => fromC(somaC(db.comissoes.filter(x => x.profId === pid), x => x.valor));
const proxNumero = () => String(++db.seq).padStart(6, '0');

// RN-05..09: fechamento, pagamento, comissão
function fechar({clienteId, data, desconto = 0, gorjeta = 0, forma, pagarAgora = true, dataFech = today(), hora = nowHHMM()}) {
  const itens = itensAbertos(clienteId, data);
  if (!itens.length) throw new Error('Não há itens em aberto nesta comanda.');
  const subC = somaC(itens, a => a.preco), descC = toC(desconto), gorjC = toC(gorjeta);
  if (!(descC >= 0) || descC > subC) throw new Error('Desconto deve estar entre R$ 0,00 e o subtotal.');
  if (!(gorjC >= 0)) throw new Error('Gorjeta inválida.');
  const totalC = subC - descC + gorjC;
  if (totalC > LIMITE_DINHEIRO * 100) throw new Error('O total do fechamento passa do limite de R$ 1.000.000.000,00.');
  const subtotal = fromC(subC), total = fromC(totalC);
  if (pagarAgora && !FORMAS[forma]) throw new Error('Escolha a forma de pagamento.');
  if (pagarAgora && forma === 'conta' && toC(saldoCliente(clienteId)) < totalC) throw new Error('Saldo do cliente insuficiente.');
  const cli = byId('clientes', clienteId);
  const numero = proxNumero();
  const f = {id: uid(), numero, data: dataFech, hora, clienteId, dataAtendimento: data, itens: itens.map(a => a.id), subtotal, desconto: fromC(descC), gorjeta: fromC(gorjC), total, forma: pagarAgora ? forma : null, status: pagarAgora ? 'pago' : 'pendente', estornos: []};
  db.fechamentos.push(f);
  itens.forEach(a => { a.fechamentoId = f.id; a.status = pagarAgora ? 'pago' : 'pendente'; });
  // Comissões (em centavos, sem perder centavo no rateio — B-09):
  //  - % do profissional sobre o valor líquido do item; o arredondamento é acumulado, então a soma das
  //    comissões do fechamento é exatamente o arredondamento do total (o resto cai no último item);
  //  - gorjeta rateada em partes iguais; o resto vai para o último item.
  // A gorjeta continuar entrando na comissão é regra vigente (decisão pendente do Celso): não alterada aqui.
  const n = itens.length, gBase = Math.floor(gorjC / n);
  let acum = 0, pagoC = 0;
  itens.forEach((a, i) => {
    const p = byId('profissionais', a.profId), s = byId('servicos', a.servicoId);
    acum += subC ? toC(a.preco) * (subC - descC) * p.comissao / (subC * 100) : 0;
    const ate = Math.round(acum + 1e-9), comC = ate - pagoC; pagoC = ate;
    const vC = comC + (i === n - 1 ? gorjC - gBase * (n - 1) : gBase);
    if (vC) db.comissoes.push({id: uid(), profId: p.id, data: dataFech, hora, desc: s.nome, ref: `Fechamento nº ${numero}`, cliente: cli.nome, valor: fromC(vC)});
  });
  if (pagarAgora) registrarPagamento(f, forma, dataFech, hora);
  else db.contaCliente.push({id: uid(), clienteId, data: dataFech, hora, desc: `Fechamento pendente nº ${numero}`, por: autor(), valor: -total, forma: null});
  return f;
}
function registrarPagamento(f, forma, data = today(), hora = nowHHMM()) {
  const cli = byId('clientes', f.clienteId);
  if (forma === 'conta') {
    db.contaCliente.push({id: uid(), clienteId: f.clienteId, data, hora, desc: `Pagamento com crédito do cliente · nº ${f.numero}`, por: autor(), valor: -f.total, forma: 'conta'});
  } else {
    db.movimentos.push({id: uid(), data, hora, tipo: 'entrada', cat: 'Fechamento', titulo: `Fechamento nº ${f.numero}`, desc: `Cliente: ${cli.nome}`, valor: f.total, forma});
  }
}
function receberPendente(fid, forma) {
  const f = byId('fechamentos', fid);
  if (!f || f.status !== 'pendente') throw new Error('Fechamento não está pendente.');
  if (!FORMAS[forma] || forma === 'conta') throw new Error('Escolha uma forma de pagamento válida.');
  f.status = 'pago'; f.forma = forma;
  f.itens.forEach(id => { const a = byId('agendamentos', id); if (a) a.status = 'pago'; });
  db.contaCliente.push({id: uid(), clienteId: f.clienteId, data: today(), hora: nowHHMM(), desc: `Quitação do fechamento nº ${f.numero}`, por: autor(), valor: f.total, forma});
  db.movimentos.push({id: uid(), data: today(), hora: nowHHMM(), tipo: 'entrada', cat: 'Fechamento', titulo: `Quitação nº ${f.numero}`, desc: `Cliente: ${byId('clientes', f.clienteId).nome}`, valor: f.total, forma});
}
function addCreditoCliente(cid, valor, forma, desc) {
  if (!(valor > 0)) throw new Error(isNaN(valor) ? MSG_LIMITE : 'Informe um valor maior que zero.');
  if (!FORMAS[forma] || forma === 'conta') throw new Error('Forma de pagamento inválida.');
  db.contaCliente.push({id: uid(), clienteId: cid, data: today(), hora: nowHHMM(), desc: desc || 'Crédito / sinal', por: autor(), valor, forma});
  db.movimentos.push({id: uid(), data: today(), hora: nowHHMM(), tipo: 'entrada', cat: 'Crédito', titulo: desc || 'Crédito / sinal', desc: `Cliente: ${byId('clientes', cid).nome}`, valor, forma});
}
function pagarComissoes(pid, forma) {
  const v = saldoProf(pid);
  if (v <= 0) throw new Error('Nenhuma comissão pendente para pagar.');
  const p = byId('profissionais', pid);
  db.comissoes.push({id: uid(), profId: pid, data: today(), hora: nowHHMM(), desc: 'Pagamento de comissões', ref: FORMAS[forma].nome, cliente: '', valor: -v});
  db.movimentos.push({id: uid(), data: today(), hora: nowHHMM(), tipo: 'saida', cat: 'Comissão', titulo: 'Pagamento de comissões', desc: `Por: ${p.nome}`, valor: v, forma});
}
// RN-10: estorno de fechamento pago (total ou parcial, valor editável). Tudo em centavos.
const estornadoC = f => somaC(f.estornos || [], e => e.valor);
const saldoEstornavel = f => fromC(toC(f.total) - estornadoC(f));
const refEstorno = f => `Estorno do fechamento nº ${f.numero}`;
// a * b / c arredondado, sem estourar o limite do float (BigInt); a, b >= 0 e c > 0
const rateio = (a, b, c) => Number((2n * BigInt(a) * BigInt(b) + BigInt(c)) / (2n * BigInt(c)));
/* Só valida (não grava): serve ao diálogo, para conferir ANTES da confirmação final, e ao estornar(). */
function planejarEstorno(fid, {valor, forma, motivo}) {
  const f = byId('fechamentos', fid);
  if (!f) throw new Error('Fechamento não encontrado.');
  if (f.status === 'pendente') throw new Error('Fechamento pendente não tem estorno: ainda não entrou dinheiro.');
  if (f.status === 'estornado') throw new Error('Este fechamento já foi estornado por inteiro.');
  const saldoC = toC(f.total) - estornadoC(f);
  if (f.status !== 'pago' || saldoC <= 0) throw new Error('Não há valor a estornar neste fechamento.');
  if (typeof valor !== 'number' || !isFinite(valor)) throw falha('Informe o valor do estorno.', 'valor');
  const vC = toC(valor);
  if (vC < 1) throw falha('O valor do estorno deve ser de pelo menos R$ 0,01.', 'valor');
  if (vC > saldoC) throw falha(`O valor passa do máximo que ainda pode ser estornado (${brl(fromC(saldoC))}).`, 'valor');
  if (typeof forma !== 'string' || !Object.hasOwn(FORMAS, forma)) throw falha('Escolha como o valor será devolvido.', 'forma');
  const m = String(motivo ?? '').trim();
  if (m.length < 3 || m.length > 200) throw falha('Informe o motivo do estorno (de 3 a 200 caracteres).', 'motivo');
  return {f, vC, saldoC, forma, motivo: m};
}
function estornar(fid, dados, {data = today(), hora = nowHHMM()} = {}) {
  const {f, vC, saldoC, forma, motivo} = planejarEstorno(fid, dados);
  const cli = byId('clientes', f.clienteId), ref = refEstorno(f), valor = fromC(vC);
  const e = {id: uid(), data, hora, valor, forma, motivo, por: autor()};
  f.estornos = [...(f.estornos || []), e];
  const zera = vC === saldoC;
  if (zera) f.status = 'estornado'; // os agendamentos mantêm o status: o atendimento aconteceu
  if (forma === 'conta') db.contaCliente.push({id: uid(), clienteId: f.clienteId, data, hora, desc: `${ref} · ${motivo}`.slice(0, 300), por: autor(), valor, forma: 'conta'});
  else db.movimentos.push({id: uid(), data, hora, tipo: 'saida', cat: 'Estorno', titulo: ref, desc: motivo, valor, forma});
  // Comissão [A CONFIRMAR]: estorna na proporção (estornado acumulado / total) do que cada profissional recebeu neste fechamento,
  // com arredondamento acumulado POR PROFISSIONAL (desvio de no máximo meio centavo do exato). No estorno que zera o fechamento, cada um devolve exatamente o que ainda falta.
  const recebido = new Map(), devolvido = new Map(); // profId -> centavos (ordem = primeira aparição)
  for (const c of db.comissoes) {
    if (c.ref === `Fechamento nº ${f.numero}` && c.valor > 0) recebido.set(c.profId, (recebido.get(c.profId) || 0) + toC(c.valor));
    else if (c.ref === ref && c.valor < 0) devolvido.set(c.profId, (devolvido.get(c.profId) || 0) - toC(c.valor));
  }
  const totC = toC(f.total), estC = estornadoC(f); // estC já inclui este estorno
  for (const [profId, recC] of recebido) {
    const falta = recC - (devolvido.get(profId) || 0);
    // devolvido acumulado = round(recebido × estornado acumulado / total); devolve só a diferença para o que já foi devolvido
    let dC = zera ? falta : rateio(recC, estC, totC) - (devolvido.get(profId) || 0);
    dC = Math.min(dC, falta);
    if (dC > 0) db.comissoes.push({id: uid(), profId, data, hora, desc: ref, ref, cliente: cli.nome, valor: -fromC(dC)});
  }
  return e;
}
function resumoCaixa(data) {
  const mv = db.movimentos.filter(m => m.data === data);
  const ent = mv.filter(m => m.tipo === 'entrada'), sai = mv.filter(m => m.tipo === 'saida');
  const cEnt = somaC(ent, m => m.valor), cSai = somaC(sai, m => m.valor);
  const cIni = toC(db.caixaInicial[data] || 0);
  const porFormaC = {};
  mv.forEach(m => { porFormaC[m.forma] = (porFormaC[m.forma] || 0) + (m.tipo === 'entrada' ? toC(m.valor) : -toC(m.valor)); });
  const porForma = Object.fromEntries(Object.entries(porFormaC).map(([k, c]) => [k, fromC(c)]));
  return {mv, nEnt: ent.length, nSai: sai.length, sEnt: fromC(cEnt), sSai: fromC(cSai), inicial: fromC(cIni), final: fromC(cIni + cEnt - cSai), porForma};
}

/* ---------- dados de exemplo (a partir das telas do canvas) ---------- */
function seed() {
  db = emptyDb();
  const P = (id, nome, area, cor, anel, bg, comissao, atende = true) => db.profissionais.push({id, nome, area, cor, anel, bg, comissao, atende, ativo: true});
  P('p1', 'Patrícia', 'Gerência', '#2a8ad6', '#2a8ad6', '#e9f3fb', 50);
  P('p2', 'Camila Rocha', 'Estética', '#9a6fd0', '#9a6fd0', '#f6f1fb', 40);
  P('p3', 'Juliana Prado', 'Cabelos', '#6aae5c', '#8cc97e', '#f3f9f1', 40);
  P('p4', 'Diego Martins', 'Cabelos', '#4e8f42', '#8cc97e', '#f3f9f1', 40);
  P('p5', 'Thaís Moura', 'Manicure', '#2f9a83', '#3aa58e', '#eef8f5', 42);
  P('p6', 'Bianca Lopes', 'Manicure', '#c07a2c', '#3aa58e', '#fbf4ec', 42);
  P('p7', 'Sueli Andrade', 'Manicure', '#a85a6e', '#3aa58e', '#f9eff2', 42);
  P('p8', 'Recepção', 'Recepção', '#b39a3e', '#b39a3e', '#f8f5ea', 0, false);
  const S = (id, cat, nome, preco, duracao, profs) => db.servicos.push({id, categoria: cat, nome, preco, duracao, profs, ativo: true});
  const est = ['p1', 'p2'], man = ['p5', 'p6', 'p7'], cab = ['p3', 'p4'];
  S('s1', 'Sobrancelha', 'Design de sobrancelha', 50, 40, est);
  S('s2', 'Sobrancelha', 'Design + Buço - COMBO', 70, 60, est);
  S('s3', 'Sobrancelha', 'Design com henna', 65, 50, est);
  S('s4', 'Cílios', 'Alongamento de cílios - Fio a fio', 140, 120, est);
  S('s5', 'Cílios', 'Alongamento de cílios - Volume 3D', 175, 120, est);
  S('s6', 'Cílios', 'Lash lifting', 150, 120, est);
  S('s7', 'Cílios', 'Manutenção 3D | 4D', 130, 120, est);
  S('s8', 'Cílios', 'Manutenção Fox', 140, 90, est);
  S('s9', 'Cílios', 'Manutenção Brasileiro', 150, 120, est);
  S('s10', 'Manicure', 'Mão', 40, 30, man);
  S('s11', 'Manicure', 'Pé', 45, 30, man);
  S('s12', 'Manicure', 'Esmaltação tradicional', 25, 30, man);
  S('s13', 'Manicure', 'Mão & Pé Casadinho - COMBO', 75, 90, man);
  S('s14', 'Manicure', 'Blindagem', 60, 60, man);
  S('s15', 'Manicure', 'Esmaltação em gel no pé', 80, 60, man);
  S('s16', 'Manicure', 'Manutenção banho de gel', 120, 90, man);
  S('s17', 'Cabelos', 'Escova', 70, 45, cab);
  S('s18', 'Cabelos', 'Escova + Hidratação', 120, 90, cab);
  S('s19', 'Cabelos', 'Corte feminino', 90, 60, cab);
  const C = (id, nome, tel, obs = '') => db.clientes.push({id, nome, tel, obs, criadoEm: today()});
  C('c1', 'Renata Oliveira', '(11) 90000-1234', 'Prefere linha, mas aceita pinça e cera com a Camila.');
  C('c2', 'Maria Souza', '(11) 90000-0110'); C('c3', 'Cristina Alves', '(11) 90000-0111'); C('c4', 'Natália Ribeiro', '(11) 90000-0112');
  C('c5', 'Bianca Torres', '(11) 90000-0113'); C('c6', 'Silvia Brandão', '(11) 90000-0114'); C('c7', 'Carolina Pires', '(11) 90000-0115');
  C('c8', 'Ana Lúcia Prado', '(11) 90000-0116'); C('c9', 'Cíntia Moraes', '(11) 90000-0117'); C('c10', 'Karina Duarte', '(11) 90000-0118');
  C('c11', 'Viviane Freitas', '(11) 90000-0119'); C('c12', 'Carla Santos', '(11) 90000-0120'); C('c13', 'Adriana Barreto', '(11) 90000-0104');
  C('c14', 'Aline Matsuda', '(11) 90000-0105', 'Crédito do vale-presente do Day Spa para a irmã.'); C('c15', 'Fernanda Azevedo', '(11) 90000-0121');
  const D0 = today(), D1 = addDays(D0, 1), Dm = addDays(D0, -14);
  const A = (data, c, p, s, h, st = 'confirmado') => criarAgendamento({data, clienteId: c, profId: p, servicoId: s, inicio: toMin(h), status: st});
  // histórico da Renata (há 14 dias) → fechado e pago
  A(Dm, 'c1', 'p2', 's2', '12:30'); A(Dm, 'c1', 'p6', 's10', '12:30');
  fechar({clienteId: 'c1', data: Dm, forma: 'pix', dataFech: Dm, hora: '13:40'});
  db.contaCliente.push({id: uid(), clienteId: 'c14', data: Dm, hora: '10:00', desc: 'Vale-presente Day Spa', por: 'Patrícia', valor: 150, forma: 'pix'});
  // hoje
  A(D0, 'c11', 'p5', 's16', '09:00'); A(D0, 'c11', 'p5', 's11', '10:30');
  A(D0, 'c12', 'p3', 's18', '09:30'); A(D0, 'c15', 'p6', 's10', '11:00');
  A(D0, 'c6', 'p2', 's6', '13:00', 'iniciado'); A(D0, 'c7', 'p7', 's13', '14:00', 'espera');
  A(D0, 'c8', 'p4', 's19', '15:00', 'marcado'); A(D0, 'c9', 'p6', 's14', '16:00', 'confirmado');
  fechar({clienteId: 'c11', data: D0, forma: 'credito', hora: '11:05'});
  fechar({clienteId: 'c12', data: D0, gorjeta: 10, forma: 'dinheiro', hora: '11:10'});
  fechar({clienteId: 'c15', data: D0, forma: 'pix', hora: '11:35'});
  db.movimentos.push({id: uid(), data: D0, hora: '12:20', tipo: 'saida', cat: 'Saída', titulo: 'Compra de materiais', desc: 'Por: Patrícia', valor: 140, forma: 'pix'});
  // amanhã (tela "Agenda (grade)")
  db.bloqueios.push({id: uid(), data: D1, profId: 'p1', inicio: EXPEDIENTE.inicio, fim: EXPEDIENTE.fim, motivo: 'Ausência'});
  db.bloqueios.push({id: uid(), data: D1, profId: 'p2', inicio: toMin('13:00'), fim: toMin('14:00'), motivo: 'Almoço'});
  A(D1, 'c2', 'p2', 's7', '10:00'); A(D1, 'c1', 'p2', 's2', '12:00');
  A(D1, 'c1', 'p6', 's10', '11:30'); A(D1, 'c1', 'p7', 's12', '12:00');
  A(D1, 'c3', 'p2', 's8', '14:00'); A(D1, 'c3', 'p2', 's1', '15:30', 'marcado');
  A(D1, 'c4', 'p2', 's9', '16:30', 'marcado'); A(D1, 'c5', 'p3', 's18', '11:00');
  A(D1, 'c6', 'p5', 's14', '08:00'); A(D1, 'c6', 'p5', 's15', '09:00');
  A(D1, 'c10', 'p6', 's13', '10:00', 'marcado'); A(D1, 'c13', 'p4', 's17', '09:00');
  // quem chama (carregarDemo) grava; seed só monta os dados em memória
}

/* ---------- UI helpers ---------- */
const avatar = (p, size = 's') => `<span class="av ${size}" style="background:${hex(p.cor)};box-shadow:0 0 0 ${size === 's' ? 1.5 : 2.5}px ${hex(p.anel)}" title="${esc(p.nome)}">${esc(initials(p.nome))}</span>`;
const pill = st => `<span class="pill" style="color:${STATUS[st].cor}"><i></i><span style="color:var(--text-primary)">${STATUS[st].nome}</span></span>`;
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const isWide = () => matchMedia('(min-width:1440px)').matches;
const isMobile = () => matchMedia('(max-width:599px)').matches;
/* T-06: a escala da grade vem de uma fonte só, a variável CSS --h-hour (muda em 360 px e no celular deitado) */
const hourPx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h-hour')) || 72;
function setBar({sup = '', title = '', back = null, actions = ''}) {
  $('#sup').textContent = sup; $('#ttl').textContent = title;
  $('#back').innerHTML = back ? `<a class="ibtn" href="${esc(back)}" aria-label="Voltar">${ICON.back}</a>` : '';
  document.querySelector('.menu-btn').style.display = back && isMobile() ? 'none' : '';
  $('#acts').innerHTML = actions;
  document.title = (title ? title + ' · ' : '') + 'ZION Agenda HOM';
}
const profsAgenda = () => db.profissionais.filter(p => p.ativo && p.atende);

/* ---------- router ---------- */
let route = {name: 'agenda', params: [], q: {}};
let filtroProfs = null; // Set de ids visíveis na agenda
let detailSel = null;   // {c, d} no painel de detalhe (telas grandes)
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'agenda';
  const [path, qs] = h.split('?');
  let parts;
  try { parts = path.split('/').map(decodeURIComponent); } catch { parts = ['agenda']; } // B-10: URI malformada
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  if ('d' in q && !isDate(q.d)) delete q.d; // S-01/B-10: data só no formato AAAA-MM-DD válido (cai para hoje)
  const name = Object.hasOwn(VIEWS, parts[0]) ? parts[0] : 'agenda';
  const params = parts[0] === name ? parts.slice(1) : [];
  if (name === 'comanda' || name === 'fechamento') params[1] = cleanDate(params[1]);
  return {name, params, q};
}
const VIEWS = {};
function renderChrome() {
  const c = db.config;
  $('#studioNome').textContent = c.estabelecimento || 'ZION';
  $('#whoAv').textContent = initials(c.usuario || c.estabelecimento || 'ZION');
  $('#whoNome').textContent = c.usuario || 'Identificar quem usa';
  $('#ver').textContent = `ZION Agenda v${APP_VERSION}`;
  $('#bakBtn').hidden = !temBackupAutomatico();
}
function recuperacaoHTML() {
  setBar({title: 'Recuperação de dados'});
  if (locked.motivo === 'storage') return `<div class="wrap stack"><div class="card"><h3>Armazenamento indisponível</h3><p>O navegador não deixou ler os dados deste aparelho (modo privado ou dados do site bloqueados). Nada foi alterado e nada será gravado enquanto isso continuar. Libere o armazenamento do site e recarregue a página.</p></div></div>`;
  return `<div class="wrap stack"><div class="card"><h3>Os dados guardados não puderam ser lidos</h3>
    <p>Seus dados <b>não foram apagados nem substituídos</b>. ${locked.resgate ? 'Uma cópia do conteúdo original foi guardada no aparelho.' : 'Não foi possível guardar uma cópia no aparelho: exporte o arquivo abaixo antes de qualquer outra ação.'}</p>
    <p class="muted">Motivo: ${esc(locked.erro)}</p>
    <div class="stack"><button class="btn primary block" data-act="rescue-export">Exportar dados originais</button>
    <button class="btn ghost block" data-act="import">Importar um backup</button>
    <button class="btn danger block" data-act="rescue-empty">Começar com base vazia</button></div></div></div>`;
}
/* U-20: o render() recria o DOM; guarda e devolve o foco (e a rolagem da grade) pelo seletor do elemento ativo */
const FOCUS_ROOTS = '#view,#detail,#alertas,#side,.appbar';
const attrSel = (n, v) => `[${n}="${String(v).replace(/["\\]/g, '\\$&')}"]`;
function focusKey(el) {
  if (!el || el === document.body || !el.closest) return null;
  const root = el.closest(FOCUS_ROOTS); if (!root) return null;
  const rootSel = root.id ? '#' + root.id : '.' + root.classList[0];
  if (el.id) return '#' + CSS.escape(el.id);
  let sel = el.tagName.toLowerCase();
  const ds = Object.entries(el.dataset);
  for (const [k, v] of ds) sel += attrSel('data-' + k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), v);
  if (!ds.length) { const al = el.getAttribute('aria-label'), hr = el.getAttribute('href'); if (al) sel += attrSel('aria-label', al); else if (hr) sel += attrSel('href', hr); else return null; }
  return `${rootSel} ${sel}`;
}
function restoreFocus(key) {
  if (!key) return false;
  let el = null; try { el = document.querySelector(key); } catch { return false; }
  if (!el || el.disabled) return false;
  el.focus({preventScroll: true}); return document.activeElement === el;
}
let lastRouteKey = null;
function render() {
  route = parseHash();
  const rKey = route.name + '/' + route.params.join('/');
  const trocouTela = lastRouteKey !== null && lastRouteKey !== rKey;
  const foco = trocouTela ? null : focusKey(document.activeElement);
  const ag = $('#agendaScroll'), agAntes = ag && lastAgendaKey === (route.q.d || today()) ? {t: ag.scrollTop, l: ag.scrollLeft} : null;
  lastRouteKey = rKey;
  renderChrome(); renderAlertas();
  if (locked) { $('#acts').innerHTML = ''; $('#view').innerHTML = recuperacaoHTML(); $('#detail').innerHTML = ''; closeMenu(); return; }
  const v = VIEWS[route.name];
  document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', false));
  const navKey = {comanda: 'comandas', fechamento: 'comandas', cliente: 'clientes', profissional: 'equipe'}[route.name] || route.name;
  const nav = document.querySelector(`[data-nav="${esc(navKey)}"]`); if (nav) nav.setAttribute('aria-current', 'page');
  $('#view').innerHTML = v(route) || '';
  renderDetail();
  closeMenu({devolverFoco: false});
  if (route.name === 'agenda') {
    scrollAgenda();
    const nag = $('#agendaScroll'); lastAgendaKey = route.q.d || today();
    if (agAntes && nag) { nag.scrollTop = agAntes.t; nag.scrollLeft = agAntes.l; }
  } else lastAgendaKey = null;
  if (trocouTela) $('#view').focus({preventScroll: true}); // U-28: a navegação leva o foco ao conteúdo novo
  else restoreFocus(foco);
}
let lastAgendaKey = null;
function renderSafe() {
  try { render(); } catch (e) { console.error(e); $('#view').innerHTML = '<div class="wrap"><div class="empty"><b>Não foi possível exibir esta tela</b>Volte para a <a href="#/agenda">agenda</a>.</div></div>'; }
}
function renderDetail() {
  const el = $('#detail');
  if (!isWide()) { el.innerHTML = ''; return; }
  if (detailSel && byId('clientes', detailSel.c)) {
    el.innerHTML = `<div class="dlg-head" style="background:var(--surface-header)"><h2>Comanda</h2><button class="ibtn" data-act="close-detail" aria-label="Fechar painel">${ICON.close}</button></div>` + comandaHTML(detailSel.c, detailSel.d, true);
  } else {
    el.innerHTML = `<div class="detail-empty"><div><b style="display:block;font-size:18px;color:var(--text-primary)">Nenhuma comanda selecionada</b>Toque em um agendamento para ver os detalhes aqui.</div></div>`;
  }
}
function openComanda(c, d) {
  if (isWide() && (route.name === 'agenda' || route.name === 'comandas')) { detailSel = {c, d}; renderDetail(); $('#detail').focus?.(); }
  else location.hash = `#/comanda/${encodeURIComponent(c)}/${d}`;
}

/* ---------- VIEW: Agenda ---------- */
VIEWS.agenda = ({q}) => {
  const d = q.d || today();
  const lbl = dayLabel(d);
  const todos = profsAgenda();
  if (!filtroProfs) filtroProfs = new Set(todos.map(p => p.id));
  const profs = todos.filter(p => filtroProfs.has(p.id));
  const nAg = db.agendamentos.filter(a => a.data === d && a.status !== 'cancelado').length;
  setBar({title: 'Agenda', actions: `<a class="ibtn" href="#/comandas?d=${esc(d)}" aria-label="Ver comandas em lista">${ICON.list}</a>`});
  const H = EXPEDIENTE.fim - EXPEDIENTE.inicio, HP = hourPx(), px = m => (m / 60) * HP;
  const horas = []; for (let m = EXPEDIENTE.inicio; m < EXPEDIENTE.fim; m += 60) horas.push(`<div>${pad(m / 60)}</div>`);
  const cols = profs.map(p => {
    const ags = db.agendamentos.filter(a => a.data === d && a.profId === p.id).sort((a, b) => a.inicio - b.inicio);
    const blks = db.bloqueios.filter(b => b.data === d && b.profId === p.id);
    const items = ags.map(a => {
      const c = byId('clientes', a.clienteId), s = byId('servicos', a.servicoId);
      const top = px(a.inicio - EXPEDIENTE.inicio) + 2, h = Math.max(px(a.duracao) - 5, 30), short = a.duracao <= 30;
      const sc = a.status === 'confirmado' || a.status === 'pago' ? STATUS[a.status].cor : STATUS[a.status].cor;
      return `<button class="ap ${short ? 'short' : ''} ${a.status === 'cancelado' ? 'cancel' : ''} ${a.status === 'pago' ? 'paid' : ''}" style="top:${top}px;height:${h}px;--sc:${sc}" data-act="open-comanda" data-c="${esc(c.id)}" data-d="${esc(d)}" aria-label="${esc(`${hhmm(a.inicio)} ${c.nome}, ${s.nome}, ${STATUS[a.status].nome}, com ${p.nome}`)}">
        ${short ? `<div><span class="t">${hhmm(a.inicio)}</span> <b>${esc(c.nome)}</b></div>` : `<div class="t">${hhmm(a.inicio)} - ${hhmm(a.inicio + a.duracao)}</div><b>${esc(c.nome)}</b>`}
        <span>${esc(s.nome)}</span>${c.obs ? '<i class="flag" aria-hidden="true"></i>' : ''}</button>`;
    }).join('');
    const bl = blks.map(b => `<button class="blk" style="top:${px(b.inicio - EXPEDIENTE.inicio) + 2}px;height:${px(b.fim - b.inicio) - 5}px" data-act="del-blk" data-id="${esc(b.id)}" aria-label="Bloqueio: ${esc(b.motivo)}. Toque para remover"><b>${b.fim - b.inicio >= H ? 'Bloqueio de agenda' : hhmm(b.inicio) + ' Bloqueio'}</b>${esc(b.motivo)}</button>`).join('');
    const now = d === today() && nowMin() > EXPEDIENTE.inicio && nowMin() < EXPEDIENTE.fim ? `<div class="nowline" style="top:${px(nowMin() - EXPEDIENTE.inicio)}px"></div>` : '';
    /* U-18: por teclado e leitor de tela, o primeiro item de cada coluna é um botão que abre o agendamento já com o profissional */
    const novo = `<button type="button" class="ag-new" data-act="new-slot" data-prof="${esc(p.id)}" data-d="${esc(d)}">Novo horário com ${esc(p.nome)}</button>`;
    return `<div class="ag-col" role="group" aria-label="${esc(p.nome)}" style="--bg:${hex(p.bg)};height:${px(H)}px" data-act="slot" data-prof="${esc(p.id)}" data-d="${esc(d)}">${novo}${bl}${items}${now}</div>`;
  }).join('');
  const heads = profs.map(p => { const n = db.agendamentos.filter(a => a.data === d && a.profId === p.id && a.status !== 'cancelado').length; return `<div class="ag-head" style="--c:${hex(p.anel)}">${esc(p.nome)}${n ? ` <span class="badge">${n}</span>` : ''}</div>`; }).join('');
  const chips = todos.map(p => `<button class="chip" data-act="toggle-prof" data-id="${esc(p.id)}" aria-pressed="${esc(filtroProfs.has(p.id))}">${avatar(p)}${esc(p.nome.split(' ')[0])}${ICON.check}</button>`).join('');
  return `
  <div class="daybar">
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${lbl.strong}</b> ${lbl.rest}</span> <span class="badge" title="Agendamentos do dia">${nAg}</span><input type="date" value="${esc(d)}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia">${ICON.next}</button>
    ${d !== today() ? `<button class="link" data-act="day" data-d="${esc(today())}" style="padding:0 8px">Hoje</button>` : ''}
    <div class="chips" role="group" aria-label="Profissionais visíveis">${chips}</div>
  </div>
  ${profs.length ? `<div class="agenda" id="agendaScroll"><div class="ag-grid" style="--cols:${profs.length}">
    <div class="ag-corner"></div>${heads}
    <div class="ag-hours" style="height:${px(H)}px">${horas.join('')}</div>${cols}
  </div></div>` : (db.profissionais.length ? `<div class="empty"><b>Nenhum profissional visível</b>Ative ao menos um profissional nos filtros acima.</div>` : `<div class="empty"><b>Primeiros passos</b>Para começar, cadastre a <a href="#/equipe">equipe</a> e os <a href="#/servicos">serviços</a>. Depois é só agendar.</div>`)}
  <button class="fab" data-act="new-ag" data-d="${esc(d)}" aria-label="Novo agendamento">${ICON.plus}</button>`;
};
function scrollAgenda() {
  const el = $('#agendaScroll'); if (!el) return;
  const d = route.q.d || today();
  const ref = d === today() ? Math.max(nowMin() - 60, EXPEDIENTE.inicio) : EXPEDIENTE.inicio + 60;
  el.scrollTop = ((ref - EXPEDIENTE.inicio) / 60) * hourPx();
}

/* ---------- VIEW: Comandas do dia ---------- */
VIEWS.comandas = ({q}) => {
  const d = q.d || today();
  const grupos = {};
  db.agendamentos.filter(a => a.data === d).forEach(a => (grupos[a.clienteId] ||= []).push(a));
  const lista = Object.entries(grupos).map(([cid, ags]) => ({cid, ags: ags.sort((a, b) => a.inicio - b.inicio)})).sort((a, b) => a.ags[0].inicio - b.ags[0].inicio);
  const abertas = lista.filter(g => g.ags.some(a => !a.fechamentoId && a.status !== 'cancelado')).length;
  setBar({sup: dayText(d), title: `Comandas · ${abertas} abertas`, actions: `<a class="ibtn" href="#/agenda?d=${esc(d)}" aria-label="Ver agenda em grade">${ICON.cal}</a>`});
  const html = lista.map(({cid, ags}) => {
    const c = byId('clientes', cid);
    const aberto = ags.filter(a => !a.fechamentoId && a.status !== 'cancelado');
    const total = fromC(somaC(aberto, a => a.preco));
    const st = aberto.length ? `<span class="pill" style="color:var(--status-confirmado)"><i></i><span style="color:var(--text-primary)">Aberta · ${brl(total)}</span></span>` : (ags.some(a => a.status === 'pendente') ? pill('pendente') : ags.every(a => a.status === 'cancelado') ? pill('cancelado') : pill('pago'));
    return `<button class="li" data-act="open-comanda" data-c="${esc(cid)}" data-d="${esc(d)}" style="align-items:flex-start">
      <span style="font-weight:900;font-size:17px;width:52px;flex:none">${hhmm(ags[0].inicio)}</span>
      <span class="grow"><b>${esc(c.nome)}</b><small>${hhmm(ags[0].inicio)} - ${hhmm(Math.max(...ags.map(a => a.inicio + a.duracao)))}</small>
      ${ags.map(a => `<span class="row" style="gap:8px;margin-top:6px;font-size:15px"><span class="dot" style="background:${STATUS[a.status].cor}"></span><span class="grow" style="${esc(a.status === 'cancelado' ? 'text-decoration:line-through;color:var(--text-muted)' : '')}">${esc(byId('servicos', a.servicoId).nome)}</span>${avatar(byId('profissionais', a.profId))}</span>`).join('')}
      <span style="display:block;margin-top:8px">${st}</span></span></button>`;
  }).join('');
  return `<div class="daybar"><button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${dayLabel(d).strong}</b> ${dayLabel(d).rest}</span><span class="badge">${lista.length}</span><input type="date" value="${esc(d)}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia">${ICON.next}</button></div>
  <div class="wrap">${lista.length ? `<div class="list">${html}</div>` : `<div class="empty"><b>Sem comandas neste dia</b>Crie um agendamento para abrir uma comanda.</div>`}</div>
  <button class="fab" data-act="new-ag" data-d="${esc(d)}" aria-label="Novo agendamento">${ICON.plus}</button>`;
};

/* ---------- VIEW: Comanda ---------- */
const estornoRotulo = f => f.status === 'estornado' ? 'Estornado' : (f.estornos?.length ? `Estorno parcial ${brl(fromC(estornadoC(f)))}` : '');
/* RN-10: selo de estorno (ícone + texto, nunca só cor): "Estornado" (total) ou "Estorno parcial R$ X" */
const seloEstorno = f => !f.estornos?.length ? '' : `<span class="selo ${f.status === 'estornado' ? 'selo-total' : 'selo-parcial'}">${ICON.undo}${esc(estornoRotulo(f))}</span>`;
const tagsFech = f => f.status === 'pendente' ? '<span class="muted">Pendente</span>'
  : `${f.status === 'pago' ? pill('pago') : ''}${seloEstorno(f)}<span class="muted">${formaNome(f.forma)}</span>`;
const listaEstornos = f => f.estornos?.length ? `<ul class="estornos" aria-label="Estornos deste fechamento">${f.estornos.map(e => `<li><span class="e-val money">Estorno de ${brl(e.valor)}</span><span class="e-meta">${esc(dayText(e.data, true))}, ${esc(e.hora)} · ${formaNome(e.forma)}</span><span class="e-mot">Motivo: ${esc(e.motivo)}</span></li>`).join('')}</ul>` : '';
function comandaHTML(cid, d, inPanel = false) {
  const c = byId('clientes', cid);
  if (!c) return `<div class="empty"><b>Cliente não encontrado</b></div>`;
  const itens = comandaItens(cid, d);
  const abertos = itens.filter(a => !a.fechamentoId && a.status !== 'cancelado');
  const total = fromC(somaC(abertos, a => a.preco));
  const saldo = saldoCliente(cid);
  const fechs = [...new Set(itens.map(a => a.fechamentoId).filter(Boolean))].map(id => byId('fechamentos', id));
  return `<div class="${inPanel ? 'dlg-body' : 'wrap'} stack">
    <div class="between"><div class="grow nome-cli"><div style="font-size:23px;font-weight:900">${esc(c.nome)}</div>
      <span class="badge" style="background:${saldo < 0 ? 'var(--fin-negative)' : saldo > 0 ? 'var(--fin-positive)' : 'var(--badge-neutral)'}">${brl(saldo)}</span> <span class="muted" style="font-size:14.5px">${dayText(d, true)}</span></div>
      <a class="btn ghost" href="#/cliente/${esc(cid)}" style="min-height:42px;padding:0 14px">Ficha</a></div>
    ${itens.length ? itens.map(a => {
      const s = byId('servicos', a.servicoId), p = byId('profissionais', a.profId);
      return `<div class="card" style="padding:14px 16px">
        <div class="between"><span style="font-size:20px;font-weight:900">${hhmm(a.inicio)} <span class="muted" style="font-weight:600;font-size:16px">- ${hhmm(a.inicio + a.duracao)}</span></span>
        ${a.fechamentoId ? pill(a.status) : `<button class="pill" data-act="status" data-id="${esc(a.id)}" style="color:${STATUS[a.status].cor};cursor:pointer" aria-label="Mudar status (atual: ${STATUS[a.status].nome})"><i></i><span style="color:var(--text-primary)">${STATUS[a.status].nome}</span>${ICON.chevDown}</button>`}</div>
        <div class="row" style="margin-top:10px"><span class="grow" style="font-size:17px;${a.status === 'cancelado' ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${esc(s.nome)}</span><span class="money" style="font-weight:800">${brl(a.preco)}</span></div>
        <div class="row" style="margin-top:8px">${avatar(p)}<span class="grow muted">${esc(p.nome)}</span>${!a.fechamentoId ? `<button class="link" data-act="del-ag" data-id="${esc(a.id)}" style="color:var(--color-danger);font-size:14.5px">Excluir</button>` : ''}</div></div>`;
    }).join('') : `<div class="empty"><b>Comanda vazia</b>Adicione um serviço.</div>`}
    ${c.obs ? `<div class="card" style="background:#fffbea;border-color:#f0dc8a"><b>Observação:</b> ${esc(c.obs)}</div>` : ''}
    ${fechs.map(f => `<div class="card"><div class="fech-top"><b>Fechamento nº ${esc(f.numero)}</b><span class="money fech-total">${brl(f.total)}</span></div>
      <div class="fech-tags">${tagsFech(f)}</div>
      ${listaEstornos(f)}
      ${f.status === 'pago' ? `<button class="btn ghost block" style="margin-top:10px" data-act="estornar" data-id="${esc(f.id)}">${ICON.undo} Estornar</button>` : ''}</div>`).join('')}
    <button class="btn ghost block" data-act="new-ag" data-d="${esc(d)}" data-c="${esc(cid)}">${ICON.plus} Adicionar serviço</button>
    ${abertos.length ? `<a class="btn primary block" href="#/fechamento/${esc(cid)}/${esc(d)}">Fechamento · ${brl(total)}</a>` : ''}
  </div>`;
}
VIEWS.comanda = ({params: [cid, d]}) => {
  setBar({sup: 'Comanda', title: dayText(d), back: `#/comandas?d=${d}`});
  return comandaHTML(cid, d);
};

/* ---------- VIEW: Fechamento + Pagamento ---------- */
let fechForm = {forma: null};
VIEWS.fechamento = ({params: [cid, d]}) => {
  const c = byId('clientes', cid);
  const itens = itensAbertos(cid, d);
  setBar({sup: 'Fechamento', title: c ? c.nome : '', back: `#/comanda/${cid}/${d}`});
  if (!c || !itens.length) return `<div class="wrap"><div class="empty"><b>Nada para fechar</b>Todos os itens desta comanda já foram fechados.</div><a class="btn ghost block" href="#/comandas?d=${esc(d)}">Voltar às comandas</a></div>`;
  fechForm = {forma: null};
  const subtotal = fromC(somaC(itens, a => a.preco));
  const saldo = saldoCliente(cid);
  const primeira = Object.keys(FORMAS).find(k => !(k === 'conta' && saldo <= 0));
  return `<form class="wrap stack" data-form="fechar" data-c="${esc(cid)}" data-d="${esc(d)}" novalidate>
    <div class="card"><div class="between" style="margin-bottom:6px"><b style="font-size:17px">${dayText(d, true)}</b><span class="muted">${itens.length} ${itens.length > 1 ? 'itens' : 'item'}</span></div>
      ${itens.map(a => `<div class="row" style="padding:8px 0;border-top:1px solid var(--border-default)"><span class="grow"><span style="font-size:17px">${esc(byId('servicos', a.servicoId).nome)}</span><br><small class="muted">${esc(byId('profissionais', a.profId).nome)}</small></span><span class="money">${brl(a.preco)}</span></div>`).join('')}
    </div>
    <div class="form-grid two">
      <div class="field"><label for="fDesc">Desconto (R$)</label><input id="fDesc" name="desconto" inputmode="decimal" placeholder="0,00" data-act-input="recalc"></div>
      <div class="field"><label for="fGorj">Gorjeta (R$)</label><input id="fGorj" name="gorjeta" inputmode="decimal" placeholder="0,00" data-act-input="recalc"></div>
    </div>
    <div class="card summary"><span class="k">Subtotal</span><span class="k" style="text-align:right">Total a pagar</span><span class="v money" id="fSub" data-v="${esc(subtotal)}">${brl(subtotal)}</span><span class="v money" id="fTot" style="text-align:right;color:var(--color-brand)">${brl(subtotal)}</span></div>
    <div><div class="sec-title" style="margin-top:4px">Forma de pagamento</div>
      <div class="paygrid" role="radiogroup" aria-label="Forma de pagamento">
      ${Object.entries(FORMAS).map(([k, f]) => `<button type="button" class="payopt" role="radio" aria-checked="false" tabindex="${k === primeira ? 0 : -1}" data-act="forma" data-k="${esc(k)}" ${k === 'conta' && saldo <= 0 ? 'disabled' : ''}><b>${f.nome}</b><small>${k === 'conta' ? 'Saldo: ' + brl(saldo) : f.sub}</small></button>`).join('')}
      </div></div>
    <p class="err" id="fErr" role="alert"></p>
    <button class="btn primary block" type="submit">Confirmar pagamento</button>
    <button class="btn ghost block" type="button" data-act="fechar-pendente" data-c="${esc(cid)}" data-d="${esc(d)}">Continuar sem pagamento</button>
  </form>`;
};
/* U-25: radiogroup de verdade: só aria-checked, roving tabindex e setas */
function escolherForma(el) {
  const grupo = el.closest('[role="radiogroup"]');
  grupo.querySelectorAll('.payopt').forEach(b => { const on = b === el; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  const alvo = grupo.parentElement.querySelector('input[type="hidden"][name="forma"]'); // diálogo de estorno: o valor vive num campo oculto
  if (alvo) { alvo.value = el.dataset.k; estAjudaForma(); return; }
  fechForm.forma = el.dataset.k; $('#fErr').textContent = '';
}
document.addEventListener('keydown', e => {
  const el = e.target.closest?.('.payopt[role="radio"]'); if (!el) return;
  const k = e.key, prox = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[k];
  if (k === ' ' || k === 'Enter') { e.preventDefault(); escolherForma(el); return; }
  if (!prox) return;
  e.preventDefault();
  const l = [...el.closest('[role="radiogroup"]').querySelectorAll('.payopt:not([disabled])')]; let i = l.indexOf(el);
  i = (i + prox + l.length) % l.length; l[i].focus(); escolherForma(l[i]);
});
function recalcFech() {
  const sub = Number($('#fSub').dataset.v);
  const desc = parseMoney($('#fDesc').value || 0), g = parseMoney($('#fGorj').value || 0);
  const tot = fromC(toC(sub) - (isNaN(desc) ? 0 : toC(desc)) + (isNaN(g) ? 0 : toC(g)));
  $('#fTot').textContent = brl(tot);
  $('#fErr').textContent = desc > sub ? 'O desconto não pode ser maior que o subtotal.' : (isNaN(desc) || isNaN(g) ? 'Valor inválido.' : '');
}

/* ---------- VIEW: Caixa ---------- */
let caixaFiltro = 'todos';
VIEWS.caixa = ({q}) => {
  const d = q.d || today();
  const r = resumoCaixa(d);
  setBar({sup: 'Financeiro', title: 'Caixa'});
  const mv = r.mv.filter(m => caixaFiltro === 'todos' || m.tipo === caixaFiltro).sort((a, b) => b.hora.localeCompare(a.hora));
  return `<div class="daybar"><button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${dayLabel(d).strong},</b> ${dayLabel(d, true).rest}</span><input type="date" value="${esc(d)}" max="${esc(today())}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia" ${d >= today() ? 'disabled style="opacity:.35"' : ''}>${ICON.next}</button></div>
  <div class="wrap stack">
    <div class="card summary four">
      <div><div class="k">Saldo final</div><div class="v money ${r.final >= 0 ? 'pos' : 'neg'}">${brl(r.final)}</div></div>
      <div><div class="k">Valor inicial</div><div class="v money row" style="gap:6px">${brl(r.inicial)}<button class="ibtn" data-act="edit-inicial" data-d="${esc(d)}" aria-label="Editar valor inicial" style="width:36px;height:36px;color:var(--color-action)">${ICON.edit}</button></div></div>
      <div><div class="k" style="color:var(--fin-income)">Entradas | ${r.nEnt}</div><div class="money" style="font-size:18px">${brl(r.sEnt)}</div></div>
      <div><div class="k" style="color:var(--fin-outcome)">Saídas | ${r.nSai}</div><div class="money" style="font-size:18px">${brl(r.sSai)}</div></div>
    </div>
    <details class="card"><summary style="font-weight:900;cursor:pointer;color:var(--text-secondary)">Por forma de pagamento</summary>
      <div style="margin-top:10px">${Object.keys(r.porForma).length ? Object.entries(r.porForma).map(([k, v]) => `<div class="between" style="padding:6px 0;border-top:1px solid var(--border-default)"><span>${formaNome(k) || esc(k)}</span><span class="money">${brl(v)}</span></div>`).join('') : '<span class="muted">Sem movimentos.</span>'}</div></details>
    <div class="seg" role="group" aria-label="Filtrar movimentos">${['todos', 'entrada', 'saida'].map(k => `<button data-act="caixa-filtro" data-k="${esc(k)}" aria-pressed="${esc(caixaFiltro === k)}">${{todos: 'Todos', entrada: 'Entradas', saida: 'Saídas'}[k]}</button>`).join('')}</div>
    ${mv.length ? `<div class="list">${mv.map(m => `<div class="li" style="align-items:flex-start">
      <span style="display:flex;flex-direction:column;align-items:center;gap:6px;width:44px;flex:none;font-size:14.5px"><span class="mv-ic" style="background:${m.tipo === 'entrada' ? 'var(--fin-income-icon)' : 'var(--fin-outcome-icon)'}">${m.tipo === 'entrada' ? ICON.down : ICON.up}</span>${esc(m.hora)}</span>
      <span class="grow"><small style="font-weight:900">${esc(m.cat)}</small><b>${esc(m.titulo)}</b><small>${esc(m.desc)}</small></span>
      <span class="val"><small>${formaNome(m.forma)}</small><span class="money">${m.tipo === 'entrada' ? '+' : '-'} ${brl(m.valor)}</span></span></div>`).join('')}</div>` : `<div class="empty"><b>Sem movimentos</b>Nenhum lançamento para este filtro.</div>`}
  </div>
  <button class="fab" data-act="new-mov" data-d="${esc(d)}" aria-label="Lançar entrada ou saída">${ICON.plus}</button>`;
};

/* ---------- VIEW: Clientes ---------- */
VIEWS.clientes = ({q}) => {
  setBar({title: 'Clientes', actions: ''});
  if (q.novo) setTimeout(() => { history.replaceState(null, '', '#/clientes'); dlgCliente(); });
  return `<div class="wrap stack">
    <label class="search">${ICON.search}<span class="sr">Buscar cliente</span><input type="search" id="cliBusca" placeholder="Buscar por nome ou telefone" data-act-input="busca-cli" autocomplete="off"></label>
    <div id="cliLista">${listaClientes('')}</div></div>
  <button class="fab" data-act="new-cli" aria-label="Novo cliente">${ICON.plus}</button>`;
};
function listaClientes(term) {
  const t = term.trim().toLowerCase(), td = t.replace(/\D/g, '');
  const l = db.clientes.filter(c => !t || c.nome.toLowerCase().includes(t) || (td && c.tel.replace(/\D/g, '').includes(td))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!l.length) return `<div class="empty"><b>Nenhum cliente encontrado</b>Tente outro termo ou cadastre um novo.</div>`;
  return `<div class="grid-cards">${l.map(c => { const s = saldoCliente(c.id); return `<a class="li card" href="#/cliente/${esc(c.id)}" style="border-radius:var(--radius-lg)"><span class="av m" style="background:#8b8e96">${esc(initials(c.nome))}</span><span class="grow"><b>${esc(c.nome)}</b><small>${esc(c.tel)}</small></span>${s ? `<span class="money ${s > 0 ? 'pos' : 'neg'}" style="font-weight:800">${brl(s)}</span>` : ''}${ICON.chev}</a>`; }).join('')}</div>`;
}
VIEWS.cliente = ({params: [cid], q}) => {
  const c = byId('clientes', cid);
  if (!c) { setBar({title: 'Cliente', back: '#/clientes'}); return `<div class="empty"><b>Cliente não encontrado</b></div>`; }
  const tab = q.tab || 'geral', saldo = saldoCliente(cid);
  setBar({sup: 'Ficha de cliente', title: c.nome, back: '#/clientes', actions: `<button class="ibtn" data-act="edit-cli" data-id="${esc(cid)}" aria-label="Editar cliente">${ICON.edit}</button>`});
  const tabs = [['geral', 'Visão geral'], ['agendamentos', 'Agendamentos'], ['conta', 'Conta corrente'], ['fechamentos', 'Fechamentos']]
    .map(([k, n]) => `<a class="tab" href="#/cliente/${esc(cid)}?tab=${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  const ags = db.agendamentos.filter(a => a.clienteId === cid);
  const t = today();
  const passadas = ags.filter(a => a.data < t || a.fechamentoId).sort((a, b) => (b.data + b.inicio).localeCompare(a.data + a.inicio));
  const futuras = ags.filter(a => a.data >= t && !a.fechamentoId && a.status !== 'cancelado').sort((a, b) => (a.data + pad(a.inicio)).localeCompare(b.data + pad(b.inicio)));
  const visita = (lista, titulo) => {
    if (!lista.length) return `<div class="card"><h3>${titulo}</h3><span class="muted">Nenhuma.</span></div>`;
    const d = lista[0].data, it = lista.filter(a => a.data === d);
    return `<div class="card"><h3>${titulo}</h3><div class="between" style="font-size:18px;padding-bottom:8px;border-bottom:1px solid var(--border-default)"><span>${dayText(d, true)}</span><span><b>${hhmm(Math.min(...it.map(a => a.inicio)))}</b></span></div>
      ${it.map(a => `<div class="row" style="padding:6px 0"><span class="dot" style="background:${STATUS[a.status].cor}"></span><span class="grow">${esc(byId('servicos', a.servicoId).nome)}</span>${avatar(byId('profissionais', a.profId))}</div>`).join('')}</div>`;
  };
  let body = '';
  if (tab === 'geral') {
    body = `<div class="grid-cards" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
      <div class="card"><h3>Dados do cliente</h3><div class="between"><div><div class="muted">Celular</div><div style="font-size:19px">${esc(c.tel)}</div></div>
        <div class="row"><a class="ibtn" style="border:1.5px solid var(--whatsapp,#3fa34d);color:#3fa34d" href="https://wa.me/55${esc(c.tel.replace(/\D/g, ''))}" target="_blank" rel="noopener" aria-label="Chamar no WhatsApp">${ICON.wa}</a><a class="ibtn" style="border:1.5px solid var(--color-action);color:var(--color-action)" href="tel:${esc(c.tel.replace(/\D/g, ''))}" aria-label="Ligar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a></div></div>
        ${c.obs ? `<p style="margin:12px 0 0"><b>Obs.:</b> ${esc(c.obs)}</p>` : ''}</div>
      ${visita(passadas, 'Última visita')}${visita(futuras, 'Próxima visita')}</div>`;
  } else if (tab === 'agendamentos') {
    const all = ags.sort((a, b) => (b.data + pad(b.inicio)).localeCompare(a.data + pad(a.inicio)));
    body = all.length ? `<div class="list">${all.map(a => `<button class="li" data-act="open-comanda-route" data-c="${esc(cid)}" data-d="${esc(a.data)}"><span class="grow"><b>${dayText(a.data, true)} · ${hhmm(a.inicio)}</b><small>${esc(byId('servicos', a.servicoId).nome)} · ${esc(byId('profissionais', a.profId).nome)}</small></span><span class="val">${pill(a.status)}<br><span class="money">${brl(a.preco)}</span></span></button>`).join('')}</div>` : `<div class="empty"><b>Sem agendamentos</b></div>`;
  } else if (tab === 'conta') {
    const l = db.contaCliente.filter(x => x.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    body = `<div class="card between"><span><span class="muted">Saldo atual</span><br><b class="money ${saldo >= 0 ? 'pos' : 'neg'}" style="font-size:22px">${brl(saldo)}</b></span><button class="btn primary" data-act="add-credito" data-id="${esc(cid)}">Adicionar crédito</button></div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>Por: ${esc(x.por)}${x.forma ? ' · ' + formaNome(x.forma) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem lançamentos</b></div>`}`;
  } else {
    const l = db.fechamentos.filter(f => f.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    body = l.length ? `<div class="list">${l.map(f => `<div class="li" style="flex-wrap:wrap"><span class="grow"><small>${dayText(f.data, true)}</small><b>#${esc(f.numero)} · ${brl(f.total)}</b><small>${f.itens.map(id => esc(byId('servicos', byId('agendamentos', id)?.servicoId)?.nome || '')).join(' · ')}${f.forma ? ' · ' + formaNome(f.forma) : ''}</small></span>${acoesFech(f)}</div>`).join('')}</div>` : `<div class="empty"><b>Sem fechamentos</b></div>`;
  }
  return `<div style="background:var(--surface-0);padding:12px 16px 0"><span class="badge" style="background:${saldo < 0 ? 'var(--fin-negative)' : saldo > 0 ? 'var(--fin-positive)' : 'var(--badge-neutral)'}">${brl(saldo)}</span></div>
    <nav class="tabs" aria-label="Seções da ficha">${tabs}</nav><div class="wrap stack">${body}</div>
    <button class="fab" data-act="new-ag" data-d="${esc(today())}" data-c="${esc(cid)}" aria-label="Novo agendamento para ${esc(c.nome)}">${ICON.plus}</button>`;
};

/* lado direito de cada fechamento na ficha do cliente: receber (pendente), pago + estornar, ou estornado */
const acoesFech = f => f.status === 'pendente' ? `<button class="btn brand" style="min-height:40px" data-act="receber" data-id="${esc(f.id)}">Receber</button>`
  : f.status === 'estornado' ? `<span class="li-acoes">${seloEstorno(f)}</span>`
  : `<span class="li-acoes">${pill('pago')}${seloEstorno(f)}<button class="btn ghost" style="min-height:40px" data-act="estornar" data-id="${esc(f.id)}">${ICON.undo} Estornar</button></span>`;

/* ---------- VIEW: Equipe / Profissional ---------- */
VIEWS.equipe = () => {
  setBar({title: 'Equipe'});
  const l = db.profissionais.filter(p => p.ativo);
  if (!l.length) return `<div class="wrap stack"><div class="empty"><b>Nenhum profissional cadastrado</b>Toque em + para cadastrar o primeiro.</div></div><button class="fab" data-act="new-prof" aria-label="Novo profissional">${ICON.plus}</button>`;
  return `<div class="wrap stack"><div class="grid-cards">${l.map(p => `<a class="li card" href="#/profissional/${esc(p.id)}" style="border-radius:var(--radius-lg)">${avatar(p, 'm')}<span class="grow"><b>${esc(p.nome)}</b><small>${esc(p.area)} · ${p.comissao}% comissão</small></span><span class="money" style="font-weight:800">${brl(saldoProf(p.id))}</span>${ICON.chev}</a>`).join('')}</div></div>
  <button class="fab" data-act="new-prof" aria-label="Novo profissional">${ICON.plus}</button>`;
};
VIEWS.profissional = ({params: [pid]}) => {
  const p = byId('profissionais', pid);
  if (!p) { setBar({title: 'Profissional', back: '#/equipe'}); return `<div class="empty"><b>Profissional não encontrado</b></div>`; }
  setBar({sup: 'Ficha do profissional', title: p.nome, back: '#/equipe', actions: `<button class="ibtn" data-act="edit-prof" data-id="${esc(pid)}" aria-label="Editar profissional">${ICON.edit}</button>`});
  const l = db.comissoes.filter(x => x.profId === pid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const ent = l.filter(x => x.valor > 0), sai = l.filter(x => x.valor < 0), saldo = saldoProf(pid);
  return `<div class="wrap stack">
    <div class="card row">${avatar(p, 'l')}<span class="grow"><b style="font-size:23px;font-weight:900;display:block">${esc(p.nome)}</b><span class="muted">${esc(p.area)} · ${p.comissao}% · ${p.atende ? 'na agenda' : 'fora da agenda'}</span></span>
      <span style="text-align:right"><span class="badge" style="background:var(--fin-commission);font-size:15px">${brl(saldo)}</span><br><button class="link" data-act="pay-comm" data-id="${esc(pid)}" style="margin-top:8px" ${saldo <= 0 ? 'disabled' : ''}>Pagar comissões</button></span></div>
    <div class="card summary"><div><div class="k" style="color:var(--fin-income)">Entradas | ${ent.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(ent, x => x.valor)))}</div></div><div><div class="k" style="color:var(--fin-outcome)">Saídas | ${sai.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(sai, x => x.valor)))}</div></div></div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>${esc(x.ref)}${x.cliente ? ' · Cliente: ' + esc(x.cliente) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem resultados</b>Nenhuma comissão registrada.</div>`}
  </div>`;
};

/* ---------- VIEW: Serviços ---------- */
VIEWS.servicos = () => {
  setBar({title: 'Serviços'});
  const cats = {};
  db.servicos.filter(s => s.ativo).forEach(s => (cats[s.categoria] ||= []).push(s));
  if (!Object.keys(cats).length) return `<div class="wrap"><div class="empty"><b>Nenhum serviço cadastrado</b>Toque em + para cadastrar o primeiro.</div></div><button class="fab" data-act="new-serv" aria-label="Novo serviço">${ICON.plus}</button>`;
  return `<div class="wrap">${Object.entries(cats).map(([cat, l]) => `<div class="sec-title">${esc(cat)}</div><div class="list">${l.map(s => `<button class="li" data-act="edit-serv" data-id="${esc(s.id)}"><span class="grow"><b>${esc(s.nome)}</b><small>${brl(s.preco)} | ${s.duracao >= 60 ? (s.duracao / 60).toLocaleString('pt-BR') + ' h' : s.duracao + ' min'}</small></span><span class="row" style="gap:2px">${s.profs.map(id => byId('profissionais', id)).filter(Boolean).map(p => avatar(p)).join('')}</span>${ICON.chev}</button>`).join('')}</div>`).join('')}</div>
  <button class="fab" data-act="new-serv" aria-label="Novo serviço">${ICON.plus}</button>`;
};

/* ---------- Dialogs ---------- */
const dlg = $('#dlg');
let dlgOrigem = null;
function openDlg(title, body, foot = '', formAttrs = '') {
  dlgOrigem = focusKey(document.activeElement);
  dlg.innerHTML = `<form method="dialog" ${formAttrs} novalidate><div class="dlg-head"><h2 id="dlgTitle" tabindex="-1">${title}</h2><button type="button" class="ibtn" data-act="close-dlg" aria-label="Fechar">${ICON.close}</button></div><div class="dlg-body">${body}</div>${foot ? `<div class="dlg-foot">${foot}</div>` : ''}</form>`;
  dlg.showModal();
  /* Foco inicial: no desktop, o primeiro campo. No celular, o título (o teclado não abre sozinho e cobre o diálogo; o leitor de tela lê o contexto em vez de "Fechar") */
  const f = dlg.querySelector('input:not([type=hidden]),select,textarea');
  if (f && !isMobile()) f.focus(); else dlg.querySelector('#dlgTitle').focus();
}
const closeDlg = () => dlg.open && dlg.close();
/* U-20: se o render() trocou o elemento que abriu o diálogo, o foco volta ao equivalente novo */
dlg.addEventListener('close', () => { if (!document.activeElement || document.activeElement === document.body) restoreFocus(dlgOrigem); });
/* U-27: o erro sobe para o topo do corpo do diálogo, o campo inválido ganha aria-invalid + aria-describedby e recebe o foco */
const falha = (msg, campo) => Object.assign(new Error(msg), {campo});
const dlgErr = (m, campo) => {
  const e = dlg.querySelector('.err'); if (!e) return;
  dlg.querySelectorAll('[aria-invalid]').forEach(x => { x.removeAttribute('aria-invalid'); x.dataset.desc ? x.setAttribute('aria-describedby', x.dataset.desc) : x.removeAttribute('aria-describedby'); });
  e.id = 'dlgErrMsg';
  const corpo = e.closest('.dlg-body'); if (corpo && corpo.firstElementChild !== e) corpo.prepend(e);
  e.textContent = m;
  const f = (campo && dlg.querySelector(`[name="${campo}"]`)) || [...dlg.querySelectorAll('input[required],select[required],textarea[required]')].find(x => !x.value && !x.closest('[hidden]'));
  if (f) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', ['dlgErrMsg', f.dataset.desc].filter(Boolean).join(' ')); f.focus(); }
  else (corpo || dlg).scrollTo?.({top: 0});
};
function optionsHoras(sel) { let o = ''; for (let m = EXPEDIENTE.inicio; m < EXPEDIENTE.fim; m += EXPEDIENTE.passo) o += `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${hhmm(m)}</option>`; return o; }

function dlgAgendamento({d = today(), prof = '', inicio = null, c = ''}) {
  const profs = profsAgenda();
  if (!profs.length || !db.servicos.some(s => s.ativo)) { toast('Cadastre ao menos um profissional e um serviço antes de agendar.'); return; }
  const p0 = prof || profs[0]?.id;
  const ini = inicio ?? (d === today() ? Math.min(Math.max(Math.ceil(nowMin() / 15) * 15, EXPEDIENTE.inicio), EXPEDIENTE.fim - 30) : 9 * 60);
  openDlg('Novo agendamento', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="aCli">Cliente</label><select id="aCli" name="cliente" required><option value="">Escolher cliente…</option><option value="__novo">+ Novo cliente</option>${db.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => `<option value="${esc(x.id)}" ${x.id === c ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field" id="aNovoWrap" hidden style="grid-column:1/-1"><label for="aNovoNome">Nome do novo cliente</label><input id="aNovoNome" name="novoNome" autocomplete="off"><label for="aNovoTel">Celular</label><input id="aNovoTel" name="novoTel" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel"></div>
    <div class="field"><label for="aProf">Profissional</label><select id="aProf" name="prof" data-act-change="ag-prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === p0 ? 'selected' : ''}>${esc(x.nome)} · ${esc(x.area)}</option>`).join('')}</select></div>
    <div class="field"><label for="aServ">Serviço</label><select id="aServ" name="servico" required>${optionsServ(p0)}</select></div>
    <div class="field"><label for="aData">Data</label><input id="aData" type="date" name="data" value="${esc(d)}" min="${esc(today())}" required></div>
    <div class="field"><label for="aHora">Início</label><select id="aHora" name="inicio">${optionsHoras(ini)}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="aSt">Status inicial</label><select id="aSt" name="status"><option value="marcado">Marcado</option><option value="confirmado">Confirmado</option></select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Agendar</button>`, 'data-form="agendar"');
}
function optionsServ(pid) {
  const l = db.servicos.filter(s => s.ativo && s.profs.includes(pid));
  return l.length ? l.map(s => `<option value="${esc(s.id)}">${esc(s.nome)} — ${brl(s.preco)} · ${s.duracao} min</option>`).join('') : '<option value="">Nenhum serviço para este profissional</option>';
}
function dlgConfig() {
  openDlg('Identificação', `<div class="form-grid">
    <div class="field"><label for="kEst">Nome do estabelecimento</label><input id="kEst" name="estabelecimento" value="${esc(db.config.estabelecimento)}" maxlength="60" required autocomplete="off"></div>
    <div class="field"><label for="kUsu">Quem está usando (opcional)</label><input id="kUsu" name="usuario" value="${esc(db.config.usuario)}" maxlength="60" autocomplete="off"><span class="hint">Aparece em &quot;Por:&quot; nos lançamentos. Vazio usa o nome do estabelecimento.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="config"');
}
function dlgStatus(id) {
  const a = byId('agendamentos', id), s = byId('servicos', a.servicoId), p = byId('profissionais', a.profId);
  dlg.innerHTML = `<div class="dlg-head" style="flex-direction:column;gap:0"><h2 id="dlgTitle">${hhmm(a.inicio)} - ${hhmm(a.inicio + a.duracao)}</h2><span class="muted"><b>${esc(s.nome)}</b> | ${esc(p.nome)}</span></div>
    ${STATUS_MANUAIS.map(k => `<button class="opt" data-act="set-status" data-id="${esc(id)}" data-s="${esc(k)}" ${a.status === k ? 'aria-current="true"' : ''}><i style="background:${STATUS[k].cor}"></i>${STATUS[k].nome}</button>`).join('')}
    <button class="opt" data-act="close-dlg" style="font-weight:900;border-bottom:0">Sair</button>`;
  dlgOrigem = focusKey(document.activeElement);
  dlg.showModal();
}
function dlgCliente(id) {
  const c = id ? byId('clientes', id) : {nome: '', tel: '', obs: ''};
  openDlg(id ? 'Editar cliente' : 'Novo cliente', `<div class="form-grid">
    <div class="field"><label for="cNome">Nome completo</label><input id="cNome" name="nome" value="${esc(c.nome)}" required autocomplete="off"></div>
    <div class="field"><label for="cTel">Celular</label><input id="cTel" name="tel" value="${esc(c.tel)}" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel" required><span class="hint">Formato (DDD) 9XXXX-XXXX</span></div>
    <div class="field"><label for="cObs">Observações internas</label><textarea id="cObs" name="obs">${esc(c.obs)}</textarea></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="cliente" data-id="${esc(id || '')}"`);
}
function dlgProf(id) {
  const p = id ? byId('profissionais', id) : {nome: '', area: 'Manicure', cor: '#2f9a83', comissao: 40, atende: true};
  openDlg(id ? 'Editar profissional' : 'Novo profissional', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="pNome">Nome</label><input id="pNome" name="nome" value="${esc(p.nome)}" required></div>
    <div class="field"><label for="pArea">Área</label><select id="pArea" name="area">${['Gerência', 'Estética', 'Cabelos', 'Manicure', 'Recepção'].map(a => `<option ${a === p.area ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    <div class="field"><label for="pCom">Comissão (%)</label><input id="pCom" name="comissao" type="number" min="0" max="100" step="1" value="${esc(p.comissao)}" required></div>
    <div class="field"><label for="pCor">Cor do avatar</label><input id="pCor" name="cor" type="color" value="${hex(p.cor)}"></div>
    <div class="field"><label for="pAt">Aparece na agenda?</label><select id="pAt" name="atende"><option value="1" ${p.atende ? 'selected' : ''}>Sim</option><option value="0" ${!p.atende ? 'selected' : ''}>Não</option></select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="prof" data-id="${esc(id || '')}"`);
}
function dlgServ(id) {
  const s = id ? byId('servicos', id) : {nome: '', categoria: '', preco: '', duracao: 30, profs: []};
  const cats = [...new Set(db.servicos.map(x => x.categoria))];
  openDlg(id ? 'Editar serviço' : 'Novo serviço', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="sNome">Nome</label><input id="sNome" name="nome" value="${esc(s.nome)}" required></div>
    <div class="field"><label for="sCat">Categoria</label><input id="sCat" name="categoria" list="catList" value="${esc(s.categoria)}" required><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="field"><label for="sPreco">Preço (R$)</label><input id="sPreco" name="preco" inputmode="decimal" value="${esc(s.preco === '' ? '' : String(s.preco).replace('.', ','))}" required></div>
    <div class="field"><label for="sDur">Duração</label><select id="sDur" name="duracao">${[15, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180].map(m => `<option value="${esc(m)}" ${m === s.duracao ? 'selected' : ''}>${m} min</option>`).join('')}</select></div>
    <fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Quem executa</legend><div class="chips" style="flex-wrap:wrap">${profsAgenda().map(p => `<label class="chip"><input type="checkbox" name="profs" value="${esc(p.id)}" ${s.profs.includes(p.id) ? 'checked' : ''}>${esc(p.nome)}</label>`).join('')}</div></fieldset>
  </div><p class="err" role="alert"></p>`, `${id ? '<button type="button" class="btn danger" data-act="del-serv" data-id="' + esc(id) + '">Desativar</button>' : ''}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="serv" data-id="${esc(id || '')}"`);
}
function dlgMov(d) {
  openDlg('Lançar no caixa', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="mTipo">Tipo</label><select id="mTipo" name="tipo"><option value="saida">Saída (despesa)</option><option value="entrada">Entrada avulsa</option></select></div>
    <div class="field" style="grid-column:1/-1"><label for="mDesc">Descrição</label><input id="mDesc" name="titulo" placeholder="Ex.: Compra de materiais" required></div>
    <div class="field"><label for="mVal">Valor (R$)</label><input id="mVal" name="valor" inputmode="decimal" placeholder="0,00" required></div>
    <div class="field"><label for="mForma">Forma</label><select id="mForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Lançar</button>`, `data-form="mov" data-d="${esc(d)}"`);
}
function dlgValor(title, label, formName, attrs, comForma = false, valorIni = '') {
  openDlg(title, `<div class="form-grid"><div class="field"><label for="vVal">${label}</label><input id="vVal" name="valor" inputmode="decimal" value="${esc(valorIni)}" placeholder="0,00" ${comForma === 'only' ? 'hidden' : ''}></div>
    ${comForma ? `<div class="field"><label for="vForma">Forma de pagamento</label><select id="vForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>` : ''}
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Confirmar</button>`, `data-form="${esc(formName)}" ${attrs}`);
}

/* RN-10: diálogo de estorno em dois passos dentro do próprio <dialog>: 1) valor, forma e motivo; 2) conferência e confirmação final
   (substitui o confirm() nativo: some em alguns PWAs/celulares e não dá para estilizar nem ler com contexto). */
const EST_FORMA_SUB = () => 'Vira saldo, não sai do caixa';
function estAjudaForma() {
  const k = dlg.querySelector('input[name="forma"]')?.value, el = dlg.querySelector('#eFormaAjuda'); if (!el || !FORMAS[k]) return;
  el.textContent = k === 'conta' ? 'Crédito do cliente: devolve como saldo na conta corrente do cliente e não sai do caixa.' : `${FORMAS[k].nome}: lança uma saída no caixa de hoje com o valor estornado.`;
}
/* "Saldo depois deste estorno", recalculado a cada tecla (em centavos). O leitor de tela recebe o texto só ao sair do campo. */
function estCalc() {
  const f = dlg.querySelector('form[data-form="estorno"]'), el = dlg.querySelector('#eSaldo'); if (!f || !el) return;
  const maxC = Number(f.dataset.maxc), n = parseMoney(f.elements.valor.value || ''), vC = isNaN(n) ? NaN : toC(n);
  let txt, over = false;
  if (isNaN(vC) || vC < 1) txt = 'Informe um valor a partir de R$ 0,01.';
  else if (vC > maxC) { txt = `Passa do máximo em ${brl(fromC(vC - maxC))}.`; over = true; }
  else if (vC === maxC) txt = 'Estorno total: o fechamento passa a Estornado e não sobra saldo.';
  else txt = `Saldo depois deste estorno: ${brl(fromC(maxC - vC))}`;
  el.textContent = txt; el.classList.toggle('over', over);
}
function estPasso(f, passo, pl) {
  const conf = passo === 'confirma', pc = dlg.querySelector('#eConfirma');
  f.dataset.passo = passo; dlg.querySelector('#eEdit').hidden = conf; pc.hidden = !conf;
  dlg.querySelector('#dlgTitle').textContent = conf ? 'Confirmar estorno' : f.dataset.titulo;
  dlg.querySelector('.dlg-foot').innerHTML = conf
    ? `<button type="button" class="btn ghost" data-act="est-voltar">Voltar e editar</button><button class="btn danger solid" type="submit">Confirmar estorno</button>`
    : `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger" type="submit">Revisar estorno</button>`;
  const e = dlg.querySelector('.err'); if (e) e.textContent = '';
  dlg.scrollTo?.({top: 0});
  if (conf) {
    const set = (id, t) => { dlg.querySelector(id).textContent = t; };
    set('#cVal', brl(fromC(pl.vC))); set('#cForma', FORMAS[pl.forma].nome + (pl.forma === 'conta' ? ' (vira saldo, não sai do caixa)' : ' (sai do caixa de hoje)'));
    set('#cMot', pl.motivo); set('#cSaldo', brl(fromC(pl.saldoC - pl.vC)));
    pc.focus();
  } else (isMobile() ? dlg.querySelector('#dlgTitle') : f.elements.valor).focus();
}
function dlgEstorno(fid) {
  const f = byId('fechamentos', fid);
  if (!f || f.status !== 'pago') { toast('Só dá para estornar um fechamento pago.'); return; }
  const max = saldoEstornavel(f), forma0 = Object.hasOwn(FORMAS, f.forma) ? f.forma : 'pix', titulo = `Estornar fechamento nº ${esc(f.numero)}`;
  openDlg(titulo, `<div id="eEdit" class="form-grid">
    <p class="est-resumo" id="eResumo"><span class="it">Total <b>${brl(f.total)}</b></span><span class="sep" aria-hidden="true"> · </span><span class="it">já estornado <b>${brl(fromC(estornadoC(f)))}</b></span><span class="sep" aria-hidden="true"> · </span><span class="it">máximo <b>${brl(max)}</b></span></p>
    <div class="field est-valor">
      <div class="between"><label for="eVal">Valor a estornar (R$)</label><button type="button" class="link" data-act="est-max">Usar o máximo</button></div>
      <div class="est-input"><input id="eVal" name="valor" inputmode="decimal" autocomplete="off" value="${esc(max.toFixed(2).replace('.', ','))}" placeholder="0,00" required data-act-input="est-calc" data-desc="eValAjuda eSaldo" aria-describedby="eValAjuda eSaldo">${ICON.edit}</div>
      <span class="hint" id="eValAjuda">Você pode editar. Já vem com o máximo (${brl(max)}); diminua para estornar só uma parte.</span>
      <span class="est-saldo" id="eSaldo"></span><span class="sr" id="eSaldoLive" role="status" aria-live="polite"></span>
    </div>
    <div class="field"><span class="lbl" id="eFormaLbl">Devolver como</span>
      <div class="paygrid compact" role="radiogroup" aria-labelledby="eFormaLbl" aria-describedby="eFormaAjuda">
        ${Object.entries(FORMAS).map(([k, x]) => `<button type="button" class="payopt" role="radio" aria-checked="${k === forma0}" tabindex="${k === forma0 ? 0 : -1}" data-act="forma" data-k="${esc(k)}"><b>${esc(x.nome)}</b>${k === 'conta' ? `<small>${EST_FORMA_SUB(k)}</small>` : ''}${k === f.forma ? '<small>Forma do pagamento</small>' : ''}</button>`).join('')}
      </div>
      <input type="hidden" name="forma" value="${esc(forma0)}">
      <p class="est-ajuda" id="eFormaAjuda" role="status"></p>
    </div>
    <div class="field"><label for="eMot">Motivo do estorno</label><textarea id="eMot" name="motivo" maxlength="200" required data-act-input="est-mot" data-desc="eMotAj" aria-describedby="eMotAj"></textarea><span class="hint" id="eMotAj">De 3 a 200 caracteres · <span id="eMotCont">0</span>/200</span></div>
  </div>
  <div id="eConfirma" role="group" aria-labelledby="dlgTitle" tabindex="-1" class="form-grid" hidden>
    <dl class="est-dl"><div><dt>Valor</dt><dd id="cVal"></dd></div><div><dt>Devolução</dt><dd id="cForma"></dd></div><div><dt>Motivo</dt><dd id="cMot"></dd></div><div><dt>Saldo do fechamento depois</dt><dd id="cSaldo"></dd></div></dl>
    <p class="est-aviso">Isso não pode ser desfeito.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger" type="submit">Revisar estorno</button>`, `data-form="estorno" data-id="${esc(f.id)}" data-maxc="${toC(max)}" data-titulo="${esc(titulo)}" data-passo="edita"`);
  estCalc(); estAjudaForma();
  if (!isMobile()) dlg.querySelector('#eVal').select();
}

/* ---------- Eventos (delegação) ---------- */
function act(fn) { try { tx(fn); render(); return true; } catch (e) { toast(e.message); dlgErr(e.message); return false; } }
/* U-21: menu fechado no celular sai da ordem de foco (CSS visibility); aberto, o resto da tela fica inert, o foco entra no menu e volta ao botão ao fechar */
let menuOrigem = null;
const setInertFora = on => { for (const el of document.querySelectorAll('.main,#detail')) el.inert = on; };
const openMenu = () => {
  menuOrigem = document.activeElement;
  $('#side').classList.add('open'); $('#scrim').classList.add('open');
  $('.menu-btn').setAttribute('aria-expanded', 'true');
  if (isMobile()) { setInertFora(true); $('#side .mi')?.focus(); }
};
const closeMenu = ({devolverFoco = true} = {}) => {
  const estavaAberto = $('#side').classList.contains('open');
  $('#side').classList.remove('open'); $('#scrim').classList.remove('open');
  $('.menu-btn').setAttribute('aria-expanded', 'false');
  setInertFora(false);
  if (estavaAberto && devolverFoco) (menuOrigem?.isConnected ? menuOrigem : $('.menu-btn')).focus();
};
function goDay(d) { const q = new URLSearchParams(route.q); q.set('d', d); location.hash = `#/${route.name}?${q}`; }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, ds = el.dataset;
  switch (a) {
    case 'menu': openMenu(); break;
    case 'close-menu': closeMenu(); break;
    case 'close-dlg': closeDlg(); break;
    case 'close-detail': detailSel = null; renderDetail(); break;
    case 'day': goDay(ds.d); break;
    case 'toggle-prof': filtroProfs.has(ds.id) ? filtroProfs.delete(ds.id) : filtroProfs.add(ds.id); render(); break;
    case 'open-comanda': e.stopPropagation(); openComanda(ds.c, ds.d); break;
    case 'open-comanda-route': location.hash = `#/comanda/${ds.c}/${ds.d}`; break;
    case 'slot': {
      if (e.target !== el) return;
      const y = e.offsetY, m = EXPEDIENTE.inicio + Math.floor((y / hourPx()) * 60 / 30) * 30;
      dlgAgendamento({d: ds.d, prof: ds.prof, inicio: Math.min(m, EXPEDIENTE.fim - 30)}); break;
    }
    case 'new-slot': e.stopPropagation(); dlgAgendamento({d: ds.d >= today() ? ds.d : today(), prof: ds.prof}); break;
    case 'new-ag': dlgAgendamento({d: ds.d && ds.d >= today() ? ds.d : today(), c: ds.c || ''}); break;
    case 'status': dlgStatus(ds.id); break;
    case 'set-status': if (act(() => mudarStatus(ds.id, ds.s))) { closeDlg(); toast(`Status: ${STATUS[ds.s].nome}`); } break;
    case 'del-ag': if (confirm('Excluir este item da comanda?')) act(() => { const x = byId('agendamentos', ds.id); if (x.fechamentoId) throw new Error('Item fechado não pode ser excluído.'); db.agendamentos = db.agendamentos.filter(y => y.id !== ds.id); }); break;
    case 'del-blk': e.stopPropagation(); if (confirm('Remover este bloqueio de agenda?')) act(() => { db.bloqueios = db.bloqueios.filter(b => b.id !== ds.id); }); break;
    case 'forma': escolherForma(el); break;
    case 'fechar-pendente': {
      const desc = parseMoney($('#fDesc').value || 0), g = parseMoney($('#fGorj').value || 0);
      if (!confirm('Fechar sem pagamento? O valor ficará como débito na conta do cliente.')) break;
      try { const f = tx(() => fechar({clienteId: ds.c, data: ds.d, desconto: desc, gorjeta: g, pagarAgora: false})); toast(`Fechamento nº ${f.numero} pendente`); location.hash = `#/cliente/${ds.c}?tab=fechamentos`; } catch (er) { $('#fErr').textContent = er.message; }
      break;
    }
    case 'caixa-filtro': caixaFiltro = ds.k; render(); break;
    case 'edit-inicial': dlgValor('Valor inicial do caixa', 'Valor em caixa na abertura (R$)', 'inicial', `data-d="${esc(ds.d)}"`, false, String(db.caixaInicial[ds.d] || '').replace('.', ',')); break;
    case 'new-mov': dlgMov(ds.d); break;
    case 'new-cli': dlgCliente(); break;
    case 'edit-cli': dlgCliente(ds.id); break;
    case 'add-credito': dlgValor('Adicionar crédito', 'Valor do crédito / sinal (R$)', 'credito', `data-id="${esc(ds.id)}"`, true); break;
    case 'estornar': dlgEstorno(ds.id); break;
    case 'est-max': { const i = el.closest('form').elements.valor; i.value = (Number(el.closest('form').dataset.maxc) / 100).toFixed(2).replace('.', ','); estCalc(); dlg.querySelector('#eSaldoLive').textContent = dlg.querySelector('#eSaldo').textContent; i.focus(); break; }
    case 'est-voltar': estPasso(el.closest('form'), 'edita'); break;
    case 'receber': dlgValor('Receber fechamento', 'Valor', 'receber', `data-id="${esc(ds.id)}"`, 'only'); break;
    case 'new-prof': dlgProf(); break;
    case 'edit-prof': dlgProf(ds.id); break;
    case 'pay-comm': dlgValor('Pagar comissões', 'Valor', 'paycomm', `data-id="${esc(ds.id)}"`, 'only'); break;
    case 'new-serv': dlgServ(); break;
    case 'edit-serv': dlgServ(ds.id); break;
    case 'del-serv': if (confirm('Desativar este serviço? Ele deixa de aparecer para novos agendamentos.') && act(() => { byId('servicos', ds.id).ativo = false; })) closeDlg(); break;
    case 'export': exportar(); break;
    case 'import': $('#fileIn').click(); break;
    case 'config': dlgConfig(); break;
    case 'export-bak': exportarBackupAutomatico(); break;
    case 'dismiss-lembrete': lembreteAdiado = true; renderAlertas(); break;
    case 'rescue-export': if (locked?.raw != null) baixar(locked.raw, `zion-agenda-dados-originais-${today()}.json`); break;
    case 'rescue-empty': comecarVazio(); break;
    case 'install': if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; $('#installBtn').hidden = true; } break;
  }
});
document.addEventListener('input', e => {
  const a = e.target.dataset.actInput; if (!a) return;
  if (a === 'recalc') recalcFech();
  if (a === 'est-calc') estCalc();
  if (a === 'est-mot') dlg.querySelector('#eMotCont').textContent = e.target.value.length;
  if (a === 'mask-tel') e.target.value = maskTel(e.target.value);
  if (a === 'busca-cli') $('#cliLista').innerHTML = listaClientes(e.target.value);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.act === 'pick-day' && t.value) goDay(t.value);
  if (t.dataset.actChange === 'ag-prof') $('#aServ').innerHTML = optionsServ(t.value);
  if (t.dataset.actInput === 'est-calc') dlg.querySelector('#eSaldoLive').textContent = dlg.querySelector('#eSaldo').textContent;
  if (t.id === 'aCli') $('#aNovoWrap').hidden = t.value !== '__novo';
});
document.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.form; if (!kind) return;
  e.preventDefault();
  const fd = new FormData(f), v = k => (fd.get(k) || '').toString().trim();
  try {
    switch (kind) {
      case 'agendar': {
        let cid = v('cliente');
        if (!cid) throw falha('Escolha o cliente.', 'cliente');
        if (!v('servico')) throw falha('Escolha um serviço.', 'servico');
        if (!isDate(v('data'))) throw falha('Data inválida.', 'data');
        if (v('data') < today()) throw falha('Não é possível agendar em data passada.', 'data');
        if (cid === '__novo') {
          if (v('novoNome').length < 3) throw falha('Informe o nome do novo cliente.', 'novoNome');
          if (!TEL_RE.test(v('novoTel'))) throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'novoTel');
          const dup = db.clientes.find(c => c.tel === v('novoTel'));
          if (dup) throw new Error(`Celular já cadastrado para ${dup.nome}.`);
        }
        // B-11: hoje em horário que já passou pede confirmação (como a decisão R5 da agenda genérica)
        if (v('data') === today() && Number(v('inicio')) < nowMin() && !confirm('Esse horário de hoje já passou. Agendar mesmo assim?')) return;
        // B-07: cliente novo e agendamento na mesma transação: se der conflito, nada é criado
        const ag = tx(() => {
          if (cid === '__novo') { cid = uid(); db.clientes.push({id: cid, nome: v('novoNome'), tel: v('novoTel'), obs: '', criadoEm: today()}); }
          return criarAgendamento({data: v('data'), clienteId: cid, profId: v('prof'), servicoId: v('servico'), inicio: Number(v('inicio')), status: v('status')});
        });
        closeDlg(); toast(`Agendado: ${hhmm(ag.inicio)} · ${byId('clientes', cid).nome}`);
        if (route.name === 'agenda' && (route.q.d || today()) !== ag.data) goDay(ag.data); else render();
        break;
      }
      case 'fechar': {
        const desc = parseMoney(v('desconto') || 0), g = parseMoney(v('gorjeta') || 0);
        if (isNaN(desc) || isNaN(g)) throw new Error('Valor inválido em desconto ou gorjeta (use até R$ 1.000.000.000,00).');
        const fc = tx(() => fechar({clienteId: f.dataset.c, data: f.dataset.d, desconto: desc, gorjeta: g, forma: fechForm.forma}));
        toast(`Fechamento nº ${fc.numero} pago · ${brl(fc.total)}`);
        location.hash = `#/comandas?d=${f.dataset.d}`;
        break;
      }
      case 'cliente': {
        if (v('nome').length < 3) throw new Error('Nome deve ter ao menos 3 caracteres.');
        if (!TEL_RE.test(v('tel'))) throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'tel');
        const dup = db.clientes.find(c => c.tel === v('tel') && c.id !== f.dataset.id);
        if (dup) throw new Error(`Celular já cadastrado para ${dup.nome}.`);
        if (f.dataset.id) { tx(() => Object.assign(byId('clientes', f.dataset.id), {nome: v('nome'), tel: v('tel'), obs: v('obs')})); closeDlg(); render(); toast('Cliente atualizado'); }
        else { const id = uid(); tx(() => db.clientes.push({id, nome: v('nome'), tel: v('tel'), obs: v('obs'), criadoEm: today()})); closeDlg(); location.hash = `#/cliente/${id}`; toast('Cliente cadastrado'); }
        break;
      }
      case 'prof': {
        const com = Number(v('comissao'));
        if (v('nome').length < 2) throw falha('Informe o nome.', 'nome');
        if (!(com >= 0 && com <= 100)) throw new Error('Comissão deve ficar entre 0 e 100%.');
        const cor = hex(v('cor')), dados = {nome: v('nome'), area: v('area'), comissao: com, cor, atende: v('atende') === '1'};
        tx(() => {
          if (f.dataset.id) Object.assign(byId('profissionais', f.dataset.id), dados);
          else db.profissionais.push({id: uid(), ...dados, anel: cor, bg: '#f7f7f9', ativo: true});
        });
        if (!f.dataset.id) filtroProfs = null;
        closeDlg(); render(); toast('Profissional salvo'); break;
      }
      case 'serv': {
        const preco = parseMoney(v('preco')), profs = fd.getAll('profs');
        if (v('nome').length < 2 || !v('categoria')) throw new Error('Preencha nome e categoria.');
        if (!(preco > 0 && preco <= 1e6)) throw new Error('Preço deve ser maior que zero e de até R$ 1.000.000,00.');
        if (!profs.length) throw new Error('Escolha ao menos um profissional.');
        const dados = {nome: v('nome'), categoria: v('categoria'), preco, duracao: Number(v('duracao')), profs};
        tx(() => { if (f.dataset.id) Object.assign(byId('servicos', f.dataset.id), dados); else db.servicos.push({id: uid(), ...dados, ativo: true}); });
        closeDlg(); render(); toast('Serviço salvo'); break;
      }
      case 'mov': {
        const val = parseMoney(v('valor'));
        if (v('titulo').length < 3) throw new Error('Descreva o lançamento.');
        if (!(val > 0)) throw new Error(isNaN(val) ? MSG_LIMITE : 'Valor deve ser maior que zero.');
        if (!['entrada', 'saida'].includes(v('tipo')) || !Object.hasOwn(FORMAS, v('forma'))) throw new Error('Tipo ou forma inválidos.');
        tx(() => db.movimentos.push({id: uid(), data: cleanDate(f.dataset.d), hora: nowHHMM(), tipo: v('tipo'), cat: v('tipo') === 'entrada' ? 'Entrada' : 'Saída', titulo: v('titulo'), desc: `Por: ${autor()}`, valor: val, forma: v('forma')}));
        closeDlg(); render(); toast('Lançamento registrado'); break;
      }
      case 'inicial': {
        const val = parseMoney(v('valor') || 0);
        if (!(val >= 0)) throw new Error(MSG_LIMITE);
        tx(() => { db.caixaInicial[cleanDate(f.dataset.d)] = val; });
        closeDlg(); render(); break;
      }
      case 'credito': tx(() => addCreditoCliente(f.dataset.id, parseMoney(v('valor')), v('forma'))); closeDlg(); render(); toast('Crédito adicionado'); break;
      case 'estorno': {
        if (f.dataset.passo === 'confirma' && f.dataset.enviando) return; // QA-B-04: trava de reentrada (dois submits seguidos)
        const dados = {valor: parseMoney(v('valor')), forma: v('forma'), motivo: v('motivo')};
        const pl = planejarEstorno(f.dataset.id, dados); // valida tudo antes de pedir a confirmação
        if (f.dataset.passo !== 'confirma') { estPasso(f, 'confirma', pl); return; } // passo 2: conferir dentro do diálogo
        f.dataset.enviando = '1'; dlg.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = true; });
        tx(() => estornar(f.dataset.id, dados)); // a trava só cai se falhar; em caso de sucesso o diálogo fecha
        closeDlg(); render(); toast(`Estorno de ${brl(fromC(pl.vC))} registrado`); break;
      }
      case 'receber': tx(() => receberPendente(f.dataset.id, v('forma'))); closeDlg(); render(); toast('Fechamento quitado'); break;
      case 'paycomm': tx(() => pagarComissoes(f.dataset.id, v('forma'))); closeDlg(); render(); toast('Comissões pagas'); break;
      case 'config': {
        if (v('estabelecimento').length < 2) throw new Error('Informe o nome do estabelecimento.');
        tx(() => { db.config = {estabelecimento: v('estabelecimento').slice(0, 60), usuario: v('usuario').slice(0, 60)}; });
        closeDlg(); render(); toast('Identificação salva'); break;
      }
    }
  } catch (er) {
    if (f.dataset.enviando) { delete f.dataset.enviando; dlg.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = false; }); }
    if (er.falhaGravacao) toast(er.message); // B-06: falha de gravação nunca passa em silêncio (e há o aviso fixo no topo)
    if (kind === 'fechar') $('#fErr').textContent = er.message; else dlgErr(er.message, er.campo);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open) closeMenu(); });

/* ---------- Backup ---------- */
function baixar(texto, nome) {
  const blob = new Blob([texto], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportar() {
  if (locked) { if (locked.raw != null) baixar(locked.raw, `zion-agenda-dados-originais-${today()}.json`); return; }
  baixar(JSON.stringify(db, null, 2), `zion-agenda-backup-${today()}.json`);
  gravarMeta({lastBackup: new Date().toISOString()});
  lembreteAdiado = true; renderAlertas(); toast('Backup exportado');
}
function exportarBackupAutomatico() {
  try {
    const b = JSON.parse(localStorage.getItem(BAK_KEY));
    baixar(typeof b.dados === 'string' ? b.dados : JSON.stringify(b.dados), `zion-agenda-copia-automatica-${String(b.em).slice(0, 10)}.json`);
  } catch { toast('Nenhuma cópia automática disponível.'); }
}
/* N-03: lembrete discreto se o último backup tem mais de 7 dias (ou, sem nenhum, desde o primeiro uso com dados) */
function lembreteBackup() {
  if (locked || lembreteAdiado) return false;
  if (!(db.clientes.length || db.agendamentos.length || db.movimentos.length)) return false;
  const m = lerMeta(), ref = m.lastBackup ? m.lastBackup.slice(0, 10) : m.since;
  if (!isDate(ref)) return false;
  const [y1, m1, d1] = ref.split('-').map(Number), [y2, m2, d2] = today().split('-').map(Number);
  return (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5 > 7;
}
function renderAlertas() {
  const el = $('#alertas'); if (!el) return;
  let html = '';
  if (saveFailed && !locked) html = `<div class="alerta erro" role="alert"><span class="grow"><b>Não foi possível salvar no aparelho.</b> As últimas alterações podem se perder ao recarregar. Exporte um backup agora.</span><button class="btn ghost" data-act="export">Exportar backup</button></div>`;
  else if (lembreteBackup()) html = `<div class="alerta" role="status"><span class="grow">Faz mais de 7 dias desde o último backup.</span><button class="link" data-act="export">Exportar backup</button><button class="link muted" data-act="dismiss-lembrete">Depois</button></div>`;
  el.innerHTML = html;
}
/* S-04/B-04: valida o backup INTEIRO, guarda cópia da base atual, só então troca; reverte se a tela não renderizar. */
async function restaurar(file) {
  if (file.size > 20e6) throw new Error('Arquivo grande demais para ser um backup do ZION Agenda.');
  let novo;
  try { novo = validarDb(JSON.parse(await file.text())); }
  catch (er) { throw new Error(er instanceof DadosInvalidos ? `Backup recusado: ${er.message}. Nada foi alterado.` : 'Arquivo de backup inválido. Nada foi alterado.'); }
  const resumo = `${novo.clientes.length} clientes, ${novo.agendamentos.length} agendamentos, ${novo.fechamentos.length} fechamentos`;
  if (!confirm(`Restaurar este backup (${resumo})?\n\nTODOS os dados atuais serão substituídos. Antes, uma cópia da base atual é guardada automaticamente no aparelho.`)) return;
  const dbAntes = db, lockAntes = locked;
  if (!lockAntes && !backupAutomatico('antes-de-restaurar')) {
    if (!confirm('Não há espaço para a cópia automática. Baixar agora uma cópia da base atual e continuar?')) return;
    exportar();
  }
  const reverter = () => {
    db = dbAntes; locked = lockAntes;
    try { if (lockAntes && lockAntes.raw != null) { localStorage.setItem(KEY, lockAntes.raw); revCarregada = revDe(lockAntes.raw); } else if (!lockAntes) { revCarregada = revDe(localStorage.getItem(KEY)); gravarBase(dbAntes); } } catch { /* o backup automático e o resgate continuam guardados */ }
  };
  db = novo; locked = null;
  if (!save()) {
    if (conflitoAba) throw new Error(MSG_OUTRA_ABA); // os dados já foram recarregados da outra aba: nada a reverter
    reverter(); throw new Error('Não foi possível salvar o backup no aparelho. A base anterior foi mantida.'); }
  try { filtroProfs = null; detailSel = null; render(); }
  catch (er) { console.error(er); reverter(); renderSafe(); throw new Error('O backup não pôde ser exibido. A base anterior foi restaurada.'); }
  toast('Backup restaurado');
}
$('#fileIn').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { await restaurar(file); } catch (er) { toast(er.message); }
});
function comecarVazio() {
  if (!locked) return;
  if (!confirm('Começar com uma base vazia? O conteúdo original NÃO é apagado: continua guardado no aparelho e pode ser exportado.')) return;
  if (locked.raw != null && !locked.resgate) baixar(locked.raw, `zion-agenda-dados-originais-${today()}.json`);
  const l = locked; locked = null; db = emptyDb();
  if (!save()) { locked = l; db = emptyDb(); toast('Não foi possível gravar. Nada foi alterado.'); return; }
  renderSafe();
}
/* B-02: dados de exemplo só atrás de ?demo=1, com confirmação e cópia automática antes */
function carregarDemo() {
  if (locked) return;
  if (db.clientes.length || db.agendamentos.length || db.movimentos.length) {
    if (!confirm('MODO DEMONSTRAÇÃO: isto substitui TODOS os dados atuais por dados fictícios. Uma cópia da base atual é guardada antes. Continuar?')) return;
    if (!backupAutomatico('antes-da-demo')) { toast('Sem espaço para a cópia de segurança. Exporte um backup antes.'); return; }
  }
  const antes = db;
  try { seed(); if (!save()) throw new Error('save'); filtroProfs = null; detailSel = null; renderSafe(); toast('Dados de exemplo carregados'); }
  catch (er) { if (!conflitoAba) db = antes; toast('Não foi possível carregar os dados de exemplo. Nada foi alterado.'); }
}

/* ---------- PWA ---------- */
let deferredPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- boot ---------- */
load();
/* QA-B-05: outra aba gravou -> esta recarrega (a aba parada não fica com dados velhos nem sobrescreve depois) */
addEventListener('storage', e => {
  if (e.storageArea !== localStorage || e.key !== KEY || e.newValue === null || locked) return;
  if (revDe(e.newValue) === revCarregada) return;
  recarregarDeOutraAba();
  toast('Dados atualizados: outra aba fez uma alteração.');
});
addEventListener('hashchange', renderSafe);
let lastWide = isWide(), lastHour = hourPx();
addEventListener('resize', () => { if (!isMobile()) closeMenu({devolverFoco: false}); if (isWide() !== lastWide || hourPx() !== lastHour) { lastWide = isWide(); lastHour = hourPx(); renderSafe(); } });
/* U-20: a cada 60 s só a linha "agora" anda quando o foco está na grade; fora dela o redesenho preserva foco e rolagem */
setInterval(() => {
  if (route.name !== 'agenda' || dlg.open || locked) return;
  if ($('#agendaScroll')?.contains(document.activeElement)) {
    const n = $('.nowline'); if (n) n.style.top = ((nowMin() - EXPEDIENTE.inicio) / 60) * hourPx() + 'px';
    return;
  }
  renderSafe();
}, 60000);
if (!locked) { const m = lerMeta(); if (!m.since) gravarMeta({since: today()}); }
renderSafe();
// T-04: pede armazenamento persistente (o navegador pode apagar dados do site sob pressão de espaço)
try { navigator.storage?.persist?.().catch(() => {}); } catch { /* sem suporte */ }
if (new URLSearchParams(location.search).get('demo') === '1') {
  history.replaceState(null, '', location.pathname + location.hash);
  setTimeout(carregarDemo, 0);
}
