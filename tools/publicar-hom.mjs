#!/usr/bin/env node
// Gera a cópia de HOMOLOGAÇÃO (/hom/) a partir do código atual e FALHA se sobrar o literal de armazenamento de produção (ZA-SEC-02).
// Hom e produção compartilham origem e localStorage; sem isso o hom leria e gravaria os dados e o PIN de produção.
// NÃO publica nada: só escreve a pasta de destino. Uso: node tools/publicar-hom.mjs <pasta-de-destino>
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROD = "'zion-agenda.'", HOM = "'zion-agenda-hom.'";
const PADRAO_PROIBIDO = /zion-agenda\.(?!js\b|css\b)/; // literal de armazenamento de produção em qualquer arquivo gerado

/** arquivos publicados: o SHELL do SW, o próprio sw.js e o index.html */
export function arquivosPublicados(raiz = RAIZ) {
  const sw = readFileSync(join(raiz, 'sw.js'), 'utf8');
  const shell = [...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
  return [...new Set(['index.html', 'sw.js', ...shell])];
}

/** @returns {{arquivos: string[]}} lança Error se algum arquivo gerado ainda tiver o literal de produção */
export function gerarHom({ raiz = RAIZ, destino }) {
  if (!destino) throw new Error('Informe a pasta de destino.');
  const saida = resolve(destino), erros = [], arquivos = arquivosPublicados(raiz);
  for (const rel of arquivos) {
    const origem = join(raiz, rel);
    if (!existsSync(origem)) { erros.push(`arquivo do SHELL não existe: ${rel}`); continue; }
    const binario = /\.(woff2?|png|ico)$/.test(rel);
    let dados = readFileSync(origem);
    if (!binario) {
      let t = dados.toString('utf8');
      if (rel === 'src/infrastructure/persistencia/prefixo-armazenamento.js') {
        if (!t.includes(`PREFIXO_PRODUCAO = ${PROD}`)) erros.push('prefixo-armazenamento.js: PREFIXO_PRODUCAO não encontrado (o script precisa ser atualizado)');
        t = t.replace(`PREFIXO_PRODUCAO = ${PROD}`, `PREFIXO_PRODUCAO = ${HOM}`);
      }
      if (rel === 'index.html') t = t.replace('<title>ZION Agenda</title>', '<title>ZION Agenda (HOMOLOGAÇÃO)</title>');
      if (PADRAO_PROIBIDO.test(t)) erros.push(`${rel}: sobrou o literal de armazenamento de produção ('zion-agenda.')`);
      dados = Buffer.from(t, 'utf8');
    }
    const alvo = join(saida, rel);
    mkdirSync(dirname(alvo), { recursive: true });
    writeFileSync(alvo, dados);
  }
  if (erros.length) throw new Error('hom NÃO gerado com segurança:\n- ' + erros.join('\n- '));
  return { arquivos };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { arquivos } = gerarHom({ destino: process.argv[2] });
    console.log(`OK: ${arquivos.length} arquivos em ${resolve(process.argv[2])}; nenhum literal de produção restou. Nada foi publicado.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
