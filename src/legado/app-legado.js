// Legado da migração hexagonal (SPEC-001): o antigo app.js, carregado como módulo. Será esvaziado etapa a etapa e apagado na etapa 12.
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
const uid = () => {
  if (globalThis.crypto?.getRandomValues) {
    const b = crypto.getRandomValues(new Uint8Array(9));
    let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
};
const TEL_RE = /^\(\d{2}\) 9?\d{4}-\d{4}$/;
function maskTel(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
const formaValida = k => typeof k === 'string' && Object.hasOwn(FORMAS, k);
const formaNome = k => esc(formaValida(k) ? FORMAS[k].nome : '');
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
  block: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
  trash: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  archive: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/></svg>',
  install: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 8v7M9 12l3 3 3-3"/></svg>',
  shield: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5.5c0 4.4 2.9 8 7 9.5 4.1-1.5 7-5.1 7-9.5V6z"/><path d="M9.2 12l2 2 3.6-3.8"/></svg>',
  lock: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2"/></svg>',
  info: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.1"/></svg>',
  table: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/></svg>',
  chev: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px;color:var(--text-disabled)"><path d="M9 6l6 6-6 6"/></svg>'
};

/* ---------- constantes de domínio ---------- */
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
let APP_VERSION = '';               // vem do src/program.js (fonte única da versão), injetado por configurar()
const SCHEMA = 5;                   // versão do esquema dos dados, gravada em db.v (B-13)
const KEY = 'zion-agenda.v1';       // chave de dados (T-04); o esquema real fica em db.v
const OLD_KEY = 'studioAgenda.v1';  // chave antiga: migrada automaticamente e só então removida
const BAK_KEY = 'zion-agenda.bak';  // cópia automática antes de operações destrutivas (restaurar, demo, migração)
const META_KEY = 'zion-agenda.meta';
const RESCUE_PREFIX = 'zion-agenda.corrompido.';
let db;
let revCarregada = 0;   // revisão dos dados que ESTA aba carregou/gravou por último (proteção contra duas abas, QA-B-05)
let conflitoAba = false; // o último save() foi recusado porque outra aba gravou antes
const MSG_OUTRA_ABA = 'Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação.';
let locked = null;       // {motivo, raw, erro, resgate}: leitura falhou, gravações bloqueadas (B-03)
let saveFailed = false;  // última gravação falhou (B-06)
let oldPendente = false; // chave antiga ainda a remover
let lembreteAdiado = false;
/* v0.5.0: frequência do lembrete de backup, em dias (0 = desligado). O padrão (7) é o comportamento das versões anteriores. */
const LEMBRETE_OPCOES = [0, 7, 15, 30];
const LEMBRETE_PADRAO = 7;

/* RN-11: horário de funcionamento. dias[0] = domingo ... dias[6] = sábado (Date.getDay). Faixas em minutos desde 00:00, [início, fim).
   Cada dia: aberto, entrada, almoço opcional [início, fim] e saída (fechamento), em minutos desde 00:00. Faixas atendíveis: entrada–almoço e almoço–saída.
   O padrão é o comportamento da v0.3.0: 08:00-20:00 todos os dias, sem almoço, grade de 15 min. */
const PASSOS_GRADE = [15, 30, 60];
const PERIODOS_COMISSAO = {semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal'};
const horarioPadrao = () => ({passo: 15, dias: Array.from({length: 7}, () => ({aberto: true, entrada: 8 * 60, almoco: null, saida: 20 * 60}))});
function emptyDb() {
  return {v: SCHEMA, seq: 0, config: {estabelecimento: 'ZION', usuario: '', horario: horarioPadrao(), comissaoPeriodo: 'mensal', lembreteBackupDias: LEMBRETE_PADRAO, seguranca: segurancaPadrao()}, profissionais: [], servicos: [], clientes: [], agendamentos: [], bloqueios: [], fechamentos: [], movimentos: [], contaCliente: [], comissoes: [], regrasComissao: [], caixaInicial: {}};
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
  lista: max => v => Array.isArray(v) && v.length <= max, // só o formato da lista; cada item é limpo em limparEstornos
  pct: v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 && Math.round(v * 100) / 100 === v, // percentual com até 2 casas
  pctOuNulo: v => v === null || V.pct(v),
  diasSemana: v => Array.isArray(v) && v.length <= 7 && v.every(x => Number.isInteger(x) && x >= 0 && x <= 6) && new Set(v).size === v.length,
  almocoOuNulo: v => v === null || (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] <= 1440 && v[0] < v[1])
};
const DIN = V.num(-LIMITE_DINHEIRO, LIMITE_DINHEIRO);
const DIN_POS = V.num(0, LIMITE_DINHEIRO);
// campo: [validador, padrão]. Sem padrão = obrigatório.
const ESQUEMA = {
  profissionais: {id: [V.id], nome: [V.txt(120)], area: [V.txt(60)], cor: [V.cor], anel: [V.cor], bg: [V.cor], comissao: [V.num(0, 100)], atende: [V.bool], ativo: [V.bool], folgaDias: [V.diasSemana, []], almoco: [V.almocoOuNulo, null]}, // v4 (RN-34): folga e almoço fixos, recorrentes
  servicos: {id: [V.id], categoria: [V.txt(80)], nome: [V.txt(120)], preco: [V.num(0, 1e6)], duracao: [V.int(1, 1440)], profs: [V.ids], ativo: [V.bool]},
  clientes: {id: [V.id], nome: [V.txt(120)], tel: [V.txt(30)], obs: [V.txt(5000), ''], criadoEm: [V.dataOuVazia, '']},
  // v4: comissaoPct é o % de comissão congelado quando o item fecha (RN-33; nulo = item aberto ou fechado antes da v0.4.0)
  agendamentos: {id: [V.id], data: [V.data], clienteId: [V.id], profId: [V.id], servicoId: [V.id], inicio: [V.int(0, 1439)], duracao: [V.int(1, 1440)], preco: [V.num(0, 1e6)], status: [V.em(Object.keys(STATUS))], obs: [V.txt(2000), ''], fechamentoId: [V.idOuNulo, null], comissaoPct: [V.pctOuNulo, null]},
  bloqueios: {id: [V.id], data: [V.data], profId: [V.id], inicio: [V.int(0, 1440)], fim: [V.int(0, 1440)], motivo: [V.txt(200), '']},
  fechamentos: {id: [V.id], numero: [V.txt(12)], data: [V.data], hora: [V.hora], clienteId: [V.id], dataAtendimento: [V.data], itens: [V.ids], subtotal: [DIN_POS], desconto: [DIN_POS], gorjeta: [DIN_POS], total: [DIN_POS], forma: [V.formaOuNula], status: [V.em(['pago', 'pendente', 'estornado'])], estornos: [V.lista(500), []]},
  movimentos: {id: [V.id], data: [V.data], hora: [V.hora], tipo: [V.em(['entrada', 'saida'])], cat: [V.txt(60)], titulo: [V.txt(200)], desc: [V.txt(300), ''], valor: [DIN_POS], forma: [V.em(Object.keys(FORMAS))]},
  contaCliente: {id: [V.id], clienteId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], por: [V.txt(120), ''], valor: [DIN], forma: [V.formaOuNula, null]},
  comissoes: {id: [V.id], profId: [V.id], data: [V.data], hora: [V.hora], desc: [V.txt(300)], ref: [V.txt(300), ''], cliente: [V.txt(120), ''], valor: [DIN]},
  // v4 (RN-32): % específico de um profissional para um serviço; sobrepõe o % padrão do profissional
  regrasComissao: {id: [V.id], profId: [V.id], servicoId: [V.id], pct: [V.pct]}
};
// RN-10: cada estorno guardado no fechamento
const ESQUEMA_ESTORNO = {id: [V.id], data: [V.data], hora: [V.hora], valor: [V.num(0.01, 1e9)], forma: [V.em(Object.keys(FORMAS))], motivo: [V.motivo], por: [V.txt(120), ''], comissoes: [V.lista(50), []]};
const ESQUEMA_COM_ESTORNO = {profId: [V.id], valor: [V.num(0.01, 1e9)]}; // v4: comissão devolvida por profissional neste estorno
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
  const estornos = f.estornos.map((e, j) => { const x = limparItem(e, ESQUEMA_ESTORNO, `${onde}.estornos[${j}]`); x.comissoes = x.comissoes.map((c, k) => limparItem(c, ESQUEMA_COM_ESTORNO, `${onde}.estornos[${j}].comissoes[${k}]`)); return x; });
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
  {de: 2, aplicar: d => ({...d, v: 3, fechamentos: Array.isArray(d.fechamentos) ? d.fechamentos.map(f => (f && typeof f === 'object' && !Array.isArray(f) ? {...f, estornos: f.estornos ?? []} : f)) : d.fechamentos})},
  // v3 -> v4 (v0.4.0): horário de funcionamento e periodicidade (padrões = comportamento antigo), folga/almoço fixos do profissional,
  // % de comissão congelado (nulo nos itens já fechados: o que valeu na época está nos lançamentos de comissão) e regras de comissão.
  {de: 3, aplicar: d => {
    const cada = (l, fn) => (Array.isArray(l) ? l.map(x => (x && typeof x === 'object' && !Array.isArray(x) ? fn(x) : x)) : l);
    const cfg = d.config && typeof d.config === 'object' && !Array.isArray(d.config) ? {...d.config, horario: d.config.horario ?? horarioPadrao(), comissaoPeriodo: d.config.comissaoPeriodo ?? 'mensal'} : d.config;
    return {...d, v: 4, config: cfg,
      profissionais: cada(d.profissionais, p => ({...p, folgaDias: p.folgaDias ?? [], almoco: p.almoco ?? null})),
      agendamentos: cada(d.agendamentos, a => ({...a, comissaoPct: a.comissaoPct ?? null})),
      regrasComissao: d.regrasComissao ?? []};
  }},
  // v4 -> v5 (v0.5.0): frequência do lembrete de backup (7 dias = comportamento antigo) e estado do bloqueio do app (desligado).
  {de: 4, aplicar: d => {
    const cfg = d.config && typeof d.config === 'object' && !Array.isArray(d.config) ? {...d.config, lembreteBackupDias: d.config.lembreteBackupDias ?? LEMBRETE_PADRAO, seguranca: d.config.seguranca ?? segurancaPadrao()} : d.config;
    return {...d, v: 5, config: cfg};
  }}
];
/* RN-11: confere o horário de funcionamento inteiro (passo da grade, 7 dias, faixas ordenadas e sem sobreposição). */
function limparHorario(h) {
  if (!h || typeof h !== 'object' || Array.isArray(h)) invalido('horário de funcionamento inválido');
  if (!PASSOS_GRADE.includes(h.passo)) invalido('horário de funcionamento: intervalo da grade deve ser 15, 30 ou 60 min');
  if (!Array.isArray(h.dias) || h.dias.length !== 7) invalido('horário de funcionamento: faltam os 7 dias da semana');
  const dias = h.dias.map((dia, i) => {
    if (!dia || typeof dia !== 'object' || typeof dia.aberto !== 'boolean' || !V.int(0, 1440)(dia.entrada) || !V.int(0, 1440)(dia.saida) || dia.entrada >= dia.saida) invalido(`horário de funcionamento: dia ${i} inválido`);
    const al = dia.almoco ?? null;
    if (!V.almocoOuNulo(al) || (al && (al[0] <= dia.entrada || al[1] >= dia.saida))) invalido(`horário de funcionamento: almoço inválido no dia ${i}`);
    return {aberto: dia.aberto, entrada: dia.entrada, almoco: al ? [al[0], al[1]] : null, saida: dia.saida};
  });
  return {passo: h.passo, dias};
}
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
  if (!Object.hasOwn(PERIODOS_COMISSAO, cfg.comissaoPeriodo)) invalido('periodicidade das comissões inválida');
  if (!LEMBRETE_OPCOES.includes(cfg.lembreteBackupDias)) invalido('frequência do lembrete de backup inválida (use 0, 7, 15 ou 30 dias)');
  out.config = {estabelecimento: cfg.estabelecimento || 'ZION', usuario: cfg.usuario || '', horario: limparHorario(cfg.horario), comissaoPeriodo: cfg.comissaoPeriodo, lembreteBackupDias: cfg.lembreteBackupDias, seguranca: limparSeguranca(cfg.seguranca)};
  for (const [col, esq] of Object.entries(ESQUEMA)) {
    const lista = d[col] ?? [];
    if (!Array.isArray(lista) || lista.length > 200000) invalido(`"${col}" inválido`);
    out[col] = lista.map((it, i) => limparItem(it, esq, `${col}[${i}]`));
    if (new Set(out[col].map(x => x.id)).size !== out[col].length) invalido(`"${col}" tem ids repetidos`);
  }
  out.fechamentos = out.fechamentos.map((f, i) => limparEstornos(f, `fechamentos[${i}]`)); // copia limpa (e nova) da lista de estornos
  out.bloqueios.forEach((b, i) => { if (b.inicio >= b.fim) invalido(`bloqueios[${i}]: fim deve ser depois do início`); });
  const ci = d.caixaInicial ?? {};
  if (!ci || typeof ci !== 'object' || Array.isArray(ci) || Object.keys(ci).length > 50000) invalido('"caixaInicial" inválido');
  for (const [k, v] of Object.entries(ci)) { if (!isDate(k) || !V.num(0, 1e9)(v)) invalido('"caixaInicial" inválido'); out.caixaInicial[k] = v; }
  // integridade referencial: o que a tela dereferencia sem checar
  const ids = col => new Set(out[col].map(x => x.id));
  const cli = ids('clientes'), prof = ids('profissionais'), srv = ids('servicos'), ag = ids('agendamentos'), fech = ids('fechamentos');
  const refs = [['agendamentos', 'clienteId', cli], ['agendamentos', 'profId', prof], ['agendamentos', 'servicoId', srv], ['bloqueios', 'profId', prof],
    ['fechamentos', 'clienteId', cli], ['contaCliente', 'clienteId', cli], ['comissoes', 'profId', prof]];
  refs.push(['regrasComissao', 'profId', prof], ['regrasComissao', 'servicoId', srv]);
  for (const [col, campo, set] of refs) out[col].forEach((x, i) => { if (!set.has(x[campo])) invalido(`${col}[${i}]: "${campo}" aponta para um registro que não existe`); });
  out.agendamentos.forEach((x, i) => { if (x.fechamentoId !== null && !fech.has(x.fechamentoId)) invalido(`agendamentos[${i}]: "fechamentoId" aponta para um fechamento que não existe`); });
  out.fechamentos.forEach((x, i) => {
    if (x.itens.some(id => !ag.has(id))) invalido(`fechamentos[${i}]: "itens" aponta para um agendamento que não existe`);
    x.estornos.forEach((e, j) => { if (e.comissoes.some(c => !prof.has(c.profId))) invalido(`fechamentos[${i}].estornos[${j}]: "profId" aponta para um profissional que não existe`); });
  });
  out.servicos.forEach((x, i) => { if (x.profs.some(id => !prof.has(id))) invalido(`servicos[${i}]: "profs" aponta para um profissional que não existe`); });
  if (new Set(out.fechamentos.map(f => f.numero)).size !== out.fechamentos.length) invalido('"fechamentos" tem números repetidos');
  const maxNum = out.fechamentos.reduce((m, f) => (/^\d+$/.test(f.numero) ? Math.max(m, Number(f.numero)) : m), 0);
  if (maxNum > out.seq) out.seq = maxNum;
  if (new Set(out.regrasComissao.map(r => r.profId + '|' + r.servicoId)).size !== out.regrasComissao.length) invalido('"regrasComissao" tem regra repetida para o mesmo profissional e serviço');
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
const NOME_DIA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MOTIVO_BLOQUEIO_PADRAO = 'Ausência';
const nomeDe = x => byId('clientes', x.clienteId)?.nome ?? ''; // nome do cliente do agendamento ou do fechamento

// RN-11: horário de funcionamento por dia da semana (aberto/fechado, uma ou mais faixas) e intervalo da grade
const passoGrade = () => db.config.horario.passo;
const faixasDoDia = data => { const d = db.config.horario.dias[dateObj(data).getDay()]; return !d.aberto ? [] : d.almoco ? [[d.entrada, d.almoco[0]], [d.almoco[1], d.saida]] : [[d.entrada, d.saida]]; };
const fmtFaixas = fx => fx.map(([i, e]) => `${hhmm(i)}–${hhmm(e)}`).join(' e ');
function foraDoHorario(data, ini, fim) {
  const fx = faixasDoDia(data);
  if (!fx.length) return `Fechado neste dia (${NOME_DIA[dateObj(data).getDay()]}).`;
  return fx.some(([a, b]) => ini >= a && fim <= b) ? null : `Fora do expediente (${fmtFaixas(fx)}).`;
}
/* Janela da grade do dia: as faixas do dia (dia fechado: o menor e o maior horário da semana) ESTENDIDA para cobrir qualquer
   agendamento ou bloqueio já gravado, para que nada fique invisível depois de mudar o horário (RN-11). Alinhada em horas cheias. */
function janelaDoDia(data) {
  let fx = faixasDoDia(data);
  if (!fx.length) fx = db.config.horario.dias.flatMap(d => !d.aberto ? [] : d.almoco ? [[d.entrada, d.almoco[0]], [d.almoco[1], d.saida]] : [[d.entrada, d.saida]]);
  if (!fx.length) fx = [[8 * 60, 20 * 60]];
  let ini = Math.min(...fx.map(f => f[0])), fim = Math.max(...fx.map(f => f[1]));
  for (const a of db.agendamentos) if (a.data === data) { ini = Math.min(ini, a.inicio); fim = Math.max(fim, a.inicio + a.duracao); }
  for (const b of db.bloqueios) if (b.data === data) { ini = Math.min(ini, b.inicio); fim = Math.max(fim, b.fim); }
  return {ini: Math.floor(ini / 60) * 60, fim: Math.min(1440, Math.ceil(fim / 60) * 60)};
}
// pontos de início possíveis no dia (faixas abertas, de passo em passo)
function iniciosDoDia(data) {
  const out = [], p = passoGrade();
  for (const [a, b] of faixasDoDia(data)) for (let m = a; m < b; m += p) out.push(m);
  return out;
}
function salvarHorario(h) {
  if (!h || !PASSOS_GRADE.includes(h.passo)) throw falha('Escolha o intervalo da grade: 15, 30 ou 60 minutos.', 'passo');
  if (!Array.isArray(h.dias) || h.dias.length !== 7) throw new Error('Horário incompleto: faltam dias da semana.');
  const ok = Number.isInteger, hh = m => (ok(m) ? hhmm(m) : '?');
  const dias = h.dias.map((d, i) => {
    const nome = NOME_DIA[i], {entrada, saida} = d, al = d.almoco ?? null;
    if (d.aberto) {
      if (!ok(entrada) || !ok(saida)) throw new Error(`${nome}: preencha a entrada e o fechamento, ou marque o dia como fechado.`);
      if (entrada < 0 || saida > 1440 || entrada >= saida) throw new Error(`${nome}: o fechamento (${hh(saida)}) deve ser depois da entrada (${hh(entrada)}), no mesmo dia.`);
      if (al) {
        if (!ok(al[0]) || !ok(al[1])) throw new Error(`${nome}: preencha o início e o fim do almoço, ou retire o almoço.`);
        if (al[0] >= al[1]) throw new Error(`${nome}: o fim do almoço (${hh(al[1])}) deve ser depois do início (${hh(al[0])}).`);
        if (al[0] <= entrada || al[1] >= saida) throw new Error(`${nome}: o almoço deve ficar entre a entrada (${hh(entrada)}) e o fechamento (${hh(saida)}).`);
      }
      for (const m of [entrada, saida, ...(al || [])]) if (m % h.passo) throw new Error(`${nome}: os horários devem ser múltiplos de ${h.passo} min (intervalo da grade).`);
    }
    // dia fechado guarda os valores anteriores (ou o padrão) para o caso de reabrir
    const v = d.aberto ? {entrada, saida, almoco: al ? [al[0], al[1]] : null} : {entrada: ok(entrada) && ok(saida) && entrada < saida ? entrada : 8 * 60, saida: ok(entrada) && ok(saida) && entrada < saida ? saida : 20 * 60, almoco: null};
    return {aberto: !!d.aberto, ...v};
  });
  db.config.horario = limparHorario({passo: h.passo, dias});
  return db.config.horario;
}
function salvarPeriodoComissao(tipo) {
  if (!Object.hasOwn(PERIODOS_COMISSAO, tipo)) throw new Error('Escolha semanal, quinzenal ou mensal.');
  db.config.comissaoPeriodo = tipo;
}
function salvarLembreteBackup(dias) {
  if (!LEMBRETE_OPCOES.includes(dias)) throw new Error('Escolha 7, 15 ou 30 dias, ou desligue o lembrete.');
  db.config.lembreteBackupDias = dias;
}

/* ===== Bloqueio do app e backup com senha (v0.5.0 parte 2, Pedro) =====
   DECISÕES DE SEGURANÇA (ver relatório e MANUAL):
   - O PIN é uma TRAVA DE TELA, não cifra os dados guardados. Com 10^6 combinações, uma chave derivada do PIN seria quebrada offline
     em horas por quem copiasse o armazenamento; prometer "dados cifrados" seria falso, e esquecer o PIN destruiria os dados. A cifra
     forte fica no BACKUP COM SENHA (senha livre, escolhida por quem exporta). Cifra dos dados em repouso: ver ADR-007 (backlog).
   - O estado do bloqueio fica em localStorage "zion-agenda.seg", FORA de db e do backup: o verificador do PIN (alvo de força bruta de
     10^6) nunca vai para arquivo de backup, e restaurar um backup nunca liga, desliga nem derruba o PIN. db.config.seguranca fica
     reservado e sempre {ativo:false} (o validador descarta o resto: um PIN em claro num backup é descartado, nunca gravado).
   - PIN: PBKDF2-SHA256, 600.000 iterações, sal de 16 bytes; guarda só sal, iterações e hash. Nunca o PIN.
   - Tentativas: a 5a falha seguida impõe espera (30 s, 1, 5, 15, 30 min). O contador é gravado ANTES de conferir (fechar a aba no meio
     da conferência não zera). Nunca apaga dados sozinho. Só um acerto zera.
   - Esqueci o PIN: sem porta dos fundos. O único caminho é apagar TUDO deste aparelho (inclusive cópia automática e resgates) e importar um backup.
   - Biometria: WebAuthn, autenticador da plataforma, userVerification "required". É atalho da tranca (o celular diz sim ou não); não cifra nada.
   - Backup cifrado: PBKDF2-SHA256 1.000.000 iterações, AES-256-GCM, sal 16 B, IV 12 B, cabeçalho autenticado (AAD), formato versionado. */
function segurancaPadrao() { return {ativo: false}; }
function limparSeguranca(s) { // reservado: o estado real do bloqueio fica em SEG_KEY (por aparelho), nunca no db nem no backup
  if (!s || typeof s !== 'object' || Array.isArray(s) || typeof s.ativo !== 'boolean') invalido('configuração de segurança inválida');
  return {ativo: false};
}
const SEG_KEY = 'zion-agenda.seg';
const SEG_PIN_ITER = 600000;
const BACKUP_ITER = 1000000, BACKUP_ITER_MIN = 100000, BACKUP_ITER_MAX = 3000000;
const BACKUP_FORMATO = 'zion-agenda-backup-cifrado';
const MINUTOS_OPCOES = [1, 5, 15, 30, 0];   // 0 = nunca (só pede o PIN quando o app é aberto)
const MINUTOS_PADRAO = 5;
const TENTATIVAS_LIVRES = 5, ESPERAS_S = [30, 60, 300, 900, 1800];
const SENHA_BACKUP_MIN = 10;
const SEGURANCA = {disponivel: !!(globalThis.crypto?.subtle), bio: null}; // bio: null = verificando, true/false = o aparelho tem (ou não) biometria
let bloqueado = false, ultimaAtividade = Date.now(), pinEmConferencia = false, pinDerivando = false, bioEmCurso = false;
const segMem = {ativo: false, falhas: 0, ate: 0}; // fallback em memória para impedir bypass do lockout quando localStorage está cheio

/* ---- cripto (WebCrypto, sem dependência externa) ---- */
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal: true});
const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => { if (typeof s !== 'string' || s.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('base64 inválido'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const b64url = u8 => b64e(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));
const iguais = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };
const normSenha = t => String(t).normalize('NFKC');
async function baseKdf(texto) { return crypto.subtle.importKey('raw', enc.encode(normSenha(texto)), 'PBKDF2', false, ['deriveBits', 'deriveKey']); }
async function derivarBits(texto, sal, iter) { return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter}, await baseKdf(texto), 256)); }
async function derivarChaveAes(senha, sal, iter) { return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter}, await baseKdf(senha), {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); }

/* ---- backup cifrado (formato v1) ---- */
class ErroBackup extends Error { constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); } }
const aadBackup = iter => enc.encode(`${BACKUP_FORMATO}|1|PBKDF2-SHA256|${iter}|AES-256-GCM`);
async function cifrarBackup(texto, senha) {
  const sal = aleatorio(16), iv = aleatorio(12), iter = BACKUP_ITER, additionalData = aadBackup(iter);
  const chave = await derivarChaveAes(senha, sal, iter);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData, tagLength: 128}, chave, enc.encode(texto)));
  const volta = dec.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv, additionalData, tagLength: 128}, chave, ct)); // confere a ida e volta antes de entregar o arquivo
  if (volta !== texto) throw new ErroBackup('A conferência do backup cifrado falhou. Nada foi baixado.');
  return JSON.stringify({formato: BACKUP_FORMATO, versao: 1, app: APP_VERSION, kdf: {alg: 'PBKDF2-SHA256', iteracoes: iter, sal: b64e(sal)}, cifra: {alg: 'AES-256-GCM', iv: b64e(iv)}, dados: b64e(ct)}, null, 2);
}
function envelopeDe(texto) { // null quando o arquivo não é um backup cifrado (backup antigo, em claro)
  let o; try { o = JSON.parse(texto); } catch { return null; }
  return o && typeof o === 'object' && !Array.isArray(o) && o.formato === BACKUP_FORMATO ? o : null;
}
function validarEnvelope(o) {
  const ruim = () => new ErroBackup('O arquivo de backup cifrado está corrompido ou usa parâmetros não aceitos. Nada foi alterado.');
  if (temChaveProibida(o)) throw ruim();
  if (!Number.isInteger(o.versao) || o.versao < 1) throw ruim();
  if (o.versao > 1) throw new ErroBackup('Este backup cifrado foi criado por uma versão mais nova do ZION Agenda. Atualize o app para abri-lo. Nada foi alterado.');
  try {
    const it = o.kdf?.iteracoes;
    if (o.kdf?.alg !== 'PBKDF2-SHA256' || o.cifra?.alg !== 'AES-256-GCM' || !Number.isInteger(it) || it < BACKUP_ITER_MIN || it > BACKUP_ITER_MAX) throw 0;
    if (b64d(o.kdf.sal).length !== 16 || b64d(o.cifra.iv).length !== 12 || b64d(o.dados).length < 17) throw 0;
  } catch { throw ruim(); }
}
async function decifrarBackup(o, senha) {
  const iter = o.kdf.iteracoes;
  try {
    const chave = await derivarChaveAes(senha, b64d(o.kdf.sal), iter);
    const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64d(o.cifra.iv), additionalData: aadBackup(iter), tagLength: 128}, chave, b64d(o.dados));
    return dec.decode(pt);
  } catch { throw new ErroBackup('Senha incorreta, ou o arquivo foi alterado.', {senhaErrada: true}); } // GCM não distingue as duas coisas, e não deve
}
function validarSenhaBackup(s) {
  if (s.length < SENHA_BACKUP_MIN) return `A senha precisa ter pelo menos ${SENHA_BACKUP_MIN} caracteres. Uma frase curta funciona bem.`;
  if (s.length > 200) return 'A senha é longa demais (máximo de 200 caracteres).';
  if (/^(.)\1*$/su.test(s)) return 'Essa senha é fácil de adivinhar (o mesmo caractere repetido). Escolha outra.';
  if (/^\d+$/.test(s)) return 'Use também letras na senha (por exemplo, uma frase). Só números é fácil de adivinhar.';
  return '';
}

