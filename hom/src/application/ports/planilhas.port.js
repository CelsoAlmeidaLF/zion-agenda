// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta de leitura e geração de planilhas (CSV, XLSX, vCard, JSON de clientes). */
export class PlanilhasPort {
    /** @param {{name?: string, size: number, arrayBuffer: () => Promise<ArrayBuffer>}} arquivo @param {'clientes'|'servicos'|'profissionais'} tipo @returns {Promise<string[][]>} linhas, a primeira com o cabeçalho */
    async lerArquivo(arquivo, tipo) { throw new ErroNaoImplementado('PlanilhasPort.lerArquivo'); }
    /** @returns {Uint8Array} .xlsx com as três abas de modelo */
    gerarModeloXlsx() { throw new ErroNaoImplementado('PlanilhasPort.gerarModeloXlsx'); }
    /** @returns {{texto: string, arquivo: string, rotulo: string}|null} null se o tipo não existe */
    gerarModeloCsv(tipo) { throw new ErroNaoImplementado('PlanilhasPort.gerarModeloCsv'); }
}
