#!/usr/bin/env node
// Confere que a versão do app é uma só (src/program.js = sw.js = README = CHANGELOG), que todo arquivo do SHELL do SW existe
// e que todo src/**/*.js está no SHELL (módulo esquecido quebra o offline).
// Uso: node tools/verifica-versao.mjs   (sai com código 1 se algo divergir)
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listaShell } from './lista-shell.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => readFileSync(join(raiz, f), 'utf8');
const erros = [];

if (existsSync(join(raiz, 'app.js'))) erros.push('app.js voltou para a raiz: o ponto de entrada é src/program.js (ADR-002)');
const app = ler('src/program.js').match(/export const APP_VERSION = '([\d.]+)'/)?.[1];
const sw = ler('sw.js').match(/const VERSION = PREFIXO \+ 'v([\d.]+)'/)?.[1];
const readme = ler('README.md').match(/Versão atual:\s*\*\*v([\d.]+)\*\*/)?.[1];
if (!app || !sw || !readme) erros.push(`versão não encontrada (src/program.js=${app}, sw.js=${sw}, README=${readme})`);
else if (app !== sw || app !== readme) erros.push(`versões divergentes: src/program.js=${app}, sw.js=${sw}, README=${readme}`);

const log = ler('CHANGELOG.md');
if (app && !new RegExp(`^## \\[${app.replace(/\./g, '\\.')}\\]`, 'm').test(log)) erros.push(`CHANGELOG sem a seção [${app}]`);

const shell = [...ler('sw.js').matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
for (const f of shell) if (!existsSync(join(raiz, f))) erros.push(`SHELL do SW lista arquivo inexistente: ${f}`);
for (const f of ['index.html', 'src/program.js', 'app.css']) if (!shell.includes(f)) erros.push(`SHELL do SW não lista ${f}`);
for (const f of listaShell()) if (!shell.includes(f)) erros.push(`SHELL do SW não lista ${f} (rode: node tools/lista-shell.mjs --escrever)`);

if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`OK: versão ${app} consistente; ${shell.length} arquivos no SHELL existem e cobrem todo src/.`);
