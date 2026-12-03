// Ponte de compatibilidade com os testes e2e (ADR-002, D9). TEMPORÁRIA: dívida com prazo (0.10.0).
// Até a versão 0.8.0 o app era um script clássico e ~145 nomes eram globais; os testes (Runtime.evaluate) chamam esses nomes direto
// (`fechar(...)`, `tx(...)`, `db = emptyDb()`, `bloqueado = true`...). Aqui cada nome volta a existir em globalThis com a mesma semântica:
// funções chamam o objeto novo; variáveis têm get/set para que a atribuição troque o valor de verdade; funções que os testes
// substituem (baixar, toast, save, render) aceitam atribuição e quem as chama passa a usar a substituta.
// Só o src/program.js importa este arquivo; nenhum outro módulo pode depender dele.
import { PONTE } from '../legado/app-legado.js';

export function instalarGlobaisLegado() {
  for (const [nome, [get, set]] of Object.entries(PONTE)) {
    Object.defineProperty(globalThis, nome, { get, set, configurable: true, enumerable: false });
  }
}
