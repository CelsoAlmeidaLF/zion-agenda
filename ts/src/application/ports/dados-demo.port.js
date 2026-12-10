// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta dos dados de demonstração (só atrás de `?demo=1`, B-02). */
export class DadosDemoPort {
    /** substitui `estado.db` por uma base fictícia, SEM gravar (quem chama grava) */
    montar() { throw new ErroNaoImplementado('DadosDemoPort.montar'); }
}
