---
tipo: documentacao-arquitetura
secao: 1 - Apresentação
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente
---

# 1. Apresentação

## 1.1 O que é

O **ZION Agenda** é o app de agenda, comandas, caixa e comissões do estúdio de beleza da **Fabiane** (ZION), feito sob medida pela Systekna. É uma **PWA** (site instalável no celular), que funciona **sem internet** depois da primeira abertura e guarda os dados **só no aparelho**.

Não é a agenda genérica da Systekna (Studio Agenda, `05. STK-CRM-AGENDA/agenda`). As regras são outras e a numeração das RN é própria do ZION.

- Produção: `celsoalmeidalf.github.io/zion-agenda/` (0.4.0 em produção; 0.8.0 em homologação, em `/hom/`, segundo o ADR-001).
- Repositório: `CelsoAlmeidaLF/zion-agenda`, branch de trabalho `feat/v0.5.0`.
- Versão do código descrito aqui: **0.8.0** (comportamento) com a estrutura alvo da **0.9.0** (ADR-002).

## 1.2 Para quem

| Público | O que procurar aqui |
|---|---|
| Fabiane (dona do estúdio) e quem usa o app | Não é este documento: veja o [MANUAL.md](../../MANUAL.md) e o [README.md](../../README.md) |
| Celso (produto) | Seções 1, 3, 5, 6 e 8 |
| João (desenvolvimento) | Seções 2, 4 e a [SPEC-001](../specs/SPEC-001-migracao-hexagonal.md) |
| Thiago e Cristovon (qualidade) | Seções 8 e 9 |
| Pedro (segurança) | Seções 2.8, 3 (RN-41 a RN-46), 4.5 e 7 |

## 1.3 O que o app faz

- **Agenda do dia em grade**, uma coluna por profissional, com horário de funcionamento por dia da semana, almoço e grade de 15, 30 ou 60 min. Impede sobreposição, horário fora do expediente, folga e almoço fixos do profissional e bloqueios.
- **Comanda e fechamento:** junta os atendimentos do cliente no dia, aplica desconto e recebe em Pix, dinheiro, crédito, débito ou crédito do cliente, ou deixa pendente para receber depois.
- **Estorno** total ou parcial de fechamento pago, com decisão do gestor sobre a comissão devolvida.
- **Caixa do dia:** valor inicial, entradas, saídas e saldo por forma de pagamento.
- **Comissões:** percentual padrão do profissional e percentual por serviço, congelado no fechamento; pagamento de valor livre; periodicidade semanal, quinzenal ou mensal.
- **Cadastros:** clientes (com conta corrente e histórico), profissionais (com serviços que faz, folga e almoço) e serviços.
- **Backup** em arquivo (opcionalmente cifrado com senha), cópia automática antes de operações destrutivas, lembrete de backup, tela de recuperação de dados.
- **Importação em massa** de serviços, clientes e profissionais por Excel (`.xlsx`), CSV ou JSON do ZION Clientes.
- **Bloqueio do app com PIN** de 6 números e biometria como atalho.

## 1.4 O que ele não faz

Uso em mais de um aparelho ao mesmo tempo (não há servidor nem sincronização); permissões por profissional; cifra dos dados guardados no aparelho (só o backup pode ser cifrado); pagamento dividido em várias formas; gorjeta (RN-37); abertura e fechamento formal de caixa.

## 1.5 O momento atual

A 0.8.0 tem todo o código num arquivo só (`app.js`, 3.483 linhas, script clássico e global). O Celso pediu, em 03/12/2026, a reorganização em **arquitetura hexagonal**, com a lógica em `src/` e `src/program.js` como ponto de entrada, orientação a objeto, SOLID, eventos padronizados e testes unitários. A decisão está no [ADR-002](../adr/ADR-002-arquitetura-hexagonal-es-modules.md); o plano, na [SPEC-001](../specs/SPEC-001-migracao-hexagonal.md). **A 0.9.0 não muda nada do que a Fabiane vê nem dos dados dela.**

Em paralelo existe o [ADR-001](../adr/ADR-001-api-dotnet-e-banco.md) (proposto): API em .NET e banco PostgreSQL para vários profissionais e aparelhos. A arquitetura hexagonal da 0.9.0 é o que permite ligar essa sincronização depois trocando só um adaptador.

## 1.6 Como esta documentação foi feita

As regras de negócio, os casos de uso e os requisitos foram **lidos do código da 0.8.0** (`app.js`) e do [REGRAS.md](../../REGRAS.md), não inventados. Onde o código aplica uma regra que o REGRAS.md não numera, ela aparece em [03-regras-de-negocio.md](03-regras-de-negocio.md) como **proposta de numeração** (RN-48 em diante), para o Celso confirmar.

---
Próxima seção: [2. Arquitetura](02-arquitetura.md)
