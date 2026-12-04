// ZION Agenda — ponto de entrada (composition root). Único lugar que conhece as implementações concretas (ADR-002, D4).
// Fonte única da versão do app: sw.js e README.md seguem; tools/verifica-versao.mjs confere. Ninguém importa este arquivo.
export const APP_VERSION = '0.12.1';

import * as legado from './legado/app-legado.js';
import { instalarGlobaisLegado } from './compat/globais-legado.js';

legado.configurar({ appVersion: APP_VERSION });
instalarGlobaisLegado(); // antes do boot: os testes esperam `typeof db !== 'undefined'`
legado.boot();
