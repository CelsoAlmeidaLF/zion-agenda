// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/pin. Veja docs/arquitetura sobre o contexto da UI.
import { ICON, SEGURANCA, VIEWS, dataBackupTexto, esc, pinCamposHTML, segurancaAtiva, setBar } from '../contexto.js';
/* ---------- VIEW: Tela dedicada de PIN (v0.12.0) ---------- */
VIEWS.pin = ({ params }) => {
    const ativo = segurancaAtiva();
    const modo = params[0] || (ativo ? 'trocar' : 'ativar');
    if (!SEGURANCA.disponivel) {
        setBar({ sup: 'Privacidade e Segurança', title: 'PIN do app', back: '#/config' });
        return `<div class="wrap pin-screen"><div class="card"><p style="margin:0">Este navegador não oferece suporte ao bloqueio por PIN.</p><a class="btn ghost" href="#/config">Voltar para Configurações</a></div></div>`;
    }
    if (modo === 'trocar' && ativo) {
        setBar({ sup: 'Privacidade e Segurança', title: 'Trocar o PIN', back: '#/config' });
        return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-trocar" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Trocar PIN de acesso</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Informe o PIN atual e escolha 6 novos números.</p></div></div>
      ${pinCamposHTML({ campos: [{ id: 'pinAtual', name: 'atual', rotulo: 'PIN atual' }, { id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN' }, { id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o novo PIN' }] })}
      <span class="hint">Trocar o PIN sempre pede o PIN atual, mesmo que o app tenha sido aberto pela biometria.</span>
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn primary" type="submit">${ICON.lock} Salvar novo PIN</button></div>
    </form></div>`;
    }
    if (modo === 'desligar' && ativo) {
        setBar({ sup: 'Privacidade e Segurança', title: 'Desligar o PIN', back: '#/config' });
        return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-desligar" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Desligar o bloqueio por PIN</h2><p class="muted" style="margin:2px 0 0;font-size:14px">O app deixa de pedir o PIN e a biometria neste celular. Seus dados não mudam.</p></div></div>
      ${pinCamposHTML({ campos: [{ id: 'pinAtual', name: 'atual', rotulo: 'PIN atual' }] })}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn danger solid" type="submit">Desligar o PIN</button></div>
    </form></div>`;
    }
    if (modo === 'novo' && !ativo) {
        setBar({ sup: 'Privacidade e Segurança', title: 'Criar o PIN', back: '#/pin/ativar' });
        return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-novo" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Criar PIN de 6 números</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Escolha 6 números que só você saiba. Evite datas e sequências fáceis.</p></div></div>
      ${pinCamposHTML({ campos: [{ id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN' }, { id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o PIN' }] })}
      ${SEGURANCA.bio === true ? `<div class="onb-bio-box"><label class="check" style="padding-top:0"><input type="checkbox" name="ativarBio" checked> <span><b>Ativar biometria do aparelho</b> junto com o PIN.</span></label>
        <label class="check"><input type="checkbox" name="recuperarBio"> <span><b>Usar a biometria também para recuperar o PIN</b> (qualquer digital cadastrada neste celular poderá criar um PIN novo).</span></label></div>` : ''}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/pin/ativar">Voltar</a><button class="btn primary" type="submit">${ICON.lock} Ativar PIN</button></div>
    </form></div>`;
    }
    const ult = dataBackupTexto();
    setBar({ sup: 'Privacidade e Segurança', title: 'Ativar PIN', back: '#/config' });
    return `<div class="wrap pin-screen"><form class="card seg-expl" data-form="seg-ciente" novalidate>
    <div class="pin-screen-head"><span class="lock-ic">${ICON.shield}</span><div><h2 style="margin:0;font-size:19px">Antes de ativar o PIN</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Entenda as quatro proteções do ZION Agenda.</p></div></div>
    <section><h3>${ICON.lock} PIN (6 números)</h3><ul>
      <li><b>Para que serve:</b> impede que outra pessoa abra o ZION Agenda neste celular.</li>
      <li><b>O que ele NÃO faz:</b> não embaralha os dados guardados. Quem tem conhecimento técnico, ou acesso aos arquivos do navegador, ainda consegue ler. Mantenha também a senha de tela do próprio celular.</li></ul></section>
    <section><h3>${ICON.shield} Código de recuperação (8 palavras)</h3><ul>
      <li><b>Se você esquecer o PIN:</b> é ele que abre o caminho. Você anota no papel agora e guarda em lugar seguro, longe do celular.</li>
      <li><b>Trate como uma chave:</b> quem tiver o papel pode trocar o seu PIN. Ninguém, nem a Systekna, consegue mostrar o código de novo; se perder o papel e o PIN, só resta apagar os dados do celular e importar um backup.</li></ul></section>
    <section><h3>${ICON.fingerprint} Biometria (opcional)</h3><ul>
      <li><b>Para que serve:</b> abre o app com a digital ou o rosto.</li>
      <li><b>Recuperação por biometria:</b> se você ligar esta opção, <b>qualquer digital cadastrada neste celular poderá criar um PIN novo</b>. Só ligue se só você tem digitais cadastradas.</li></ul></section>
    <section><h3>${ICON.archive} Senha do backup (opcional)</h3><ul>
      <li><b>Para que serve:</b> o arquivo de backup sai embaralhado e só abre com a senha escolhida na exportação.</li>
      <li><b>É outra senha, não é o PIN.</b> <b>Se você esquecer a senha do backup, aquele arquivo nunca mais abre, para ninguém, nem para a Systekna.</b></li></ul></section>
    <p class="aviso" style="margin:0">Faça um backup antes de continuar. Último backup: <b>${ult ? esc(ult) : 'nenhum ainda'}</b>.</p>
    <fieldset class="ciente"><legend>Marque as quatro caixas para continuar</legend>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que o PIN só tranca o app neste celular e não embaralha os dados.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que o código de recuperação é uma chave em papel e quem o tiver pode trocar meu PIN.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que, sem o PIN e sem o código, preciso apagar os dados e importar um backup.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que a senha do backup é outra, e sem ela o arquivo de backup não abre.</span></label></fieldset>
    <p class="err" role="alert"></p>
    <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn primary" type="submit">Continuar</button></div>
  </form></div>`;
};
