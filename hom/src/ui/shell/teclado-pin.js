// @ts-nocheck
// Módulo de interface: shell/teclado-pin. Teclado numérico desenhado na tela para o PIN (o teclado do celular nunca abre).
/*
 * API (registrada no contexto; use por import de '../contexto.js'):
 *   pinCamposHTML({campos, bio = false}) -> string HTML
 *     campos: [{id, name, rotulo}], de 1 a 3 campos de PIN que dividem UM teclado (o campo ativo recebe os dígitos;
 *             ao completar 6 dígitos o próximo campo incompleto vira o ativo). Os campos são <input type=password readonly
 *             inputmode=none data-pin=1 maxlength=6> com o mesmo id/name de sempre: FormData, validação e data-form não mudam.
 *     bio:    true põe a tecla de biometria (data-act="seg-bio-lock") no canto do teclado; false deixa o canto vazio.
 *   pinAtualizar(input)  -> redesenha os 6 indicadores e a região aria-live; chame depois de mudar input.value por código.
 *   pinTravar(raiz, on)  -> desabilita/habilita os campos e as teclas 0-9/apagar dentro de `raiz` (ex.: espera após 5 erros).
 * Mostrar os dígitos: o botão de olho (data-act="ver-senha") troca type password <-> text; com text os dígitos aparecem no campo.
 * Teclado físico: dígitos e Backspace funcionam com o foco no campo ou no teclado (ou sem foco, se há um teclado na tela);
 * Enter envia o formulário (envio implícito do navegador). Todo valor novo dispara o evento "input" (o que o app já escuta).
 * A lógica pura (limite de 6, apagar, progresso) está em teclado-pin-logica.js.
 */
import { ICON, esc, registrar } from '../contexto.js';
import { PIN_TAMANHO, aplicarTecla, proximoAtivo, soDigitos, teclaDoTeclado, textoProgresso } from './teclado-pin-logica.js';
const DIGITOS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const campoHTML = ({ id, name, rotulo }, i) => `<div class="field pin-field${i === 0 ? ' ativo' : ''}"><label for="${id}">${esc(rotulo)}</label><div class="pw pin-box">
    <input id="${id}" name="${name}" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" readonly inputmode="none" pattern="[0-9]*" maxlength="${PIN_TAMANHO}" data-pin="1">
    <span class="pin-dots" aria-hidden="true">${'<i></i>'.repeat(PIN_TAMANHO)}</span>
    <button type="button" class="ibtn pw-eye" data-act="ver-senha" aria-label="Mostrar ${esc(rotulo)}" aria-pressed="false">${ICON.eye}</button></div></div>`;
const tecla = (k, rot) => `<button type="button" class="pinkey" data-pin-key="${k}" aria-label="${rot}">${k}</button>`;
function pinCamposHTML({ campos, bio = false }) {
    const cantoBio = bio
        ? `<button type="button" class="pinkey pinkey-ic" data-act="seg-bio-lock" aria-label="Usar biometria">${ICON.fingerprint}</button>`
        : '<span class="pinkey-vazio" aria-hidden="true"></span>';
    return `<div class="pin-group">${campos.map(campoHTML).join('')}
    <p class="sr-only" role="status" aria-live="polite" data-pin-status></p>
    <div class="pinpad" role="group" aria-label="Teclado numérico do PIN">${DIGITOS.map(k => tecla(k, `Dígito ${k}`)).join('')}${cantoBio}${tecla('0', 'Dígito 0')}<button type="button" class="pinkey pinkey-ic" data-pin-key="apagar" aria-label="Apagar o último dígito">${ICON.backspace}</button></div></div>`;
}
const inputsDe = g => [...g.querySelectorAll('input[data-pin]')];
const campoAtivo = g => inputsDe(g).find(i => i.closest('.pin-field').classList.contains('ativo')) || inputsDe(g)[0];
function ativar(g, input) {
    inputsDe(g).forEach(i => i.closest('.pin-field').classList.toggle('ativo', i === input));
}
function pinAtualizar(input) {
    const n = soDigitos(input.value).length;
    input.parentElement.querySelectorAll('.pin-dots i').forEach((p, i) => p.classList.toggle('on', i < n));
    const st = input.closest('.pin-group')?.querySelector('[data-pin-status]');
    if (st)
        st.textContent = textoProgresso(n);
}
function pinTravar(raiz, on) {
    raiz.querySelectorAll('input[data-pin], .pinkey[data-pin-key]').forEach(e => { e.disabled = !!on; });
}
function definirValor(input, valor) {
    if (input.value === valor)
        return;
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true })); // o app já escuta: saneia, atualiza e (na tranca) envia ao completar
}
function digitar(g, k) {
    const ins = inputsDe(g);
    let alvo = campoAtivo(g);
    if (!alvo || alvo.disabled)
        return;
    if (k === 'apagar' && !alvo.value) { // campo vazio: apaga do campo anterior e o torna ativo
        const i = ins.indexOf(alvo);
        if (i > 0) {
            alvo = ins[i - 1];
            ativar(g, alvo);
        }
    }
    definirValor(alvo, aplicarTecla(alvo.value, k));
    const prox = ins[proximoAtivo(ins.map(i => i.value), ins.indexOf(alvo))];
    if (prox !== alvo)
        ativar(g, prox);
}
document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-pin-key]');
    if (!b || b.disabled)
        return;
    const g = b.closest('.pin-group');
    if (g)
        digitar(g, b.dataset.pinKey);
});
document.addEventListener('focusin', e => {
    const i = e.target;
    if (i.matches?.('input[data-pin]')) {
        const g = i.closest('.pin-group');
        if (g)
            ativar(g, i);
    }
});
document.addEventListener('input', e => { if (e.target.matches?.('input[data-pin]'))
    pinAtualizar(e.target); });
document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey)
        return;
    const k = teclaDoTeclado(e.key);
    if (!k)
        return;
    const alvo = e.target, ativo = document.activeElement;
    let g = alvo.closest?.('.pin-group');
    if (!g && (!ativo || ativo === document.body)) {
        const gs = document.querySelectorAll('.pin-group');
        g = gs[gs.length - 1];
    } // sem foco: o teclado da tela que estiver aberto
    if (!g)
        return;
    e.preventDefault();
    digitar(g, k);
});
registrar({ pinCamposHTML, pinAtualizar, pinTravar });
