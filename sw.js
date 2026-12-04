/* ZION Agenda — Service Worker
 * Estratégia: app shell em cache-first, versionado e 100% da mesma origem
 * (sem recursos externos: a fonte fica em fonts/).
 * A origem celsoalmeidalf.github.io é compartilhada com outros apps: este SW só
 * mexe em caches com o prefixo "zion-agenda-" (B-05/S-06).
 * Regra de release: toda mudança em arquivo do SHELL sobe a VERSION (e APP_VERSION
 * em src/program.js, o README e o CHANGELOG; tools/verifica-versao.mjs confere).
 */
const PREFIXO = 'zion-agenda-';
const VERSION = PREFIXO + 'v0.13.0';
const SHELL = [
  './', './index.html', './app.css', './manifest.webmanifest', './icon.svg', './icon-maskable.svg',
  './fonts/nunito-sans-latin.woff2',
  './src/application/estado/estado-da-aplicacao.js', './src/application/estado/unidade-de-trabalho.js',
  './src/application/eventos/event-bus.js', './src/application/eventos/evento-de-dominio.js', './src/application/eventos/nomes-eventos.js',
  './src/application/ports/repositorio-estado.port.js',
  './src/compat/globais-legado.js',
  './src/domain/agenda/agenda.service.js', './src/domain/agenda/agendamento.js', './src/domain/agenda/disponibilidade.js', './src/domain/agenda/horario-funcionamento.js', './src/domain/agenda/politica-de-conflito.js',
  './src/domain/backup/lembrete-de-backup.js',
  './src/domain/caixa/caixa.service.js',
  './src/domain/catalogos.js',
  './src/domain/clientes/clientes.service.js', './src/domain/clientes/contatos-externos.js',
  './src/domain/comanda/comanda.js', './src/domain/comanda/estorno.service.js', './src/domain/comanda/fechamento.service.js',
  './src/domain/comissoes/calculo-de-comissao.js', './src/domain/comissoes/comissoes.service.js',
  './src/domain/compartilhado/data-iso.js', './src/domain/compartilhado/dinheiro.js', './src/domain/compartilhado/erros.js', './src/domain/compartilhado/gerador-id.js', './src/domain/compartilhado/hora.js', './src/domain/compartilhado/percentual.js', './src/domain/compartilhado/relogio.js', './src/domain/compartilhado/telefone.js', './src/domain/compartilhado/texto.js',
  './src/domain/configuracao/configuracao.service.js',
  './src/domain/equipe/equipe.service.js',
  './src/domain/estado/consulta-estado.js', './src/domain/estado/esquema-v5.js', './src/domain/estado/estado-inicial.js', './src/domain/estado/migracoes.js', './src/domain/estado/validador-estado.js', './src/domain/estado/validadores.js',
  './src/domain/servicos/servicos.service.js',
  './src/infrastructure/navegador/contatos-celular.adapter.js', './src/infrastructure/navegador/gerador-id-cripto.adapter.js', './src/infrastructure/navegador/relogio-sistema.adapter.js',
  './src/infrastructure/persistencia/local-storage-repositorio-estado.adapter.js', './src/infrastructure/persistencia/sincronizacao-abas.adapter.js',
  './src/legado/app-legado.js',
  './src/program.js'
];

self.addEventListener('install', (e) => {
  // cache:'reload' ignora o cache HTTP: nunca guarda arquivo velho no cache novo (NB-01)
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // só apaga caches deste app (prefixo) que não sejam a versão atual
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIXO) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Só atende o escopo deste app na mesma origem; outros apps no mesmo domínio passam direto para a rede.
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok && r.type === 'basic' && !url.search) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return r;
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : new Response('', { status: 504 }))))
  );
});
