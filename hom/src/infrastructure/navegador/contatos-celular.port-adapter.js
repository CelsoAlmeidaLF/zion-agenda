// @ts-nocheck
import { ContatosPort } from '../../application/ports/contatos.port.js';
import { suportaSeletorContatos, selecionarContatosDoCelular, classificarErroSeletorContatos } from './contatos-celular.adapter.js';
/** Contact Picker API como porta (as funções de contatos-celular.adapter.js, sem alteração). */
export class ContatosNavegador extends ContatosPort {
    suporta() { return suportaSeletorContatos(); }
    /** invocado de forma síncrona no gesto do usuário: o chamador não pode mexer no DOM antes (0.10.1) */
    selecionar() { return selecionarContatosDoCelular(); }
    classificarErro(erro) { return classificarErroSeletorContatos(erro); }
}
