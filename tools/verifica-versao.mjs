#!/usr/bin/env node
// Confere que a versão do app é uma só (app.js = sw.js = README) e que todo arquivo do SHELL do SW existe.
// Uso: node tools/verifica-versao.mjs   (sai com código 1 se algo divergir)
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => readFileSync(join(raiz, f), 'utf8');
const erros = [];

const app = ler('app.js').match(/const APP_VERSION = '([\d.]+)'/)?.[1];
const sw = ler('sw.js').match(/const VERSION = PREFIXO \+ 'v([\d.]+)'/)?.[1];
const readme = ler('README.md').match(/Versão atual:\s*\*\*v([\d.]+)\*\*/)?.[1];
if (!app || !sw || !readme) erros.push(`versão não encontrada (app.js=${app}, sw.js=${sw}, README=${readme})`);
else if (app !== sw || app !== readme) erros.push(`versões divergentes: app.js=${app}, sw.js=${sw}, README=${readme}`);

const log = ler('CHANGELOG.md');
if (app && !new RegExp(`^## \\[${app.replace(/\./g, '\\.')}\\]`, 'm').test(log)) erros.push(`CHANGELOG sem a seção [${app}]`);

const shell = [...ler('sw.js').matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
for (const f of shell) if (!existsSync(join(raiz, f))) erros.push(`SHELL do SW lista arquivo inexistente: ${f}`);
for (const f of ['index.html', 'app.js', 'app.css']) if (!shell.includes(f)) erros.push(`SHELL do SW não lista ${f}`);

if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`OK: versão ${app} consistente; ${shell.length} arquivos no SHELL existem.`);