/* ---- estado do bloqueio (por aparelho) ---- */
function segLer() {
  let raw; try { raw = localStorage.getItem(SEG_KEY); } catch { return null; }
  if (raw === null) return null;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1) throw 0;
    let pin = null, bio = null;
    if (o.pin != null) { const p = o.pin; if (!p || !Number.isInteger(p.iter) || p.iter < BACKUP_ITER_MIN || p.iter > BACKUP_ITER_MAX || b64d(p.salt).length !== 16 || b64d(p.hash).length !== 32) throw 0; pin = {iter: p.iter, salt: p.salt, hash: p.hash}; }
    if (o.bio != null) { if (typeof o.bio.id !== 'string' || !b64d(o.bio.id).length) throw 0; bio = {id: o.bio.id}; }
    const falhas = Number.isInteger(o.falhas) && o.falhas >= 0 ? Math.min(o.falhas, 1000) : 0;
    const ate = Number.isFinite(o.ate) ? o.ate : 0;
    return {v: 1, pin, bio, minutos: MINUTOS_OPCOES.includes(o.minutos) ? o.minutos : MINUTOS_PADRAO, backupSenha: o.backupSenha === true,
      falhas: segMem.ativo ? Math.max(falhas, segMem.falhas) : falhas, ate: segMem.ativo ? Math.max(ate, segMem.ate) : ate};
  } catch { return {v: 1, corrompido: true, pin: null, bio: null, minutos: MINUTOS_PADRAO, backupSenha: false, falhas: 0, ate: 0}; } // ilegível: continua trancado (fail-closed); o caminho é "Esqueci o PIN"
}
const segNovo = () => ({v: 1, pin: null, bio: null, minutos: MINUTOS_PADRAO, backupSenha: false, falhas: 0, ate: 0});
function segGravar(est) {
  const {corrompido, ...limpo} = est;
  localStorage.setItem(SEG_KEY, JSON.stringify({v: 1, pin: limpo.pin, bio: limpo.bio, minutos: limpo.minutos, backupSenha: limpo.backupSenha, falhas: limpo.falhas, ate: limpo.ate}));
  segMem.ativo = false; segMem.falhas = limpo.falhas; segMem.ate = limpo.ate;
}
const segurancaAtiva = () => { const e = segLer(); return !!(e && (e.pin || e.corrompido)); };
const senhaBackupLigada = () => segLer()?.backupSenha === true;
const segEsperaMs = est => (est.falhas >= TENTATIVAS_LIVRES ? Math.max(0, Math.min(est.ate - Date.now(), ESPERAS_S[ESPERAS_S.length - 1] * 1000)) : 0); // limite: relógio adiantado nunca trava para sempre
const fmtEspera = ms => { const s = Math.ceil(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`; };
const PIN_FRACO = /^(\d)\1{5}$|^(?:012345|123456|234567|345678|456789|567890|098765|987654|876543|765432|654321|543210)$|^(\d\d)\2\2$|^(\d\d\d)\3$/;
function validarPinNovo(pin) {
  if (!/^\d{6}$/.test(pin)) return 'O PIN tem exatamente 6 números.';
  if (PIN_FRACO.test(pin)) return 'Esse PIN é fácil de adivinhar (como 123456 ou 111111). Escolha outro.';
  return '';
}
/* Confere o PIN contando a tentativa. {ok} ou {ok:false, msg}. Compartilhado pela tela de bloqueio, trocar e desligar. */
async function segConferirPin(pin) {
  if (pinDerivando) return {ok: false, msg: 'Aguarde a conferência em andamento.'};
  const est = segLer();
  if (!est) return {ok: true};
  if (est.corrompido) return {ok: false, msg: 'A configuração do bloqueio está ilegível neste aparelho. Use "Esqueci o PIN".'};
  if (!est.pin) return {ok: true};
  const espera = segEsperaMs(est);
  if (espera > 0) return {ok: false, espera, msg: `Muitas tentativas erradas. Aguarde ${fmtEspera(espera)} para tentar de novo.`, curto: 'Muitas tentativas erradas.'};
  if (!/^\d{6}$/.test(pin)) return {ok: false, msg: 'Digite os 6 números do PIN.'};
  pinDerivando = true;
  try {
    est.falhas += 1;
    if (est.falhas >= TENTATIVAS_LIVRES) est.ate = Date.now() + ESPERAS_S[Math.min(est.falhas - TENTATIVAS_LIVRES, ESPERAS_S.length - 1)] * 1000;
    try { segGravar(est); } catch { segMem.ativo = true; segMem.falhas = Math.max(segMem.falhas, est.falhas); segMem.ate = Math.max(segMem.ate, est.ate); }
    const h = await derivarBits(pin, b64d(est.pin.salt), est.pin.iter);
    if (iguais(h, b64d(est.pin.hash))) { segMem.ativo = false; segMem.falhas = 0; segMem.ate = 0; try { segGravar({...(segLer() || est), falhas: 0, ate: 0}); } catch { /* idem */ } return {ok: true}; }
    if (est.falhas < TENTATIVAS_LIVRES) return {ok: false, msg: `PIN incorreto. Mais ${TENTATIVAS_LIVRES - est.falhas} tentativa${TENTATIVAS_LIVRES - est.falhas > 1 ? 's' : ''} antes de uma espera.`};
    const espera2 = segEsperaMs(est);
    return {ok: false, espera: espera2, msg: `PIN incorreto. Aguarde ${fmtEspera(espera2)} para tentar de novo.`, curto: 'PIN incorreto.'};
  } finally { pinDerivando = false; }
}

/* ---- biometria (WebAuthn, só atalho da tranca) ---- */
function lerBiometria() {
  try {
    if (!isSecureContext || !window.PublicKeyCredential || !navigator.credentials) { SEGURANCA.bio = false; return; }
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(v => { SEGURANCA.bio = !!v; }).catch(() => { SEGURANCA.bio = false; }).then(() => { if (typeof reRenderConfig === 'function') reRenderConfig(); });
  } catch { SEGURANCA.bio = false; }
}
async function bioCriar() {
  const cred = await navigator.credentials.create({publicKey: {
    rp: {name: 'ZION Agenda'}, user: {id: aleatorio(16), name: 'zion-agenda', displayName: 'ZION Agenda'}, challenge: aleatorio(32),
    pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
    authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged'}, attestation: 'none', timeout: 60000}});
  if (!cred?.rawId) throw new Error('sem credencial');
  return b64e(new Uint8Array(cred.rawId));
}
async function bioVerificar(id) {
  const challenge = aleatorio(32), credId = b64d(id);
  const a = await navigator.credentials.get({publicKey: {challenge, allowCredentials: [{type: 'public-key', id: credId, transports: ['internal']}], userVerification: 'required', timeout: 60000}});
  const cd = JSON.parse(dec.decode(a.response.clientDataJSON)), ad = new Uint8Array(a.response.authenticatorData);
  if (ad.length < 37 || !a.rawId || !iguais(new Uint8Array(a.rawId), credId)) return false;
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(location.hostname)));
  return cd.type === 'webauthn.get' && cd.origin === location.origin && cd.crossOrigin !== true && cd.challenge === b64url(challenge) && iguais(ad.subarray(0, 32), rpHash) && (ad[32] & 0x05) === 0x05; // RP + UP + UV
}

/* ---- tela de bloqueio ---- */
let lockTick = null;
function segBloquear() {
  if (bloqueado) return;
  bloqueado = true;
  closeDlg(); closeMenu({devolverFoco: false});
  document.body.classList.add('bloqueado'); $('.app').inert = true;
  document.title = 'ZION Agenda bloqueado';
  segMostrarBloqueio();
}
function segLiberar() {
  clearInterval(lockTick);
  bloqueado = false; ultimaAtividade = Date.now();
  document.body.classList.remove('bloqueado', 'oculto'); $('.app').inert = false;
  $('#lockScr')?.remove();
  renderSafe();
  $('#view')?.focus();
}
function segMostrarBloqueio(msg = '') {
  let el = $('#lockScr');
  if (!el) { el = document.createElement('div'); el.id = 'lockScr'; el.className = 'lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lockTit'); document.body.appendChild(el); }
  const est = segLer() || {};
  const bio = est.bio && SEGURANCA.bio !== false;
  el.innerHTML = `<div class="lock-card"><span class="lock-ic">${ICON.lock}</span><h1 id="lockTit">ZION Agenda bloqueado</h1>
    ${est.corrompido ? `<p class="muted" style="margin:0">A configuração do bloqueio está ilegível neste aparelho.</p>` : `<p class="muted" style="margin:0">Digite o PIN de 6 números para abrir.</p>
    <form data-form="seg-lock" novalidate class="stack" style="text-align:left">${campoSenhaHTML({id: 'lockPin', name: 'pin', rotulo: 'PIN', pin: true, auto: 'off'})}
      <p class="err" id="lockErr" role="alert">${esc(msg)}</p><p class="err" id="lockEspera" aria-hidden="true"></p>
      <button class="btn primary block" id="lockOk" type="submit">${ICON.lock} Abrir</button>
      ${bio ? `<button class="btn ghost block" type="button" data-act="seg-bio-lock">${ICON.fingerprint} Usar biometria</button>` : ''}</form>`}
    <button class="link" type="button" data-act="seg-esqueci" style="align-self:center">Esqueci o PIN</button></div>`;
  segAtualizarEspera();
  $('#lockPin')?.focus();
}
function segAtualizarEspera() {
  clearInterval(lockTick);
  const est = segLer(); if (!est?.pin || segEsperaMs(est) <= 0) return;
  const tick = () => {
    const inp = $('#lockPin'), btn = $('#lockOk'); if (!inp || !btn) { clearInterval(lockTick); return; }
    const ms = segEsperaMs(segLer() || {falhas: 0, ate: 0});
    if (ms > 0) { inp.disabled = true; btn.disabled = true; $('#lockEspera').textContent = `Tente de novo em ${fmtEspera(ms)}.`; }
    else { clearInterval(lockTick); inp.disabled = false; btn.disabled = false; inp.value = ''; $('#lockEspera').textContent = ''; $('#lockErr').textContent = ''; inp.focus(); }
  };
  tick(); lockTick = setInterval(tick, 1000);
}
async function segTentarPinLock(pin) {
  if (pinEmConferencia) return; pinEmConferencia = true;
  const erro = m => { const e = $('#lockErr'); if (e) e.textContent = m; };
  try {
    if (!segurancaAtiva()) { segLiberar(); return; } // o PIN foi desligado em outra aba
    const r = await segConferirPin(pin);
    if (r.ok) { segLiberar(); return; }
    erro(r.curto || r.msg); // na espera, o tempo aparece uma vez só, na contagem (#lockEspera)
    const i = $('#lockPin'); if (i) { i.value = ''; i.focus(); }
    segAtualizarEspera();
  } catch { erro('Não foi possível conferir o PIN agora. Tente de novo.'); }
  finally { pinEmConferencia = false; }
}
async function segBioLock() {
  if (bioEmCurso) return;
  const est = segLer(); if (!est?.bio || est.corrompido) return;
  bioEmCurso = true;
  const erro = m => { const e = $('#lockErr'); if (e) e.textContent = m; };
  try {
    if (await bioVerificar(est.bio.id)) {
      segMem.ativo = false; segMem.falhas = 0; segMem.ate = 0;
      try { segGravar({...(segLer() || est), falhas: 0, ate: 0}); } catch { /* ignora */ }
      segLiberar(); return;
    }
    erro('A biometria não foi confirmada. Use o PIN.');
  }
  catch (er) { erro(er?.name === 'NotAllowedError' ? 'Biometria cancelada. Use o PIN.' : 'Não foi possível usar a biometria. Use o PIN.'); }
  finally { bioEmCurso = false; }
}
function segChecar() {
  if (bloqueado) return;
  const est = segLer(); if (!est || !(est.pin || est.corrompido)) return;
  if (est.corrompido || (est.minutos > 0 && Date.now() - ultimaAtividade >= est.minutos * 60000)) segBloquear();
}
function segurancaAoAbrir() { // chamada no boot, antes do primeiro render: com PIN ligado o app abre sempre trancado
  lerBiometria();
  if (segurancaAtiva()) segBloquear();
  setInterval(segChecar, 5000);
}
/* "Esqueci o PIN": não existe recuperação do PIN. Apaga TUDO deste aparelho (inclusive cópia automática e resgates: senão seriam uma porta dos fundos). */
function apagarTudoPorEsquecimento() {
  segMem.ativo = false; segMem.falhas = 0; segMem.ate = 0;
  const ks = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith('zion-agenda.') || k === OLD_KEY)) ks.push(k); }
  ks.forEach(k => localStorage.removeItem(k));
}

/* ---- campos e telas de configuração ---- */
ICON.eye = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
ICON.eyeOff = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.7 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17.5 17.5 0 0 1-2.2 3.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';
ICON.fingerprint = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4M14 13.12c0 2.38 0 6.38-1 8.88M17.29 21.02c.12-.6.43-2.3.5-3.02M2 12a10 10 0 0 1 18-6M21.8 16c.2-2 .131-5.354 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2M8.65 22c.21-.66.45-1.32.57-2M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>';
/* Campo de senha ou PIN: SEMPRE com o botão de mostrar/ocultar (regra do workspace). pin: teclado numérico, 6 dígitos. */
function campoSenhaHTML({id, name, rotulo, pin = false, auto = 'off', hint = ''}) {
  const dica = hint ? `<span class="hint" id="${id}Dica">${hint}</span>` : '';
  return `<div class="field"><label for="${id}">${esc(rotulo)}</label><div class="pw"><input id="${id}" name="${name}" type="password" autocomplete="${auto}" autocapitalize="off" spellcheck="false" ${pin ? 'inputmode="numeric" pattern="[0-9]*" maxlength="6" data-pin="1"' : ''} ${hint ? `data-desc="${id}Dica" aria-describedby="${id}Dica"` : ''}>
    <button type="button" class="ibtn pw-eye" data-act="ver-senha" aria-label="Mostrar ${esc(rotulo)}" aria-pressed="false">${ICON.eye}</button></div>${dica}</div>`;
}
const minutosNome = m => (m === 0 ? 'Nunca (só ao abrir o app)' : m === 1 ? '1 minuto' : `${m} minutos`);
function blocoBloqueioHTML() {
  if (!SEGURANCA.disponivel) return `<div id="blocoBloqueio" role="group" aria-labelledby="bloqTit"><h3 class="sub" id="bloqTit">Bloqueio do app com PIN <span class="pill" style="color:var(--text-muted)">Indisponível</span></h3></div>`;
  const est = segLer() || segNovo(), ativo = !!(est.pin || est.corrompido);
  const pill = (on, t1) => `<span class="pill" style="color:${on ? 'var(--fin-positive)' : 'var(--text-muted)'}">${on ? ICON.check : ''} ${t1}</span>`;
  const bioLinha = ativo && SEGURANCA.bio === true ? `<div class="field"><span class="lbl">Biometria</span>
      <div class="row">${est.bio ? `${pill(true, 'Ligada')}<button class="btn ghost" data-act="seguranca-bio" id="bioBtn">Desligar biometria</button>` : `<button class="btn ghost" data-act="seguranca-bio" id="bioBtn">${ICON.fingerprint} Ativar biometria</button>`}</div></div>` : '';
  const pinParte = !ativo ? `<button class="btn primary" data-act="seguranca-config" id="pinAtivar">${ICON.lock} Ativar PIN</button>`
    : `<div class="field"><label for="segMin">Bloquear sozinho depois de</label><select id="segMin" data-act-change="seg-minutos">${MINUTOS_OPCOES.map(m => `<option value="${m}" ${m === est.minutos ? 'selected' : ''}>${minutosNome(m)}</option>`).join('')}</select></div>
      ${bioLinha}
      <div class="cfg-acoes" style="margin-top:12px"><button class="btn ghost" data-act="seguranca-bloquear" id="pinBloquear">${ICON.lock} Bloquear agora</button><button class="btn ghost" data-act="seguranca-trocar" id="pinTrocar">Trocar PIN</button><button class="btn danger" data-act="seguranca-desligar" id="pinDesligar">Desligar o PIN</button></div>`;
  return `<div id="blocoBloqueio" role="group" aria-labelledby="bloqTit"><h3 class="sub" id="bloqTit">Bloqueio do app com PIN ${ativo ? pill(true, 'Ligado') : `<span class="pill" style="color:var(--text-muted)">Desligado</span>`}</h3>${pinParte}
    <h3 class="sub" id="bakSenhaTit">Backup com senha ${est.backupSenha ? pill(true, 'Ligado') : `<span class="pill" style="color:var(--text-muted)">Desligado</span>`}</h3>
    <button class="btn ghost" data-act="seguranca-backup-senha" id="bakSenhaBtn">${est.backupSenha ? 'Desligar backup com senha' : `${ICON.lock} Ativar backup com senha`}</button></div>`;
}
function segurancaConfigurar() {
  if (!SEGURANCA.disponivel) { toast('Este navegador não permite o PIN.'); return; }
  if (segurancaAtiva()) { dlgTrocarPin(); return; }
  const ult = dataBackupTexto();
  openDlg('Antes de ativar o PIN', `<div class="form-grid seg-expl">
    <p style="margin:0">O ZION Agenda tem duas proteções <b>diferentes</b>. Leia com calma: elas servem para coisas diferentes e não se misturam.</p>
    <section><h3>${ICON.lock} PIN (6 números)</h3><ul>
      <li><b>Para que serve:</b> impede que outra pessoa abra o ZION Agenda neste celular.</li>
      <li><b>Se você esquecer:</b> ninguém recupera o PIN, nem a Systekna. O único caminho é apagar os dados deste celular e importar um backup. <b>Sem backup, os dados se perdem.</b></li>
      <li><b>O que ele NÃO faz:</b> não embaralha os dados guardados. É uma tranca na porta do app. Quem tiver conhecimento técnico e acesso ao navegador deste celular ainda consegue ler os dados. Para o celular perdido ou roubado, mantenha também a senha de tela do próprio celular.</li></ul></section>
    <section><h3>${ICON.archive} Senha do backup (opcional)</h3><ul>
      <li><b>Para que serve:</b> o arquivo de backup sai embaralhado. Quem pegar o arquivo (no WhatsApp, e-mail ou Drive) não lê sem a senha.</li>
      <li><b>Se você esquecer:</b> aquele arquivo de backup nunca mais abre, para ninguém. Anote a senha em um lugar seguro.</li>
      <li><b>É outra senha:</b> não é o PIN. Você a escolhe ao exportar o backup.</li></ul></section>
    <p class="aviso" style="margin:0">Faça um backup antes de continuar: é ele que traz seus dados de volta se você esquecer o PIN. Último backup: <b>${ult ? esc(ult) : 'nenhum ainda'}</b>.</p>
    <fieldset class="ciente"><legend>Marque as três caixas para continuar</legend>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que o PIN só tranca o app neste celular e não embaralha os dados.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que, se eu esquecer o PIN, preciso apagar os dados do celular e importar um backup.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que a senha do backup é outra, e sem ela o arquivo de backup não abre.</span></label></fieldset>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Continuar</button>`, 'data-form="seg-ciente"');
}
function dlgPinNovo() {
  openDlg('Criar o PIN', `<div class="form-grid"><p style="margin:0">Escolha 6 números que só você saiba. Evite datas e sequências fáceis.</p>
    ${campoSenhaHTML({id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN', pin: true})}${campoSenhaHTML({id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o PIN', pin: true})}
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="seguranca-config">Voltar</button><button class="btn primary" type="submit">${ICON.lock} Ativar PIN</button>`, 'data-form="seg-pin-novo"');
}
function dlgTrocarPin() {
  openDlg('Trocar o PIN', `<div class="form-grid">${campoSenhaHTML({id: 'pinAtual', name: 'atual', rotulo: 'PIN atual', pin: true})}${campoSenhaHTML({id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN', pin: true})}${campoSenhaHTML({id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o novo PIN', pin: true})}
    <span class="hint">Trocar o PIN sempre pede o PIN atual, mesmo que o app tenha sido aberto pela biometria.</span></div><p class="err" role="alert"></p>`,
  `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Trocar PIN</button>`, 'data-form="seg-pin-trocar"');
}
function segurancaDesativar() {
  if (!segurancaAtiva()) return;
  openDlg('Desligar o PIN', `<div class="form-grid"><p style="margin:0">O app deixa de pedir o PIN neste celular. A biometria também é desligada. Os dados e os backups não mudam.</p>${campoSenhaHTML({id: 'pinAtual', name: 'atual', rotulo: 'PIN atual', pin: true})}</div><p class="err" role="alert"></p>`,
    `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger solid" type="submit">Desligar o PIN</button>`, 'data-form="seg-pin-desligar"');
}
function dlgEsqueciPin() {
  openDlg('Esqueci o PIN', `<div class="form-grid"><p style="margin:0">Não existe como recuperar o PIN. Para voltar a usar o app neste celular, é preciso <b>apagar todos os dados deste aparelho</b> (clientes, agendamentos, caixa, comissões, configurações e a cópia automática) e depois <b>importar um backup</b>.</p>
    <p class="aviso" style="margin:0"><b>Sem um arquivo de backup, os dados não voltam.</b> Se você acha que lembra do PIN, cancele e tente de novo: nada é apagado sem a sua confirmação.</p>
    <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que isto apaga tudo deste celular e que só um backup traz os dados de volta.</span></label>
    <div class="field"><label for="esqTxt">Digite APAGAR para confirmar</label><input id="esqTxt" name="confirma" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger solid" type="submit">${ICON.trash} Apagar tudo e recomeçar</button>`, 'data-form="seg-esqueci"');
}
function dlgBackupSenhaCiente() {
  openDlg('Ligar o backup com senha', `<div class="form-grid"><p style="margin:0">Com isto ligado, cada backup exportado sai <b>embaralhado</b> e só abre com uma senha que você escolhe na hora de exportar.</p>
    <ul class="lista-simples"><li><b>Se você esquecer a senha</b>, aquele arquivo de backup nunca mais abre, para ninguém, nem para a Systekna.</li><li>A senha <b>não é o PIN</b>. São duas coisas separadas.</li><li>Importar um backup com senha pede a senha. Backups antigos, sem senha, continuam abrindo.</li></ul>
    <label class="check"><input type="checkbox" name="ciente"> <span>Entendi: sem a senha, o arquivo de backup não abre, e a senha do backup não é o PIN.</span></label></div><p class="err" role="alert"></p>`,
  `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Ligar</button>`, 'data-form="seg-backup-ciente"');
}
let exportPendente = null, importPendente = null;
function dlgSenhaExportar(texto, nome, depois) {
  return new Promise(res => {
    exportPendente = {texto, nome, depois, res, feito: false};
    openDlg('Exportar backup com senha', `<div class="form-grid"><p style="margin:0">Escolha a senha deste backup. <b>Anote em um lugar seguro: sem ela, o arquivo não abre, nem para a Systekna.</b></p>
      ${campoSenhaHTML({id: 'bakSenha', name: 'senha', rotulo: 'Senha do backup', auto: 'new-password', hint: `Pelo menos ${SENHA_BACKUP_MIN} caracteres. Uma frase curta funciona bem. Não é o PIN.`})}${campoSenhaHTML({id: 'bakSenha2', name: 'senha2', rotulo: 'Repita a senha', auto: 'new-password'})}
      <p class="hint" id="segStatus" role="status" aria-live="polite"></p></div><p class="err" role="alert"></p>`,
    `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">${ICON.down} Exportar com senha</button>`, 'data-form="seg-exportar"');
  });
}
function dlgSenhaImportar(env) {
  return new Promise((res, rej) => {
    importPendente = {env, res, rej, feito: false};
    openDlg('Backup com senha', `<div class="form-grid"><p style="margin:0">Este backup está protegido por senha. Digite a senha que foi escolhida ao exportá-lo.</p>
      ${campoSenhaHTML({id: 'impSenha', name: 'senha', rotulo: 'Senha do backup', auto: 'current-password'})}<p class="hint" id="segStatus" role="status" aria-live="polite"></p></div><p class="err" role="alert"></p>`,
    `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">${ICON.up} Abrir backup</button>`, 'data-form="seg-importar"');
  });
}
/* Ganchos do backup: exportar() e restaurar() passam por aqui. */
const serializarBackup = dados => JSON.stringify(dados, null, 2);   // texto em claro; a cifra é aplicada por entregarBackup() quando "backup com senha" está ligado
async function textoDoBackup(file) {
  const texto = await file.text(), env = envelopeDe(texto);
  if (!env) return texto; // backup antigo (v1 a v5), em claro
  validarEnvelope(env);
  return dlgSenhaImportar(env);
}
/* Entrega um arquivo de backup: em claro (sync, devolve true) ou cifrado (abre o diálogo de senha, devolve Promise<boolean>). */
function entregarBackup(texto, nome, depois) {
  if (bloqueado) { toast('O app está trancado. Digite o PIN primeiro.'); return false; }
  if (!senhaBackupLigada()) { baixar(texto, nome); depois?.(false); return true; }
  return dlgSenhaExportar(texto, nome.replace(/\.json$/, '-cifrado.json'), depois);
}

/* RN-34: folga e almoço fixos (recorrentes) do profissional */
function validarDisponibilidade({folgaDias, almoco}, atual = null) {
  const f = [...new Set(folgaDias || [])].sort();
  if (!V.diasSemana(f)) throw new Error('Dias de folga inválidos.');
  let al = almoco ?? null;
  if (al) {
    if (!Number.isInteger(al[0]) || !Number.isInteger(al[1])) throw falha('Preencha o início e o fim do almoço, ou deixe os dois vazios.', 'almocoIni');
    if (al[0] >= al[1]) throw falha('O fim do almoço deve ser depois do início.', 'almocoFim');
    const igualAtual = atual && atual[0] === al[0] && atual[1] === al[1]; // RN-47: o almoço já gravado fora da grade pode ser mantido como está
    if (!igualAtual && (al[0] % passoGrade() || al[1] % passoGrade())) throw falha(`O almoço deve usar horários múltiplos de ${passoGrade()} min (intervalo da grade).`, 'almocoIni');
    al = [al[0], al[1]];
  }
  return {folgaDias: f, almoco: al};
}
// indisponibilidade fixa do profissional num dia: {dia: true} se folga, {almoco: [a,b]} se almoço
const folgaFixa = (pr, data) => !!pr && (pr.folgaDias || []).includes(dateObj(data).getDay());
const almocoFixo = pr => (pr && pr.almoco) || null;

/* RN-47: o profissional tem serviços (o vínculo é servicos[].profs, o mesmo de "Quem executa"); o almoço vem da grade de Configurações. */
const servicosDoProf = pid => db.servicos.filter(s => s.ativo && s.profs.includes(pid)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
// "Corte, Escova +3" (até 2 nomes); sem serviço: "Nenhum serviço" em tom muted
function resumoServicos(pid) {
  const l = servicosDoProf(pid);
  if (!l.length) return '<span class="muted">Nenhum serviço</span>';
  return esc(l.slice(0, 2).map(s => s.nome).join(', ')) + (l.length > 2 ? ` +${l.length - 2}` : '');
}
// marca/desmarca o profissional nos serviços ATIVOS; serviços desativados em que ele já está não são tocados (continuam vinculados)
function vincularServicos(pid, marcados) {
  for (const s of db.servicos) {
    if (!s.ativo) continue;
    const tem = s.profs.includes(pid), quer = marcados.has(s.id);
    if (quer && !tem) s.profs.push(pid); else if (!quer && tem) s.profs = s.profs.filter(x => x !== pid);
  }
}
// horários oferecidos para o almoço: do menor horário de entrada ao maior de fechamento dos dias abertos, de passo em passo
function horasDaGrade() {
  const abertos = db.config.horario.dias.filter(d => d.aberto), p = passoGrade();
  const ini = abertos.length ? Math.min(...abertos.map(d => d.entrada)) : 8 * 60, fim = abertos.length ? Math.max(...abertos.map(d => d.saida)) : 20 * 60;
  const out = []; for (let m = Math.ceil(ini / p) * p; m <= fim; m += p) out.push(m);
  return out;
}
// almoço sugerido para profissional novo: o do estúdio (se os dias abertos têm o mesmo; senão, o do primeiro dia aberto)
function almocoDoEstudio() {
  const abertos = DIAS_ORDEM.map(i => db.config.horario.dias[i]).filter(d => d.aberto); // ordem da tela: segunda a domingo
  return abertos.length ? (abertos[0].almoco ? [abertos[0].almoco[0], abertos[0].almoco[1]] : null) : null;
}

// RN-01..03: conflitos de horário
function conflito(ag, ignoreId) {
  const fim = ag.inicio + ag.duracao;
  const fora = foraDoHorario(ag.data, ag.inicio, fim);
  if (fora) return fora;
  const choque = db.agendamentos.find(a => a.id !== ignoreId && a.data === ag.data && a.profId === ag.profId && a.status !== 'cancelado' && a.inicio < fim && ag.inicio < a.inicio + a.duracao);
  if (choque) return `Conflito com ${nomeDe(choque) || 'outro cliente'} às ${hhmm(choque.inicio)}.`;
  const b = db.bloqueios.find(x => x.data === ag.data && x.profId === ag.profId && x.inicio < fim && ag.inicio < x.fim);
  if (b) return `Profissional bloqueado: ${b.motivo} (${hhmm(b.inicio)}–${hhmm(b.fim)}).`;
  const pr = byId('profissionais', ag.profId); // RN-34: folga e almoço fixos
  if (folgaFixa(pr, ag.data)) return `Profissional bloqueado: folga fixa (${NOME_DIA[dateObj(ag.data).getDay()]}).`;
  const al = almocoFixo(pr);
  if (al && al[0] < fim && ag.inicio < al[1]) return `Profissional bloqueado: almoço (${hhmm(al[0])}–${hhmm(al[1])}).`;
  return null;
}
function criarAgendamento(dados) {
  if (!isDate(dados.data)) throw falha('Data inválida.', 'data');
  if (!Number.isInteger(dados.inicio) || dados.inicio < 0 || dados.inicio > 1439) throw falha('Horário inválido.', 'inicio');
  if (!byId('clientes', dados.clienteId)) throw falha('Cliente não encontrado.', 'cliente');
  const prof = byId('profissionais', dados.profId);
  if (!prof) throw falha('Profissional não encontrado.', 'prof');
  if (!prof.ativo) throw falha('Este profissional está inativo.', 'prof');
  if (!prof.atende) throw falha('Este profissional não atende na agenda.', 'prof');
  const s = byId('servicos', dados.servicoId);
  if (!s) throw falha('Serviço não encontrado.', 'servico');
  if (!s.ativo) throw falha('Este serviço está desativado.', 'servico');
  if (!s.profs.includes(prof.id)) throw falha(`${prof.nome} não executa este serviço.`, 'servico');
  const st = dados.status || 'marcado';
  if (!STATUS_MANUAIS.includes(st)) throw new Error('Status inicial inválido.');
  const obs = String(dados.obs ?? '');
  if (obs.length > 2000) throw new Error('Observação grande demais (máximo de 2000 caracteres).');
  const ag = {id: uid(), data: dados.data, clienteId: dados.clienteId, profId: prof.id, servicoId: s.id, inicio: dados.inicio, duracao: s.duracao, preco: s.preco, status: st, obs, fechamentoId: null, comissaoPct: null};
  if (ag.inicio % passoGrade()) throw falha(`Horário fora da grade de ${passoGrade()} min.`, 'inicio');
  const c = conflito(ag);
  if (c) throw falha(c, 'inicio');
  db.agendamentos.push(ag);
  return ag;
}
const LIMITE_PRECO = 1e6; // teto do preço de serviço e de agendamento (o validador recusa acima disso)
/* RN-19..22: editar/remarcar um agendamento ainda aberto. `dados`: {data, inicio, profId, servicoId, preco} (o que faltar fica como está).
   Duração e preço ficam congelados; só mudam se trocar o serviço (preço/duração do novo) ou se editar o preço. */
function editarAgendamento(id, dados) {
  const a = byId('agendamentos', id);
  if (!a) throw new Error('Agendamento não encontrado.');
  if (a.fechamentoId) throw new Error('Item já fechado: não pode ser editado. Para corrigir, use o estorno.');
  if (a.status === 'cancelado') throw new Error('Item cancelado não pode ser editado: volte o status para Marcado antes.');
  const data = dados.data ?? a.data, inicio = dados.inicio ?? a.inicio, profId = dados.profId ?? a.profId, servicoId = dados.servicoId ?? a.servicoId;
  if (!isDate(data)) throw falha('Data inválida.', 'data');
  if (!Number.isInteger(inicio) || inicio < 0 || inicio > 1439) throw falha('Horário inválido.', 'inicio');
  const prof = byId('profissionais', profId), s = byId('servicos', servicoId);
  if (!prof) throw falha('Profissional não encontrado.', 'prof');
  if (!s) throw falha('Serviço não encontrado.', 'servico');
  const trocouServico = servicoId !== a.servicoId, mudouAgenda = data !== a.data || inicio !== a.inicio || profId !== a.profId;
  if (trocouServico || profId !== a.profId) {
    if (!s.ativo) throw falha('Este serviço está desativado.', 'servico');
    if (!s.profs.includes(profId)) throw falha(`${prof.nome} não executa este serviço.`, 'servico');
  }
  if (profId !== a.profId && !prof.ativo) throw falha('Este profissional está inativo.', 'prof');
  if (profId !== a.profId && !prof.atende) throw falha('Este profissional não atende na agenda.', 'prof');
  // RN-22: data passada é permitida (às vezes acontece); a tela pede confirmação antes de chamar esta função
  let preco = trocouServico ? s.preco : a.preco;
  if (dados.preco !== undefined) {
    const p = dados.preco;
    if (typeof p !== 'number' || !isFinite(p)) throw falha('Preço inválido: use um valor de até R$ 1.000.000,00.', 'preco');
    if (!(toC(p) > 0 && toC(p) <= LIMITE_PRECO * 100)) throw falha('O preço deve ser maior que zero e de até R$ 1.000.000,00.', 'preco');
    preco = fromC(toC(p));
  }
  const duracao = trocouServico ? s.duracao : a.duracao;
  const novo = {...a, data, inicio, profId, servicoId, duracao, preco};
  // conflito e grade só valem se a agenda mudou (data, hora, profissional ou duração): editar só o preço de um item fora do novo horário é permitido
  if (mudouAgenda || duracao !== a.duracao) {
    if ((data !== a.data || inicio !== a.inicio) && inicio % passoGrade()) throw falha(`Horário fora da grade de ${passoGrade()} min.`, 'inicio');
    const c = conflito(novo, a.id);
    if (c) throw falha(c, 'inicio');
  }
  if (mudouAgenda && a.status === 'confirmado') novo.status = 'marcado'; // RN-21: mudou data, hora ou profissional: confirmar de novo com a cliente
  Object.assign(a, novo);
  return a;
}
// RN-04: só status manuais; pago/pendente só por fechamento
function mudarStatus(id, st) {
  const a = byId('agendamentos', id);
  if (!a) return;
  if (a.fechamentoId) throw new Error('Item já fechado: o status não pode mais ser alterado.');
  if (!STATUS_MANUAIS.includes(st)) throw new Error('Status inválido.');
  if (a.status === 'cancelado' && st !== 'cancelado') {
    const pr = byId('profissionais', a.profId);
    if (!pr || !pr.ativo) throw new Error('Este profissional está inativo.');
    const c = conflito(a, a.id);
    if (c) throw new Error(c);
  }
  a.status = st;
}

/* RN-23/24: bloqueio de agenda (folga, almoço). Início e fim no mesmo dia, fim depois do início, motivo até 60 (padrão "Ausência"). */
function validarBloqueio({profId, data, inicio, fim, motivo}, atual = null) {
  const pr = byId('profissionais', profId);
  if (!pr) throw falha('Escolha o profissional.', 'prof');
  if ((!atual || atual.profId !== profId) && !pr.ativo) throw falha('Este profissional está inativo.', 'prof');
  if (!isDate(data)) throw falha('Data inválida.', 'data');
  if (!Number.isInteger(inicio) || !Number.isInteger(fim) || inicio < 0 || fim > 1440) throw falha('Horário inválido.', 'inicio');
  if (fim <= inicio) throw falha('O fim do bloqueio deve ser depois do início.', 'fim');
  if ((!atual || atual.inicio !== inicio) && inicio % passoGrade()) throw falha(`Horário fora da grade de ${passoGrade()} min.`, 'inicio');
  const m = String(motivo ?? '').trim() || MOTIVO_BLOQUEIO_PADRAO;
  if (m.length > 60) throw falha('O motivo pode ter até 60 caracteres.', 'motivo');
  return {profId, data, inicio, fim, motivo: m};
}
// atendimentos já marcados (não cancelados) dentro do horário do bloqueio: a tela avisa antes de gravar (RN-24)
const agendamentosNoBloqueio = ({profId, data, inicio, fim}) => db.agendamentos.filter(a => a.data === data && a.profId === profId && a.status !== 'cancelado' && a.inicio < fim && inicio < a.inicio + a.duracao).sort((x, y) => x.inicio - y.inicio);
function salvarBloqueio(dados, id = null) {
  const ex = id ? byId('bloqueios', id) : null;
  if (id && !ex) throw new Error('Bloqueio não encontrado.');
  const b = validarBloqueio(dados, ex);
  if (!ex) { const novo = {id: uid(), ...b}; db.bloqueios.push(novo); return novo; }
  return Object.assign(ex, b);
}
function removerBloqueio(id) {
  if (!byId('bloqueios', id)) throw new Error('Bloqueio não encontrado.');
  db.bloqueios = db.bloqueios.filter(b => b.id !== id);
}

/* RN-05: a comanda é o conjunto de agendamentos do mesmo cliente no mesmo dia. */
const comandaItens = (cid, data) => db.agendamentos.filter(a => a.clienteId === cid && a.data === data).sort((a, b) => a.inicio - b.inicio);
const itensAbertos = (cid, data) => comandaItens(cid, data).filter(a => !a.fechamentoId && a.status !== 'cancelado');
const saldoCliente = cid => fromC(somaC(db.contaCliente.filter(x => x.clienteId === cid), x => x.valor));
const saldoProf = pid => fromC(somaC(db.comissoes.filter(x => x.profId === pid), x => x.valor));
const proxNumero = () => String(++db.seq).padStart(6, '0');
// RN-05..09: fechamento, pagamento, comissão
/* RN-32/33: % de comissão do item = regra específica (profissional x serviço) ou, sem ela, o % padrão do profissional. */
const pctEfetivo = (profId, servicoId) => db.regrasComissao.find(r => r.profId === profId && r.servicoId === servicoId)?.pct ?? byId('profissionais', profId).comissao;
function fechar({clienteId, data, desconto = 0, gorjeta = 0, forma, pagarAgora = true, dataFech = today(), hora = nowHHMM()}) {
  const itens = itensAbertos(clienteId, data);
  if (!itens.length) throw new Error('Não há itens em aberto nesta comanda.');
  if (typeof desconto !== 'number' || !isFinite(desconto)) throw new Error('Desconto inválido.');
  if (typeof gorjeta !== 'number' || !isFinite(gorjeta)) throw new Error('Gorjeta inválida.');
  if (!isDate(dataFech) || typeof hora !== 'string' || !HORA_RE.test(hora)) throw new Error('Data ou hora do fechamento inválida.');
  const subC = somaC(itens, a => a.preco), descC = toC(desconto), gorjC = toC(gorjeta);
  if (!(descC >= 0) || descC > subC) throw new Error('Desconto deve estar entre R$ 0,00 e o subtotal.');
  if (!(gorjC >= 0)) throw new Error('Gorjeta inválida.');
  const totalC = subC - descC + gorjC;
  if (totalC > LIMITE_DINHEIRO * 100) throw new Error('O total do fechamento passa do limite de R$ 1.000.000.000,00.');
  const subtotal = fromC(subC), total = fromC(totalC);
  if (pagarAgora && !formaValida(forma)) throw new Error('Escolha a forma de pagamento.');
  if (!pagarAgora && totalC === 0) throw new Error('Com total R$ 0,00, finalize sem deixar pendente.');
  if (pagarAgora && forma === 'conta' && toC(saldoCliente(clienteId)) < totalC) throw new Error('Saldo do cliente insuficiente.');
  const nomeCli = nomeDe(itens[0]);
  const numero = proxNumero();
  const f = {id: uid(), numero, data: dataFech, hora, clienteId, dataAtendimento: data, itens: itens.map(a => a.id), subtotal, desconto: fromC(descC), gorjeta: fromC(gorjC), total, forma: pagarAgora ? forma : null, status: pagarAgora ? 'pago' : 'pendente', estornos: []};
  db.fechamentos.push(f);
  // RN-33: o % de cada item é congelado aqui (2 casas); mudar a regra ou o % do profissional depois não altera este fechamento.
  itens.forEach(a => { a.fechamentoId = f.id; a.status = pagarAgora ? 'pago' : 'pendente'; a.comissaoPct = Math.round(pctEfetivo(a.profId, a.servicoId) * 100) / 100; });
  // Comissões (em centavos, sem perder centavo no rateio — B-09):
  //  - % do item (regra específica ou padrão do profissional) sobre o valor líquido do item; o arredondamento é acumulado, então a soma
  //    das comissões do fechamento é exatamente o arredondamento do total (o resto cai no último item). Conta em BigInt (exata);
  //  - gorjeta rateada em partes iguais; o resto vai para o último item.
  // RN-37: o ZION não usa gorjeta (decisão do Celso, 02/12/2026): a tela não lança mais gorjeta e o fechamento novo grava 0. O parâmetro `gorjeta`
  // continua aqui só para reproduzir/testar o histórico (fechamentos antigos com gorjeta seguem como foram lançados).
  const n = itens.length, gBase = Math.floor(gorjC / n);
  let acumN = 0n, pagoC = 0;
  itens.forEach((a, i) => {
    const p = byId('profissionais', a.profId), s = byId('servicos', a.servicoId);
    if (subC) acumN += BigInt(toC(a.preco)) * BigInt(subC - descC) * BigInt(Math.round(a.comissaoPct * 100));
    const ate = subC ? rateio2(acumN, BigInt(subC) * 10000n) : 0, comC = ate - pagoC; pagoC = ate;
    const vC = comC + (i === n - 1 ? gorjC - gBase * (n - 1) : gBase);
    if (vC) db.comissoes.push({id: uid(), profId: p.id, data: dataFech, hora, desc: s.nome, ref: `Fechamento nº ${numero}`, cliente: nomeCli, valor: fromC(vC)});
  });
  if (pagarAgora) registrarPagamento(f, forma, dataFech, hora);
  else db.contaCliente.push({id: uid(), clienteId: f.clienteId, data: dataFech, hora, desc: `Fechamento pendente nº ${numero}`, por: autor(), valor: -total, forma: null});
  return f;
}
// n / d arredondado (meio para cima), n >= 0 e d > 0, ambos BigInt
const rateio2 = (n, d) => Number((2n * n + d) / (2n * d));
function registrarPagamento(f, forma, data = today(), hora = nowHHMM()) {
  if (toC(f.total) <= 0) return;
  if (forma === 'conta') {
    db.contaCliente.push({id: uid(), clienteId: f.clienteId, data, hora, desc: `Pagamento com crédito do cliente · nº ${f.numero}`, por: autor(), valor: -f.total, forma: 'conta'});
  } else {
    db.movimentos.push({id: uid(), data, hora, tipo: 'entrada', cat: 'Fechamento', titulo: `Fechamento nº ${f.numero}`, desc: `Cliente: ${nomeDe(f)}`, valor: f.total, forma});
  }
}
function receberPendente(fid, forma) {
  const f = byId('fechamentos', fid);
  if (!f || f.status !== 'pendente') throw new Error('Fechamento não está pendente.');
  if (!formaValida(forma) || forma === 'conta') throw new Error('Escolha uma forma de pagamento válida.');
  f.status = 'pago'; f.forma = forma;
  f.itens.forEach(id => { const a = byId('agendamentos', id); if (a) a.status = 'pago'; });
  db.contaCliente.push({id: uid(), clienteId: f.clienteId, data: today(), hora: nowHHMM(), desc: `Quitação do fechamento nº ${f.numero}`, por: autor(), valor: f.total, forma});
  db.movimentos.push({id: uid(), data: today(), hora: nowHHMM(), tipo: 'entrada', cat: 'Fechamento', titulo: `Quitação nº ${f.numero}`, desc: `Cliente: ${nomeDe(f)}`, valor: f.total, forma});
}
function addCreditoCliente(cid, valor, forma, desc) {
  const cli = byId('clientes', cid);
  if (!cli) throw new Error('Cliente não encontrado.');
  if (typeof valor !== 'number' || !isFinite(valor)) throw new Error(MSG_LIMITE);
  const vC = toC(valor);
  if (vC < 1) throw new Error('Informe um valor maior que zero.');
  if (vC > LIMITE_DINHEIRO * 100) throw new Error(MSG_LIMITE);
  if (!formaValida(forma) || forma === 'conta') throw new Error('Forma de pagamento inválida.');
  const d = String(desc ?? '').trim() || 'Crédito / sinal';
  if (d.length > 200) throw new Error('Descrição grande demais (máximo de 200 caracteres).');
  const v = fromC(vC), data = today(), hora = nowHHMM();
  db.contaCliente.push({id: uid(), clienteId: cid, data, hora, desc: d, por: autor(), valor: v, forma});
  db.movimentos.push({id: uid(), data, hora, tipo: 'entrada', cat: 'Crédito', titulo: d, desc: `Cliente: ${cli.nome}`, valor: v, forma});
}
/* RN-35: o gestor decide o valor. Valor livre > 0 (até o limite de dinheiro), menor ou maior que o saldo: maior que o saldo é adiantamento
   e deixa o saldo negativo (descontado das próximas comissões). Sem `valor`, paga o saldo inteiro (comportamento antigo; exige saldo positivo). */
function pagarComissoes(pid, forma, valor = null, obs = '') {
  const p = byId('profissionais', pid);
  if (!p) throw new Error('Profissional não encontrado.');
  if (typeof forma !== 'string' || !Object.hasOwn(FORMAS, forma) || forma === 'conta') throw falha('Escolha a forma do pagamento (Pix, dinheiro, crédito ou débito).', 'forma');
  let vC;
  if (valor === null || valor === undefined) { vC = toC(saldoProf(pid)); if (vC <= 0) throw new Error('Nenhuma comissão pendente para pagar.'); }
  else {
    if (typeof valor !== 'number' || !isFinite(valor)) throw falha(MSG_LIMITE, 'valor');
    vC = toC(valor);
    if (vC < 1) throw falha('Informe um valor maior que zero.', 'valor');
    if (vC > LIMITE_DINHEIRO * 100) throw falha(MSG_LIMITE, 'valor');
  }
  const o = String(obs ?? '').trim();
  if (o.length > 200) throw falha('A observação pode ter até 200 caracteres.', 'obs');
  const v = fromC(vC), data = today(), hora = nowHHMM();
  db.comissoes.push({id: uid(), profId: pid, data, hora, desc: 'Pagamento de comissões', ref: FORMAS[forma].nome + (o ? ` · ${o}` : ''), cliente: '', valor: -v});
  db.movimentos.push({id: uid(), data, hora, tipo: 'saida', cat: 'Comissão', titulo: 'Pagamento de comissões', desc: `Por: ${p.nome}` + (o ? ` · ${o}` : ''), valor: v, forma});
}
// RN-10: estorno de fechamento pago (total ou parcial, valor editável). Tudo em centavos.
const estornadoC = f => somaC(f.estornos || [], e => e.valor);
const saldoEstornavel = f => fromC(toC(f.total) - estornadoC(f));
const refEstorno = f => `Estorno do fechamento nº ${f.numero}`;
// a * b / c arredondado, sem estourar o limite do float (BigInt); a, b >= 0 e c > 0
const rateio = (a, b, c) => Number((2n * BigInt(a) * BigInt(b) + BigInt(c)) / (2n * BigInt(c)));
/* Só valida (não grava): serve ao diálogo, para conferir ANTES da confirmação final, e ao estornar(). */
/* RN-10: comissão de cada profissional neste fechamento e a devolução SUGERIDA para um estorno de `vC` centavos (o estorno já somado ao que
   foi estornado antes): proporcional ao estornado acumulado, com arredondamento acumulado por profissional; no estorno que zera o fechamento,
   a sugestão é devolver tudo o que falta. É só sugestão: o gestor decide o valor final por profissional (de 0 até `faltaC`). Tudo em centavos. */
function comissaoEstorno(f, vC) {
  const ref = refEstorno(f), recebido = new Map(), devolvido = new Map(); // profId -> centavos (ordem = primeira aparição)
  for (const c of db.comissoes) {
    if (c.ref === `Fechamento nº ${f.numero}` && c.valor > 0) recebido.set(c.profId, (recebido.get(c.profId) || 0) + toC(c.valor));
    else if (c.ref === ref && c.valor < 0) devolvido.set(c.profId, (devolvido.get(c.profId) || 0) - toC(c.valor));
  }
  const totC = toC(f.total);
  if (totC <= 0) return [];
  const estC = estornadoC(f) + vC, zera = estC >= totC;
  return [...recebido].map(([profId, recC]) => {
    const dev = devolvido.get(profId) || 0, faltaC = recC - dev;
    const sugC = Math.max(0, Math.min(zera ? faltaC : rateio(recC, estC, totC) - dev, faltaC));
    return {profId, recC, devC: dev, faltaC, sugC};
  });
}
function planejarEstorno(fid, {valor, forma, motivo, comissoes}) {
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
  // comissão a devolver por profissional: o que o gestor escolheu (`comissoes`: {profId: reais}) ou, sem escolha, a sugestão proporcional
  const lista = comissaoEstorno(f, vC), escolha = new Map(lista.map(c => [c.profId, c.sugC]));
  if (comissoes !== undefined && comissoes !== null) {
    if (typeof comissoes !== 'object' || Array.isArray(comissoes)) throw falha('Comissões a devolver inválidas.', 'comissoes');
    for (const [pid, v] of Object.entries(comissoes)) {
      const c = lista.find(x => x.profId === pid), nome = byId('profissionais', pid)?.nome || 'profissional';
      if (!c) throw falha('Comissão de um profissional que não recebeu neste fechamento.', 'comissoes');
      if (typeof v !== 'number' || !isFinite(v)) throw falha(`Valor inválido na comissão de ${nome}.`, 'com-' + pid);
      const dC = toC(v);
      if (dC < 0) throw falha(`A comissão a devolver de ${nome} não pode ser negativa.`, 'com-' + pid);
      if (dC > c.faltaC) throw falha(`A comissão a devolver de ${nome} passa do que ainda não foi devolvido (${brl(fromC(c.faltaC))}).`, 'com-' + pid);
      escolha.set(pid, dC);
    }
  }
  return {f, vC, saldoC, forma, motivo: m, comissoes: lista.map(c => ({...c, escolhidoC: escolha.get(c.profId)}))};
}
function estornar(fid, dados, {data = today(), hora = nowHHMM()} = {}) {
  const {f, vC, saldoC, forma, motivo, comissoes} = planejarEstorno(fid, dados);
  const ref = refEstorno(f), valor = fromC(vC);
  // RN-10: o estorno guarda quanto de comissão o gestor mandou devolver por profissional (a sugestão proporcional é só o ponto de partida)
  const e = {id: uid(), data, hora, valor, forma, motivo, por: autor(), comissoes: comissoes.filter(c => c.escolhidoC > 0).map(c => ({profId: c.profId, valor: fromC(c.escolhidoC)}))};
  f.estornos = [...(f.estornos || []), e];
  if (vC === saldoC) f.status = 'estornado'; // os agendamentos mantêm o status: o atendimento aconteceu
  if (forma === 'conta') db.contaCliente.push({id: uid(), clienteId: f.clienteId, data, hora, desc: `${ref} · ${motivo}`.slice(0, 300), por: autor(), valor, forma: 'conta'});
  else db.movimentos.push({id: uid(), data, hora, tipo: 'saida', cat: 'Estorno', titulo: ref, desc: motivo, valor, forma});
  for (const c of comissoes) if (c.escolhidoC > 0) db.comissoes.push({id: uid(), profId: c.profId, data, hora, desc: ref, ref, cliente: nomeDe(f), valor: -fromC(c.escolhidoC)});
  return e;
}
/* RN-30: inativar e reativar profissional. Inativo some da agenda e das listas de novo agendamento; histórico, comissões e extrato
   continuam. Quem inativa recebe antes a lista de atendimentos futuros ainda abertos (a tela avisa e pede confirmação). */
const futurosAbertosDoProf = pid => db.agendamentos.filter(a => a.profId === pid && a.data >= today() && !a.fechamentoId && a.status !== 'cancelado').sort((x, y) => x.data.localeCompare(y.data) || x.inicio - y.inicio);
function inativarProfissional(pid) {
  const p = byId('profissionais', pid);
  if (!p) throw new Error('Profissional não encontrado.');
  p.ativo = false;
  return futurosAbertosDoProf(pid);
}
function reativarProfissional(pid) {
  const p = byId('profissionais', pid);
  if (!p) throw new Error('Profissional não encontrado.');
  p.ativo = true;
}

/* RN-31: serviços. Duração livre de 5 a 720 min, de 5 em 5. Excluir de verdade só se nunca foi usado em agendamento; se já foi, desativa. */
const servicoUsado = id => db.agendamentos.some(a => a.servicoId === id);
function validarServico({nome, categoria, preco, duracao, profs = []}) {
  const n = String(nome ?? '').trim(), c = String(categoria ?? '').trim();
  if (n.length < 2 || !c) throw new Error('Preencha nome e categoria.');
  if (n.length > 120 || c.length > 80) throw new Error('Nome (até 120) ou categoria (até 80) grande demais.');
  if (typeof preco !== 'number' || !isFinite(preco) || !(toC(preco) > 0 && toC(preco) <= LIMITE_PRECO * 100)) throw falha('Preço deve ser maior que zero e de até R$ 1.000.000,00.', 'preco');
  if (!Number.isInteger(duracao) || duracao < 5 || duracao > 720 || duracao % 5) throw falha('A duração deve ser de 5 a 720 minutos, de 5 em 5.', 'duracao');
  if (!Array.isArray(profs)) throw new Error('Lista de profissionais inválida.');
  if (profs.some(id => !byId('profissionais', id))) throw new Error('Profissional não encontrado.');
  return {nome: n, categoria: c, preco: fromC(toC(preco)), duracao, profs: [...new Set(profs)]};
}
function salvarServico(dados, id = null) {
  const v = validarServico(dados);
  if (!id) { const s = {id: uid(), ...v, ativo: true}; db.servicos.push(s); return s; }
  const s = byId('servicos', id);
  if (!s) throw new Error('Serviço não encontrado.');
  return Object.assign(s, v); // agendamentos já feitos têm preço e duração congelados: não mudam
}
function excluirServico(id) {
  const s = byId('servicos', id);
  if (!s) throw new Error('Serviço não encontrado.');
  if (servicoUsado(id)) throw new Error('Este serviço já foi usado em agendamentos e não pode ser excluído. Desative-o: ele deixa de aparecer para novos agendamentos e o histórico fica.');
  db.servicos = db.servicos.filter(x => x.id !== id);
  db.regrasComissao = db.regrasComissao.filter(r => r.servicoId !== id);
}
function ativarServico(id, ativo) {
  const s = byId('servicos', id);
  if (!s) throw new Error('Serviço não encontrado.');
  s.ativo = !!ativo;
}

/* RN-32: comissão específica de um profissional para um serviço. Sobrepõe o % padrão do profissional; sem regra vale o padrão.
   Só vale para fechamentos futuros (RN-33): o % de cada item fica congelado quando o fechamento é feito. */
function salvarRegraComissao({profId, servicoId, pct}, id = null) {
  if (!byId('profissionais', profId)) throw falha('Escolha o profissional.', 'prof');
  if (!byId('servicos', servicoId)) throw falha('Escolha o serviço.', 'servico');
  if (typeof pct !== 'number' || !V.pct(pct)) throw falha('O percentual deve ficar entre 0 e 100, com até 2 casas decimais.', 'pct');
  if (id && !byId('regrasComissao', id)) throw new Error('Regra não encontrada.');
  if (db.regrasComissao.some(r => r.id !== id && r.profId === profId && r.servicoId === servicoId)) throw falha('Já existe uma regra para este profissional e serviço: edite a existente.', 'servico');
  if (!id) { const r = {id: uid(), profId, servicoId, pct}; db.regrasComissao.push(r); return r; }
  return Object.assign(byId('regrasComissao', id), {profId, servicoId, pct});
}
function removerRegraComissao(id) {
  if (!byId('regrasComissao', id)) throw new Error('Regra não encontrada.');
  db.regrasComissao = db.regrasComissao.filter(r => r.id !== id);
}
/* RN-36: periodicidade do pagamento de comissões (Configurações). Semanal: segunda a domingo; quinzenal: dia 1-15 e 16-fim do mês; mensal: o mês.
   O período só organiza a tela (saldo gerado no período e vencimento = último dia do período); o pagamento continua de valor livre (RN-35). */
function periodoComissao(data = today(), tipo = db.config.comissaoPeriodo) {
  const [y, m, d] = data.split('-').map(Number), ultimo = new Date(y, m, 0).getDate(), ymd = dia => `${y}-${pad(m)}-${pad(dia)}`;
  if (tipo === 'semanal') { const dow = (dateObj(data).getDay() + 6) % 7; return {ini: addDays(data, -dow), fim: addDays(data, 6 - dow)}; }
  if (tipo === 'quinzenal') return d <= 15 ? {ini: ymd(1), fim: ymd(15)} : {ini: ymd(16), fim: ymd(ultimo)};
  return {ini: ymd(1), fim: ymd(ultimo)};
}
// comissão gerada no período (fechamentos e estornos; os pagamentos não entram)
const comissaoDoPeriodo = (pid, per) => fromC(somaC(db.comissoes.filter(c => c.profId === pid && c.data >= per.ini && c.data <= per.fim && c.desc !== 'Pagamento de comissões'), c => c.valor));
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
  const P = (id, nome, area, cor, anel, bg, comissao, atende = true) => db.profissionais.push({id, nome, area, cor, anel, bg, comissao, atende, ativo: true, folgaDias: [], almoco: null});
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
  fechar({clienteId: 'c12', data: D0, forma: 'dinheiro', hora: '11:10'});
  fechar({clienteId: 'c15', data: D0, forma: 'pix', hora: '11:35'});
  db.movimentos.push({id: uid(), data: D0, hora: '12:20', tipo: 'saida', cat: 'Saída', titulo: 'Compra de materiais', desc: 'Por: Patrícia', valor: 140, forma: 'pix'});
  // amanhã (tela "Agenda (grade)")
  db.bloqueios.push({id: uid(), data: D1, profId: 'p1', inicio: 8 * 60, fim: 20 * 60, motivo: 'Ausência'});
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
  document.title = bloqueado ? 'ZION Agenda bloqueado' : (title ? title + ' · ' : '') + 'ZION Agenda';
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
/* RN-11: trechos da janela da grade fora do horário de funcionamento (almoço, antes de abrir, dia fechado) */
function trechosFechados(d, J) {
  const out = []; let cur = J.ini;
  for (const [a, b] of faixasDoDia(d)) { if (a > cur) out.push([cur, Math.min(a, J.fim)]); cur = Math.max(cur, b); }
  if (cur < J.fim) out.push([cur, J.fim]);
  return out.filter(([a, b]) => b > a);
}
VIEWS.agenda = ({q}) => {
  const d = q.d || today();
  const lbl = dayLabel(d);
  const todos = profsAgenda();
  if (!filtroProfs) filtroProfs = new Set(todos.map(p => p.id));
  const profs = todos.filter(p => filtroProfs.has(p.id));
  const nAg = db.agendamentos.filter(a => a.data === d && a.status !== 'cancelado').length;
  setBar({title: 'Agenda', actions: `<button class="ibtn" data-act="new-blk" data-d="${esc(d)}" aria-label="Bloquear horário (folga, almoço)">${ICON.block}</button><a class="ibtn" href="#/comandas?d=${esc(d)}" aria-label="Ver comandas em lista">${ICON.list}</a>`});
  const J = janelaDoDia(d), H = J.fim - J.ini, HP = hourPx(), px = m => (m / 60) * HP;
  const horas = []; for (let m = J.ini; m < J.fim; m += 60) horas.push(`<div>${pad(m / 60)}</div>`);
  const fechados = trechosFechados(d, J).map(([a, b]) => `<div class="off" aria-hidden="true" style="top:${px(a - J.ini)}px;height:${px(b - a)}px"></div>`).join('');
  const cols = profs.map(p => {
    const ags = db.agendamentos.filter(a => a.data === d && a.profId === p.id).sort((a, b) => a.inicio - b.inicio);
    const blks = db.bloqueios.filter(b => b.data === d && b.profId === p.id);
    const items = ags.map(a => {
      const cli = byId('clientes', a.clienteId), nome = cli.nome, s = byId('servicos', a.servicoId);
      const top = px(a.inicio - J.ini) + 2, h = Math.max(px(a.duracao) - 5, 30), short = a.duracao <= 30;
      const sc = STATUS[a.status].cor;
      return `<button class="ap ${short ? 'short' : ''} ${a.status === 'cancelado' ? 'cancel' : ''} ${a.status === 'pago' ? 'paid' : ''}" style="top:${top}px;height:${h}px;--sc:${sc}" data-act="open-comanda" data-c="${esc(a.clienteId)}" data-d="${esc(d)}" aria-label="${esc(`${hhmm(a.inicio)} ${nome}, ${s.nome}, ${STATUS[a.status].nome}, com ${p.nome}`)}">
        ${short ? `<div><span class="t">${hhmm(a.inicio)}</span> <b>${esc(nome)}</b></div>` : `<div class="t">${hhmm(a.inicio)} - ${hhmm(a.inicio + a.duracao)}</div><b>${esc(nome)}</b>`}
        <span>${esc(s.nome)}</span>${cli.obs ? '<i class="flag" aria-hidden="true"></i>' : ''}</button>`;
    }).join('');
    const bl = blks.map(b => `<button class="blk" style="top:${px(b.inicio - J.ini) + 2}px;height:${px(b.fim - b.inicio) - 5}px" data-act="edit-blk" data-id="${esc(b.id)}" aria-label="Bloqueio: ${esc(b.motivo)}, ${hhmm(b.inicio)} às ${hhmm(b.fim)}. Toque para editar ou remover"><b>${b.fim - b.inicio >= H ? 'Bloqueio de agenda' : hhmm(b.inicio) + ' Bloqueio'}</b>${esc(b.motivo)}</button>`).join('');
    const fixo = folgaFixa(p, d) ? [[J.ini, J.fim, 'Folga']] : almocoFixo(p) ? [[Math.max(almocoFixo(p)[0], J.ini), Math.min(almocoFixo(p)[1], J.fim), 'Almoço']] : [];
    const fixos = fixo.filter(([a, b]) => b > a).map(([a, b, t]) => `<div class="off fixo" aria-hidden="true" style="top:${px(a - J.ini)}px;height:${px(b - a)}px"><span>${t} (fixo)</span></div>`).join('');
    const now = d === today() && nowMin() > J.ini && nowMin() < J.fim ? `<div class="nowline" style="top:${px(nowMin() - J.ini)}px"></div>` : '';
    /* U-18: por teclado e leitor de tela, o primeiro item de cada coluna é um botão que abre o agendamento já com o profissional */
    const novo = `<button type="button" class="ag-new" data-act="new-slot" data-prof="${esc(p.id)}" data-d="${esc(d)}">Novo horário com ${esc(p.nome)}</button>`;
    return `<div class="ag-col" role="group" aria-label="${esc(p.nome)}" style="--bg:${hex(p.bg)};height:${px(H)}px" data-act="slot" data-prof="${esc(p.id)}" data-d="${esc(d)}" data-ini="${esc(J.ini)}">${novo}${fechados}${fixos}${bl}${items}${now}</div>`;
  }).join('');
  const heads = profs.map(p => { const n = db.agendamentos.filter(a => a.data === d && a.profId === p.id && a.status !== 'cancelado').length; return `<div class="ag-head" style="--c:${hex(p.anel)}">${esc(p.nome)}${n ? ` <span class="badge">${n}</span>` : ''}</div>`; }).join('');
  const chips = todos.map(p => `<button class="chip" data-act="toggle-prof" data-id="${esc(p.id)}" aria-pressed="${esc(filtroProfs.has(p.id))}">${avatar(p)}${esc(p.nome.split(' ')[0])}${ICON.check}</button>`).join('');
  const fx = faixasDoDia(d);
  const aviso = fx.length ? '' : `<p class="dia-fechado" role="status">${ICON.block} Fechado neste dia (${NOME_DIA[dateObj(d).getDay()]}). ${nAg ? 'Os atendimentos já marcados continuam aparecendo.' : 'Para abrir, ajuste em Horário de funcionamento, no menu.'}</p>`;
  return `
  <div class="daybar">
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${lbl.strong}</b> ${lbl.rest}</span> <span class="badge" title="Agendamentos do dia">${nAg}</span><input type="date" value="${esc(d)}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia">${ICON.next}</button>
    ${d !== today() ? `<button class="link" data-act="day" data-d="${esc(today())}" style="padding:0 8px">Hoje</button>` : ''}
    <div class="chips" role="group" aria-label="Profissionais visíveis">${chips}</div>
  </div>
  ${aviso}
  ${profs.length ? `<div class="agenda" id="agendaScroll"><div class="ag-grid" style="--cols:${profs.length}">
    <div class="ag-corner"></div>${heads}
    <div class="ag-hours" style="height:${px(H)}px">${horas.join('')}</div>${cols}
  </div></div>` : (db.profissionais.length ? `<div class="empty"><b>Nenhum profissional visível</b>Ative ao menos um profissional nos filtros acima.</div>` : `<div class="empty"><b>Primeiros passos</b>Para começar, cadastre a <a href="#/equipe">equipe</a> e os <a href="#/servicos">serviços</a>. Depois é só agendar.</div>`)}
  <button class="fab" data-act="new-ag" data-d="${esc(d)}" aria-label="Novo agendamento">${ICON.plus}</button>`;
};
function scrollAgenda() {
  const el = $('#agendaScroll'); if (!el) return;
  const d = route.q.d || today(), J = janelaDoDia(d);
  const ref = d === today() ? Math.max(nowMin() - 60, J.ini) : J.ini + 60;
  el.scrollTop = ((ref - J.ini) / 60) * hourPx();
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
        <div class="row" style="margin-top:8px">${avatar(p)}<span class="grow muted">${esc(p.nome)}${p.ativo ? '' : ' (inativo)'}</span>${!a.fechamentoId && a.status !== 'cancelado' ? `<button class="link" data-act="edit-ag" data-id="${esc(a.id)}" style="font-size:14.5px">${ICON.edit} Editar</button>` : ''}${!a.fechamentoId ? `<button class="link" data-act="del-ag" data-id="${esc(a.id)}" style="color:var(--color-danger);font-size:14.5px">Excluir</button>` : ''}</div></div>`;
    }).join('') : `<div class="empty"><b>Comanda vazia</b>Adicione um serviço.</div>`}
    ${c.obs ? `<div class="card" style="background:#fffbea;border-color:#f0dc8a"><b>Observação:</b> ${esc(c.obs)}</div>` : ''}
    ${fechs.map(f => `<div class="card"><div class="fech-top"><b>Fechamento nº ${esc(f.numero)}</b><span class="money fech-total">${brl(f.total)}</span></div>
      ${f.gorjeta > 0 ? `<p class="muted" style="margin:4px 0 0">Gorjeta lançada na época: ${brl(f.gorjeta)} (histórico, só leitura)</p>` : ''}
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
  const itens = itensAbertos(cid, d);
  const c = byId('clientes', cid);
  setBar({sup: 'Fechamento', title: c ? c.nome : '', back: `#/comanda/${cid}/${d}`});
  if (!c || !itens.length) return `<div class="wrap"><div class="empty"><b>Nada para fechar</b>Todos os itens desta comanda já foram fechados.</div><a class="btn ghost block" href="#/comandas?d=${esc(d)}">Voltar às comandas</a></div>`;
  fechForm = {forma: null};
  const subtotal = fromC(somaC(itens, a => a.preco));
  const saldo = saldoCliente(cid);
  const semConta = saldo <= 0;
  const primeira = Object.keys(FORMAS).find(k => !(k === 'conta' && semConta));
  return `<form class="wrap stack" data-form="fechar" data-c="${esc(cid)}" data-d="${esc(d)}" novalidate>
    <div class="card"><div class="between" style="margin-bottom:6px"><b style="font-size:17px">${dayText(d, true)}</b><span class="muted">${itens.length} ${itens.length > 1 ? 'itens' : 'item'}</span></div>
      ${itens.map(a => `<div class="row" style="padding:8px 0;border-top:1px solid var(--border-default)"><span class="grow"><span style="font-size:17px">${esc(byId('servicos', a.servicoId).nome)}</span><br><small class="muted">${esc(byId('profissionais', a.profId).nome)}</small></span><span class="money">${brl(a.preco)}</span></div>`).join('')}
    </div>
    <div class="form-grid">
      <div class="field"><label for="fDesc">Desconto (R$)</label><input id="fDesc" name="desconto" inputmode="decimal" placeholder="0,00" data-act-input="recalc"></div>
    </div>
    <div class="card summary"><span class="k">Subtotal</span><span class="k" style="text-align:right">Total a pagar</span><span class="v money" id="fSub" data-v="${esc(subtotal)}">${brl(subtotal)}</span><span class="v money" id="fTot" style="text-align:right;color:var(--color-brand)">${brl(subtotal)}</span></div>
    <div><div class="sec-title" style="margin-top:4px">Forma de pagamento</div>
      <div class="paygrid" role="radiogroup" aria-label="Forma de pagamento">
      ${Object.entries(FORMAS).map(([k, f]) => `<button type="button" class="payopt" role="radio" aria-checked="false" tabindex="${k === primeira ? 0 : -1}" data-act="forma" data-k="${esc(k)}" ${k === 'conta' && semConta ? 'disabled' : ''}><b>${f.nome}</b><small>${k === 'conta' ? 'Saldo: ' + brl(saldo) : f.sub}</small></button>`).join('')}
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
  const desc = parseMoney($('#fDesc').value || 0);
  const tot = fromC(toC(sub) - (isNaN(desc) || desc < 0 ? 0 : toC(desc)));
  $('#fTot').textContent = brl(tot);
  $('#fErr').textContent = isNaN(desc) ? 'Valor inválido.' : desc < 0 ? 'O desconto não pode ser negativo.' : desc > sub ? 'O desconto não pode ser maior que o subtotal.' : '';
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
  const passadas = ags.filter(a => (a.data < t || a.fechamentoId) && a.status !== 'cancelado').sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
  const futuras = ags.filter(a => a.data >= t && !a.fechamentoId && a.status !== 'cancelado').sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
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
        <div class="row"><a class="ibtn" style="border:1.5px solid var(--whatsapp,#3fa34d);color:#3fa34d" href="https://wa.me/55${esc(c.tel.replace(/\D/g, ''))}" target="_blank" rel="noopener noreferrer" aria-label="Chamar no WhatsApp">${ICON.wa}</a><a class="ibtn" style="border:1.5px solid var(--color-action);color:var(--color-action)" href="tel:${esc(c.tel.replace(/\D/g, ''))}" aria-label="Ligar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a></div></div>
        ${c.obs ? `<p style="margin:12px 0 0"><b>Obs.:</b> ${esc(c.obs)}</p>` : ''}</div>
      ${visita(passadas, 'Última visita')}${visita(futuras, 'Próxima visita')}</div>`;
  } else if (tab === 'agendamentos') {
    const all = ags.slice().sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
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

/* ---------- VIEW: Configurações ---------- */
/* v0.5.0: em seções. Ordem fixa: Identificação, Horário de funcionamento, Pagamento de comissões, Backup, Instalar o app,
   Privacidade e Segurança, Sobre. O que é do estúdio e do gestor fica aqui. */
const NOVIDADES = [  // resumo embutido do CHANGELOG da versão atual (funciona offline; o .md não vai para o celular)
  'Configurações agora tem seções: Backup, Instalar o app, Privacidade e Segurança e Sobre.',
  'Exportar e importar backup saíram do menu lateral e ficam em Configurações > Backup, com a data do último backup.',
  'Lembrete de backup configurável: a cada 7, 15 ou 30 dias, ou desligado.',
  'Instalar o app: botão de instalar quando o navegador permite, "Já instalado" quando já está instalado e passo a passo para Android, iPhone e computador.',
  'Privacidade: mostra onde ficam os dados, se o armazenamento é protegido contra limpeza automática (com botão para pedir) e permite apagar todos os dados do aparelho, só depois de um backup e digitando APAGAR.',
  'Novo esquema de dados (v5). Backups de versões anteriores continuam abrindo.',
  'Bloqueio do app com PIN de 6 números (Configurações > Privacidade e Segurança): trava o app neste celular. Ele não embaralha os dados guardados, e uma tela explica a diferença entre o PIN e a senha do backup antes de ativar.',
  'Biometria do celular (digital ou rosto) como atalho opcional, sempre com o PIN como alternativa; tempo até bloquear de 1, 5, 15 ou 30 minutos, ou nunca; 5 erros seguidos do PIN impõem espera crescente (nunca apaga dados).',
  'Backup com senha (opcional): o arquivo sai cifrado (AES-256) e pede a senha ao importar. Backups antigos, sem senha, continuam abrindo. Esquecer a senha do backup ou o PIN não tem recuperação: o MANUAL explica o que fazer.'
];
const INSTRUCOES_INSTALAR = [
  ['Android (Chrome)', 'Menu > Instalar app'],
  ['iPhone (Safari)', 'Compartilhar > Adicionar à Tela de Início'],
  ['Computador (Chrome/Edge)', 'Ícone de instalar na barra de endereço']
];
const jaInstalado = () => { try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true; } catch { return false; } };
let persistente = null; // null = ainda não lido; true/false = navigator.storage.persisted(); 'indisponivel' = o navegador não tem a API
async function lerPersistencia() {
  let novo;
  try { novo = navigator.storage?.persisted ? await navigator.storage.persisted() : 'indisponivel'; } catch { novo = 'indisponivel'; }
  if (novo !== persistente) { persistente = novo; if (route?.name === 'config' && !locked) renderSafe(); }
}
async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) { toast('Este navegador não permite pedir proteção do armazenamento.'); return; }
    const ok = await navigator.storage.persist();
    persistente = ok; if (route?.name === 'config') renderSafe();
    toast(ok ? 'Armazenamento protegido.' : 'O navegador não concedeu. Instalar o app e usá-lo com frequência ajuda.');
  } catch { toast('Não foi possível pedir a proteção do armazenamento.'); }
}
function dataBackupTexto() {
  const m = lerMeta(); if (!m.lastBackup) return null;
  const d = new Date(m.lastBackup); if (isNaN(d)) return null;
  const dias = Math.round((dateObj(today()) - dateObj(iso(d))) / 864e5);
  return `${dayText(iso(d), true)} às ${pad(d.getHours())}:${pad(d.getMinutes())} (${dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`})`;
}
const lembreteNome = n => (n === 0 ? 'Desligado' : `A cada ${n} dias`);
function secBackupHTML() {
  const ult = dataBackupTexto(), n = db.config.lembreteBackupDias;
  return `<section class="card" aria-labelledby="secBackup" id="cfgBackup"><h2 id="secBackup">${ICON.archive} Backup</h2>
    <p style="margin:0 0 12px">Último backup: <b id="ultBackup">${ult ? esc(ult) : 'nenhum ainda'}</b></p>
    <div class="cfg-acoes"><button class="btn primary" data-act="export">${ICON.down} Exportar backup</button><button class="btn ghost" data-act="import">${ICON.up} Importar backup</button>${temBackupAutomatico() ? `<button class="btn ghost" data-act="export-bak" id="bakBtn">${ICON.down} Baixar cópia automática</button>` : ''}</div>
    <div class="field" style="margin-top:14px"><label for="lembDias">Lembrete de backup</label><select id="lembDias" data-act-change="lembrete-dias">${LEMBRETE_OPCOES.map(o => `<option value="${o}" ${o === n ? 'selected' : ''}>${lembreteNome(o)}</option>`).join('')}</select></div></section>`;
}
function secPlanilhasHTML() {
  return `<section class="card" aria-labelledby="secPlan" id="cfgPlanilhas"><h2 id="secPlan">${ICON.table} Importar planilhas</h2>
    <div class="cfg-acoes">
      <button class="btn primary" data-act="imp-plan" data-tipo="servicos">${ICON.up} Serviços</button>
      <button class="btn primary" data-act="imp-plan" data-tipo="clientes">${ICON.up} Clientes (ZION Clientes)</button>
      <button class="btn primary" data-act="imp-plan" data-tipo="profissionais">${ICON.up} Profissionais</button>
    </div>
    <h3 class="sub">Modelos (Excel e CSV)</h3>
    <div class="cfg-acoes">
      <button class="btn ghost" data-act="mod-xlsx">${ICON.down} Modelo Excel (.xlsx)</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="servicos">${ICON.down} CSV Serviços</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="clientes">${ICON.down} CSV Clientes</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="profissionais">${ICON.down} CSV Profissionais</button>
    </div></section>`;
}
function secInstalarHTML() {
  let corpo;
  if (jaInstalado()) corpo = `<p class="row" style="margin:0"><span class="pill" style="color:var(--fin-positive)">${ICON.check} Já instalado</span></p>`;
  else if (deferredPrompt) corpo = `<button class="btn primary" data-act="install">${ICON.install} Instalar</button>`;
  else corpo = `<dl class="passos">${INSTRUCOES_INSTALAR.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
  return `<section class="card" aria-labelledby="secInstalar" id="cfgInstalar"><h2 id="secInstalar">${ICON.install} Instalar o app</h2>${corpo}</section>`;
}
function secPrivacidadeHTML() {
  const est = persistente === true ? `<span class="pill" style="color:var(--fin-positive)">${ICON.check} Protegido</span>`
    : persistente === false ? `<span class="pill" style="color:#8a5a00">Não protegido</span>`
    : persistente === 'indisponivel' ? `<span class="pill" style="color:var(--text-muted)">Indisponível</span>`
    : `<span class="muted">Verificando...</span>`;
  return `<section class="card" aria-labelledby="secPriv" id="cfgPrivacidade"><h2 id="secPriv">${ICON.shield} Privacidade e Segurança</h2>
    <p id="persEstado" style="margin:0 0 10px" class="row" aria-live="polite"><span style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b>Armazenamento:</b> ${est}</span></p>
    ${persistente === false ? `<button class="btn ghost" data-act="pedir-persistencia" id="persBtn">${ICON.shield} Proteger o armazenamento</button>` : ''}
    ${blocoBloqueioHTML()}
    <h3 class="sub">Apagar dados</h3>
    <button class="btn danger" data-act="apagar-tudo" id="apagarBtn">${ICON.trash} Apagar todos os dados deste aparelho</button></section>`;
}
function secSobreHTML() {
  return `<section class="card" aria-labelledby="secSobre" id="cfgSobre"><h2 id="secSobre">${ICON.info} Sobre</h2>
    <p style="margin:0 0 6px"><b>ZION Agenda</b> · versão <b id="sobreVersao">${esc(APP_VERSION)}</b></p>
    <p class="muted" style="margin:0">Agenda de atendimentos, comandas, caixa e comissões para o estúdio.</p></section>`;
}
VIEWS.config = () => {
  setBar({title: 'Configurações'});
  lerPersistencia();
  const h = db.config.horario, c = db.config;
  const linha = i => { const d = h.dias[i]; return `<div class="between" style="padding:6px 0;border-top:1px solid var(--border-default)"><span style="text-transform:capitalize">${esc(NOME_DIA[i])}</span><span class="money">${!d.aberto ? 'Fechado' : `${hhmm(d.entrada)} às ${hhmm(d.saida)}${d.almoco ? ` · almoço ${hhmm(d.almoco[0])}–${hhmm(d.almoco[1])}` : ''}`}</span></div>`; };
  return `<div class="wrap stack">
    <section class="card" aria-labelledby="secId"><div class="between"><h2 id="secId" style="margin:0">Identificação</h2><button class="link" data-act="config">${ICON.edit} Editar</button></div>
      <p style="margin:6px 0 0"><b>${esc(c.estabelecimento)}</b><br><span class="muted">${c.usuario ? 'Quem usa: ' + esc(c.usuario) : 'Quem usa: não identificado'}</span></p></section>
    <section class="card" aria-labelledby="secHor"><div class="between"><h2 id="secHor" style="margin:0">Horário de funcionamento</h2><button class="link" data-act="horario">${ICON.edit} Editar</button></div>
      <p class="muted" style="margin:6px 0">Intervalo da grade: <b>${h.passo} minutos</b></p>${DIAS_ORDEM.map(linha).join('')}</section>
    <section class="card" aria-labelledby="secCom"><div class="between"><h2 id="secCom" style="margin:0">Pagamento de comissões</h2><button class="link" data-act="periodo-comissao">${ICON.edit} Editar</button></div>
      <p style="margin:6px 0 0">Periodicidade: <b>${esc(PERIODOS_COMISSAO[c.comissaoPeriodo])}</b></p></section>
    ${secBackupHTML()}${secPlanilhasHTML()}${secInstalarHTML()}${secPrivacidadeHTML()}${secSobreHTML()}
  </div>`;
};
function dlgNovidades() {
  openDlg(`Novidades da versão ${esc(APP_VERSION)}`, `<ul class="lista-simples">${NOVIDADES.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, `<button type="button" class="btn primary" data-act="close-dlg">Fechar</button>`);
}
function dlgLicencaFonte() {
  openDlg('Licença da fonte', `<p style="margin:0 0 10px">O texto do app usa a fonte <b>Nunito Sans</b>, copyright 2016 The Nunito Sans Project Authors, distribuída com o app (nada é baixado da internet).</p>
    <p style="margin:0 0 10px">Licença: <b>SIL Open Font License, versão 1.1 (OFL)</b>. Ela permite usar, estudar, copiar e redistribuir a fonte, inclusive junto com programas, desde que o aviso de copyright e a licença acompanhem a fonte e ela não seja vendida sozinha. O texto completo está no arquivo <code>fonts/OFL.txt</code> do código do app e em <b>openfontlicense.org</b>.</p>`, `<button type="button" class="btn primary" data-act="close-dlg">Fechar</button>`);
}
/* Apagar tudo: exige backup (exportado agora ou declarado) e a palavra APAGAR. Guarda a cópia automática antes (BAK_KEY). */
function dlgApagarTudo() {
  openDlg('Apagar todos os dados', `<div class="form-grid">
    <p style="margin:0">Isto remove <b>tudo</b> o que o app guarda neste aparelho: clientes, agendamentos, caixa, comissões e configurações. <b>Não pode ser desfeito</b> pelo app, a não ser importando um backup.</p>
    <div class="field"><span class="lbl">1. Garanta o backup</span><button type="button" class="btn ghost" data-act="apagar-exportar">${ICON.down} Exportar backup agora</button><span class="hint" id="apagarBk" aria-live="polite">Nenhum backup exportado nesta janela.</span>
      <label class="check"><input type="checkbox" name="jaTenho"> Já tenho um backup recente guardado fora do aparelho</label></div>
    <div class="field"><label for="apagarTxt">2. Digite APAGAR para confirmar</label><input id="apagarTxt" name="confirma" autocomplete="off" autocapitalize="characters" spellcheck="false" data-desc="apagarDica" aria-describedby="apagarDica"><span class="hint" id="apagarDica">Em letras maiúsculas. Uma cópia automática da base atual fica guardada no aparelho.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger solid" type="submit">${ICON.trash} Apagar tudo</button>`, 'data-form="apagar"');
}
function apagarTudoDoAparelho(exportado) {
  if (bloqueado) throw new Error('O app está trancado. Digite o PIN primeiro.'); // defesa em profundidade: tela trancada não executa ações
  if (locked) throw new Error('Os dados estão bloqueados. Resolva a tela de recuperação antes.');
  if (!backupAutomatico('antes-de-apagar-tudo') && !exportado) throw new Error('Sem espaço para a cópia automática. Exporte um backup antes de apagar.');
  const antes = db; db = emptyDb();
  if (!save()) { if (!conflitoAba) db = antes; throw Object.assign(new Error(conflitoAba ? MSG_OUTRA_ABA : 'Não foi possível apagar os dados. Nada foi alterado.'), {falhaGravacao: true}); }
  gravarMeta({since: today(), lastBackup: undefined});
  lembreteAdiado = false; filtroProfs = null; detailSel = null;
}

/* ---------- VIEW: Equipe / Profissional ---------- */
VIEWS.equipe = () => {
  setBar({title: 'Equipe'});
  const l = db.profissionais.filter(p => p.ativo), inativos = db.profissionais.filter(p => !p.ativo);
  const linha = p => `<a class="li card" href="#/profissional/${esc(p.id)}" style="border-radius:var(--radius-lg)">${avatar(p, 'm')}<span class="grow"><b>${esc(p.nome)}</b><small>${resumoServicos(p.id)} · ${p.comissao}% comissão${p.ativo ? '' : ' · inativo'}</small></span><span class="money" style="font-weight:800">${brl(saldoProf(p.id))}</span>${ICON.chev}</a>`;
  const vazio = !l.length ? `<div class="empty"><b>${inativos.length ? 'Nenhum profissional ativo' : 'Nenhum profissional cadastrado'}</b>Toque em + para cadastrar${inativos.length ? ' ou reative um profissional abaixo' : ' o primeiro'}.</div>` : '';
  return `<div class="wrap stack">${vazio}${l.length ? `<div class="grid-cards">${l.map(linha).join('')}</div>` : ''}
    ${inativos.length ? `<div class="sec-title">Inativos (${inativos.length})</div><p class="muted" style="margin:0">Não aparecem na agenda nem ao agendar. O histórico, as comissões e o extrato continuam aqui.</p><div class="grid-cards">${inativos.map(linha).join('')}</div>` : ''}</div>
  <button class="fab" data-act="new-prof" aria-label="Novo profissional">${ICON.plus}</button>`;
};
VIEWS.profissional = ({params: [pid]}) => {
  const p = byId('profissionais', pid);
  if (!p) { setBar({title: 'Profissional', back: '#/equipe'}); return `<div class="empty"><b>Profissional não encontrado</b></div>`; }
  setBar({sup: 'Ficha do profissional', title: p.nome, back: '#/equipe', actions: `<button class="ibtn" data-act="edit-prof" data-id="${esc(pid)}" aria-label="Editar profissional">${ICON.edit}</button>`});
  const l = db.comissoes.filter(x => x.profId === pid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const ent = l.filter(x => x.valor > 0), sai = l.filter(x => x.valor < 0), saldo = saldoProf(pid);
  const per = periodoComissao();
  const regras = db.regrasComissao.filter(r => r.profId === pid).map(r => ({r, s: byId('servicos', r.servicoId)})).sort((x, y) => x.s.nome.localeCompare(y.s.nome, 'pt-BR'));
  return `<div class="wrap stack">
    <div class="card row">${avatar(p, 'l')}<span class="grow"><b style="font-size:23px;font-weight:900;display:block">${esc(p.nome)}</b><span class="muted">${resumoServicos(p.id)} · ${p.comissao}% · ${!p.ativo ? '<b>inativo</b>' : p.atende ? 'na agenda' : 'fora da agenda'}${(p.folgaDias || []).length ? ' · folga: ' + p.folgaDias.map(i => NOME_DIA[i].split('-')[0]).join(', ') : ''}${p.almoco ? ` · almoço ${hhmm(p.almoco[0])}–${hhmm(p.almoco[1])}` : ''}</span></span>
      <span style="text-align:right"><span class="badge" style="background:var(--fin-commission);font-size:15px">${brl(saldo)}</span><br><button class="link" data-act="pay-comm" data-id="${esc(pid)}" style="margin-top:8px">Pagar comissões</button></span></div>
    <div class="card" aria-labelledby="perTit"><h3 id="perTit" style="margin:0 0 6px">Comissões do período (${esc(PERIODOS_COMISSAO[db.config.comissaoPeriodo].toLowerCase())})</h3>
      <div class="between"><span class="muted">${esc(dayText(per.ini))} a ${esc(dayText(per.fim))}</span><b class="money">${brl(comissaoDoPeriodo(pid, per))}</b></div>
      <p class="muted" style="margin:6px 0 0">Próximo pagamento: <b>${esc(dayText(per.fim, true))}</b>${per.fim === today() ? ' (hoje)' : ` (em ${Math.round((dateObj(per.fim) - dateObj(today())) / 864e5)} dia(s))`}. O saldo total a receber é ${brl(saldo)}; você decide o valor a pagar.</p></div>
    <div class="card summary"><div><div class="k" style="color:var(--fin-income)">Entradas | ${ent.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(ent, x => x.valor)))}</div></div><div><div class="k" style="color:var(--fin-outcome)">Saídas | ${sai.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(sai, x => x.valor)))}</div></div></div>
    <div class="card" aria-labelledby="regTit"><div class="between"><h3 id="regTit" style="margin:0">Comissão por serviço</h3><button class="link" data-act="new-regra" data-id="${esc(pid)}">${ICON.plus} Nova regra</button></div>
      <p class="muted" style="margin:6px 0 0">Padrão de ${esc(p.nome.split(' ')[0])}: <b>${p.comissao}%</b>. Uma regra vale no lugar do padrão só para aquele serviço, nos próximos fechamentos (os já feitos não mudam).</p>
      ${regras.length ? `<div class="list" style="margin-top:10px">${regras.map(({r, s: sv}) => `<div class="li"><span class="grow"><b>${esc(sv.nome)}</b><small>${esc(sv.categoria)}${sv.ativo ? '' : ' · serviço desativado'}</small></span><b class="money">${r.pct}%</b><button class="ibtn" data-act="edit-regra" data-id="${esc(r.id)}" aria-label="Editar regra de ${esc(sv.nome)}">${ICON.edit}</button><button class="ibtn" data-act="del-regra" data-id="${esc(r.id)}" aria-label="Excluir regra de ${esc(sv.nome)}">${ICON.trash}</button></div>`).join('')}</div>` : `<p class="muted" style="margin:10px 0 0">Nenhuma regra: todos os serviços usam ${p.comissao}%.</p>`}</div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>${esc(x.ref)}${x.cliente ? ' · Cliente: ' + esc(x.cliente) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem resultados</b>Nenhuma comissão registrada.</div>`}
    <div class="card"><b>${p.ativo ? 'Inativar profissional' : 'Reativar profissional'}</b><p class="muted" style="margin:6px 0 10px">${p.ativo ? 'Quem sai da equipe some da agenda e das listas de novo agendamento. O histórico, as comissões e o extrato ficam guardados.' : 'Volta para a equipe e para a agenda (se estiver marcado como "aparece na agenda").'}</p>
      <button class="btn ${p.ativo ? 'danger' : 'primary'} block" data-act="${p.ativo ? 'inativar-prof' : 'reativar-prof'}" data-id="${esc(pid)}">${p.ativo ? 'Inativar' : 'Reativar'} ${esc(p.nome.split(' ')[0])}</button></div>
  </div>`;
};

/* ---------- VIEW: Serviços ---------- */
VIEWS.servicos = () => {
  setBar({title: 'Serviços'});
  const linha = s => {
    const ps = s.profs.map(id => byId('profissionais', id)).filter(p => p && p.ativo);
    return `<button class="li" data-act="edit-serv" data-id="${esc(s.id)}"><span class="grow"><b>${esc(s.nome)}</b>${s.ativo ? '' : ' <span class="tag-avulso">Desativado</span>'}<small>${brl(s.preco)} | ${s.duracao >= 60 ? (s.duracao / 60).toLocaleString('pt-BR') + ' h' : s.duracao + ' min'}${ps.length ? '' : ' · Sem profissional'}</small></span><span class="row" style="gap:2px">${ps.map(p => avatar(p)).join('')}</span>${ICON.chev}</button>`;
  };
  const cats = {};
  db.servicos.filter(s => s.ativo).forEach(s => (cats[s.categoria] ||= []).push(s));
  const inativos = db.servicos.filter(s => !s.ativo);
  if (!Object.keys(cats).length && !inativos.length) return `<div class="wrap"><div class="empty"><b>Nenhum serviço cadastrado</b>Toque em + para cadastrar o primeiro.</div></div><button class="fab" data-act="new-serv" aria-label="Novo serviço">${ICON.plus}</button>`;
  return `<div class="wrap">${Object.entries(cats).map(([cat, l]) => `<div class="sec-title">${esc(cat)}</div><div class="list">${l.map(linha).join('')}</div>`).join('')}
    ${inativos.length ? `<div class="sec-title">Desativados (${inativos.length})</div><p class="muted" style="margin:0 2px 8px">Não aparecem ao agendar. O histórico continua. Toque para reativar ou editar.</p><div class="list">${inativos.map(linha).join('')}</div>` : ''}</div>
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
/* Fechar o diálogo apaga o conteúdo: senha ou PIN digitados não ficam no DOM depois de fechar nem de trancar (B-50-01). */
function limparDlg() { dlg.querySelectorAll('input').forEach(i => { try { i.value = ''; } catch { /* ignora */ } }); dlg.innerHTML = ''; }
const closeDlg = () => { if (dlg.open) { dlg.close(); limparDlg(); } };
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
/* RN-11: horas de início possíveis no dia (faixas abertas, de passo em passo). `extra`: um início já gravado fora da grade/horário,
   mantido na lista para não sumir ao editar. */
function optionsHoras(sel, d, extra = null) {
  const l = iniciosDoDia(d);
  if (extra !== null && !l.includes(extra)) { l.push(extra); l.sort((a, b) => a - b); }
  if (!l.length) return `<option value="">${esc(foraDoHorario(d, 0, 1) || 'Sem horário')}</option>`;
  return l.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${hhmm(m)}${iniciosDoDia(d).includes(m) ? '' : ' (fora do horário)'}</option>`).join('');
}
// início padrão de um novo agendamento: hoje, o próximo ponto da grade a partir de agora; outros dias, o primeiro do dia
function inicioPadrao(d) {
  const l = iniciosDoDia(d);
  if (!l.length) return null;
  if (d === today()) return l.find(m => m >= nowMin()) ?? l[l.length - 1];
  return l.find(m => m >= 9 * 60) ?? l[0];
}

function dlgAgendamento({d = today(), prof = '', inicio = null, c = ''}) {
  const profs = profsAgenda().filter(x => servicosDoProf(x.id).length); // RN-47: sem serviço marcado, o profissional não é oferecido ao agendar
  if (!profs.length || !db.servicos.some(s => s.ativo)) { toast(profsAgenda().length && db.servicos.some(s => s.ativo) ? 'Marque os serviços de ao menos um profissional (no cadastro dele) antes de agendar.' : 'Cadastre ao menos um profissional e um serviço antes de agendar.'); return; }
  const p0 = profs.some(x => x.id === prof) ? prof : profs[0].id;
  const ini = inicio ?? inicioPadrao(d);
  openDlg('Novo agendamento', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="aCli">Cliente</label><select id="aCli" name="cliente" required><option value="">Escolher cliente…</option><option value="__novo">+ Novo cliente</option>${db.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => `<option value="${esc(x.id)}" ${x.id === c ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field" id="aNovoWrap" hidden style="grid-column:1/-1"><label for="aNovoNome">Nome do novo cliente</label><input id="aNovoNome" name="novoNome" maxlength="120" autocomplete="off"><label for="aNovoTel">Celular</label><input id="aNovoTel" name="novoTel" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel"></div>
    <div class="field"><label for="aProf">Profissional</label><select id="aProf" name="prof" data-act-change="ag-prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === p0 ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field"><label for="aServ">Serviço</label><select id="aServ" name="servico" required>${optionsServ(p0)}</select></div>
    <div class="field"><label for="aData">Data</label><input id="aData" type="date" name="data" value="${esc(d)}" required data-act-change="ag-data"></div>
    <div class="field"><label for="aHora">Início</label><select id="aHora" name="inicio">${optionsHoras(ini, d)}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="aSt">Status inicial</label><select id="aSt" name="status"><option value="marcado">Marcado</option><option value="confirmado">Confirmado</option></select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Agendar</button>`, 'data-form="agendar"');
}
// serviços que o profissional executa; `atual` mantém na lista o serviço já gravado (mesmo desativado) ao editar
function optionsServ(pid, atual = null) {
  const l = db.servicos.filter(s => (s.ativo && s.profs.includes(pid)) || s.id === atual);
  return l.length ? l.map(s => `<option value="${esc(s.id)}" data-preco="${esc(s.preco)}" ${s.id === atual ? 'selected' : ''}>${esc(s.nome)} — ${brl(s.preco)} · ${s.duracao} min${s.ativo ? '' : ' (desativado)'}</option>`).join('') : '<option value="">Nenhum serviço para este profissional</option>';
}
const moedaCampo = v => fromC(toC(v)).toFixed(2).replace('.', ',');
/* RN-19..22: editar/remarcar. Preço e duração ficam congelados; mudam ao trocar o serviço ou ao editar o preço. */
function dlgEditarAgendamento(id) {
  const a = byId('agendamentos', id);
  if (!a || a.fechamentoId || a.status === 'cancelado') { toast('Este item não pode mais ser editado.'); return; }
  const profs = db.profissionais.filter(x => (x.ativo && x.atende) || x.id === a.profId);
  openDlg('Editar agendamento', `<div class="form-grid two">
    <p class="muted" style="grid-column:1/-1;margin:0"><b>${esc(nomeDe(a))}</b> · ${esc(STATUS[a.status].nome)}</p>
    <div class="field"><label for="eProf">Profissional</label><select id="eProf" name="prof" data-act-change="ed-prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === a.profId ? 'selected' : ''}>${esc(x.nome)}${x.ativo ? '' : ' (inativo)'}</option>`).join('')}</select></div>
    <div class="field"><label for="eServ">Serviço</label><select id="eServ" name="servico" required data-act-change="ed-serv">${optionsServ(a.profId, a.servicoId)}</select></div>
    <div class="field"><label for="eData">Data</label><input id="eData" type="date" name="data" value="${esc(a.data)}" required data-act-change="ed-data"></div>
    <div class="field"><label for="eHora">Início</label><select id="eHora" name="inicio" data-orig-d="${esc(a.data)}" data-orig-i="${esc(a.inicio)}">${optionsHoras(a.inicio, a.data, a.inicio)}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="ePreco">Preço deste atendimento (R$)</label><input id="ePreco" name="preco" inputmode="decimal" value="${esc(moedaCampo(a.preco))}" required data-act-input="ed-preco" data-desc="ePrecoDica" aria-describedby="ePrecoDica"><span class="hint" id="ePrecoDica">Vale só para este atendimento; o preço do serviço no cadastro não muda. Ao trocar o serviço, o preço acompanha o novo serviço (você pode editar em seguida).</span></div>
    <p class="hint" style="grid-column:1/-1;margin:0">Mudar data, hora ou profissional de um item Confirmado volta o status para Marcado.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="editar-ag" data-id="${esc(id)}"`);
}

/* RN-23/24: bloqueio de agenda (folga, almoço). Criar, editar e remover pela tela. */
function opcoesBloqueio(d, ini, fim) {
  const J = janelaDoDia(d), p = passoGrade(), ini0 = ini ?? J.ini;
  const pontos = [], fins = [];
  for (let m = J.ini; m <= J.fim; m += p) { if (m < J.fim) pontos.push(m); if (m > J.ini) fins.push(m); }
  for (const v of [ini, ini0]) if (v !== null && !pontos.includes(v)) pontos.push(v);
  if (fim !== null && !fins.includes(fim)) fins.push(fim);
  pontos.sort((x, y) => x - y); fins.sort((x, y) => x - y);
  const o = (l, sel) => l.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${hhmm(m)}</option>`).join('');
  return {ini: o(pontos, ini0), fim: o(fins, fim ?? Math.min(ini0 + 60, J.fim))};
}
function dlgBloqueio({id = null, d = today(), prof = ''} = {}) {
  const b = id ? byId('bloqueios', id) : null;
  if (id && !b) { toast('Bloqueio não encontrado.'); return; }
  const profs = db.profissionais.filter(x => (x.ativo && x.atende) || (b && x.id === b.profId));
  if (!profs.length) { toast('Cadastre ao menos um profissional antes de bloquear a agenda.'); return; }
  const data = b ? b.data : d, o = opcoesBloqueio(data, b ? b.inicio : (iniciosDoDia(data)[0] ?? null), b ? b.fim : null);
  openDlg(b ? 'Editar bloqueio' : 'Bloquear horário', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="bProf">Profissional</label><select id="bProf" name="prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === (b ? b.profId : (prof || profs[0].id)) ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="bData">Data</label><input id="bData" type="date" name="data" value="${esc(data)}" required data-act-change="blk-data"></div>
    <div class="field"><label for="bIni">Início</label><select id="bIni" name="inicio">${o.ini}</select></div>
    <div class="field"><label for="bFim">Fim</label><select id="bFim" name="fim">${o.fim}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="bMot">Motivo (até 60 letras)</label><input id="bMot" name="motivo" maxlength="60" value="${esc(b ? b.motivo : '')}" placeholder="${esc(MOTIVO_BLOQUEIO_PADRAO)}" autocomplete="off" data-desc="bMotDica" aria-describedby="bMotDica"><span class="hint" id="bMotDica">Ex.: folga, almoço, curso. Vazio vale "${esc(MOTIVO_BLOQUEIO_PADRAO)}".</span></div>
  </div><div id="dlgAviso" aria-live="polite"></div><p class="err" role="alert"></p>`, `${b ? '<button type="button" class="btn danger" data-act="del-blk" data-id="' + esc(b.id) + '">Remover</button>' : ''}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit" id="bSalvar">Salvar</button>`, `data-form="bloqueio" data-id="${esc(id || '')}"`);
}
/* Aviso dentro do diálogo (RN-24 e RN-30): primeiro envio mostra a lista e troca o botão; o segundo confirma. Qualquer mudança no formulário cancela o aviso. */
function mostrarAviso(f, html, rotuloBotao) {
  f.dataset.avisado = '1';
  const el = dlg.querySelector('#dlgAviso'); el.innerHTML = `<div class="aviso" role="alert">${html}</div>`;
  const btn = f.querySelector('button[type="submit"]'); f.dataset.rotuloOriginal = btn.textContent; btn.textContent = rotuloBotao;
  el.scrollIntoView?.({block: 'nearest'});
}
function limparAviso(f) {
  if (!f.dataset.avisado) return;
  delete f.dataset.avisado; const el = dlg.querySelector('#dlgAviso'); if (el) el.innerHTML = '';
  const btn = f.querySelector('button[type="submit"]'); if (btn && f.dataset.rotuloOriginal) btn.textContent = f.dataset.rotuloOriginal;
}
const listaAgs = l => `<ul>${l.map(a => `<li>${hhmm(a.inicio)} ${esc(nomeDe(a))} · ${esc(byId('servicos', a.servicoId)?.nome || '')}</li>`).join('')}</ul>`;

/* RN-11: horário de funcionamento (editável) */
let hzEdit = null;
const DIAS_ORDEM = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo na tela
const hzHora = m => (Number.isInteger(m) ? hhmm(m) : '');
const hzCampo = (id, rotulo, dia, k, m) => `<div class="hz-campo"><label for="${id}">${rotulo}</label><input id="${id}" type="time" step="${hzEdit.passo * 60}" value="${esc(hzHora(m))}" data-hz="${k}" data-dia="${dia}"></div>`;
function hzCorpo() {
  return `<div class="field"><label for="hzPasso">Intervalo da grade</label><select id="hzPasso" name="passo" data-act-change="hz-passo">${PASSOS_GRADE.map(n => `<option value="${esc(n)}" ${n === hzEdit.passo ? 'selected' : ''}>${n} minutos</option>`).join('')}</select><span class="hint">Os horários de início da agenda e os horários abaixo seguem este intervalo.</span></div>
    ${DIAS_ORDEM.map(i => { const dia = hzEdit.dias[i], nm = esc(NOME_DIA[i]);
      return `<fieldset class="hz-dia"><legend>${nm}</legend>
        <label class="hz-aberto"><input type="checkbox" data-hz="aberto" data-dia="${i}" ${dia.aberto ? 'checked' : ''}> Aberto</label>
        ${dia.aberto ? `<div class="hz-linha">${hzCampo(`hz${i}e`, 'Entrada', i, 'entrada', dia.entrada)}${hzCampo(`hz${i}s`, 'Fechamento', i, 'saida', dia.saida)}</div>
          <label class="hz-aberto"><input type="checkbox" data-hz="almoco" data-dia="${i}" ${dia.almoco ? 'checked' : ''}> Fecha para o almoço</label>
          ${dia.almoco ? `<div class="hz-linha">${hzCampo(`hz${i}ai`, 'Almoço: início', i, 'ali', dia.almoco[0])}${hzCampo(`hz${i}af`, 'Almoço: fim', i, 'alf', dia.almoco[1])}</div>` : ''}` : '<p class="muted" style="margin:4px 0 0">Fechado.</p>'}
      </fieldset>`; }).join('')}`;
}
function hzRender(foco) {
  dlg.querySelector('#hzCorpo').innerHTML = hzCorpo();
  if (foco) dlg.querySelector(foco)?.focus();
}
/* O horário de funcionamento fica em Configurações (regra de organização: o que vale para todos fica lá; o que é de um profissional, na tela dele). */
function dlgHorario() {
  hzEdit = JSON.parse(JSON.stringify(db.config.horario));
  openDlg('Horário de funcionamento', `<div class="form-grid" id="hzCorpo">${hzCorpo()}</div><p class="hint">Atendimentos já marcados fora do novo horário continuam na agenda. O horário vale para novos agendamentos e remarcações.</p><p class="err" role="alert"></p>`,
    `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="horario"');
}
function dlgPeriodoComissao() {
  openDlg('Pagamento de comissões', `<div class="form-grid"><div class="field"><label for="cpPer">Periodicidade</label><select id="cpPer" name="periodo">${Object.entries(PERIODOS_COMISSAO).map(([k, n]) => `<option value="${esc(k)}" ${k === db.config.comissaoPeriodo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><span class="hint">Semanal: segunda a domingo. Quinzenal: dia 1 a 15 e dia 16 ao fim do mês. Mensal: o mês todo. Só organiza o saldo do período e o vencimento na tela da equipe; o gestor continua decidindo quanto e quando pagar.</span></div></div><p class="err" role="alert"></p>`,
    `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="periodo"');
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
    <div class="field"><label for="cNome">Nome completo</label><input id="cNome" name="nome" value="${esc(c.nome)}" maxlength="120" required autocomplete="off"></div>
    <div class="field"><label for="cTel">Celular</label><input id="cTel" name="tel" value="${esc(c.tel)}" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel" required><span class="hint">Formato (DDD) 9XXXX-XXXX</span></div>
    <div class="field"><label for="cObs">Observações internas</label><textarea id="cObs" name="obs" maxlength="5000">${esc(c.obs)}</textarea></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="cliente" data-id="${esc(id || '')}"`);
}
// horários do almoço: os da grade de Configurações; o valor salvo que não cai nela continua marcado, como "(fora da grade)"
function optionsAlmoco(atual) {
  const g = horasDaGrade(), l = atual != null && !g.includes(atual) ? [...g, atual].sort((a, b) => a - b) : g;
  return `<option value="" ${atual == null ? 'selected' : ''}>Sem almoço</option>` + l.map(m => `<option value="${hhmm(m)}" ${m === atual ? 'selected' : ''}>${hhmm(m)}${g.includes(m) ? '' : ' (fora da grade)'}</option>`).join('');
}
// Combo box multi-seleção personalizado (Design System ZION Agenda): usado em "Serviços que faz" e "Quem executa (opcional)"
function textoResumoCombo(nomes, vazio) {
  if (!nomes.length) return vazio;
  return nomes.slice(0, 2).join(', ') + (nomes.length > 2 ? ` +${nomes.length - 2}` : '');
}
function camposServicosProf(id) {
  const ativos = db.servicos.filter(s => s.ativo).sort((a, b) => a.categoria.localeCompare(b.categoria, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'));
  const inativos = id ? db.servicos.filter(s => !s.ativo && s.profs.includes(id)).length : 0;
  const marcadosL = id ? ativos.filter(s => s.profs.includes(id)) : [];
  const marcados = marcadosL.length;
  const cats = [...new Set(ativos.map(s => s.categoria))];
  const muitos = ativos.length > 6;
  const durCurta = m => (m >= 60 ? (m / 60).toLocaleString('pt-BR') + ' h' : m + ' min');
  const grupos = cats.map(c => `<div class="serv-grupo" data-grupo><b class="serv-cat">${esc(c)}</b>${ativos.filter(s => s.categoria === c).map(s => `<label class="serv-item" data-serv-nome="${esc(s.nome.toLowerCase())}" data-serv-label="${esc(s.nome)}"><input type="checkbox" name="servicos" value="${esc(s.id)}" ${id && s.profs.includes(id) ? 'checked' : ''}><span class="serv-item-nome">${esc(s.nome)}</span><span class="serv-item-meta">${brl(s.preco)} · ${durCurta(s.duracao)}</span></label>`).join('')}</div>`).join('');
  const resumo = textoResumoCombo(marcadosL.map(s => s.nome), 'Selecionar serviços…');
  return `<fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0" id="pServ" data-combo-vazio="Selecionar serviços…"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Serviços que faz</legend>
    ${ativos.length ? `<div class="serv-combo">
      <button type="button" class="serv-trigger" id="pServBtn" data-act="prof-serv-toggle" aria-expanded="false" aria-controls="pServDrop">
        <span class="serv-trigger-txt${marcados ? '' : ' vazio'}" id="pServResumo">${esc(resumo)}</span>
        <span class="serv-trigger-dir">${ICON.chevDown}</span>
      </button>
      <div class="serv-drop" id="pServDrop" hidden>
        ${muitos ? `<div class="serv-ferr"><label class="search">${ICON.search}<span class="sr">Filtrar serviços</span><input type="search" id="pServBusca" placeholder="Filtrar serviços" data-act-input="prof-serv-filtro" autocomplete="off"></label><button type="button" class="btn ghost" data-act="prof-serv-todos">Marcar todos</button><button type="button" class="btn ghost" data-act="prof-serv-nenhum">Limpar</button></div>` : ''}
        <div class="serv-lista" role="group" aria-label="Lista de serviços">${grupos}</div><p class="hint serv-vazio" hidden>Nenhum serviço com esse nome.</p>
      </div>
    </div>
    <p class="hint" id="pServCont" aria-live="polite" style="margin:6px 0 0">${marcados} de ${ativos.length} marcado${marcados === 1 ? '' : 's'}</p>` : '<p class="hint" style="margin:0">Nenhum serviço ativo cadastrado. Cadastre em Serviços e volte aqui para marcar.</p>'}
    ${inativos ? `<p class="hint" style="margin:6px 0 0">Também faz ${inativos} serviço${inativos > 1 ? 's' : ''} desativado${inativos > 1 ? 's' : ''}: o vínculo continua ao salvar.</p>` : ''}</fieldset>`;
}
function camposProfsServ(visiveis, selecionados, extra) {
  const ordenados = [...visiveis].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const marcadosL = ordenados.filter(p => selecionados.includes(p.id));
  const marcados = marcadosL.length;
  const muitos = ordenados.length > 6;
  const itens = ordenados.map(p => `<label class="serv-item" data-serv-nome="${esc(p.nome.toLowerCase())}" data-serv-label="${esc(p.nome)}"><input type="checkbox" name="profs" value="${esc(p.id)}" ${selecionados.includes(p.id) ? 'checked' : ''}><span class="dot" style="background:${hex(p.cor)}" aria-hidden="true"></span><span class="serv-item-nome">${esc(p.nome)}</span><span class="serv-item-meta">${esc(p.comissao)}% comissão</span></label>`).join('');
  const resumo = textoResumoCombo(marcadosL.map(p => p.nome), 'Selecionar profissionais…');
  return `<fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0" id="sProfs" data-combo-vazio="Selecionar profissionais…"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Quem executa (opcional)</legend>
    ${ordenados.length ? `<div class="serv-combo">
      <button type="button" class="serv-trigger" id="sProfsBtn" data-act="serv-prof-toggle" aria-expanded="false" aria-controls="sProfsDrop">
        <span class="serv-trigger-txt${marcados ? '' : ' vazio'}" id="sProfsResumo">${esc(resumo)}</span>
        <span class="serv-trigger-dir">${ICON.chevDown}</span>
      </button>
      <div class="serv-drop" id="sProfsDrop" hidden>
        ${muitos ? `<div class="serv-ferr"><label class="search">${ICON.search}<span class="sr">Filtrar profissionais</span><input type="search" id="sProfsBusca" placeholder="Filtrar profissionais" data-act-input="serv-prof-filtro" autocomplete="off"></label><button type="button" class="btn ghost" data-act="serv-prof-todos">Marcar todos</button><button type="button" class="btn ghost" data-act="serv-prof-nenhum">Limpar</button></div>` : ''}
        <div class="serv-lista" role="group" aria-label="Lista de profissionais">${itens}</div><p class="hint serv-vazio" hidden>Nenhum profissional com esse nome.</p>
      </div>
    </div>
    <p class="hint" id="sProfsCont" aria-live="polite" style="margin:6px 0 0">${marcados} de ${ordenados.length} marcado${marcados === 1 ? '' : 's'}</p>` : '<p class="hint" style="margin:0">Nenhum profissional ativo. Você pode vincular depois no cadastro do profissional.</p>'}
    ${extra.length ? `<input type="hidden" name="profsExtra" value="${esc(extra.join(','))}">` : ''}</fieldset>`;
}
function dlgProf(id) {
  const p = id ? byId('profissionais', id) : {nome: '', cor: '#2f9a83', comissao: 40, atende: true, folgaDias: [], almoco: almocoDoEstudio()};
  const al = p.almoco ? p.almoco : [null, null];
  openDlg(id ? 'Editar profissional' : 'Novo profissional', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="pNome">Nome</label><input id="pNome" name="nome" value="${esc(p.nome)}" maxlength="120" required></div>
    ${camposServicosProf(id)}
    <div class="field"><label for="pCom">Comissão (%)</label><input id="pCom" name="comissao" type="number" min="0" max="100" step="0.01" value="${esc(p.comissao)}" required></div>
    <div class="field"><label for="pCor">Cor do avatar</label><input id="pCor" name="cor" type="color" value="${hex(p.cor)}"></div>
    <div class="field"><label for="pAt">Aparece na agenda?</label><select id="pAt" name="atende"><option value="1" ${p.atende ? 'selected' : ''}>Sim</option><option value="0" ${!p.atende ? 'selected' : ''}>Não</option></select></div>
    <fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Folga fixa (dias em que não trabalha)</legend><div class="chips" style="flex-wrap:wrap">${DIAS_ORDEM.map(i => `<label class="chip"><input type="checkbox" name="folga" value="${i}" ${(p.folgaDias || []).includes(i) ? 'checked' : ''}>${esc(NOME_DIA[i].split('-')[0])}</label>`).join('')}</div></fieldset>
    <div class="field"><label for="pAlI">Almoço: início</label><select id="pAlI" name="almocoIni" data-act-change="prof-almoco">${optionsAlmoco(al[0])}</select></div>
    <div class="field"><label for="pAlF">Almoço: fim</label><select id="pAlF" name="almocoFim" data-act-change="prof-almoco">${optionsAlmoco(al[1])}</select></div>
    <p class="hint" style="grid-column:1/-1;margin:0">Os horários do almoço seguem a grade de Configurações (${passoGrade()} em ${passoGrade()} min). Folga e almoço se repetem toda semana: a grade mostra como indisponível e não permite agendar. Para uma folga em um dia só, use Bloquear horário na agenda. Escolha Sem almoço se não houver.</p>
    <div id="dlgAviso" style="grid-column:1/-1"></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="prof" data-id="${esc(id || '')}"`);
}
// helpers genéricos para os combo boxes multi-seleção (#pServ e #sProfs)
function comboToggle(sel, abrir) {
  const root = dlg.querySelector(sel); if (!root) return;
  const btn = root.querySelector('.serv-trigger'), drop = root.querySelector('.serv-drop');
  if (!btn || !drop) return;
  const vaiAbrir = abrir === undefined ? drop.hidden : !!abrir;
  drop.hidden = !vaiAbrir;
  btn.setAttribute('aria-expanded', String(vaiAbrir));
}
function comboFiltrar(sel, q) {
  const root = dlg.querySelector(sel); if (!root) return;
  const t = String(q || '').trim().toLowerCase();
  let vis = 0;
  root.querySelectorAll('[data-serv-nome]').forEach(l => { const escnd = !!t && !l.dataset.servNome.includes(t); l.hidden = escnd; if (!escnd) vis++; });
  root.querySelectorAll('[data-grupo]').forEach(g => { g.hidden = !g.querySelector('[data-serv-nome]:not([hidden])'); });
  const vz = root.querySelector('.serv-vazio'); if (vz) vz.hidden = vis > 0;
}
function comboContar(sel) {
  const root = dlg.querySelector(sel); if (!root) return;
  const el = root.querySelector('[id$="Cont"]'), res = root.querySelector('.serv-trigger-txt');
  const todos = [...root.querySelectorAll('input[type="checkbox"]')], marc = todos.filter(c => c.checked);
  if (el) el.textContent = `${marc.length} de ${todos.length} marcado${marc.length === 1 ? '' : 's'}`;
  if (res) {
    const nomes = marc.map(c => c.closest('[data-serv-label]')?.dataset.servLabel || '').filter(Boolean);
    res.textContent = textoResumoCombo(nomes, root.dataset.comboVazio || 'Selecionar…');
    res.classList.toggle('vazio', !nomes.length);
  }
}
const profServToggle = abrir => comboToggle('#pServ', abrir);
const profServFiltrar = q => comboFiltrar('#pServ', q);
const profServContar = () => comboContar('#pServ');
const servProfToggle = abrir => comboToggle('#sProfs', abrir);
const servProfFiltrar = q => comboFiltrar('#sProfs', q);
const servProfContar = () => comboContar('#sProfs');
function dlgServ(id) {
  const s = id ? byId('servicos', id) : {nome: '', categoria: '', preco: '', duracao: 30, profs: [], ativo: true};
  const cats = [...new Set(db.servicos.map(x => x.categoria))];
  const usado = id ? db.agendamentos.filter(a => a.servicoId === id).length : 0;
  // profissionais fora da lista (inativos, sem agenda) continuam executando o serviço: não saem ao salvar
  const visiveis = profsAgenda();
  const extra = id ? s.profs.filter(pid => !visiveis.some(p => p.id === pid)) : [];
  const botoes = !id ? '' : (usado
    ? (s.ativo ? '<button type="button" class="btn danger" data-act="desativar-serv" data-id="' + esc(id) + '">Desativar</button>' : '<button type="button" class="btn primary" data-act="reativar-serv" data-id="' + esc(id) + '">Reativar</button>')
    : '<button type="button" class="btn danger" data-act="excluir-serv" data-id="' + esc(id) + '">Excluir</button>' + (s.ativo ? '' : '<button type="button" class="btn primary" data-act="reativar-serv" data-id="' + esc(id) + '">Reativar</button>'));
  const explica = !id ? '' : (usado
    ? `<p class="serv-aviso"><b>Este serviço já foi usado em ${usado} agendamento${usado > 1 ? 's' : ''}</b>, por isso não pode ser excluído: o histórico e as comissões dependem dele. ${s.ativo ? 'Use <b>Desativar</b>: ele deixa de aparecer para novos agendamentos e o histórico fica como está.' : 'Ele está desativado. Use <b>Reativar</b> para voltar a oferecê-lo.'}</p>`
    : `<p class="serv-aviso">Este serviço nunca foi usado em um agendamento, então pode ser <b>excluído de vez</b>.${s.ativo ? '' : ' Ele está desativado: reative para voltar a oferecê-lo.'}</p>`);
  openDlg(id ? 'Editar serviço' : 'Novo serviço', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="sNome">Nome</label><input id="sNome" name="nome" value="${esc(s.nome)}" required maxlength="120"></div>
    <div class="field"><label for="sCat">Categoria</label><input id="sCat" name="categoria" list="catList" value="${esc(s.categoria)}" required maxlength="80"><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="field"><label for="sPreco">Preço (R$)</label><input id="sPreco" name="preco" inputmode="decimal" value="${esc(s.preco === '' ? '' : String(s.preco).replace('.', ','))}" required></div>
    <div class="field"><label for="sDur">Duração (minutos)</label><input id="sDur" name="duracao" type="number" inputmode="numeric" min="5" max="720" step="5" value="${esc(s.duracao)}" required data-desc="sDurDica" aria-describedby="sDurDica"><span class="hint" id="sDurDica">De 5 a 720, de 5 em 5.</span></div>
    ${camposProfsServ(visiveis, s.profs, extra)}
    ${explica ? `<div style="grid-column:1/-1">${explica}</div>` : ''}
  </div><p class="err" role="alert"></p>`, `${botoes}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="serv" data-id="${esc(id || '')}"`);
}

/* RN-32: regra de comissão profissional x serviço */
const parsePct = v => { const t = String(v ?? '').trim().replace(/%$/, '').trim().replace(',', '.'); return /^\d{1,3}(\.\d{1,2})?$/.test(t) && Number(t) <= 100 ? Number(t) : NaN; };
function dlgRegra({profId, id = null}) {
  const p = byId('profissionais', profId), r = id ? byId('regrasComissao', id) : null;
  if (!p || (id && !r)) { toast('Regra não encontrada.'); return; }
  const tem = new Set(db.regrasComissao.filter(x => x.profId === profId && x.id !== id).map(x => x.servicoId));
  const servs = db.servicos.filter(s => (s.ativo && !tem.has(s.id)) || (r && s.id === r.servicoId)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!servs.length) { toast('Todos os serviços já têm regra para este profissional.'); return; }
  openDlg(id ? 'Editar regra de comissão' : 'Nova regra de comissão', `<div class="form-grid">
    <p class="muted" style="margin:0">${esc(p.nome)} · padrão <b>${p.comissao}%</b></p>
    <div class="field"><label for="rServ">Serviço</label><select id="rServ" name="servico" required>${servs.map(s => `<option value="${esc(s.id)}" ${r && s.id === r.servicoId ? 'selected' : ''}>${esc(s.nome)} — ${esc(s.categoria)}</option>`).join('')}</select></div>
    <div class="field"><label for="rPct">Comissão neste serviço (%)</label><input id="rPct" name="pct" inputmode="decimal" value="${esc(r ? String(r.pct).replace('.', ',') : '')}" required data-desc="rPctDica" aria-describedby="rPctDica"><span class="hint" id="rPctDica">De 0 a 100, até 2 casas (ex.: 12,5). Vale no lugar do padrão de ${p.comissao}% só para este serviço, nos próximos fechamentos. Os fechamentos já feitos não mudam.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="regra" data-prof="${esc(profId)}" data-id="${esc(id || '')}"`);
}

/* RN-35: pagar comissões com qualquer valor */
function pcCalc() {
  const f = dlg.querySelector('form[data-form="paycomm"]'), el = dlg.querySelector('#pcSaldoDepois'); if (!f || !el) return;
  const saldoC = Number(f.dataset.saldoc), n = parseMoney(f.elements.valor.value || ''), vC = isNaN(n) ? NaN : toC(n);
  if (isNaN(vC) || vC < 1) { el.textContent = 'Informe um valor maior que zero.'; el.classList.remove('over'); return; }
  const dep = saldoC - vC;
  el.textContent = dep < 0 ? `Adiantamento: o saldo fica ${brl(fromC(dep))} e é descontado das próximas comissões.` : `Saldo depois do pagamento: ${brl(fromC(dep))}`;
  el.classList.toggle('over', dep < 0);
}
function dlgPagarComissao(pid) {
  const p = byId('profissionais', pid); if (!p) return;
  const saldo = saldoProf(pid);
  openDlg(`Pagar comissões · ${esc(p.nome.split(' ')[0])}`, `<div class="form-grid">
    <p class="est-resumo"><span class="it">Saldo a receber <b>${brl(saldo)}</b></span></p>
    <div class="field"><label for="pcVal">Valor a pagar (R$)</label><input id="pcVal" name="valor" inputmode="decimal" autocomplete="off" value="${saldo > 0 ? esc(moedaCampo(saldo)) : ''}" placeholder="0,00" required data-act-input="pc-calc" data-desc="pcDica pcSaldoDepois" aria-describedby="pcDica pcSaldoDepois"><span class="hint" id="pcDica">Você decide o valor: pode ser menos que o saldo, o saldo todo ou mais (adiantamento).</span><span class="est-saldo" id="pcSaldoDepois"></span></div>
    <div class="field"><label for="pcForma">Forma de pagamento</label><select id="pcForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>
    <div class="field"><label for="pcObs">Observação (opcional)</label><input id="pcObs" name="obs" maxlength="200" autocomplete="off" placeholder="Ex.: adiantamento, vale"></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Pagar</button>`, `data-form="paycomm" data-id="${esc(pid)}" data-saldoc="${toC(saldo)}"`);
  pcCalc();
}

/* RN-30: inativar profissional, com a lista dos atendimentos futuros ainda abertos */
function dlgInativar(pid) {
  const p = byId('profissionais', pid); if (!p || !p.ativo) return;
  const fut = futurosAbertosDoProf(pid);
  openDlg(`Inativar ${esc(p.nome.split(' ')[0])}?`, `<div class="form-grid">
    ${fut.length ? `<div class="aviso" role="alert"><b>${esc(p.nome.split(' ')[0])} tem ${fut.length} atendimento${fut.length > 1 ? 's' : ''} futuro${fut.length > 1 ? 's' : ''} em aberto:</b><ul>${fut.slice(0, 15).map(a => `<li>${esc(dayText(a.data))} ${hhmm(a.inicio)} · ${esc(nomeDe(a))} · ${esc(byId('servicos', a.servicoId)?.nome || '')}</li>`).join('')}${fut.length > 15 ? `<li>e mais ${fut.length - 15}</li>` : ''}</ul><p>Eles <b>continuam marcados</b> e aparecem nas comandas, mas saem da grade da agenda. Remarque para outro profissional antes, se for o caso.</p></div>` : '<p>Nenhum atendimento futuro em aberto.</p>'}
    <p class="muted" style="margin:0">${esc(p.nome)} some da agenda e das listas de novo agendamento. O histórico, as comissões e o extrato ficam guardados, e dá para reativar depois.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button type="button" class="btn danger solid" data-act="confirm-inativar" data-id="${esc(pid)}">${fut.length ? 'Inativar mesmo assim' : 'Inativar'}</button>`);
}

function dlgMov(d) {
  openDlg('Lançar no caixa', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="mTipo">Tipo</label><select id="mTipo" name="tipo"><option value="saida">Saída (despesa)</option><option value="entrada">Entrada avulsa</option></select></div>
    <div class="field" style="grid-column:1/-1"><label for="mDesc">Descrição</label><input id="mDesc" name="titulo" maxlength="200" placeholder="Ex.: Compra de materiais" required></div>
    <div class="field"><label for="mVal">Valor (R$)</label><input id="mVal" name="valor" inputmode="decimal" placeholder="0,00" required></div>
    <div class="field"><label for="mForma">Forma</label><select id="mForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Lançar</button>`, `data-form="mov" data-d="${esc(d)}"`);
}
function dlgValor(title, label, formName, attrs, comForma = false, valorIni = '') {
  openDlg(title, `<div class="form-grid"><div class="field"><label for="vVal">${esc(label)}</label><input id="vVal" name="valor" inputmode="decimal" value="${esc(valorIni)}" placeholder="0,00" ${comForma === 'only' ? 'hidden' : ''}></div>
    ${comForma ? `<div class="field"><label for="vForma">Forma de pagamento</label><select id="vForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>` : ''}
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Confirmar</button>`, `data-form="${esc(formName)}" ${attrs}`);
}

/* RN-10: diálogo de estorno em dois passos dentro do próprio <dialog>: 1) valor, forma e motivo; 2) conferência e confirmação final
   (substitui o confirm() nativo: some em alguns PWAs/celulares e não dá para estilizar nem ler com contexto). */
const EST_FORMA_SUB = () => 'Vira saldo, não sai do caixa';
function estAjudaForma() {
  const k = dlg.querySelector('input[name="forma"]')?.value, el = dlg.querySelector('#eFormaAjuda'); if (!el || !formaValida(k)) return;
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
  if (!isNaN(vC) && vC >= 1 && vC <= maxC) estComSugestao(f, vC); // a sugestão de comissão acompanha o valor do estorno
  estComAvisos(f);
}
/* RN-10: comissão a devolver por profissional. Sugestão proporcional (comissaoEstorno); o campo é do gestor: se ele já mexeu (data-sujo), a sugestão não o sobrescreve. */
function estComSugestao(f, vC) {
  const fech = byId('fechamentos', f.dataset.id); if (!fech) return;
  for (const c of comissaoEstorno(fech, vC)) {
    const campo = f.elements['com-' + c.profId]; if (!campo) continue;
    campo.dataset.sug = c.sugC; campo.dataset.falta = c.faltaC;
    if (campo.dataset.sujo !== '1') campo.value = moedaCampo(fromC(c.sugC));
  }
}
function estComAvisos(f) {
  f.querySelectorAll('.est-com').forEach(box => {
    const campo = box.querySelector('input'), av = box.querySelector('.est-com-aviso'), nome = box.dataset.nome;
    const n = parseMoney(campo.value || ''), dC = isNaN(n) ? NaN : toC(n), falta = Number(campo.dataset.falta), saldoC = Number(box.dataset.saldoc);
    box.querySelector('.est-com-sug').textContent = `Sugerido: ${brl(fromC(Number(campo.dataset.sug)))}`;
    let t = '', over = false;
    if (isNaN(dC) || dC < 0) { t = 'Valor inválido.'; over = true; }
    else if (dC > falta) { t = `Passa do máximo em ${brl(fromC(dC - falta))}.`; over = true; }
    else if (dC === 0) t = `${nome} não devolve comissão neste estorno.`;
    else if (saldoC - dC < 0) { t = `Comissão já paga: o saldo de ${nome} ficará negativo em ${brl(fromC(dC - saldoC))} e será descontado no próximo pagamento.`; over = true; }
    else t = `Saldo de ${nome} depois: ${brl(fromC(saldoC - dC))}.`;
    av.textContent = t; av.classList.toggle('over', over);
  });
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
    dlg.querySelector('#cComWrap').hidden = !pl.comissoes.length;
    set('#cComs', pl.comissoes.map(c => `${byId('profissionais', c.profId)?.nome.split(' ')[0] || 'Profissional'}: ${c.escolhidoC > 0 ? brl(fromC(c.escolhidoC)) : 'não devolve'}`).join(' · '));
    pc.focus();
  } else (isMobile() ? dlg.querySelector('#dlgTitle') : f.elements.valor).focus();
}
function dlgEstorno(fid) {
  const f = byId('fechamentos', fid);
  if (!f || f.status !== 'pago') { toast('Só dá para estornar um fechamento pago.'); return; }
  const max = saldoEstornavel(f), forma0 = Object.hasOwn(FORMAS, f.forma) ? f.forma : 'pix', titulo = `Estornar fechamento nº ${esc(f.numero)}`;
  // RN-10: comissão a devolver por profissional (sugestão proporcional editável; o gestor decide)
  const comBloco = (() => {
    const l = comissaoEstorno(f, toC(max)); if (!l.length) return '';
    return `<div class="field" id="eComBloco" role="group" aria-labelledby="eComLbl"><span class="lbl" id="eComLbl">Comissão a devolver</span>
      <span class="hint" id="eComAjuda">Sugerida na proporção do estorno. Quem decide é você: informe quanto cada profissional devolve, de R$ 0,00 até o que ainda não foi devolvido.</span>
      ${l.map(c => { const pr = byId('profissionais', c.profId), nome = pr ? pr.nome.split(' ')[0] : 'Profissional';
        return `<div class="est-com" data-nome="${esc(nome)}" data-saldoc="${toC(saldoProf(c.profId))}"><div class="between"><label for="eCom-${esc(c.profId)}"><b>${esc(nome)}</b></label><span class="muted est-com-meta">recebeu ${brl(fromC(c.recC))} · máx. ${brl(fromC(c.faltaC))}</span></div>
          <div class="est-com-linha"><input id="eCom-${esc(c.profId)}" name="com-${esc(c.profId)}" inputmode="decimal" autocomplete="off" value="${esc(moedaCampo(fromC(c.sugC)))}" data-act-input="est-com" data-sug="${c.sugC}" data-falta="${c.faltaC}" aria-describedby="eComAv-${esc(c.profId)}"><button type="button" class="link" data-act="est-com-prop" data-prof="${esc(c.profId)}">Proporcional</button><button type="button" class="link" data-act="est-com-zero" data-prof="${esc(c.profId)}">Não devolver</button></div>
          <span class="est-com-sug muted"></span><span class="est-com-aviso" id="eComAv-${esc(c.profId)}" role="status"></span></div>`; }).join('')}
    </div>`;
  })();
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
    ${comBloco}
    <div class="field"><label for="eMot">Motivo do estorno</label><textarea id="eMot" name="motivo" maxlength="200" required data-act-input="est-mot" data-desc="eMotAj" aria-describedby="eMotAj"></textarea><span class="hint" id="eMotAj">De 3 a 200 caracteres · <span id="eMotCont">0</span>/200</span></div>
  </div>
  <div id="eConfirma" role="group" aria-labelledby="dlgTitle" tabindex="-1" class="form-grid" hidden>
    <dl class="est-dl"><div><dt>Valor</dt><dd id="cVal"></dd></div><div><dt>Devolução</dt><dd id="cForma"></dd></div><div><dt>Motivo</dt><dd id="cMot"></dd></div><div><dt>Saldo do fechamento depois</dt><dd id="cSaldo"></dd></div><div id="cComWrap"><dt>Comissão devolvida</dt><dd id="cComs"></dd></div></dl>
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

const SEG_LOCK_ACTS = new Set(['seg-bio-lock', 'seg-esqueci', 'ver-senha', 'close-dlg']);
document.addEventListener('click', e => {
  if (dlg.open && !e.target.closest('.serv-combo')) { profServToggle(false); servProfToggle(false); }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, ds = el.dataset;
  if (bloqueado && !SEG_LOCK_ACTS.has(a)) return;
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
      const step = Math.max(30, passoGrade()), m = Number(ds.ini) + Math.floor((e.offsetY / hourPx()) * 60 / step) * step; // RN-11: o clique cai num ponto da grade
      const fora = foraDoHorario(ds.d, m, m + passoGrade());
      if (fora) { toast(fora); return; }
      dlgAgendamento({d: ds.d, prof: ds.prof, inicio: m}); break;
    }
    case 'new-slot': e.stopPropagation(); dlgAgendamento({d: ds.d, prof: ds.prof}); break;
    case 'new-ag': dlgAgendamento({d: ds.d || today(), c: ds.c || ''}); break;
    case 'status': dlgStatus(ds.id); break;
    case 'set-status': if (act(() => mudarStatus(ds.id, ds.s))) { closeDlg(); toast(`Status: ${STATUS[ds.s].nome}`); } break;
    case 'del-ag': if (confirm('Excluir este item da comanda?')) act(() => { const x = byId('agendamentos', ds.id); if (!x) throw new Error('Agendamento não encontrado.'); if (x.fechamentoId) throw new Error('Item fechado não pode ser excluído.'); db.agendamentos = db.agendamentos.filter(y => y.id !== ds.id); }); break;
    case 'new-blk': dlgBloqueio({d: ds.d}); break;
    case 'edit-blk': e.stopPropagation(); dlgBloqueio({id: ds.id}); break;
    case 'del-blk': e.stopPropagation(); if (confirm('Remover este bloqueio de agenda?') && act(() => removerBloqueio(ds.id))) closeDlg(); break;
    case 'edit-ag': dlgEditarAgendamento(ds.id); break;
    case 'horario': dlgHorario(); break;
    case 'periodo-comissao': dlgPeriodoComissao(); break;
    case 'inativar-prof': dlgInativar(ds.id); break;
    case 'confirm-inativar': if (act(() => inativarProfissional(ds.id))) { filtroProfs = null; closeDlg(); toast('Profissional inativado'); } break;
    case 'reativar-prof': if (act(() => reativarProfissional(ds.id))) { filtroProfs = null; toast('Profissional reativado'); } break;
    case 'new-regra': dlgRegra({profId: ds.id}); break;
    case 'edit-regra': { const r = byId('regrasComissao', ds.id); if (r) dlgRegra({profId: r.profId, id: r.id}); break; }
    case 'del-regra': if (confirm('Excluir esta regra? O serviço volta a usar o percentual padrão do profissional nos próximos fechamentos.') && act(() => removerRegraComissao(ds.id))) toast('Regra excluída'); break;
    case 'forma': escolherForma(el); break;
    case 'fechar-pendente': {
      const desc = parseMoney($('#fDesc').value || 0);
      if (!confirm('Fechar sem pagamento? O valor ficará como débito na conta do cliente.')) break;
      try { const f = tx(() => fechar({clienteId: ds.c, data: ds.d, desconto: desc, pagarAgora: false})); toast(`Fechamento nº ${f.numero} pendente`); location.hash = `#/cliente/${ds.c}?tab=fechamentos`; } catch (er) { $('#fErr').textContent = er.message; }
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
    case 'est-com-prop': case 'est-com-zero': {
      const form = el.closest('form'), c = form.elements['com-' + ds.prof];
      if (a === 'est-com-prop') { c.value = moedaCampo(fromC(Number(c.dataset.sug))); delete c.dataset.sujo; } else { c.value = '0,00'; c.dataset.sujo = '1'; }
      estComAvisos(form); c.focus(); break;
    }
    case 'est-voltar': estPasso(el.closest('form'), 'edita'); break;
    case 'receber': dlgValor('Receber fechamento', 'Valor', 'receber', `data-id="${esc(ds.id)}"`, 'only'); break;
    case 'prof-serv-toggle': profServToggle(); break;
    case 'prof-serv-todos': case 'prof-serv-nenhum': {
      dlg.querySelectorAll('#pServ input[name=servicos]').forEach(c => { if (!c.closest('[hidden]')) c.checked = a === 'prof-serv-todos'; }); // só os listados (respeita o filtro)
      limparAviso(el.closest('form')); profServContar(); break;
    }
    case 'serv-prof-toggle': servProfToggle(); break;
    case 'serv-prof-todos': case 'serv-prof-nenhum': {
      dlg.querySelectorAll('#sProfs input[name=profs]').forEach(c => { if (!c.closest('[hidden]')) c.checked = a === 'serv-prof-todos'; });
      servProfContar(); break;
    }
    case 'new-prof': dlgProf(); break;
    case 'edit-prof': dlgProf(ds.id); break;
    case 'pay-comm': dlgPagarComissao(ds.id); break;
    case 'new-serv': dlgServ(); break;
    case 'edit-serv': dlgServ(ds.id); break;
    case 'desativar-serv': if (confirm('Desativar este serviço? Ele deixa de aparecer para novos agendamentos e o histórico fica.') && act(() => ativarServico(ds.id, false))) { closeDlg(); toast('Serviço desativado'); } break;
    case 'reativar-serv': if (act(() => ativarServico(ds.id, true))) { closeDlg(); toast('Serviço reativado'); } break;
    case 'excluir-serv': if (confirm('Excluir este serviço de vez? Ele nunca foi usado, então nada do histórico é perdido. Isto não pode ser desfeito.') && act(() => excluirServico(ds.id))) { closeDlg(); toast('Serviço excluído'); } break;
    case 'export': exportar(); break;
    case 'import': $('#fileIn').click(); break;
    case 'imp-plan': abrirImportarPlanilha(ds.tipo); break;
    case 'mod-xlsx': baixarModeloExcel(); break;
    case 'mod-csv': baixarModeloCsv(ds.tipo); break;
    case 'confirm-plan': confirmarImportacaoPlanilha(); break;
    case 'novidades': dlgNovidades(); break;
    case 'licenca-fonte': dlgLicencaFonte(); break;
    case 'pedir-persistencia': pedirPersistencia(); break;
    case 'apagar-tudo': dlgApagarTudo(); break;
    case 'apagar-exportar': {
      const marcar = () => { const fm = dlg.querySelector('form[data-form="apagar"]'); if (fm) { fm.dataset.exportado = '1'; dlg.querySelector('#apagarBk').textContent = 'Backup exportado. Confira o arquivo na pasta de downloads.'; } };
      const r = exportar();
      if (r === true) marcar(); else if (r) r.then(ok => { if (ok) { dlgApagarTudo(); marcar(); } }); // o diálogo de senha tomou o lugar deste: reabre já marcado
      break;
    }
    case 'seguranca-config': segurancaConfigurar(); break;
    case 'seguranca-desligar': segurancaDesativar(); break;
    case 'seguranca-trocar': dlgTrocarPin(); break;
    case 'seguranca-bloquear': segBloquear(); break;
    case 'seguranca-bio': segBioAlternar(); break;
    case 'seguranca-backup-senha': segBackupSenhaAlternar(); break;
    case 'seg-bio-lock': segBioLock(); break;
    case 'seg-esqueci': dlgEsqueciPin(); break;
    case 'ver-senha': alternarSenha(el); break;
    case 'config': dlgConfig(); break;
    case 'export-bak': exportarBackupAutomatico(); break;
    case 'dismiss-lembrete': lembreteAdiado = true; renderAlertas(); break;
    case 'rescue-export': if (locked?.raw != null) entregarBackup(locked.raw, `zion-agenda-dados-originais-${today()}.json`); break;
    case 'rescue-empty': comecarVazio(); break;
    case 'install': instalarApp(); break;
  }
});
function fecharComboAberto() {
  const drop = dlg.querySelector('.serv-drop:not([hidden])');
  if (!drop) return false;
  const combo = drop.closest('.serv-combo'), btn = combo?.querySelector('.serv-trigger');
  drop.hidden = true;
  if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  return true;
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && dlg.open && fecharComboAberto()) { e.preventDefault(); e.stopPropagation(); }
});
dlg.addEventListener('cancel', e => {
  if (fecharComboAberto()) e.preventDefault();
});
document.addEventListener('input', e => {
  if (bloqueado) return;
  const a = e.target.dataset.actInput; if (!a) return;
  if (a === 'recalc') recalcFech();
  if (a === 'pc-calc') pcCalc();
  if (a === 'ed-preco') e.target.dataset.sujo = '1'; // o preço foi editado à mão: trocar o serviço não o sobrescreve
  if (a === 'est-calc') estCalc();
  if (a === 'est-com') { e.target.dataset.sujo = '1'; estComAvisos(e.target.closest('form')); }
  if (a === 'est-mot') dlg.querySelector('#eMotCont').textContent = e.target.value.length;
  if (a === 'mask-tel') e.target.value = maskTel(e.target.value);
  if (a === 'busca-cli') $('#cliLista').innerHTML = listaClientes(e.target.value);
  if (a === 'prof-serv-filtro') profServFiltrar(e.target.value);
  if (a === 'serv-prof-filtro') servProfFiltrar(e.target.value);
});
document.addEventListener('input', e => { const fm = e.target.closest?.('form[data-form="prof"]'); if (fm && e.target.id !== 'pServBusca') limparAviso(fm); });
/* horário de funcionamento: cada campo atualiza o estado em edição (hzEdit) */
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.hz; if (!k || !hzEdit || !['entrada', 'saida', 'ali', 'alf'].includes(k)) return;
  const m = /^\d{2}:\d{2}$/.test(t.value) ? toMin(t.value) : NaN, dia = hzEdit.dias[t.dataset.dia];
  if (k === 'entrada' || k === 'saida') dia[k] = m; else dia.almoco[k === 'ali' ? 0 : 1] = m;
});
document.addEventListener('input', e => { const fm = e.target.closest?.('form[data-form="bloqueio"]'); if (fm) limparAviso(fm); });
document.addEventListener('change', e => {
  if (bloqueado) return;
  const t = e.target;
  const fm = t.closest?.('form[data-form="bloqueio"]'); if (fm) limparAviso(fm);
  if (t.dataset.hz === 'aberto' || t.dataset.hz === 'almoco') {
    const dia = hzEdit.dias[t.dataset.dia];
    if (t.dataset.hz === 'aberto') dia.aberto = t.checked; else dia.almoco = t.checked ? [12 * 60, 13 * 60] : null;
    hzRender(`[data-hz="${t.dataset.hz}"][data-dia="${t.dataset.dia}"]`);
  }
  const fp = t.closest?.('form[data-form="prof"]');
  if (fp && t.name === 'servicos') { limparAviso(fp); profServContar(); }
  const fs = t.closest?.('form[data-form="serv"]');
  if (fs && t.name === 'profs') servProfContar();
  if (fp && t.dataset.actChange === 'prof-almoco' && t.value === '') { // Sem almoço vale para os dois campos
    const outro = fp.elements[t.name === 'almocoIni' ? 'almocoFim' : 'almocoIni']; outro.value = '';
  }
  if (t.dataset.actChange === 'lembrete-dias') { if (act(() => salvarLembreteBackup(Number(t.value)))) toast(`Lembrete de backup: ${lembreteNome(Number(t.value)).toLowerCase()}`); }
  if (t.dataset.actChange === 'seg-minutos') { const est = segLer(); if (est?.pin) { try { segGravar({...est, minutos: Number(t.value)}); ultimaAtividade = Date.now(); toast(`Bloqueio: ${minutosNome(Number(t.value)).toLowerCase()}`); } catch { toast('Não foi possível gravar a alteração.'); } } }
  if (t.dataset.actChange === 'hz-passo') { hzEdit.passo = Number(t.value); hzRender('#hzPasso'); }
  if (t.dataset.actChange === 'ag-data' || t.dataset.actChange === 'ed-data') {
    const hSel = t.dataset.actChange === 'ag-data' ? $('#aHora') : $('#eHora'), ant = Number(hSel.value);
    const origem = hSel.dataset.origD === t.value ? Number(hSel.dataset.origI) : null; // editar: a hora original continua na lista se a data não mudou
    hSel.innerHTML = optionsHoras(ant, t.value, origem);
  }
  if (t.dataset.actChange === 'ed-prof') { const fm2 = t.closest('form'), atual = byId('agendamentos', fm2.dataset.id)?.servicoId; $('#eServ').innerHTML = optionsServ(t.value, atual); }
  if (t.dataset.actChange === 'ed-serv') { const pr = $('#ePreco'), o = t.selectedOptions[0]; if (pr && o?.dataset.preco && pr.dataset.sujo !== '1') pr.value = moedaCampo(Number(o.dataset.preco)); }
  if (t.dataset.actChange === 'blk-data') { const o = opcoesBloqueio(t.value, Number($('#bIni').value), Number($('#bFim').value)); $('#bIni').innerHTML = o.ini; $('#bFim').innerHTML = o.fim; }
  if (t.dataset.act === 'pick-day' && t.value) goDay(t.value);
  if (t.dataset.actChange === 'ag-prof') $('#aServ').innerHTML = optionsServ(t.value);
  if (t.dataset.actInput === 'est-calc') dlg.querySelector('#eSaldoLive').textContent = dlg.querySelector('#eSaldo').textContent;
  if (t.id === 'aCli') { $('#aNovoWrap').hidden = t.value !== '__novo'; if (t.value === '__novo') $('#aNovoNome').focus(); } // cadastro rápido: só nome e celular
});
document.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.form; if (!kind || Object.hasOwn(SEG_FORMS, kind)) return;
  e.preventDefault();
  if (bloqueado) return;
  const fd = new FormData(f), v = k => (fd.get(k) || '').toString().trim();
  try {
    switch (kind) {
      case 'agendar': {
        let cid = v('cliente');
        if (!cid) throw falha('Escolha o cliente.', 'cliente');
        if (!v('servico')) throw falha('Escolha um serviço.', 'servico');
        if (!isDate(v('data'))) throw falha('Data inválida.', 'data');
        if (cid === '__novo') {
          if (v('novoNome').length < 3) throw falha('Informe o nome do novo cliente.', 'novoNome');
          if (v('novoNome').length > 120) throw falha('Nome pode ter até 120 caracteres.', 'novoNome');
          if (!TEL_RE.test(v('novoTel'))) throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'novoTel');
          const dig = v('novoTel').replace(/\D/g, '');
          const dup = db.clientes.find(c => c.tel.replace(/\D/g, '') === dig);
          if (dup) throw new Error(`Celular já cadastrado para ${dup.nome}.`);
        }
        // B-11: hoje em horário que já passou pede confirmação (como a decisão R5 da agenda genérica)
        // RN-22: data passada é permitida, com confirmação (às vezes se lança um atendimento esquecido)
        if (v('data') < today() && !confirm('Esta data já passou. Agendar mesmo assim?')) return;
        if (v('data') === today() && Number(v('inicio')) < nowMin() && !confirm('Esse horário de hoje já passou. Agendar mesmo assim?')) return;
        // B-07: cliente novo e agendamento na mesma transação: se der conflito, nada é criado
        const ag = tx(() => {
          if (cid === '__novo') { cid = uid(); db.clientes.push({id: cid, nome: v('novoNome'), tel: v('novoTel'), obs: '', criadoEm: today()}); }
          return criarAgendamento({data: v('data'), clienteId: cid, profId: v('prof'), servicoId: v('servico'), inicio: Number(v('inicio')), status: v('status')});
        });
        closeDlg(); toast(`Agendado: ${hhmm(ag.inicio)} · ${nomeDe(ag)}`);
        if (route.name === 'agenda' && (route.q.d || today()) !== ag.data) goDay(ag.data); else render();
        break;
      }
      case 'editar-ag': {
        const a0 = byId('agendamentos', f.dataset.id);
        if (!a0) throw new Error('Agendamento não encontrado.');
        if (v('inicio') === '') throw falha('Escolha o horário.', 'inicio');
        if (!isDate(v('data'))) throw falha('Data inválida.', 'data');
        const dados = {data: v('data'), inicio: Number(v('inicio')), profId: v('prof'), servicoId: v('servico'), preco: parseMoney(v('preco'))};
        const remarcou = dados.data !== a0.data || dados.inicio !== a0.inicio;
        if (remarcou && dados.data < today() && !confirm('Esta data já passou. Remarcar mesmo assim?')) return;
        if (remarcou && dados.data === today() && dados.inicio < nowMin() && !confirm('Esse horário de hoje já passou. Remarcar mesmo assim?')) return;
        const dataAntes = a0.data;
        const a = tx(() => editarAgendamento(f.dataset.id, dados));
        closeDlg(); toast('Agendamento atualizado');
        if (a.data !== dataAntes) { // RN-22: o item foi para a comanda do novo dia
          if (route.name === 'comanda') location.hash = `#/comanda/${a.clienteId}/${a.data}`;
          else if (route.name === 'agenda') goDay(a.data);
          else { if (detailSel && detailSel.c === a.clienteId) detailSel.d = a.data; render(); }
        } else render();
        break;
      }
      case 'bloqueio': {
        const dados = {profId: v('prof'), data: v('data'), inicio: Number(v('inicio')), fim: Number(v('fim')), motivo: v('motivo')};
        const atual = f.dataset.id ? byId('bloqueios', f.dataset.id) : null;
        const b = validarBloqueio(dados, atual);
        const conf = agendamentosNoBloqueio(b);
        if (conf.length && !f.dataset.avisado) { // RN-24: bloquear sobre atendimento marcado é permitido, com aviso
          mostrarAviso(f, `<b>Há ${conf.length} atendimento${conf.length > 1 ? 's' : ''} neste horário:</b>${listaAgs(conf)}<p>Eles continuam marcados. Bloquear mesmo assim?</p>`, 'Bloquear mesmo assim');
          return;
        }
        tx(() => salvarBloqueio(dados, f.dataset.id || null));
        closeDlg();
        if (route.name === 'agenda' && (route.q.d || today()) !== b.data) goDay(b.data); else render();
        toast(f.dataset.id ? 'Bloqueio atualizado' : 'Horário bloqueado');
        break;
      }
      case 'horario': {
        tx(() => salvarHorario(hzEdit));
        const fora = db.agendamentos.filter(a => a.data >= today() && !a.fechamentoId && a.status !== 'cancelado' && foraDoHorario(a.data, a.inicio, a.inicio + a.duracao)).length;
        closeDlg(); render(); toast(fora ? `Horário salvo. ${fora} atendimento${fora > 1 ? 's' : ''} futuro${fora > 1 ? 's' : ''} ficam fora do novo horário e continuam na agenda.` : 'Horário de funcionamento salvo');
        break;
      }
      case 'apagar': {
        if (f.dataset.exportado !== '1' && !fd.get('jaTenho')) throw falha('Exporte um backup agora ou marque "Já tenho um backup recente".', 'jaTenho');
        if (v('confirma') !== 'APAGAR') throw falha('Digite APAGAR, em letras maiúsculas, para confirmar.', 'confirma');
        apagarTudoDoAparelho(f.dataset.exportado === '1');
        closeDlg(); location.hash = '#/agenda'; renderSafe(); toast('Todos os dados deste aparelho foram apagados');
        break;
      }
      case 'periodo': tx(() => salvarPeriodoComissao(v('periodo'))); closeDlg(); render(); toast('Periodicidade salva'); break;
      case 'regra': {
        const pct = parsePct(v('pct'));
        if (isNaN(pct)) throw falha('Percentual inválido: use de 0 a 100, com até 2 casas (ex.: 12,5).', 'pct');
        tx(() => salvarRegraComissao({profId: f.dataset.prof, servicoId: v('servico'), pct}, f.dataset.id || null));
        closeDlg(); render(); toast('Regra de comissão salva');
        break;
      }
      case 'fechar': {
        const desc = parseMoney(v('desconto') || 0);
        if (isNaN(desc)) throw new Error('Valor inválido no desconto (use até R$ 1.000.000.000,00).');
        const fc = tx(() => fechar({clienteId: f.dataset.c, data: f.dataset.d, desconto: desc, forma: fechForm.forma}));
        toast(`Fechamento nº ${fc.numero} pago · ${brl(fc.total)}`);
        location.hash = `#/comandas?d=${f.dataset.d}`;
        break;
      }
      case 'cliente': {
        if (v('nome').length < 3) throw falha('Nome deve ter ao menos 3 caracteres.', 'nome');
        if (v('nome').length > 120) throw falha('Nome pode ter até 120 caracteres.', 'nome');
        if (v('obs').length > 5000) throw falha('Observação pode ter até 5000 caracteres.', 'obs');
        if (!TEL_RE.test(v('tel'))) throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'tel');
        const dig = v('tel').replace(/\D/g, '');
        const dup = db.clientes.find(c => c.tel.replace(/\D/g, '') === dig && c.id !== f.dataset.id);
        if (dup) throw new Error(`Celular já cadastrado para ${dup.nome}.`);
        if (f.dataset.id) {
          tx(() => { const cli = byId('clientes', f.dataset.id); if (!cli) throw new Error('Cliente não encontrado.'); Object.assign(cli, {nome: v('nome'), tel: v('tel'), obs: v('obs')}); });
          closeDlg(); render(); toast('Cliente atualizado');
        } else { const id = uid(); tx(() => db.clientes.push({id, nome: v('nome'), tel: v('tel'), obs: v('obs'), criadoEm: today()})); closeDlg(); location.hash = `#/cliente/${id}`; toast('Cliente cadastrado'); }
        break;
      }
      case 'prof': {
        const com = Number(v('comissao'));
        if (v('nome').length < 2) throw falha('Informe o nome.', 'nome');
        if (v('nome').length > 120) throw falha('Nome pode ter até 120 caracteres.', 'nome');
        if (!(com >= 0 && com <= 100) || Math.round(com * 100) / 100 !== com) throw falha('Comissão deve ficar entre 0 e 100%, com até 2 casas decimais.', 'comissao');
        const cor = hex(v('cor')), hm = x => (/^\d{2}:\d{2}$/.test(x) ? toMin(x) : null);
        if ((v('almocoIni') === '') !== (v('almocoFim') === '')) throw falha('Escolha o início e o fim do almoço, ou Sem almoço nos dois.', v('almocoIni') === '' ? 'almocoIni' : 'almocoFim');
        const atual = f.dataset.id ? byId('profissionais', f.dataset.id)?.almoco ?? null : null;
        const disp = validarDisponibilidade({folgaDias: fd.getAll('folga').map(Number), almoco: v('almocoIni') === '' ? null : [hm(v('almocoIni')), hm(v('almocoFim'))]}, atual);
        const marcados = new Set(fd.getAll('servicos'));
        // sem serviço o profissional não aparece ao agendar: avisa, mas deixa salvar (segundo envio)
        if (!marcados.size && !f.dataset.avisado) { mostrarAviso(f, '<b>Sem serviços, ele não aparece ao agendar.</b><p>Você pode salvar assim e marcar os serviços depois.</p>', 'Salvar mesmo assim'); return; }
        const dados = {nome: v('nome'), comissao: com, cor, atende: v('atende') === '1', ...disp};
        tx(() => { // profissional e vínculos com os serviços na mesma gravação
          let pid = f.dataset.id;
          if (pid) { const pr = byId('profissionais', pid); if (!pr) throw new Error('Profissional não encontrado.'); Object.assign(pr, dados); }
          else { pid = uid(); db.profissionais.push({id: pid, area: '', ...dados, anel: cor, bg: '#f7f7f9', ativo: true}); } // area: só para backups antigos; não é editada nem exibida
          vincularServicos(pid, marcados);
        });
        if (!f.dataset.id) filtroProfs = null;
        closeDlg(); render(); toast('Profissional salvo'); break;
      }
      case 'serv': {
        const dados = {nome: v('nome'), categoria: v('categoria'), preco: parseMoney(v('preco')), duracao: Number(v('duracao')), profs: [...fd.getAll('profs'), ...(v('profsExtra') ? v('profsExtra').split(',') : [])]};
        tx(() => salvarServico(dados, f.dataset.id || null));
        closeDlg(); render(); toast('Serviço salvo'); break;
      }
      case 'mov': {
        const val = parseMoney(v('valor'));
        if (v('titulo').length < 3) throw falha('Descreva o lançamento.', 'titulo');
        if (v('titulo').length > 200) throw falha('Descrição pode ter até 200 caracteres.', 'titulo');
        if (!(val > 0)) throw falha(isNaN(val) ? MSG_LIMITE : 'Valor deve ser maior que zero.', 'valor');
        if (!['entrada', 'saida'].includes(v('tipo')) || !formaValida(v('forma')) || v('forma') === 'conta') throw new Error('Tipo ou forma inválidos.');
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
        const campos = [...f.elements].filter(x => x.name && x.name.startsWith('com-'));
        if (campos.length) dados.comissoes = Object.fromEntries(campos.map(x => [x.name.slice(4), parseMoney(x.value || '')]));
        const pl = planejarEstorno(f.dataset.id, dados); // valida tudo antes de pedir a confirmação
        if (f.dataset.passo !== 'confirma') { estPasso(f, 'confirma', pl); return; } // passo 2: conferir dentro do diálogo
        f.dataset.enviando = '1'; dlg.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = true; });
        tx(() => estornar(f.dataset.id, dados)); // a trava só cai se falhar; em caso de sucesso o diálogo fecha
        closeDlg(); render(); toast(`Estorno de ${brl(fromC(pl.vC))} registrado`); break;
      }
      case 'receber': tx(() => receberPendente(f.dataset.id, v('forma'))); closeDlg(); render(); toast('Fechamento quitado'); break;
      case 'paycomm': {
        if (v('valor') === '') throw falha('Informe o valor a pagar.', 'valor');
        const val = parseMoney(v('valor'));
        tx(() => pagarComissoes(f.dataset.id, v('forma'), val, v('obs')));
        closeDlg(); render(); toast(`Pagamento de ${brl(val)} registrado`); break;
      }
      case 'config': {
        if (v('estabelecimento').length < 2) throw new Error('Informe o nome do estabelecimento.');
        tx(() => { Object.assign(db.config, {estabelecimento: v('estabelecimento').slice(0, 60), usuario: v('usuario').slice(0, 60)}); }); // preserva horario e comissaoPeriodo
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
function baixar(texto, nome, mime = 'application/json') {
  const blob = new Blob([texto], {type: mime});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Importação em massa (Excel .xlsx / CSV / ZION Clientes) ---------- */
const PLAN_MAX_BYTES = 10 * 1024 * 1024;
const PLAN_MAX_LINHAS = 50000;
const PLAN_MAX_ZIP_ENTRADAS = 200;
const PLAN_MAX_XML_BYTES = 15 * 1024 * 1024;
const PALETA_PROF = ['#2a8ad6', '#9a6fd0', '#6aae5c', '#2f9a83', '#c07a2c', '#a85a6e', '#4e8f42'];
const FORMULA_RE = /^[=+\-@\t\r]/;
const neutralizarCelula = s => {
  const v = String(s ?? '');
  if (!v) return '';
  return FORMULA_RE.test(v) || FORMULA_RE.test(v.trimStart()) ? "'" + v : v;
};
const desneutralizarCelula = s => {
  const v = String(s ?? '');
  return v.length >= 2 && v[0] === "'" && FORMULA_RE.test(v.slice(1)) ? v.slice(1) : v;
};
const normCab = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const normTxt = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const escXml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

/* CSV (RFC-4180, O(n), separador ';' padrão Excel PT-BR, aceita ';' ou ',' na leitura) */
function gerarCsv(linhas) {
  const cel = v => {
    const s = neutralizarCelula(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + linhas.map(l => l.map(cel).join(';')).join('\r\n') + '\r\n';
}
function lerCsv(texto) {
  const s = String(texto ?? '').replace(/^\uFEFF/, '');
  if (!s.trim()) return [];
  const q1 = s.indexOf('\n'), l1 = q1 < 0 ? s : s.slice(0, q1);
  const sep = (l1.match(/;/g) || []).length >= (l1.match(/,/g) || []).length ? ';' : ',';
  const linhas = [];
  let linha = [], campo = '', aspas = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (aspas) {
      if (c === '"') { if (s[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
      else campo += c;
    } else if (c === '"' && !campo.length) aspas = true;
    else if (c === sep) { linha.push(desneutralizarCelula(campo)); campo = ''; }
    else if (c === '\r') { /* ignora */ }
    else if (c === '\n') {
      linha.push(desneutralizarCelula(campo)); campo = '';
      if (linha.some(x => x.trim() !== '')) linhas.push(linha);
      linha = [];
      if (linhas.length > PLAN_MAX_LINHAS + 1) break;
    } else campo += c;
  }
  if (campo.length || linha.length) {
    linha.push(desneutralizarCelula(campo));
    if (linha.some(x => x.trim() !== '')) linhas.push(linha);
  }
  return linhas;
}

/* ZIP mínimo (Store na escrita; Store + Deflate-raw nativo na leitura, com proteção contra zip-bomb) */
const CRC32_TAB = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c >>> 0; }
  return t;
})();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC32_TAB[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function gerarZip(arqs) {
  const partes = [], central = [];
  let offset = 0;
  for (const {nome, bytes} of arqs) {
    const nb = enc.encode(nome), crc = crc32(bytes), sz = bytes.length;
    const lh = new Uint8Array(30 + nb.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, sz, true); lv.setUint32(22, sz, true); lv.setUint16(26, nb.length, true);
    lh.set(nb, 30); partes.push(lh, bytes);
    const ch = new Uint8Array(46 + nb.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, sz, true); cv.setUint32(24, sz, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, offset, true);
    ch.set(nb, 46); central.push(ch);
    offset += lh.length + sz;
  }
  const cdSz = central.reduce((s, x) => s + x.length, 0);
  const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, arqs.length, true); ev.setUint16(10, arqs.length, true);
  ev.setUint32(12, cdSz, true); ev.setUint32(16, offset, true);
  const total = offset + cdSz + 22, out = new Uint8Array(total);
  let p = 0;
  for (const x of [...partes, ...central, eocd]) { out.set(x, p); p += x.length; }
  return out;
}
async function inflarRaw(u8, maxBytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('Este navegador não suporta leitura de Excel comprimido (.xlsx). Salve a planilha como CSV.');
  const ds = new DecompressionStream('deflate-raw');
  const w = ds.writable.getWriter();
  w.write(u8).catch(() => {}); w.close().catch(() => {});
  const rd = ds.readable.getReader(), chunks = [];
  let total = 0;
  while (true) {
    const {done, value} = await rd.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) { await rd.cancel().catch(() => {}); throw new Error('Planilha grande demais ao descompactar.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0; for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}
async function lerZip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Arquivo Excel (.xlsx) inválido ou corrompido.');
  const nEnt = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
  if (nEnt > PLAN_MAX_ZIP_ENTRADAS) throw new Error('Arquivo Excel (.xlsx) excede o limite de entradas.');
  const mapa = new Map();
  let pos = cdOff;
  for (let i = 0; i < nEnt; i++) {
    if (pos + 46 > u8.length || dv.getUint32(pos, true) !== 0x02014b50) throw new Error('Arquivo Excel (.xlsx) corrompido.');
    const metodo = dv.getUint16(pos + 10, true), cSz = dv.getUint32(pos + 20, true), uSz = dv.getUint32(pos + 24, true);
    const nLen = dv.getUint16(pos + 28, true), xLen = dv.getUint16(pos + 30, true), cmLen = dv.getUint16(pos + 32, true), lhOff = dv.getUint32(pos + 42, true);
    const nome = dec.decode(u8.subarray(pos + 46, pos + 46 + nLen)).replace(/^\/+/, '');
    pos += 46 + nLen + xLen + cmLen;
    if (nome.endsWith('/') || !/\.(xml|rels)$/i.test(nome)) continue;
    if (uSz > PLAN_MAX_XML_BYTES) throw new Error('Planilha excede o limite de tamanho.');
    if (lhOff + 30 > u8.length || dv.getUint32(lhOff, true) !== 0x04034b50) throw new Error('Arquivo Excel (.xlsx) corrompido.');
    const lnLen = dv.getUint16(lhOff + 26, true), lxLen = dv.getUint16(lhOff + 28, true);
    const dOff = lhOff + 30 + lnLen + lxLen;
    if (dOff + cSz > u8.length) throw new Error('Arquivo Excel (.xlsx) truncado.');
    const raw = u8.subarray(dOff, dOff + cSz);
    const dados = metodo === 0 ? raw : metodo === 8 ? await inflarRaw(raw, PLAN_MAX_XML_BYTES) : (() => { throw new Error('Compressão do Excel não suportada.'); })();
    mapa.set(nome, dados);
  }
  return mapa;
}

/* Excel OOXML (.xlsx) nativo: escrita multi-aba e leitura (sharedStrings + inlineStr + números) */
function colLetra(idx) { let s = '', n = idx + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
function colIndice(ref) { const m = /^([A-Za-z]+)/.exec(ref || ''); if (!m) return -1; let n = 0; for (const c of m[1].toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1; }
function gerarXlsx(abas) {
  const arqs = [];
  const overrides = abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  arqs.push({nome: '[Content_Types].xml', bytes: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}</Types>`)});
  arqs.push({nome: '_rels/.rels', bytes: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')});
  const sheetsXml = abas.map((a, i) => `<sheet name="${escXml(a.nome.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
  arqs.push({nome: 'xl/workbook.xml', bytes: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetsXml}</sheets></workbook>`)});
  const relsXml = abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('');
  arqs.push({nome: 'xl/_rels/workbook.xml.rels', bytes: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relsXml}</Relationships>`)});
  abas.forEach((aba, idx) => {
    const rows = aba.linhas.map((l, r) => `<row r="${r + 1}">${l.map((v, c) => `<c r="${colLetra(c)}${r + 1}" t="inlineStr"><is><t>${escXml(neutralizarCelula(v))}</t></is></c>`).join('')}</row>`).join('');
    arqs.push({nome: `xl/worksheets/sheet${idx + 1}.xml`, bytes: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`)});
  });
  return gerarZip(arqs);
}
function xmlDoc(u8) {
  const d = new DOMParser().parseFromString(dec.decode(u8), 'application/xml');
  if (d.querySelector('parsererror')) throw new Error('XML inválido dentro do arquivo Excel (.xlsx).');
  return d;
}
async function lerXlsx(buf) {
  const zip = await lerZip(buf);
  const sst = [];
  if (zip.has('xl/sharedStrings.xml')) {
    const sd = xmlDoc(zip.get('xl/sharedStrings.xml'));
    for (const si of sd.getElementsByTagName('si')) {
      let t = ''; for (const n of si.getElementsByTagName('t')) t += n.textContent || '';
      sst.push(t);
    }
  }
  const rels = new Map();
  if (zip.has('xl/_rels/workbook.xml.rels')) {
    const rd = xmlDoc(zip.get('xl/_rels/workbook.xml.rels'));
    for (const r of rd.getElementsByTagName('Relationship')) {
      const id = r.getAttribute('Id'), tgt = r.getAttribute('Target') || '';
      if (id && tgt) rels.set(id, tgt.startsWith('/') ? tgt.slice(1) : (tgt.startsWith('xl/') ? tgt : 'xl/' + tgt.replace(/^\.?\//, '')));
    }
  }
  const abasInfo = [];
  if (zip.has('xl/workbook.xml')) {
    const wd = xmlDoc(zip.get('xl/workbook.xml'));
    for (const s of wd.getElementsByTagName('sheet')) {
      const nome = s.getAttribute('name') || 'Planilha';
      const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const path = rels.get(rid) || `xl/worksheets/sheet${abasInfo.length + 1}.xml`;
      if (zip.has(path)) abasInfo.push({nome, path});
    }
  }
  if (!abasInfo.length && zip.has('xl/worksheets/sheet1.xml')) abasInfo.push({nome: 'Planilha1', path: 'xl/worksheets/sheet1.xml'});
  if (!abasInfo.length) throw new Error('Nenhuma planilha encontrada no arquivo Excel (.xlsx).');
  const abas = [];
  for (const {nome, path} of abasInfo) {
    const doc = xmlDoc(zip.get(path)), linhas = [];
    for (const row of doc.getElementsByTagName('row')) {
      const vals = [];
      let ult = -1;
      for (const c of row.getElementsByTagName('c')) {
        let ci = colIndice(c.getAttribute('r'));
        if (ci < 0) ci = ult + 1;
        ult = ci;
        const tipo = c.getAttribute('t') || '';
        let txt = '';
        if (tipo === 's') { const idx = Number(c.getElementsByTagName('v')[0]?.textContent ?? -1); txt = sst[idx] ?? ''; }
        else if (tipo === 'inlineStr') { for (const t of c.getElementsByTagName('t')) txt += t.textContent || ''; }
        else if (tipo === 'b') txt = (c.getElementsByTagName('v')[0]?.textContent === '1') ? 'sim' : 'nao';
        else txt = c.getElementsByTagName('v')[0]?.textContent ?? '';
        while (vals.length < ci) vals.push('');
        vals[ci] = desneutralizarCelula(txt);
      }
      if (vals.some(x => String(x).trim() !== '')) linhas.push(vals);
      if (linhas.length > PLAN_MAX_LINHAS + 1) break;
    }
    abas.push({nome, linhas});
  }
  return {abas};
}

/* Modelos prontos para Excel (.xlsx multi-aba) e CSV */
const MODELOS_PLANILHA = {
  profissionais: {
    aba: 'Profissionais', rotulo: 'Profissionais', arquivo: 'zion-agenda-modelo-profissionais.csv',
    linhas: [
      ['nome', 'comissao', 'cor', 'atende', 'folgas', 'almoco_inicio', 'almoco_fim', 'servicos'],
      ['Ana Paula', '40', '#2f9a83', 'sim', 'dom', '12:00', '13:00', 'Corte feminino, Escova'],
      ['Bia Santos', '45', '#9a6fd0', 'sim', 'dom,seg', '', '', 'Manicure']
    ]
  },
  servicos: {
    aba: 'Servicos', rotulo: 'Serviços', arquivo: 'zion-agenda-modelo-servicos.csv',
    linhas: [
      ['nome', 'categoria', 'preco', 'duracao', 'profissionais'],
      ['Corte feminino', 'Cabelos', '90,00', '60', 'Ana Paula'],
      ['Escova', 'Cabelos', '70,00', '45', 'Ana Paula'],
      ['Manicure', 'Unhas', '45,00', '30', 'Bia Santos']
    ]
  },
  clientes: {
    aba: 'Clientes', rotulo: 'Clientes', arquivo: 'zion-agenda-modelo-clientes.csv',
    linhas: [
      ['nome', 'celular', 'aniversario', 'observacoes'],
      ['Maria Oliveira', '(11) 99999-1111', '15/03', 'Prefere atendimento pela manhã'],
      ['Carla Souza', '(11) 98888-2222', '', '']
    ]
  }
};
function baixarModeloExcel() {
  if (bloqueado) { toast('O app está trancado. Digite o PIN primeiro.'); return; }
  const bytes = gerarXlsx(['profissionais', 'servicos', 'clientes'].map(k => ({nome: MODELOS_PLANILHA[k].aba, linhas: MODELOS_PLANILHA[k].linhas})));
  baixar(bytes, 'zion-agenda-modelo.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast('Modelo Excel (.xlsx) baixado');
}
function baixarModeloCsv(tipo) {
  if (bloqueado) { toast('O app está trancado. Digite o PIN primeiro.'); return; }
  const m = Object.hasOwn(MODELOS_PLANILHA, tipo) ? MODELOS_PLANILHA[tipo] : null;
  if (!m) return;
  baixar(gerarCsv(m.linhas), m.arquivo, 'text/csv;charset=utf-8');
  toast(`Modelo CSV (${m.rotulo}) baixado`);
}

/* Regras de domínio da importação em massa */
function normalizarCelularImport(raw) {
  let d = String(raw ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length < 10 || d.length > 11) return null;
  const fmt = maskTel(d);
  return TEL_RE.test(fmt) ? {tel: fmt, dig: d} : null;
}
function parseBoolPlan(v, padrao = true) {
  const s = normTxt(v);
  if (!s) return padrao;
  if (['sim', 's', 'true', '1', 'yes', 'y', 'ativo'].includes(s)) return true;
  if (['nao', 'n', 'false', '0', 'no', 'inativo'].includes(s)) return false;
  return null;
}
const DIA_MAPA = {0: 0, dom: 0, domingo: 0, 1: 1, seg: 1, segunda: 1, 'segunda-feira': 1, 2: 2, ter: 2, terca: 2, 'terca-feira': 2, 3: 3, qua: 3, quarta: 3, 'quarta-feira': 3, 4: 4, qui: 4, quinta: 4, 'quinta-feira': 4, 5: 5, sex: 5, sexta: 5, 'sexta-feira': 5, 6: 6, sab: 6, sabado: 6};
function parseFolgasPlan(v) {
  const s = String(v ?? '').trim();
  if (!s) return [];
  const out = [];
  for (const p of s.split(/[,|;]+/).map(x => normTxt(x)).filter(Boolean)) {
    if (!Object.hasOwn(DIA_MAPA, p)) return null;
    out.push(DIA_MAPA[p]);
  }
  return [...new Set(out)].sort();
}
function colIdx(cab, ...aliases) {
  for (const a of aliases) { const i = cab.indexOf(a); if (i >= 0) return i; }
  return -1;
}
function escolherAbaXlsx(abas, tipo) {
  if (abas.length === 1) return abas[0];
  const alvos = {profissionais: ['profissionais', 'equipe', 'profissional'], servicos: ['servicos', 'servico'], clientes: ['clientes', 'cliente', 'zion_clientes']}[tipo] || [];
  const hit = abas.find(a => alvos.includes(normCab(a.nome)));
  return hit || abas[0];
}
function planejarImportacaoPlanilha(tipo, linhas) {
  if (!Object.hasOwn(MODELOS_PLANILHA, tipo)) throw new Error('Tipo de importação inválido.');
  if (!Array.isArray(linhas) || linhas.length < 2) throw new Error('A planilha está vazia ou sem linhas de dados.');
  const cab = linhas[0].map(normCab);
  const novos = [], erros = [];
  let existentes = 0;

  if (tipo === 'clientes') {
    const iNome = colIdx(cab, 'nome', 'cliente', 'nome_completo');
    const iCel = colIdx(cab, 'celular', 'telefone', 'tel', 'whatsapp', 'fone');
    if (iNome < 0 || iCel < 0) throw new Error('Cabeçalho inválido: a planilha de clientes precisa das colunas "nome" e "celular".');
    const iObs = colIdx(cab, 'observacoes', 'observacao', 'obs', 'notas');
    const iNiv = colIdx(cab, 'aniversario', 'nascimento', 'data_nascimento');
    const iCri = colIdx(cab, 'criado_em', 'criadoem');
    const vistos = new Set(db.clientes.map(c => c.tel.replace(/\D/g, '')));
    for (let r = 1; r < linhas.length; r++) {
      const row = linhas[r], ln = r + 1;
      const nome = String(row[iNome] ?? '').trim();
      const cel = normalizarCelularImport(row[iCel]);
      if (nome.length < 2 || nome.length > 120) { erros.push(`Linha ${ln}: nome inválido ("${nome.slice(0, 30)}").`); continue; }
      if (!cel) { erros.push(`Linha ${ln} (${nome}): celular inválido ("${String(row[iCel] ?? '').slice(0, 25)}").`); continue; }
      if (vistos.has(cel.dig)) { existentes++; continue; }
      let obs = iObs >= 0 ? String(row[iObs] ?? '').trim() : '';
      const niv = iNiv >= 0 ? String(row[iNiv] ?? '').trim() : '';
      if (niv && !obs.toLowerCase().includes('anivers')) obs = obs ? `${obs} | Aniversário: ${niv}` : `Aniversário: ${niv}`;
      obs = obs.slice(0, 5000);
      const criRaw = iCri >= 0 ? String(row[iCri] ?? '').trim().slice(0, 10) : '';
      vistos.add(cel.dig);
      novos.push({nome, tel: cel.tel, obs, criadoEm: isDate(criRaw) ? criRaw : today()});
    }
  } else if (tipo === 'profissionais') {
    const iNome = colIdx(cab, 'nome', 'profissional');
    if (iNome < 0) throw new Error('Cabeçalho inválido: a planilha de profissionais precisa da coluna "nome".');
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
      if (nome.length < 2 || nome.length > 120) { erros.push(`Linha ${ln}: nome inválido.`); continue; }
      const chave = normTxt(nome);
      if (vistos.has(chave)) { existentes++; continue; }
      const comRaw = iCom >= 0 ? String(row[iCom] ?? '').trim() : '';
      const com = comRaw === '' ? 40 : parsePct(comRaw);
      if (isNaN(com)) { erros.push(`Linha ${ln} (${nome}): comissão inválida ("${comRaw}").`); continue; }
      const corRaw = iCor >= 0 ? String(row[iCor] ?? '').trim() : '';
      const cor = COR_RE.test(corRaw) ? corRaw : PALETA_PROF[(db.profissionais.length + novos.length) % PALETA_PROF.length];
      const atende = iAt >= 0 ? parseBoolPlan(row[iAt], true) : true;
      if (atende === null) { erros.push(`Linha ${ln} (${nome}): campo "atende" inválido.`); continue; }
      const folgaDias = iFol >= 0 ? parseFolgasPlan(row[iFol]) : [];
      if (folgaDias === null) { erros.push(`Linha ${ln} (${nome}): folgas inválidas.`); continue; }
      const ai = iAi >= 0 ? String(row[iAi] ?? '').trim() : '', af = iAf >= 0 ? String(row[iAf] ?? '').trim() : '';
      let disp;
      try {
        if ((ai === '') !== (af === '')) throw new Error('almoço incompleto');
        const almoco = ai ? (HORA_RE.test(ai) && HORA_RE.test(af) ? [toMin(ai), toMin(af)] : (() => { throw new Error('horário de almoço inválido (use HH:MM)'); })()) : null;
        disp = validarDisponibilidade({folgaDias, almoco});
      } catch (e) { erros.push(`Linha ${ln} (${nome}): ${e.message}`); continue; }
      const servIds = [];
      if (iSrv >= 0 && String(row[iSrv] ?? '').trim()) {
        for (const nm of String(row[iSrv]).split(/[,|]+/).map(normTxt).filter(Boolean)) {
          if (srvPorNome.has(nm)) servIds.push(srvPorNome.get(nm));
        }
      }
      vistos.add(chave);
      novos.push({nome, comissao: com, cor, atende, ...disp, servIds: [...new Set(servIds)]});
    }
  } else {
    const iNome = colIdx(cab, 'nome', 'servico');
    const iCat = colIdx(cab, 'categoria', 'grupo');
    const iPre = colIdx(cab, 'preco', 'preco_r', 'valor');
    const iDur = colIdx(cab, 'duracao', 'duracao_min', 'minutos', 'tempo');
    if (iNome < 0 || iCat < 0 || iPre < 0 || iDur < 0) throw new Error('Cabeçalho inválido: a planilha de serviços precisa das colunas "nome", "categoria", "preco" e "duracao".');
    const iPro = colIdx(cab, 'profissionais', 'profs', 'quem_executa');
    const vistos = new Set(db.servicos.map(s => normTxt(s.categoria) + '|' + normTxt(s.nome)));
    const profPorNome = new Map(db.profissionais.map(p => [normTxt(p.nome), p.id]));
    for (let r = 1; r < linhas.length; r++) {
      const row = linhas[r], ln = r + 1;
      const nome = String(row[iNome] ?? '').trim(), categoria = String(row[iCat] ?? '').trim();
      if (nome.length < 2 || nome.length > 120) { erros.push(`Linha ${ln}: nome de serviço inválido.`); continue; }
      if (!categoria || categoria.length > 80) { erros.push(`Linha ${ln} (${nome}): categoria inválida.`); continue; }
      const chave = normTxt(categoria) + '|' + normTxt(nome);
      if (vistos.has(chave)) { existentes++; continue; }
      const preco = parseMoney(row[iPre]);
      if (isNaN(preco) || !(toC(preco) > 0 && toC(preco) <= LIMITE_PRECO * 100)) { erros.push(`Linha ${ln} (${nome}): preço inválido ("${String(row[iPre] ?? '').slice(0, 20)}").`); continue; }
      const dur = Number(String(row[iDur] ?? '').trim().replace(/\s*min$/i, ''));
      if (!Number.isInteger(dur) || dur < 5 || dur > 720 || dur % 5) { erros.push(`Linha ${ln} (${nome}): duração inválida (5 a 720, de 5 em 5).`); continue; }
      let profs = [];
      const pRaw = iPro >= 0 ? String(row[iPro] ?? '').trim() : '';
      if (pRaw) {
        if (normTxt(pRaw) === 'todos' || pRaw === '*') profs = profsAgenda().map(p => p.id);
        else {
          const falt = [];
          for (const nm of pRaw.split(/[,|]+/).map(x => x.trim()).filter(Boolean)) {
            const id = profPorNome.get(normTxt(nm));
            if (id) profs.push(id); else falt.push(nm);
          }
          if (falt.length && !profs.length) { erros.push(`Linha ${ln} (${nome}): profissional não encontrado (${falt.join(', ')}).`); continue; }
        }
      }
      vistos.add(chave);
      novos.push({nome, categoria, preco: fromC(toC(preco)), duracao: dur, profs: [...new Set(profs)]});
    }
  }
  return {tipo, novos, existentes, erros, totalLinhas: linhas.length - 1};
}
function aplicarImportacaoPlanilha(plano) {
  if (bloqueado) throw new Error('O app está trancado. Digite o PIN primeiro.');
  if (locked) throw new Error('Os dados estão bloqueados. Resolva a tela de recuperação antes.');
  if (!plano?.novos?.length) return 0;
  backupAutomatico('antes-de-importar-planilha');
  tx(() => {
    if (plano.tipo === 'clientes') {
      for (const c of plano.novos) db.clientes.push({id: uid(), nome: c.nome, tel: c.tel, obs: c.obs, criadoEm: c.criadoEm});
    } else if (plano.tipo === 'profissionais') {
      for (const p of plano.novos) {
        const pid = uid();
        db.profissionais.push({id: pid, nome: p.nome, area: '', cor: p.cor, anel: p.cor, bg: '#f7f7f9', comissao: p.comissao, atende: p.atende, ativo: true, folgaDias: p.folgaDias, almoco: p.almoco});
        for (const sid of p.servIds) { const s = byId('servicos', sid); if (s && !s.profs.includes(pid)) s.profs.push(pid); }
      }
      filtroProfs = null;
    } else {
      for (const s of plano.novos) db.servicos.push({id: uid(), categoria: s.categoria, nome: s.nome, preco: s.preco, duracao: s.duracao, profs: s.profs, ativo: true});
    }
  });
  return plano.novos.length;
}
async function lerArquivoPlanilha(file, tipo) {
  if (bloqueado) throw new Error('O app está trancado. Digite o PIN primeiro.');
  if (file.size > PLAN_MAX_BYTES) throw new Error('Arquivo grande demais (máximo 10 MB).');
  const nm = (file.name || '').toLowerCase();
  const buf = await file.arrayBuffer();
  const u8 = new Uint8Array(buf);
  const ehZip = u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4B && u8[2] === 0x03 && u8[3] === 0x04;
  if (ehZip || nm.endsWith('.xlsx')) {
    const {abas} = await lerXlsx(buf);
    return escolherAbaXlsx(abas, tipo).linhas;
  }
  const txt = new TextDecoder('utf-8').decode(u8);
  const trim = txt.replace(/^\uFEFF/, '').trim();
  if (tipo === 'clientes' && (trim.startsWith('{') || trim.startsWith('['))) {
    let o; try { o = JSON.parse(trim); } catch { throw new Error('Arquivo JSON inválido.'); }
    if (temChaveProibida(o)) throw new Error('Arquivo JSON contém chaves não permitidas.');
    const lista = Array.isArray(o) ? o : (Array.isArray(o?.clientes) ? o.clientes : null);
    if (!lista) throw new Error('JSON sem lista de clientes.');
    const linhas = [['nome', 'celular', 'aniversario', 'observacoes', 'criado_em']];
    for (const c of lista.slice(0, PLAN_MAX_LINHAS)) {
      if (!c || typeof c !== 'object') continue;
      linhas.push([c.nome ?? '', c.celular ?? c.telefone ?? c.tel ?? '', c.aniversario ?? '', c.obs ?? c.observacoes ?? '', c.criadoEm ?? c.criado_em ?? '']);
    }
    return linhas;
  }
  return lerCsv(txt);
}
let planTipoAtivo = null, planPendente = null;
function abrirImportarPlanilha(tipo) {
  if (bloqueado || locked || !Object.hasOwn(MODELOS_PLANILHA, tipo)) return;
  planTipoAtivo = tipo;
  const inp = $('#planIn');
  inp.accept = tipo === 'clientes' ? '.xlsx,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json' : '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
  inp.click();
}
function dlgPreviewPlanilha(plano, nomeArq) {
  planPendente = plano;
  const rot = MODELOS_PLANILHA[plano.tipo].rotulo;
  const amostra = plano.novos.slice(0, 6).map(x => `<li><b>${esc(x.nome)}</b>${x.tel ? ' · ' + esc(x.tel) : ''}${x.categoria ? ' · ' + esc(x.categoria) + ' · ' + brl(x.preco) + ' · ' + x.duracao + ' min' : ''}${x.comissao !== undefined ? ` · ${x.comissao}%` : ''}</li>`).join('');
  const errosHtml = plano.erros.length ? `<div class="aviso" role="alert"><b>${plano.erros.length} linha${plano.erros.length > 1 ? 's' : ''} ignorada${plano.erros.length > 1 ? 's' : ''} por erro:</b><ul>${plano.erros.slice(0, 8).map(e => `<li>${esc(e)}</li>`).join('')}${plano.erros.length > 8 ? `<li>e mais ${plano.erros.length - 8}</li>` : ''}</ul></div>` : '';
  openDlg(`Importar ${esc(rot)}`, `<div class="form-grid">
    <p class="muted" style="margin:0">${esc(nomeArq)}</p>
    <p class="est-resumo"><span class="it">Novos <b>${plano.novos.length}</b></span><span class="it">Já existentes <b>${plano.existentes}</b></span><span class="it">Erros <b>${plano.erros.length}</b></span></p>
    ${amostra ? `<div><span class="lbl">Prévia</span><ul class="lista-simples" style="margin-top:6px">${amostra}${plano.novos.length > 6 ? `<li class="muted">e mais ${plano.novos.length - 6}...</li>` : ''}</ul></div>` : '<p class="muted" style="margin:0">Nenhum registro novo para importar.</p>'}
    ${errosHtml}
  </div><p class="err" role="alert"></p>`,
  `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button>${plano.novos.length ? `<button type="button" class="btn primary" data-act="confirm-plan">Importar ${plano.novos.length}</button>` : ''}`);
}
function confirmarImportacaoPlanilha() {
  const plano = planPendente; if (!plano) return;
  try {
    const n = aplicarImportacaoPlanilha(plano);
    planPendente = null; closeDlg(); renderSafe();
    toast(`${n} ${MODELOS_PLANILHA[plano.tipo].rotulo.toLowerCase()} importado${n > 1 ? 's' : ''}`);
  } catch (er) { dlgErr(er.message); }
}
$('#planIn')?.addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  const tipo = planTipoAtivo; planTipoAtivo = null;
  if (!file || !tipo) return;
  try {
    const linhas = await lerArquivoPlanilha(file, tipo);
    const plano = planejarImportacaoPlanilha(tipo, linhas);
    dlgPreviewPlanilha(plano, file.name);
  } catch (er) { toast(er.message || 'Não foi possível ler a planilha.'); }
});
/* Devolve true (backup em claro, sincrono) ou uma Promise<boolean> (backup com senha: depende do diálogo). */
function exportar() {
  if (locked) { return locked.raw != null ? entregarBackup(locked.raw, `zion-agenda-dados-originais-${today()}.json`) : false; }
  return entregarBackup(serializarBackup(db), `zion-agenda-backup-${today()}.json`, comSenha => {
    gravarMeta({lastBackup: new Date().toISOString()});
    lembreteAdiado = true; renderAlertas(); toast(comSenha ? 'Backup exportado com senha' : 'Backup exportado');
    if (route?.name === 'config' && !dlg.open) renderSafe(); // atualiza "Último backup"
  });
}
function exportarBackupAutomatico() {
  try {
    const b = JSON.parse(localStorage.getItem(BAK_KEY));
    entregarBackup(typeof b.dados === 'string' ? b.dados : JSON.stringify(b.dados), `zion-agenda-copia-automatica-${String(b.em).slice(0, 10)}.json`);
  } catch { toast('Nenhuma cópia automática disponível.'); }
}
/* N-03: lembrete discreto se o último backup tem mais de N dias (N = db.config.lembreteBackupDias; 0 desliga) ou, sem nenhum, desde o primeiro uso com dados */
function lembreteBackup() {
  if (locked || lembreteAdiado || !db.config.lembreteBackupDias) return false;
  if (!(db.clientes.length || db.agendamentos.length || db.movimentos.length)) return false;
  const m = lerMeta(), ref = m.lastBackup ? m.lastBackup.slice(0, 10) : m.since;
  if (!isDate(ref)) return false;
  const [y1, m1, d1] = ref.split('-').map(Number), [y2, m2, d2] = today().split('-').map(Number);
  return (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5 > db.config.lembreteBackupDias;
}
function renderAlertas() {
  const el = $('#alertas'); if (!el) return;
  let html = '';
  if (saveFailed && !locked) html = `<div class="alerta erro" role="alert"><span class="grow"><b>Não foi possível salvar no aparelho.</b> As últimas alterações podem se perder ao recarregar. Exporte um backup agora.</span><button class="btn ghost" data-act="export">Exportar backup</button></div>`;
  else if (lembreteBackup()) html = `<div class="alerta" role="status"><span class="grow">Faz mais de ${db.config.lembreteBackupDias} dias desde o último backup.</span><button class="link" data-act="export">Exportar backup</button><button class="link muted" data-act="dismiss-lembrete">Depois</button></div>`;
  el.innerHTML = html;
}
/* S-04/B-04: valida o backup INTEIRO, guarda cópia da base atual, só então troca; reverte se a tela não renderizar. */
async function restaurar(file) {
  if (bloqueado) throw new Error('O app está trancado. Digite o PIN primeiro.');
  if (file.size > 20e6) throw new Error('Arquivo grande demais para ser um backup do ZION Agenda.');
  let novo;
  try { novo = validarDb(JSON.parse(await textoDoBackup(file))); }
  catch (er) { throw new Error(er instanceof ErroBackup ? er.message : er instanceof DadosInvalidos ? `Backup recusado: ${er.message}. Nada foi alterado.` : 'Arquivo de backup inválido. Nada foi alterado.'); }
  const resumo = `${novo.clientes.length} clientes, ${novo.agendamentos.length} agendamentos, ${novo.fechamentos.length} fechamentos`;
  if (!confirm(`Restaurar este backup (${resumo})?\n\nTODOS os dados atuais serão substituídos. Antes, uma cópia da base atual é guardada automaticamente no aparelho.`)) return;
  const dbAntes = db, lockAntes = locked;
  if (!lockAntes && !backupAutomatico('antes-de-restaurar')) {
    if (!confirm('Não há espaço para a cópia automática. Baixar agora uma cópia da base atual e continuar?')) return;
    if (!(await exportar())) return; // com backup com senha, cancelar o diálogo cancela a importação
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
  if (bloqueado || !locked) return;
  if (!confirm('Começar com uma base vazia? O conteúdo original NÃO é apagado: continua guardado no aparelho e pode ser exportado.')) return;
  if (locked.raw != null && !locked.resgate) baixar(locked.raw, `zion-agenda-dados-originais-${today()}.json`);
  const l = locked; locked = null; db = emptyDb();
  if (!save()) { locked = l; db = emptyDb(); toast('Não foi possível gravar. Nada foi alterado.'); return; }
  renderSafe();
}
/* B-02: dados de exemplo só atrás de ?demo=1, com confirmação e cópia automática antes */
function carregarDemo() {
  if (locked || bloqueado) return; // com o app trancado, a URL ?demo=1 não pode apagar dados
  if (db.clientes.length || db.agendamentos.length || db.movimentos.length) {
    if (!confirm('MODO DEMONSTRAÇÃO: isto substitui TODOS os dados atuais por dados fictícios. Uma cópia da base atual é guardada antes. Continuar?')) return;
    if (!backupAutomatico('antes-da-demo')) { toast('Sem espaço para a cópia de segurança. Exporte um backup antes.'); return; }
  }
  const antes = db;
  try { seed(); if (!save()) throw new Error('save'); filtroProfs = null; detailSel = null; renderSafe(); toast('Dados de exemplo carregados'); }
  catch (er) { if (!conflitoAba) db = antes; toast('Não foi possível carregar os dados de exemplo. Nada foi alterado.'); }
}

/* ---------- Bloqueio do app: eventos e formulários (v0.5.0 parte 2) ---------- */
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { if (!bloqueado) ultimaAtividade = Date.now(); }, {capture: true, passive: true}));
document.addEventListener('visibilitychange', () => { // em segundo plano o conteúdo some (seletor de apps) e o tempo continua contando
  if (document.hidden) { if (segurancaAtiva()) document.body.classList.add('oculto'); }
  else { document.body.classList.remove('oculto'); segChecar(); }
});
addEventListener('pageshow', e => { if (e.persisted) segChecar(); });
addEventListener('storage', e => { // outra aba mudou o bloqueio: esta aba não corrompe nada, só acompanha
  if (e.storageArea !== localStorage || e.key !== SEG_KEY) return;
  if (bloqueado && !segurancaAtiva()) segLiberar();
  else if (!bloqueado && route?.name === 'config' && !dlg.open && !locked) renderSafe();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && dlg.open) {
    const drop = dlg.querySelector('#pServDrop');
    if (drop && !drop.hidden) { e.preventDefault(); e.stopPropagation(); profServToggle(false); dlg.querySelector('#pServBtn')?.focus(); }
  }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset?.pin) { const l = t.value.replace(/\D/g, '').slice(0, 6); if (l !== t.value) t.value = l; if (t.id === 'lockPin' && l.length === 6) t.form?.requestSubmit(); } });
function alternarSenha(btn) {
  const inp = btn.parentElement.querySelector('input'), ver = inp.type === 'password', rot = btn.getAttribute('aria-label').replace(/^(Mostrar|Ocultar)/, '');
  inp.type = ver ? 'text' : 'password';
  btn.innerHTML = ver ? ICON.eyeOff : ICON.eye;
  btn.setAttribute('aria-pressed', String(ver)); btn.setAttribute('aria-label', (ver ? 'Ocultar' : 'Mostrar') + rot);
  inp.focus();
}
const segTrava = (f, on) => f.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = on; });
const segStatus = t => { const s = $('#segStatus'); if (s) s.textContent = t; };
async function gravarPinNovo(pin) {
  const sal = aleatorio(16), hash = await derivarBits(pin, sal, SEG_PIN_ITER);
  const ant = segLer(), base = ant && !ant.corrompido ? ant : segNovo();
  try { segGravar({...base, pin: {iter: SEG_PIN_ITER, salt: b64e(sal), hash: b64e(hash)}, falhas: 0, ate: 0}); }
  catch { throw new Error('Não foi possível guardar o PIN neste aparelho (falta de espaço?). O bloqueio NÃO foi ativado.'); }
}
const SEG_FORMS = {
  async 'seg-ciente'(f, fd) {
    if (fd.getAll('ciente').length < 3) throw falha('Marque as três caixas para confirmar que você entendeu.', 'ciente');
    dlgPinNovo();
  },
  async 'seg-pin-novo'(f, fd) {
    const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
    const m = validarPinNovo(pin); if (m) throw falha(m, 'pin');
    if (pin !== pin2) throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
    await gravarPinNovo(pin);
    ultimaAtividade = Date.now(); closeDlg(); renderSafe(); toast('PIN ativado. O app vai pedir o PIN ao abrir.');
  },
  async 'seg-pin-trocar'(f, fd) {
    const r = await segConferirPin(String(fd.get('atual') || '')); if (!r.ok) throw falha(r.msg, 'atual');
    const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
    const m = validarPinNovo(pin); if (m) throw falha(m, 'pin');
    if (pin !== pin2) throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
    await gravarPinNovo(pin);
    closeDlg(); renderSafe(); toast('PIN trocado');
  },
  async 'seg-pin-desligar'(f, fd) {
    const r = await segConferirPin(String(fd.get('atual') || '')); if (!r.ok) throw falha(r.msg, 'atual');
    const est = segLer() || segNovo();
    try { segGravar({...est, pin: null, bio: null, falhas: 0, ate: 0}); } catch { throw new Error('Não foi possível gravar a alteração. O PIN continua ligado.'); }
    closeDlg(); renderSafe(); toast('PIN desligado');
  },
  async 'seg-backup-ciente'(f, fd) {
    if (!fd.get('ciente')) throw falha('Marque a caixa para confirmar que você entendeu.', 'ciente');
    const atual = segLer();
    if (atual?.corrompido) throw new Error('A configuração do bloqueio está ilegível neste aparelho. Use "Esqueci o PIN".');
    try { segGravar({...(atual || segNovo()), backupSenha: true}); } catch { throw new Error('Não foi possível gravar a alteração.'); }
    closeDlg(); renderSafe(); toast('Backup com senha ligado');
  },
  async 'seg-exportar'(f, fd) {
    const s = String(fd.get('senha') || ''), s2 = String(fd.get('senha2') || ''), p = exportPendente; if (!p) throw new Error('Esta janela de senha expirou. Feche e exporte de novo.');
    const m = validarSenhaBackup(s); if (m) throw falha(m, 'senha');
    if (s !== s2) throw falha('As duas senhas não são iguais. Digite de novo.', 'senha2');
    segStatus('Embaralhando o backup... isto leva alguns segundos.');
    let env; try { env = await cifrarBackup(p.texto, s); } catch (er) { segStatus(''); throw new Error(er instanceof ErroBackup ? er.message : 'Não foi possível cifrar o backup neste navegador. Nada foi baixado.'); }
    baixar(env, p.nome); p.feito = true; closeDlg(); p.depois?.(true); p.res(true);
  },
  async 'seg-importar'(f, fd) {
    const s = String(fd.get('senha') || ''), p = importPendente; if (!p) throw new Error('Esta janela de senha expirou. Feche e importe de novo.');
    if (!s) throw falha('Digite a senha do backup.', 'senha');
    segStatus('Abrindo o backup... isto leva alguns segundos.');
    let texto;
    try { texto = await decifrarBackup(p.env, s); }
    catch (er) { segStatus(''); if (er?.senhaErrada) throw falha('Senha incorreta, ou o arquivo foi alterado. Confira a senha e tente de novo.', 'senha'); throw er; }
    p.feito = true; closeDlg(); p.res(texto);
  },
  async 'seg-esqueci'(f, fd) {
    if (!fd.get('ciente')) throw falha('Marque a caixa para confirmar que você entendeu.', 'ciente');
    if (String(fd.get('confirma') || '').trim() !== 'APAGAR') throw falha('Digite APAGAR, em letras maiúsculas, para confirmar.', 'confirma');
    apagarTudoPorEsquecimento(); location.hash = '#/agenda'; location.reload();
  },
  async 'seg-lock'(f, fd) { await segTentarPinLock(String(fd.get('pin') || '')); }
};
document.addEventListener('submit', async e => {
  const f = e.target, kind = f.dataset?.form; if (!kind || !Object.hasOwn(SEG_FORMS, kind)) return;
  e.preventDefault();
  if (f.dataset.enviando) return; f.dataset.enviando = '1'; segTrava(f, true);
  try { if (bloqueado && kind !== 'seg-lock' && kind !== 'seg-esqueci') throw new Error('O app está trancado. Digite o PIN primeiro.'); await SEG_FORMS[kind](f, new FormData(f)); }
  catch (er) { if (kind === 'seg-lock') { const x = $('#lockErr'); if (x) x.textContent = er.message; } else dlgErr(er.message, er.campo); }
  finally { delete f.dataset.enviando; segTrava(f, false); if (kind === 'seg-lock') segAtualizarEspera(); }
});
dlg.addEventListener('close', () => { // fechar o diálogo de senha sem concluir: exportar devolve false, importar cancela (nada é alterado)
  if (dlg.open) return; // este close é de um diálogo anterior: já há outro aberto (talvez o da senha), que não pode ser cancelado por ele
  limparDlg();
  const ex = exportPendente, im = importPendente;
  if (ex && !ex.feito) ex.res(false);
  if (im && !im.feito) im.rej(new ErroBackup('Importação cancelada. Nada foi alterado.', {cancelado: true}));
  if (exportPendente === ex) exportPendente = null;
  if (importPendente === im) importPendente = null;
  planPendente = null;
});
function segBioAlternar() {
  if (bioEmCurso) return;
  const est = segLer(); if (!est?.pin || est.corrompido) return;
  if (est.bio) { try { segGravar({...est, bio: null}); } catch { toast('Não foi possível gravar a alteração.'); return; } renderSafe(); toast('Biometria desligada'); return; }
  bioEmCurso = true;
  (async () => {
    try {
      const id = await bioCriar();
      if (!(await bioVerificar(id))) throw new Error('não confirmada');
      const atual = segLer();
      if (!atual?.pin || atual.corrompido) { toast('O PIN não está mais ativo. Nada foi alterado.'); return; }
      segGravar({...atual, bio: {id}}); renderSafe(); toast('Biometria ativada. O PIN continua valendo.');
    } catch (er) { toast(er?.name === 'NotAllowedError' ? 'Biometria cancelada. Nada foi alterado.' : 'Não foi possível ativar a biometria neste aparelho. Continue usando o PIN.'); }
    finally { bioEmCurso = false; }
  })();
}
function segBackupSenhaAlternar() {
  const est = segLer();
  if (est?.backupSenha) {
    if (!confirm('Desligar o backup com senha? Os próximos backups saem sem senha. Backups antigos com senha continuam pedindo a senha para abrir.')) return;
    try { segGravar({...est, backupSenha: false}); } catch { toast('Não foi possível gravar a alteração.'); return; }
    renderSafe(); toast('Backup com senha desligado'); return;
  }
  if (!SEGURANCA.disponivel) { toast('Este navegador não permite o backup com senha.'); return; }
  dlgBackupSenhaCiente();
}

/* ---------- PWA ---------- */
let deferredPrompt = null;
const reRenderConfig = () => { if (route?.name === 'config' && !locked) renderSafe(); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; reRenderConfig(); });
addEventListener('appinstalled', () => { deferredPrompt = null; toast('App instalado'); reRenderConfig(); });
async function instalarApp() {
  if (!deferredPrompt) return;
  const p = deferredPrompt; deferredPrompt = null;
  try { await p.prompt(); await p.userChoice; } catch { /* o navegador recusou o pedido: as instruções manuais aparecem */ }
  reRenderConfig();
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- boot ---------- */
/** Chamado pelo src/program.js depois de instalar a ponte de globais (os testes e2e esperam por `db`). */
export function boot() {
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
    if (bloqueado || route.name !== 'agenda' || dlg.open || locked) return;
    if ($('#agendaScroll')?.contains(document.activeElement)) {
      const n = $('.nowline'); if (n) n.style.top = ((nowMin() - janelaDoDia(route.q.d || today()).ini) / 60) * hourPx() + 'px';
      return;
    }
    renderSafe();
  }, 60000);
  if (!locked) { const m = lerMeta(); if (!m.since) gravarMeta({since: today()}); }
  segurancaAoAbrir();
  renderSafe();
  // T-04: pede armazenamento persistente (o navegador pode apagar dados do site sob pressão de espaço)
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* sem suporte */ }
  if (new URLSearchParams(location.search).get('demo') === '1') {
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(carregarDemo, 0);
  }
}

export function configurar({appVersion}) { APP_VERSION = appVersion; }

/* Ponte para os testes e2e: nome global -> [leitura, escrita?]. Instalada por src/compat/globais-legado.js. */
export const PONTE = {
  APP_VERSION: [() => APP_VERSION, v => { APP_VERSION = v; }],
  ESQUEMA: [() => ESQUEMA],
  FORMAS: [() => FORMAS],
  ID_RE: [() => ID_RE],
  KEY: [() => KEY],
  MIGRACOES: [() => MIGRACOES],
  SCHEMA: [() => SCHEMA],
  SEGURANCA: [() => SEGURANCA],
  SEG_FORMS: [() => SEG_FORMS],
  SEG_PIN_ITER: [() => SEG_PIN_ITER],
  V: [() => V],
  act: [() => act, v => { act = v; }],
  addCreditoCliente: [() => addCreditoCliente, v => { addCreditoCliente = v; }],
  addDays: [() => addDays],
  agendamentosNoBloqueio: [() => agendamentosNoBloqueio],
  aleatorio: [() => aleatorio],
  apagarTudoDoAparelho: [() => apagarTudoDoAparelho, v => { apagarTudoDoAparelho = v; }],
  ativarServico: [() => ativarServico, v => { ativarServico = v; }],
  autor: [() => autor],
  b64d: [() => b64d],
  b64e: [() => b64e],
  backupAutomatico: [() => backupAutomatico, v => { backupAutomatico = v; }],
  baixar: [() => baixar, v => { baixar = v; }],
  bioCriar: [() => bioCriar, v => { bioCriar = v; }],
  bioVerificar: [() => bioVerificar, v => { bioVerificar = v; }],
  blocoBloqueioHTML: [() => blocoBloqueioHTML, v => { blocoBloqueioHTML = v; }],
  bloqueado: [() => bloqueado, v => { bloqueado = v; }],
  bloquear: [() => bloquear, v => { bloquear = v; }],
  byId: [() => byId],
  closeDlg: [() => closeDlg],
  comandaItens: [() => comandaItens],
  comecarVazio: [() => comecarVazio, v => { comecarVazio = v; }],
  comissaoDoPeriodo: [() => comissaoDoPeriodo],
  comissaoEstorno: [() => comissaoEstorno, v => { comissaoEstorno = v; }],
  conflito: [() => conflito, v => { conflito = v; }],
  criarAgendamento: [() => criarAgendamento, v => { criarAgendamento = v; }],
  dateObj: [() => dateObj],
  dayLabel: [() => dayLabel, v => { dayLabel = v; }],
  db: [() => db, v => { db = v; }],
  deferredPrompt: [() => deferredPrompt, v => { deferredPrompt = v; }],
  derivarBits: [() => derivarBits, v => { derivarBits = v; }],
  dlg: [() => dlg],
  dlgAgendamento: [() => dlgAgendamento, v => { dlgAgendamento = v; }],
  dlgCliente: [() => dlgCliente, v => { dlgCliente = v; }],
  dlgConfig: [() => dlgConfig, v => { dlgConfig = v; }],
  dlgEstorno: [() => dlgEstorno, v => { dlgEstorno = v; }],
  dlgInativar: [() => dlgInativar, v => { dlgInativar = v; }],
  dlgMov: [() => dlgMov, v => { dlgMov = v; }],
  dlgProf: [() => dlgProf, v => { dlgProf = v; }],
  dlgServ: [() => dlgServ, v => { dlgServ = v; }],
  dlgStatus: [() => dlgStatus, v => { dlgStatus = v; }],
  dlgValor: [() => dlgValor, v => { dlgValor = v; }],
  editarAgendamento: [() => editarAgendamento, v => { editarAgendamento = v; }],
  emptyDb: [() => emptyDb, v => { emptyDb = v; }],
  esc: [() => esc],
  estCalc: [() => estCalc, v => { estCalc = v; }],
  estornar: [() => estornar, v => { estornar = v; }],
  excluirServico: [() => excluirServico, v => { excluirServico = v; }],
  exportPendente: [() => exportPendente, v => { exportPendente = v; }],
  exportar: [() => exportar, v => { exportar = v; }],
  exportarBackupAutomatico: [() => exportarBackupAutomatico, v => { exportarBackupAutomatico = v; }],
  falha: [() => falha],
  fechForm: [() => fechForm, v => { fechForm = v; }],
  fechar: [() => fechar, v => { fechar = v; }],
  filtroProfs: [() => filtroProfs, v => { filtroProfs = v; }],
  formaNome: [() => formaNome],
  fromC: [() => fromC],
  futurosAbertosDoProf: [() => futurosAbertosDoProf],
  gravarMeta: [() => gravarMeta, v => { gravarMeta = v; }],
  horarioPadrao: [() => horarioPadrao],
  hourPx: [() => hourPx],
  iguais: [() => iguais],
  inativarProfissional: [() => inativarProfissional, v => { inativarProfissional = v; }],
  iniciosDoDia: [() => iniciosDoDia, v => { iniciosDoDia = v; }],
  invalido: [() => invalido],
  janelaDoDia: [() => janelaDoDia, v => { janelaDoDia = v; }],
  lembreteAdiado: [() => lembreteAdiado, v => { lembreteAdiado = v; }],
  lerArquivoPlanilha: [() => lerArquivoPlanilha, v => { lerArquivoPlanilha = v; }],
  lerMeta: [() => lerMeta, v => { lerMeta = v; }],
  limparSeguranca: [() => limparSeguranca, v => { limparSeguranca = v; }],
  locked: [() => locked, v => { locked = v; }],
  migrar: [() => migrar, v => { migrar = v; }],
  mudarStatus: [() => mudarStatus, v => { mudarStatus = v; }],
  nowMin: [() => nowMin],
  openDlg: [() => openDlg, v => { openDlg = v; }],
  optionsServ: [() => optionsServ, v => { optionsServ = v; }],
  pagarComissoes: [() => pagarComissoes, v => { pagarComissoes = v; }],
  parseMoney: [() => parseMoney, v => { parseMoney = v; }],
  pctEfetivo: [() => pctEfetivo],
  periodoComissao: [() => periodoComissao, v => { periodoComissao = v; }],
  persistente: [() => persistente, v => { persistente = v; }],
  pill: [() => pill],
  pinEmConferencia: [() => pinEmConferencia, v => { pinEmConferencia = v; }],
  planTipoAtivo: [() => planTipoAtivo, v => { planTipoAtivo = v; }],
  planejarEstorno: [() => planejarEstorno, v => { planejarEstorno = v; }],
  profsAgenda: [() => profsAgenda],
  reativarProfissional: [() => reativarProfissional, v => { reativarProfissional = v; }],
  receberPendente: [() => receberPendente, v => { receberPendente = v; }],
  removerBloqueio: [() => removerBloqueio, v => { removerBloqueio = v; }],
  removerRegraComissao: [() => removerRegraComissao, v => { removerRegraComissao = v; }],
  render: [() => render, v => { render = v; }],
  renderAlertas: [() => renderAlertas, v => { renderAlertas = v; }],
  renderSafe: [() => renderSafe, v => { renderSafe = v; }],
  restaurar: [() => restaurar, v => { restaurar = v; }],
  resumoCaixa: [() => resumoCaixa, v => { resumoCaixa = v; }],
  revCarregada: [() => revCarregada, v => { revCarregada = v; }],
  revDe: [() => revDe, v => { revDe = v; }],
  route: [() => route, v => { route = v; }],
  saldoCliente: [() => saldoCliente],
  saldoEstornavel: [() => saldoEstornavel],
  saldoProf: [() => saldoProf],
  salvarBloqueio: [() => salvarBloqueio, v => { salvarBloqueio = v; }],
  salvarHorario: [() => salvarHorario, v => { salvarHorario = v; }],
  salvarLembreteBackup: [() => salvarLembreteBackup, v => { salvarLembreteBackup = v; }],
  salvarPeriodoComissao: [() => salvarPeriodoComissao, v => { salvarPeriodoComissao = v; }],
  salvarRegraComissao: [() => salvarRegraComissao, v => { salvarRegraComissao = v; }],
  salvarServico: [() => salvarServico, v => { salvarServico = v; }],
  save: [() => save, v => { save = v; }],
  saveFailed: [() => saveFailed, v => { saveFailed = v; }],
  seed: [() => seed, v => { seed = v; }],
  segBioLock: [() => segBioLock, v => { segBioLock = v; }],
  segBloquear: [() => segBloquear, v => { segBloquear = v; }],
  segChecar: [() => segChecar, v => { segChecar = v; }],
  segConferirPin: [() => segConferirPin, v => { segConferirPin = v; }],
  segEsperaMs: [() => segEsperaMs],
  segGravar: [() => segGravar, v => { segGravar = v; }],
  segLer: [() => segLer, v => { segLer = v; }],
  segLiberar: [() => segLiberar, v => { segLiberar = v; }],
  segMem: [() => segMem],
  segNovo: [() => segNovo],
  segurancaAoAbrir: [() => segurancaAoAbrir, v => { segurancaAoAbrir = v; }],
  segurancaAtiva: [() => segurancaAtiva],
  segurancaConfigurar: [() => segurancaConfigurar, v => { segurancaConfigurar = v; }],
  segurancaDesativar: [() => segurancaDesativar, v => { segurancaDesativar = v; }],
  segurancaPadrao: [() => segurancaPadrao, v => { segurancaPadrao = v; }],
  senhaBackupLigada: [() => senhaBackupLigada],
  serializarBackup: [() => serializarBackup],
  servicosDoProf: [() => servicosDoProf],
  somaC: [() => somaC],
  textoDoBackup: [() => textoDoBackup, v => { textoDoBackup = v; }],
  toC: [() => toC],
  toast: [() => toast, v => { toast = v; }],
  today: [() => today],
  tx: [() => tx, v => { tx = v; }],
  uid: [() => uid],
  ultimaAtividade: [() => ultimaAtividade, v => { ultimaAtividade = v; }],
  validarBloqueio: [() => validarBloqueio, v => { validarBloqueio = v; }],
  validarDb: [() => validarDb, v => { validarDb = v; }],
  validarDisponibilidade: [() => validarDisponibilidade, v => { validarDisponibilidade = v; }],
  validarEnvelope: [() => validarEnvelope, v => { validarEnvelope = v; }],
};
