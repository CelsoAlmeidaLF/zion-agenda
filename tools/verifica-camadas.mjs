#!/usr/bin/env node
// Confere a regra de dependência da arquitetura hexagonal (ADR-002, D1 e D11) e procura import circular.
// Uso: node tools/verifica-camadas.mjs   (sai com código 1 se algo ferir a regra)
//
// Regra (quem pode importar quem):
//   domain          -> só domain
//   application     -> domain, application
//   infrastructure  -> domain, application, infrastructure
//   ui              -> application, domain, ui   (nunca infrastructure: recebe tudo por injeção)
//   program.js      -> tudo
//   compat          -> tudo (ponte para os testes e2e; só o program.js importa)
// Em domain e application também é proibido tocar API de navegador (window, document, localStorage, navigator,
// crypto, location, matchMedia) e o relógio do sistema (Date.now(), new Date() sem argumento).
// src/legado/ é a exceção TEMPORÁRIA da migração (SPEC-001): fica fora das regras até a etapa 12.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(raiz, 'src');
const erros = [];

const PERMITIDO = {
  domain: ['domain'],
  application: ['domain', 'application'],
  infrastructure: ['domain', 'application', 'infrastructure'],
  ui: ['application', 'domain', 'ui'],
  compat: ['domain', 'application', 'infrastructure', 'ui', 'compat', 'legado'],
  program: ['domain', 'application', 'infrastructure', 'ui', 'compat', 'legado', 'program'],
  legado: null // exceção temporária: sem regra
};
const API_PROIBIDA = [
  [/\bwindow\b/, 'window'], [/\bdocument\b/, 'document'], [/\blocalStorage\b/, 'localStorage'], [/\bnavigator\b/, 'navigator'],
  [/\bcrypto\b/, 'crypto'], [/\blocation\b/, 'location'], [/\bmatchMedia\b/, 'matchMedia'],
  [/\bDate\.now\s*\(/, 'Date.now()'], [/\bnew Date\s*\(\s*\)/, 'new Date() sem argumento']
];

function arquivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : n.endsWith('.js') ? [p] : [];
  });
}
const camadaDe = (arq) => {
  const rel = relative(src, arq).split(sep);
  return rel.length === 1 && rel[0] === 'program.js' ? 'program' : rel[0];
};

/** Tira comentários, strings, templates e regex literais (para procurar API proibida sem falso positivo). */
function limpar(codigo) {
  let out = '', i = 0, ultimo = '';
  const n = codigo.length;
  const antesDeRegex = (c) => c === '' || '(,=:[!&|?{};+-*%<>~^'.includes(c) || /^(return|typeof|case|in|of|delete|void|throw)$/.test(c);
  while (i < n) {
    const c = codigo[i], d = codigo[i + 1];
    if (c === '/' && d === '/') { while (i < n && codigo[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = codigo.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; continue; }
    if (c === '"' || c === "'") {
      i++;
      while (i < n && codigo[i] !== c) { if (codigo[i] === '\\') i++; i++; }
      i++; out += '""'; ultimo = '"'; continue;
    }
    if (c === '`') {
      i++; let prof = 0;
      while (i < n && !(codigo[i] === '`' && prof === 0)) {
        if (codigo[i] === '\\') { i += 2; continue; }
        if (codigo[i] === '$' && codigo[i + 1] === '{') { prof++; i += 2; continue; }
        if (codigo[i] === '}' && prof > 0) { prof--; i++; continue; }
        i++;
      }
      i++; out += '""'; ultimo = '"'; continue;
    }
    if (c === '/' && antesDeRegex(ultimo)) { // regex literal
      i++; let classe = false;
      while (i < n && (codigo[i] !== '/' || classe)) { if (codigo[i] === '\\') i++; else if (codigo[i] === '[') classe = true; else if (codigo[i] === ']') classe = false; i++; }
      i++; while (/[a-z]/i.test(codigo[i] ?? '')) i++;
      out += '0'; ultimo = '0'; continue;
    }
    out += c;
    if (!/\s/.test(c)) ultimo = /[A-Za-z_$]/.test(c) ? (out.match(/[A-Za-z_$][\w$]*$/)?.[0] ?? c) : c;
    i++;
  }
  return out;
}

const todos = arquivos(src);
const grafo = new Map();
for (const arq of todos) {
  const camada = camadaDe(arq), texto = readFileSync(arq, 'utf8'), rel = relative(raiz, arq);
  const imps = [...texto.matchAll(/^\s*import\s+[\w$*{}\s,]+?\s+from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|^\s*export\s+(?:\*|\{[^}]*\})(?:\s+as\s+\w+)?\s+from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1] ?? m[2] ?? m[3]);
  if (/\bimport\s*\(/.test(limpar(texto))) erros.push(`${rel}: import() dinâmico é proibido (o SHELL do SW precisa ser determinístico)`);
  const alvos = [];
  for (const imp of imps) {
    if (!imp.startsWith('.')) { erros.push(`${rel}: import de pacote externo "${imp}" (o app não tem dependências)`); continue; }
    const alvo = resolve(dirname(arq), imp);
    if (!todos.includes(alvo)) { erros.push(`${rel}: import de arquivo inexistente "${imp}"`); continue; }
    alvos.push(alvo);
    const cAlvo = camadaDe(alvo), ok = PERMITIDO[camada];
    if (ok && !ok.includes(cAlvo) && cAlvo !== camada) erros.push(`${rel} (${camada}) importa ${relative(raiz, alvo)} (${cAlvo}): fere a regra de dependência`);
    if (cAlvo === 'compat' && camada !== 'program' && camada !== 'compat') erros.push(`${rel}: só o program.js importa src/compat/`);
  }
  grafo.set(arq, alvos);
  if (camada === 'domain' || camada === 'application') {
    const limpo = limpar(texto);
    for (const [re, nome] of API_PROIBIDA) if (re.test(limpo)) erros.push(`${rel} (${camada}): usa ${nome}, que é API de navegador ou do relógio do sistema`);
  }
}

// import circular (busca em profundidade; o legado entra no grafo, mas ninguém o importa de volta)
const estado = new Map();
const pilha = [];
function visitar(a) {
  estado.set(a, 1); pilha.push(a);
  for (const b of grafo.get(a) ?? []) {
    if (estado.get(b) === 1) { erros.push('import circular: ' + [...pilha.slice(pilha.indexOf(b)), b].map((x) => relative(raiz, x)).join(' -> ')); }
    else if (!estado.get(b)) visitar(b);
  }
  pilha.pop(); estado.set(a, 2);
}
for (const a of todos) if (!estado.get(a)) visitar(a);

if (erros.length) { console.error([...new Set(erros)].join('\n')); process.exit(1); }
console.log(`OK: ${todos.length} módulos em src/ respeitam a regra de dependência, sem import circular.`);
