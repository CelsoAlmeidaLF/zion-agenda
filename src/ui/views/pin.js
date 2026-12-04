// Módulo de interface (SPEC-001, etapa 11): views/pin. Veja docs/arquitetura sobre o contexto da UI.
import {ICON, SEGURANCA, VIEWS, campoSenhaHTML, dataBackupTexto, esc, segurancaAtiva, setBar} from '../contexto.js';

/* ---------- VIEW: Tela dedicada de PIN (v0.12.0) ---------- */
VIEWS.pin = ({params}) => {
  const ativo = segurancaAtiva();
  const modo = params[0] || (ativo ? 'trocar' : 'ativar');
  if (!SEGURANCA.disponivel) {
    setBar({sup: 'Privacidade e Segurança', title: 'PIN do app', back: '#/config'});
    return `<div class="wrap pin-screen"><div class="card"><p style="margin:0">Este navegador não oferece suporte ao bloqueio por PIN.</p><a class="btn ghost" href="#/config">Voltar para Configurações</a></div></div>`;
  }
  if (modo === 'trocar' && ativo) {
    setBar({sup: 'Privacidade e Segurança', title: 'Trocar o PIN', back: '#/config'});
    return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-trocar" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Trocar PIN de acesso</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Informe o PIN atual e escolha 6 novos números.</p></div></div>
      ${campoSenhaHTML({id: 'pinAtual', name: 'atual', rotulo: 'PIN atual', pin: true})}
      ${campoSenhaHTML({id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN', pin: true})}
      ${campoSenhaHTML({id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o novo PIN', pin: true})}
      <span class="hint">Trocar o PIN sempre pede o PIN atual, mesmo que o app tenha sido aberto pela biometria.</span>
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn primary" type="submit">${ICON.lock} Salvar novo PIN</button></div>
    </form></div>`;
  }
  if (modo === 'desligar' && ativo) {
    setBar({sup: 'Privacidade e Segurança', title: 'Desligar o PIN', back: '#/config'});
    return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-desligar" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Desligar o bloqueio por PIN</h2><p class="muted" style="margin:2px 0 0;font-size:14px">O app deixa de pedir o PIN e a biometria neste celular. Seus dados não mudam.</p></div></div>
      ${campoSenhaHTML({id: 'pinAtual', name: 'atual', rotulo: 'PIN atual', pin: true})}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn danger solid" type="submit">Desligar o PIN</button></div>
    </form></div>`;
  }
  if (modo === 'novo' && !ativo) {
    setBar({sup: 'Privacidade e Segurança', title: 'Criar o PIN', back: '#/pin/ativar'});
    return `<div class="wrap pin-screen"><form class="card" data-form="seg-pin-novo" novalidate>
      <div class="pin-screen-head"><span class="lock-ic">${ICON.lock}</span><div><h2 style="margin:0;font-size:19px">Criar PIN de 6 números</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Escolha 6 números que só você saiba. Evite datas e sequências fáceis.</p></div></div>
      ${campoSenhaHTML({id: 'pinNovo', name: 'pin', rotulo: 'Novo PIN', pin: true})}
      ${campoSenhaHTML({id: 'pinNovo2', name: 'pin2', rotulo: 'Repita o PIN', pin: true})}
      ${SEGURANCA.bio === true ? `<div class="onb-bio-box"><label class="check" style="padding-top:0"><input type="checkbox" name="ativarBio" checked> <span><b>Ativar biometria do aparelho</b> junto com o PIN.</span></label></div>` : ''}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><a class="btn ghost" href="#/pin/ativar">Voltar</a><button class="btn primary" type="submit">${ICON.lock} Ativar PIN</button></div>
    </form></div>`;
  }
  const ult = dataBackupTexto();
  setBar({sup: 'Privacidade e Segurança', title: 'Ativar PIN', back: '#/config'});
  return `<div class="wrap pin-screen"><form class="card seg-expl" data-form="seg-ciente" novalidate>
    <div class="pin-screen-head"><span class="lock-ic">${ICON.shield}</span><div><h2 style="margin:0;font-size:19px">Antes de ativar o PIN</h2><p class="muted" style="margin:2px 0 0;font-size:14px">Entenda as duas proteções do ZION Agenda.</p></div></div>
    <section><h3>${ICON.lock} PIN (6 números)</h3><ul>
      <li><b>Para que serve:</b> impede que outra pessoa abra o ZION Agenda neste celular.</li>
      <li><b>Se você esquecer:</b> ninguém recupera o PIN, nem a Systekna. O único caminho é apagar os dados deste celular e importar um backup. <b>Sem backup, os dados se perdem.</b></li>
      <li><b>O que ele NÃO faz:</b> não embaralha os dados guardados. É uma tranca na porta do app. Mantenha também a senha de tela do próprio celular.</li></ul></section>
    <section><h3>${ICON.archive} Senha do backup (opcional)</h3><ul>
      <li><b>Para que serve:</b> o arquivo de backup sai embaralhado e só abre com a senha escolhida na exportação.</li>
      <li><b>É outra senha:</b> não é o PIN.</li></ul></section>
    <p class="aviso" style="margin:0">Faça um backup antes de continuar. Último backup: <b>${ult ? esc(ult) : 'nenhum ainda'}</b>.</p>
    <fieldset class="ciente"><legend>Marque as três caixas para continuar</legend>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que o PIN só tranca o app neste celular e não embaralha os dados.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que, se eu esquecer o PIN, preciso apagar os dados do celular e importar um backup.</span></label>
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que a senha do backup é outra, e sem ela o arquivo de backup não abre.</span></label></fieldset>
    <p class="err" role="alert"></p>
    <div class="pin-screen-actions"><a class="btn ghost" href="#/config">Cancelar</a><button class="btn primary" type="submit">Continuar</button></div>
  </form></div>`;
};
