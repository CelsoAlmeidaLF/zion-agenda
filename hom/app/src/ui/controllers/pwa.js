// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): controllers/pwa. Veja docs/arquitetura sobre o contexto da UI.
import { estado, instalacao, registrar, renderSafe, tela, toast } from '../contexto.js';
/* ---------- PWA ---------- */
const reRenderConfig = () => { if (tela.route?.name === 'config' && !estado.locked)
    renderSafe(); };
const iniciarPwa = () => instalacao.aoMudar(ev => { if (ev === 'instalado')
    toast('App instalado'); reRenderConfig(); });
// chamado pelo boot (a instalação é injetada pela composição)
async function instalarApp() { await instalacao.instalar(); reRenderConfig(); }
registrar({ reRenderConfig, iniciarPwa, instalarApp });
