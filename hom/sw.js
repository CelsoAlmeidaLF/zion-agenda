/* ZION Agenda — Service Worker
 * Estratégia: app shell em cache-first, versionado e 100% da mesma origem
 * (sem recursos externos: a fonte fica em fonts/).
 * A origem celsoalmeidalf.github.io é compartilhada com outros apps: este SW só
 * mexe em caches com o prefixo "zion-agenda-" (B-05/S-06).
 * Regra de release: toda mudança em arquivo do SHELL sobe a VERSION (e APP_VERSION
 * em src/program.js, o README e o CHANGELOG; tools/verifica-versao.mjs confere).
 */
const PREFIXO = /(^|\/)hom(\/|$)/.test(self.location.pathname) ? 'zionhom-' : 'zion-agenda-'; // ZA-SEC-02: hom e produção dividem a origem
const VERSION = PREFIXO + 'v0.17.3-desk';
const SHELL = [
  './', './index.html', './app.css', './manifest.webmanifest', './icon.svg', './icon-maskable.svg',
  './fonts/nunito-sans-latin.woff2',
  './src/application/consultas/consultas-agenda.js', './src/application/consultas/consultas-cadastros.js', './src/application/consultas/consultas-financeiro.js', './src/application/consultas/consultas-sistema.js',
  './src/application/estado/estado-da-aplicacao.js', './src/application/estado/sessao-de-bloqueio.js', './src/application/estado/ticket-recuperacao.js', './src/application/estado/unidade-de-trabalho.js',
  './src/application/eventos/event-bus.js', './src/application/eventos/evento-de-dominio.js', './src/application/eventos/nomes-eventos.js',
  './src/application/ports/armazenamento-persistente.port.js', './src/application/ports/arquivos.port.js', './src/application/ports/biometria.port.js', './src/application/ports/cifra-backup.port.js', './src/application/ports/cofre-bloqueio.port.js', './src/application/ports/cofre-recuperacao.port.js', './src/application/ports/contatos.port.js', './src/application/ports/cripto-pin.port.js', './src/application/ports/dados-demo.port.js', './src/application/ports/instalacao.port.js', './src/application/ports/planilhas.port.js', './src/application/ports/repositorio-estado.port.js',
  './src/application/use-cases/agenda/agenda.use-cases.js',
  './src/application/use-cases/backup/abrir-backup.use-case.js', './src/application/use-cases/backup/apagar-tudo.use-case.js', './src/application/use-cases/backup/carregar-demo.use-case.js', './src/application/use-cases/backup/comecar-vazio.use-case.js', './src/application/use-cases/backup/exportar-backup.use-cases.js', './src/application/use-cases/backup/restaurar-backup.use-case.js',
  './src/application/use-cases/caixa/caixa.use-cases.js',
  './src/application/use-cases/caso-de-uso.js',
  './src/application/use-cases/clientes/clientes.use-cases.js',
  './src/application/use-cases/comanda/comanda.use-cases.js',
  './src/application/use-cases/comissoes/comissoes.use-cases.js',
  './src/application/use-cases/configuracao/configuracao.use-cases.js', './src/application/use-cases/configuracao/primeiro-acesso.use-cases.js',
  './src/application/use-cases/equipe/equipe.use-cases.js',
  './src/application/use-cases/importacao/importacao.use-cases.js',
  './src/application/use-cases/seguranca/alternar-backup-senha.use-case.js', './src/application/use-cases/seguranca/biometria.use-cases.js', './src/application/use-cases/seguranca/conferir-codigo-recuperacao.use-case.js', './src/application/use-cases/seguranca/conferir-pin.use-case.js', './src/application/use-cases/seguranca/definir-minutos-bloqueio.use-case.js', './src/application/use-cases/seguranca/definir-pin.use-case.js', './src/application/use-cases/seguranca/desligar-pin.use-case.js', './src/application/use-cases/seguranca/esqueci-pin.use-case.js', './src/application/use-cases/seguranca/recuperacao-pin.use-cases.js',
  './src/application/use-cases/servicos/servicos.use-cases.js',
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
  './src/domain/importacao/celulas.js', './src/domain/importacao/importacao-planilha.service.js', './src/domain/importacao/limites-planilha.js', './src/domain/importacao/modelos-planilha.js',
  './src/domain/seguranca/codigo-recuperacao.js', './src/domain/seguranca/erro-backup.js', './src/domain/seguranca/lista-palavras-pt.js', './src/domain/seguranca/parametros-cripto.js', './src/domain/seguranca/politica-pin.js', './src/domain/seguranca/politica-senha-backup.js',
  './src/domain/servicos/servicos.service.js',
  './src/infrastructure/arquivos/leitor-recuperacao.adapter.js', './src/infrastructure/arquivos/pdf-codigo-recuperacao.js', './src/infrastructure/arquivos/qrcode-matriz.js',
  './src/infrastructure/demo/dados-demo.js',
  './src/infrastructure/navegador/armazenamento-persistente.adapter.js', './src/infrastructure/navegador/contatos-celular.adapter.js', './src/infrastructure/navegador/contatos-celular.port-adapter.js', './src/infrastructure/navegador/download.adapter.js', './src/infrastructure/navegador/gerador-id-cripto.adapter.js', './src/infrastructure/navegador/instalacao-pwa.adapter.js', './src/infrastructure/navegador/relogio-sistema.adapter.js', './src/infrastructure/navegador/service-worker.registro.js',
  './src/infrastructure/persistencia/local-storage-repositorio-estado.adapter.js', './src/infrastructure/persistencia/prefixo-armazenamento.js', './src/infrastructure/persistencia/sessao-ui.adapter.js', './src/infrastructure/persistencia/sincronizacao-abas.adapter.js',
  './src/infrastructure/planilhas/csv.js', './src/infrastructure/planilhas/leitor-planilha.js', './src/infrastructure/planilhas/neutralizacao.js', './src/infrastructure/planilhas/planilhas.adapter.js', './src/infrastructure/planilhas/xlsx.js', './src/infrastructure/planilhas/zip.js',
  './src/infrastructure/seguranca/backup-cifrado.js', './src/infrastructure/seguranca/cifra-backup.adapter.js', './src/infrastructure/seguranca/cripto-pin.adapter.js', './src/infrastructure/seguranca/local-storage-cofre-bloqueio.adapter.js', './src/infrastructure/seguranca/local-storage-cofre-recuperacao.adapter.js', './src/infrastructure/seguranca/webauthn-assinatura.js', './src/infrastructure/seguranca/webauthn-biometria.adapter.js', './src/infrastructure/seguranca/webcrypto.adapter.js',
  './src/program.js',
  './src/ui/contexto.js',
  './src/ui/controllers/backup.js', './src/ui/controllers/bloqueio.js', './src/ui/controllers/eventos.js', './src/ui/controllers/importacao.js', './src/ui/controllers/inicializacao.js', './src/ui/controllers/sidebar-desktop.js', './src/ui/controllers/primeiro-acesso.js', './src/ui/controllers/pwa.js', './src/ui/controllers/recuperacao.js',
  './src/ui/dialogs/agenda.js', './src/ui/dialogs/base.js', './src/ui/dialogs/cadastros.js', './src/ui/dialogs/estorno.js', './src/ui/dialogs/horario.js',
  './src/ui/estado-da-tela.js',
  './src/ui/shell/atalhos.js', './src/ui/shell/componentes.js', './src/ui/shell/formatadores.js', './src/ui/shell/icones.js', './src/ui/shell/roteador.js', './src/ui/shell/teclado-pin-logica.js', './src/ui/shell/teclado-pin.js',
  './src/ui/views/agenda.js', './src/ui/views/caixa.js', './src/ui/views/clientes.js', './src/ui/views/comanda.js', './src/ui/views/config.js', './src/ui/views/equipe.js', './src/ui/views/pin.js'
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
