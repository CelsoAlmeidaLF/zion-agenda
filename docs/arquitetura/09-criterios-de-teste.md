---
tipo: documentacao-arquitetura
secao: 9 - Critérios de teste
data: 2026-12-03
autor: Paulo (Tech Lead), para validação do Thiago
status: vigente; 9.3 reflete os arquivos de teste da 0.13.0 (etapa 9)
---

# 9. Critérios de teste

## 9.1 Estratégia

```
            e2e (Chrome headless, CDP)       18 arquivos, ~1,5 min    tela, SW, offline, atualização real, a11y
         ------------------------------
        unitários (node --test)              domínio e casos de uso, segundos
     -------------------------------------
    verificadores (verifica-versao, verifica-camadas)   estrutura, versão, SHELL
```

- **Unitário** prova a regra (rápido, exato, sem navegador).
- **E2E** prova que a tela chama a regra certa, que o SW e o offline funcionam e que a atualização real não perde dados.
- **Verificador** prova a estrutura (camadas, versão, SHELL) antes de qualquer teste.

## 9.2 Critérios de entrada e saída

| | Critério |
|---|---|
| **Entrada** (pode testar) | Código no branch, `verifica-versao` e `verifica-camadas` OK, versão e CHANGELOG atualizados |
| **Saída por etapa da SPEC-001** | DoD da SPEC-001 §7 (unitários verdes, e2e inteiro sem FAIL, offline manual, ida e volta de backup v5) |
| **Saída da versão** | [8.1](08-criterios-de-aceite.md) inteiro; relatório do Thiago com veredito; go do Cristovon para produção |
| **Suspensão** | Qualquer FAIL novo em `t1`, `t5`, `t6`, `t7`, `t8`, `t11`, `t14`, `t17` (dados, dinheiro, segurança, atualização) para a etapa até a correção |

## 9.3 Unitários (`testes/unit/`, novos na 0.13.0)

| Alvo | O que provar (mínimo) | Fonte dos casos |
|---|---|---|
| `Dinheiro` | `interpretar` aceita "1.234,56", "1234,56", "73,5", "1.234", "73.5", "73.50", "R$ 10", "-5"; recusa "1,2,3", "abc", "1.23.4"; vazio = 0; acima de R$ 1.000.000.000,00 = NaN; `paraCentavos` sem erro de float (0,1 + 0,2) | `app.js` 58-73, `t9` |
| `DataISO`, `Hora` | datas inválidas (31/02, 2026-13-01); `somarDias` atravessando horário de verão e fim de ano; bissexto | `t2` |
| `Telefone` | máscara com 10 e 11 dígitos; `+55`; tamanhos inválidos | `t18` |
| `ValidadorDeEstado` | v1 a v5 válidos migram para v5; cada campo inválido do ESQUEMA recusa; chaves proibidas; ids repetidos; refs órfãs; estornos incoerentes; `seq` ajustado; ida e volta do v5 dá o mesmo texto | `t1`, `t7` (15 adulterações), `t17` (SEC-07) |
| `HorarioFuncionamento` | faixas com e sem almoço; dia fechado; janela estendida para itens fora do horário; validação de edição com todas as mensagens | RN-11, `t10` |
| `PoliticaDeConflito` | ordem das checagens (expediente, sobreposição, bloqueio, folga, almoço); encostar não sobrepõe; cancelado não conta; o próprio item não conflita consigo | RN-01 a 03, 34 |
| `AgendaService` | criar (todas as recusas de RN-51), editar (RN-19 a 22), status (RN-04 inclusive cancelado → ativo), bloqueio (RN-23, 24), excluir item (RN-52) | REGRAS, `t10`, `t12`, `t17` (NEG-*) |
| `FechamentoService`, `CalculoDeComissao` | exemplos de RN-06, 07, 08; pendente e quitação; crédito do cliente; total zero pendente; % congelado; histórico com gorjeta | REGRAS, `t6` |
| `EstornoService` | exemplo de RN-10; parcial, vários parciais, total; recusas; sugestão proporcional contra uma referência independente; **400 cenários aleatórios com semente fixa** | `t6`, `t7` |
| `ComissoesService` | pctEfetivo (regra e padrão); pagar (RN-35 com adiantamento); períodos semanal, quinzenal, mensal nas viradas de mês e ano | RN-32, 35, 36 |
| `ClientesService`, `EquipeService`, `ServicosService`, `CaixaService`, `ConfiguracaoService` | RN-09, 30, 31, 47, 48 a 50, 55 a 57 | `t10`, `t16`, `t17` |
| `lembreteDeBackupVencido` | 7, 15, 30, desligado; sem backup conta do `since`; base sem dados não lembra | RN-38, `t13` |
| `PoliticaDePin`, `validarSenhaBackup` | PIN fraco (todas as formas do `PIN_FRACO`); esperas 30 s, 1, 5, 15, 30 min; teto com relógio adiantado; senha de backup (tamanho, só números, repetido) | RN-41, 42, 46, `t14` |
| `ImportacaoPlanilhaService` | RN-58 a 60, com cabeçalho inválido, dedupe e erros por linha | `t18` |
| `UnidadeDeTrabalho` (com `RepositorioEmMemoria`) | regra que lança desfaz; gravação que falha desfaz e marca `saveFailed`; conflito de aba recarrega e não desfaz por cima; `locked` bloqueia; eventos emitidos só depois de gravar | B-06, B-07, QA-B-05 |
| Casos de uso | caminho feliz + um erro de cada; evento emitido com o nome de `EVENTOS` | ADR-002 D6 |
| Infra pura (Node) | CSV RFC-4180 (aspas, quebra de linha, `;` e `,`); ZIP gerar e ler e anti zip-bomb; backup cifrado ida e volta com a WebCrypto do Node; envelope adulterado | `t18`, `t14` |

