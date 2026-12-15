#!/usr/bin/env node
// Gera a cópia de HOMOLOGAÇÃO (/hom/) a partir do código atual e FALHA se sobrar o literal de armazenamento de produção (ZA-SEC-02).
// Hom e produção compartilham origem e localStorage; sem isso o hom leria e gravaria os dados e o PIN de produção.
// NÃO publica nada: só escreve a pasta de destino (recusa raiz do repo, ancestrais, '/', $HOME e pastas de projeto; só sobrescreve pasta vazia ou gerada por ele). Uso: node tools/publicar-hom.mjs <pasta-de-destino>
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, renameSync, rmSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROD = "'zion-agenda.'", HOM = "'zion-agenda-hom.'";
const OLD_PROD = "'studioAgenda.v1'", OLD_HOM = "'zion-agenda-hom.antigo'";
const SW_PREFIXO_RE = /^const PREFIXO = .*$/m; // ZA-SEC-07: a cópia hom fixa o prefixo do cache em vez de depender só da regex do caminho
const SW_PREFIXO_HOM = "const PREFIXO = 'zionhom-'; // fixado por tools/publicar-hom.mjs (ZA-SEC-07)";
const PADRAO_PROIBIDO = /zion-agenda\.(?!js\b|css\b)|studioAgenda\.v1/; // literal de armazenamento de produção (dados, cópia, PIN e chave antiga) em qualquer arquivo gerado

const MARCADOR = '.zion-hom-gerado'; // ZA-SEC-08: só se sobrescreve pasta vazia ou que este script gerou antes

/** ZA-SEC-08: recusa destino perigoso (o script faz rmSync do destino). Lança Error com o motivo. */
export function validarDestino(destino, raiz = RAIZ) {
  const saida = resolve(destino), r = resolve(raiz), casa = resolve(homedir()), dentro = (pai, filho) => filho === pai || filho.startsWith(pai.endsWith(sep) ? pai : pai + sep);
  if (dirname(saida) === saida) throw new Error(`destino recusado: ${saida} é a raiz do sistema de arquivos.`);
  if (saida === casa || dentro(saida, casa)) throw new Error(`destino recusado: ${saida} é a pasta pessoal ou um ancestral dela.`);
  if (dentro(saida, r)) throw new Error(`destino recusado: ${saida} é a raiz do repositório ou um ancestral dela.`);
  if (existsSync(saida)) {
    if (existsSync(join(saida, '.git')) || existsSync(join(saida, 'package.json'))) throw new Error(`destino recusado: ${saida} tem .git ou package.json (parece um projeto).`);
    if (readdirSync(saida).length && !existsSync(join(saida, MARCADOR))) throw new Error(`destino recusado: ${saida} não está vazio e não foi gerado por este script (falta ${MARCADOR}).`);
  }
}

/** arquivos publicados: o SHELL do SW, o próprio sw.js e o index.html */
export function arquivosPublicados(raiz = RAIZ) {
  const sw = readFileSync(join(raiz, 'sw.js'), 'utf8');
  const shell = [...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
  return [...new Set(['index.html', 'sw.js', ...shell])];
}

/** @returns {{arquivos: string[]}} lança Error se algum arquivo gerado ainda tiver o literal de produção */
export function gerarHom({ raiz = RAIZ, destino }) {
  if (!destino) throw new Error('Informe a pasta de destino.');
  // HOM-03: gera num diretório temporário ao lado do destino e só move se NADA falhou; o destino nunca fica com arquivos inseguros
  validarDestino(destino, raiz);
  const saida = resolve(destino), erros = [], arquivos = arquivosPublicados(raiz);
  mkdirSync(dirname(saida), { recursive: true });
  const temp = mkdtempSync(join(dirname(saida), '.hom-tmp-'));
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
        if (!t.includes(`OLD_KEY_PRODUCAO = ${OLD_PROD}`)) erros.push('prefixo-armazenamento.js: OLD_KEY_PRODUCAO não encontrado (o script precisa ser atualizado)');
        t = t.replace(`OLD_KEY_PRODUCAO = ${OLD_PROD}`, `OLD_KEY_PRODUCAO = ${OLD_HOM}`);
      }
      if (rel === 'sw.js') {
        if (!SW_PREFIXO_RE.test(t)) erros.push('sw.js: linha "const PREFIXO" não encontrada (o script precisa ser atualizado)');
        t = t.replace(SW_PREFIXO_RE, SW_PREFIXO_HOM);
      }
      if (rel === 'index.html') t = t.replace('<title>ZION Agenda</title>', '<title>ZION Agenda (HOMOLOGAÇÃO)</title>');
      if (PADRAO_PROIBIDO.test(t)) erros.push(`${rel}: sobrou o literal de armazenamento de produção ('zion-agenda.' ou 'studioAgenda.v1')`);
      dados = Buffer.from(t, 'utf8');
    }
    const alvo = join(temp, rel);
    mkdirSync(dirname(alvo), { recursive: true });
    writeFileSync(alvo, dados);
  }
  if (erros.length) { rmSync(temp, { recursive: true, force: true }); throw new Error('hom NÃO gerado com segurança:\n- ' + erros.join('\n- ')); }
  writeFileSync(join(temp, MARCADOR), 'gerado por tools/publicar-hom.mjs; pode ser sobrescrito pelo próprio script\n');
  rmSync(saida, { recursive: true, force: true });
  renameSync(temp, saida);
  return { arquivos };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { arquivos } = gerarHom({ destino: process.argv[2] });
    console.log(`OK: ${arquivos.length} arquivos em ${resolve(process.argv[2])}; nenhum literal de produção restou. Nada foi publicado.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
