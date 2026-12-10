#!/usr/bin/env node
// Imprime os caminhos do SHELL do service worker (arquivos fixos + todo src/**/*.js em ordem alfabética).
// Uso: node tools/lista-shell.mjs             lista os caminhos (um por linha; serve para `cp --parents` na publicação)
//      node tools/lista-shell.mjs --escrever  reescreve o array SHELL do sw.js com a lista atual
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIXOS = ['index.html', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-maskable.svg', 'fonts/nunito-sans-latin.woff2'];

const js = (dir) => readdirSync(dir).sort().flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? js(p) : n.endsWith('.js') ? [relative(raiz, p).split(sep).join('/')] : [];
});
export const listaShell = () => [...FIXOS, ...js(join(raiz, 'src'))];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lista = listaShell();
  if (process.argv.includes('--escrever')) {
    const swPath = join(raiz, 'sw.js'), sw = readFileSync(swPath, 'utf8');
    const itens = ['./', ...lista.map((f) => './' + f)].map((f) => `'${f}'`);
    // uma linha por pasta, para o diff do SHELL ficar legível
    const linhas = [];
    let atual = [], pasta = null;
    for (const it of itens) {
      const p = it.replace(/^'\.\//, '').replace(/'$/, '').split('/').slice(0, -1).join('/');
      if (pasta !== null && p !== pasta) { linhas.push(atual.join(', ')); atual = []; }
      pasta = p; atual.push(it);
    }
    if (atual.length) linhas.push(atual.join(', '));
    const bloco = 'const SHELL = [\n  ' + linhas.join(',\n  ') + '\n];';
    const novo = sw.replace(/const SHELL = \[[\s\S]*?\n\];/, bloco);
    if (novo === sw) console.log('sw.js: SHELL já está atualizado.'); else { writeFileSync(swPath, novo); console.log(`sw.js: SHELL reescrito com ${itens.length} itens.`); }
  } else console.log(lista.join('\n'));
}
