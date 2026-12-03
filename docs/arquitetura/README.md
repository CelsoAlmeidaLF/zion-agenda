---
tipo: documentacao-arquitetura
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente para a 0.8.0 (comportamento) e alvo da 0.9.0 (estrutura); seções marcadas "A ATUALIZAR" ficam com o João ao fim da SPEC-001
projeto: ZION Agenda
---

# Documentação de arquitetura — ZION Agenda

## Índice

| # | Seção | Arquivo | Dono da atualização |
|---|---|---|---|
| 1 | Apresentação | [01-apresentacao.md](01-apresentacao.md) | Paulo |
| 2 | Arquitetura | [02-arquitetura.md](02-arquitetura.md) | Paulo (decisões), João (estrutura final de arquivos) |
| 3 | Regras de negócio | [03-regras-de-negocio.md](03-regras-de-negocio.md) | Paulo (o texto canônico continua no [REGRAS.md](../../REGRAS.md)) |
| 4 | Regras técnicas | [04-regras-tecnicas.md](04-regras-tecnicas.md) | Paulo |
| 5 | Casos de uso | [05-casos-de-uso.md](05-casos-de-uso.md) | Paulo |
| 6 | Requisitos funcionais | [06-requisitos-funcionais.md](06-requisitos-funcionais.md) | Paulo |
| 7 | Requisitos não funcionais | [07-requisitos-nao-funcionais.md](07-requisitos-nao-funcionais.md) | Paulo, Pedro (segurança) |
| 8 | Critérios de aceite | [08-criterios-de-aceite.md](08-criterios-de-aceite.md) | Paulo |
| 9 | Critérios de teste | [09-criterios-de-teste.md](09-criterios-de-teste.md) | Thiago |
| 10 | Glossário | [10-glossario.md](10-glossario.md) | todos |
| 11 | Referências | [11-referencias.md](11-referencias.md) | todos |

Documentos relacionados: [ADR-002](../adr/ADR-002-arquitetura-hexagonal-es-modules.md) (decisão da arquitetura), [SPEC-001](../specs/SPEC-001-migracao-hexagonal.md) (plano de migração), [ADR-001](../adr/ADR-001-api-dotnet-e-banco.md) (API e banco, proposto), [REGRAS.md](../../REGRAS.md), [README.md](../../README.md), [MANUAL.md](../../MANUAL.md), [CHANGELOG.md](../../CHANGELOG.md), [design-tokens.md](../../design-tokens.md), [testes/README.md](../../testes/README.md).

## Por que um arquivo por seção (e não um `ARQUITETURA.md` único)

1. **Donos diferentes.** Critérios de teste são do Thiago, a estrutura final de arquivos é do João, segurança passa pelo Pedro. Um arquivo por seção dá diffs pequenos e revisões que não se atropelam.
2. **Ritmos diferentes.** Regras de negócio e requisitos mudam a cada feature; glossário e referências quase nunca. Num arquivo único, cada mudança pequena gera conflito no mesmo arquivo grande.
3. **Link direto.** Comentário de código, PR e mensagem do correio podem apontar para `03-regras-de-negocio.md#rn-10` sem rolar um documento de mil linhas.
4. **Custo aceito:** a leitura "de capa a capa" exige navegar entre arquivos. O índice acima e os links de "próxima seção" no fim de cada arquivo resolvem.

## Como manter

- Mudou uma regra no código: atualize o **REGRAS.md** (canônico) e a linha da RN em `03-regras-de-negocio.md` **no mesmo commit**.
- Novo caso de uso: entrada em `05-casos-de-uso.md`, requisito em `06`, critério em `08`, teste em `09`.
- Seções com **A ATUALIZAR (João, fim da SPEC-001)** descrevem a estrutura alvo do ADR-002; o João troca pelo que ficou no código ao terminar a etapa 12.
- Frontmatter obrigatório: `tipo`, `data`, `autor`, `status`.
- `docs/` está no git desde 03/12/2026 (decisão do Celso, ADR-002 §5).