**Arquivos (etapa 9 da SPEC-001; `node --test testes/unit/`, 203 testes; domínio novo com 100% de linhas e funções):**

- `testes/unit/application/seguranca/seguranca.use-cases.test.js`
- `testes/unit/application/unidade-de-trabalho.test.js`
- `testes/unit/domain/agenda/agenda.test.js`
- `testes/unit/domain/backup/lembrete-de-backup.test.js`
- `testes/unit/domain/caixa/caixa.test.js`
- `testes/unit/domain/catalogos.test.js`
- `testes/unit/domain/clientes/cadastro-clientes-profissionais.test.js`
- `testes/unit/domain/clientes/cadastro.test.js`
- `testes/unit/domain/clientes/clientes-excluir.test.js`
- `testes/unit/domain/clientes/clientes.test.js`
- `testes/unit/domain/clientes/contatos-externos.test.js`
- `testes/unit/domain/comanda/estorno.test.js`
- `testes/unit/domain/comanda/fechamento.test.js`
- `testes/unit/domain/comissoes/calculo-de-comissao.test.js`
- `testes/unit/domain/comissoes/comissoes.test.js`
- `testes/unit/domain/compartilhado/data-iso.test.js`
- `testes/unit/domain/compartilhado/dinheiro.test.js`
- `testes/unit/domain/compartilhado/hora-telefone-percentual-texto.test.js`
- `testes/unit/domain/configuracao/configuracao.test.js`
- `testes/unit/domain/equipe/equipe.test.js`
- `testes/unit/domain/estado/primeiro-acesso.test.js`
- `testes/unit/domain/estado/validador-estado.test.js`
- `testes/unit/domain/importacao/importacao.test.js`
- `testes/unit/domain/seguranca/seguranca.test.js`
- `testes/unit/domain/servicos/servicos.test.js`
- `testes/unit/duplas/armazenamento-falso.js`
- `testes/unit/duplas/base-exemplo.js`
- `testes/unit/duplas/ids-sequenciais.js`
- `testes/unit/duplas/montar-cadastros.js`
- `testes/unit/duplas/montar-dominio.js`
- `testes/unit/duplas/montar-financeiro.js`
- `testes/unit/duplas/relogio-fixo.js`
- `testes/unit/duplas/repositorio-em-memoria.js`
- `testes/unit/infrastructure/local-storage-repositorio-estado.test.js`
- `testes/unit/infrastructure/navegador.adapters.test.js`
- `testes/unit/infrastructure/planilhas/planilhas.test.js`
- `testes/unit/infrastructure/seguranca/seguranca.adapters.test.js`

**Lembrete:** `LembreteDeBackup` virou `lembreteDeBackupVencido` (`domain/backup`, testado em fuso America/Sao_Paulo). `lerXlsx` usa `DOMParser` e fica coberto só pelo e2e `t18`.

**Regras dos unitários:** nome do teste começa pela RN ou pelo código do achado (`RN-08: ...`, `QA-B-05: ...`); relógio fixo (`RelogioFixo('2026-12-03T10:00:00')`) e ids sequenciais; nenhum teste depende de outro; nenhum acesso a rede ou a disco fora de `testes/unit/`.

## 9.4 E2E (`testes/*.py`, existentes)

A tabela de cobertura está em [testes/README.md](../../testes/README.md). Na 0.13.0 a lógica dos e2e só mudou onde o comportamento mudou de propósito (0.10.0 a 0.12.0: contatos, aniversário, modal `dlgConfirmar`, tela de PIN); o t19 é novo: só os caminhos de arquivo da SPEC-001 §8.2 (`lib.py`, `t5`, `t8`, `t12`, `t15`). Os resultados aceitos são `PASS` e os `XFAIL` já registrados; `XPASS` exige tirar a marca `conhecido=`.

## 9.5 Testes que não podem faltar em nenhuma versão

1. **Compatibilidade de dados:** backup v1 a v5 e cifrado v1 abrem; atualização real pelo SW a partir de versões antigas (`t5`, `t8`, `t11`, `t15`).
2. **Dinheiro:** referência independente e cenários aleatórios de comissão e estorno (`t6`, `t7`).
3. **Integridade:** base ilegível, falha de gravação, duas abas (`t1`, `t7`, `t9`).
4. **Segurança:** XSS por rota, backup e planilha; tranca, lockout, biometria, envelope (`t1`, `t14`, `t17`, `t18`).
5. **Offline e SW:** cache próprio, caches de outros apps preservados, SHELL completo (`t4`).
6. **Acessibilidade:** teclado, foco, contraste, 320/360/390/1440 px (`t3`, `t13`, `t16`).

## 9.6 Teste manual por versão

- Abrir na hom pelo celular Android, instalar, usar offline (modo avião), atualizar com internet.
- Medir a primeira abertura sem cache em "Fast 4G" no DevTools (RNF-19: até 3 s).
- Exportar e importar backup com e sem senha; restaurar um backup real anonimizado da Fabiane, se ela autorizar.

## 9.7 Cobertura e relatório

- Unitários: `node --test --experimental-test-coverage testes/unit/`; meta de 100% das funções públicas do domínio (linhas: meta de 90%).
- Relatório do Thiago por etapa: o que mudou, o que rodou, resultado, achados (bug vai ao João), veredito.

---
Anterior: [8. Critérios de aceite](08-criterios-de-aceite.md) · Próxima: [10. Glossário](10-glossario.md)
