# Documentação Técnica — ZION Agenda (`v0.17.0`)

**Projeto:** ZION Agenda (Agenda, Comandas, Caixa e Comissões — Estúdio ZION)  
**Repositório:** `CelsoAlmeidaLF/zion-agenda`  
**URL em Produção:** https://celsoalmeidalf.github.io/zion-agenda/  
**Arquitetura:** Hexagonal (Ports & Adapters) · PWA Local-First  
**Data:** 2026-12-10  

---

## 1. Índice

1. [Índice](#1-índice)
2. [Apresentação](#2-apresentação)
3. [Arquitetura](#3-arquitetura)
4. [Regras de Negócio](#4-regras-de-negócio)
5. [Regras Técnicas](#5-regras-técnicas)
6. [Requisitos Funcionais](#6-requisitos-funcionais)
7. [Requisitos Não Funcionais](#7-requisitos-não-funcionais)
8. [Critérios de Aceite](#8-critérios-de-aceite)
9. [Critérios de Teste](#9-critérios-de-teste)
10. [Glossário](#10-glossário)
11. [Referências](#11-referências)

---

## 2. Apresentação

O **ZION Agenda** é um aplicativo Web Progressivo (PWA) desenvolvido sob medida pela Systekna para a operação diária do estúdio **ZION** (Fabiane). Projetado para operar **100% offline** após a primeira abertura e sem dependência de servidores externos, o sistema reúne:

- **Agenda em Grade:** visualização diária com uma coluna por profissional, horários configuráveis por dia da semana (15, 30 ou 60 min), bloqueios, folgas e intervalos de almoço.
- **Comanda e Fechamento:** consolidação dos atendimentos do cliente no dia, aplicação de descontos, recebimento (Pix, dinheiro, crédito, débito ou crédito do cliente) e opção de fechamento pendente.
- **Caixa do Dia:** controle de valor inicial, entradas, saídas e saldo detalhado por forma de pagamento.
- **Comissões:** cálculo em centavos por profissional e por serviço (sem gorjeta), pagamento livre, periodicidade configurável (semanal, quinzenal ou mensal) e estorno com definição de devolução pelo gestor.
- **Cadastros Integrados:** clientes (histórico e saldo), profissionais e serviços com vínculo bidirecional ("serviços que faz" ↔ "quem executa").
- **Privacidade e Backup:** bloqueio de tela por PIN de 6 dígitos (com atalho biométrico) e exportação/importação de backup JSON com opção de criptografia **AES-256**.

---

## 3. Arquitetura

O sistema segue **Arquitetura Hexagonal (Ports & Adapters)** em JavaScript modular sem bundler obrigatório, isolando regras financeiras e de agenda na camada `domain`.

```mermaid
flowchart TD
    UI["UI Layer (src/ui, index.html, design-tokens.md)"]
    APP["Application Layer (src/application)"]
    DOM["Domain Layer (src/domain — Agenda, Comanda, Caixa, Comissões)"]
    INFRA["Infrastructure Layer (src/infrastructure — Storage, Crypto AES-256, sw.js)"]
    EXT["External (LocalStorage / Web Crypto API / Cache API)"]

    UI --> APP
    UI --> DOM
    APP --> DOM
    APP --> INFRA
    INFRA --> EXT
```

### Mapa de Diretórios

| Camada / Diretório | Responsabilidade |
| :--- | :--- |
| `src/domain/` | Entidades puras, validação de conflitos de agenda, cálculo de comissões em centavos e regras de caixa/comanda. |
| `src/application/` | Casos de uso e orquestração entre domínio, persistência e UI. |
| `src/infrastructure/` | Adaptadores de persistência (`localStorage`), criptografia de backup (`AES-256`), importação/exportação e Service Worker (`sw.js`). |
| `src/ui/` | Renderização de telas, grade de agenda, modais, configurações e design tokens. |
| `tools/` | Utilitários de engenharia e validação de versão (`verifica-versao.mjs`). |
| `testes/` | Suíte de testes automatizados (`testes/unit/` e relatórios em `testes/saida/`). |
| `docs/` | ADRs (`docs/adr/`), especificações (`docs/specs/`), arquitetura (`docs/arquitetura/`), `STATUS.md` e esta documentação. |

---

## 4. Regras de Negócio

*(Catálogo completo mantido em `REGRAS.md`; principais regras consolidadas abaixo)*

| ID | Regra | Detalhamento |
| :--- | :--- | :--- |
| **RN-01** | Sem Sobreposição na Agenda | O sistema bloqueia agendamentos que se sobreponham a outro atendimento, fora do expediente, na folga, no almoço fixo do profissional ou em bloqueios. |
| **RN-02** | Agendamento Retroativo | Datas passadas são permitidas mediante confirmação explícita do usuário. |
| **RN-03** | Cálculo de Comissões em Centavos | Comissões são calculadas em inteiros (centavos) para evitar erro de ponto flutuante; percentual por profissional com override por serviço; sem gorjeta. |
| **RN-04** | Estorno de Comissão | Em caso de estorno de pagamento/comanda, o gestor decide o valor de comissão devolvido por cada profissional. |
| **RN-05** | Vínculo Bidirecional Profissional–Serviço | O vínculo "serviços que faz" no profissional e "quem executa" no serviço reflete nos dois sentidos. |
| **RN-06** | Almoço na Grade (RN-47) | O horário de almoço do profissional é selecionado exclusivamente entre os slots válidos da grade configurada. |
| **RN-07** | Escopo do PIN (RN-41) | O PIN de 6 dígitos atua como tranca de tela (com biometria opcional), não cifrando o `localStorage`; a criptografia AES-256 aplica-se ao arquivo de backup. |
| **RN-08** | Proteção na Restauração de Backup | Antes de importar um backup `.json`, o app valida integralmente o arquivo e guarda cópia automática dos dados atuais no aparelho. |

---

## 5. Regras Técnicas

- **RT-01 — Arquitetura Hexagonal Estrita:** `src/domain` não importa módulos de `src/ui` nem acessa diretamente APIs de DOM/navegador.
- **RT-02 — Aritmética Financeira Segura:** Valores monetários e comissões manipulados em centavos (inteiros).
- **RT-03 — Sincronização de Versão SemVer:** Todos os pontos oficiais de versão (`app.js`, `sw.js`, `README.md`, `CHANGELOG.md`, `hom/sw.js`) devem estar sincronizados e validados por `node tools/verifica-versao.mjs`.
- **RT-04 — Backup Cifrado (AES-256):** Criptografia autenticada via Web Crypto API quando "backup com senha" está habilitado.
- **RT-05 — Resiliência de Quota (`localStorage`):** Limite aproximado de ~5 MB por origem; em caso de falha de gravação, a última alteração é desfeita e o usuário é alertado.
- **RT-06 — Iconografia & Design System:** Tokens documentados em `design-tokens.md`, zero emojis como ícones de interface.

---

## 6. Requisitos Funcionais

| ID | Requisito | Módulo |
| :--- | :--- | :--- |
| **RF-01** | Grade diária de agendamentos por profissional com criação, edição, remarcação, bloqueios e validação de conflitos. | Agenda |
| **RF-02** | Comanda do cliente com agrupamento de atendimentos do dia, desconto, formas de pagamento e fechamento pendente. | Comanda |
| **RF-03** | Abertura, movimentação (entradas/saídas) e fechamento do caixa diário com saldo por forma de pagamento. | Caixa |
| **RF-04** | Cálculo, extrato, pagamento livre e estorno de comissões por profissional e periodicidade. | Comissões |
| **RF-05** | CRUD de clientes (histórico e saldo), profissionais e serviços com vínculo bidirecional. | Cadastros |
| **RF-06** | Configurações de expediente, grade (15/30/60 min), PIN de 6 dígitos, biometria, timeout de bloqueio e backup com senha AES-256. | Configurações |
| **RF-07** | Exportação e importação de backup `.json` com alerta automático após 7 dias sem backup. | Backup |

---

## 7. Requisitos Não Funcionais

| ID | Categoria | Requisito |
| :--- | :--- | :--- |
| **RNF-01** | Offline-First | Operação integral sem conexão à internet após o primeiro carregamento via Service Worker. |
| **RNF-02** | Privacidade | Zero telemetria, zero envio de dados para nuvem; dados residem exclusivamente no navegador local. |
| **RNF-03** | Instalabilidade (PWA) | Instalável em Android (Chrome), iOS (Safari) e Desktop (Chrome/Edge) com atualização automática sem perda de dados. |
| **RNF-04** | Integridade | Validação completa de arquivos de backup antes de sobrescrever o estado local. |
| **RNF-05** | Segurança | Bloqueio por PIN de 6 dígitos + biometria opcional e criptografia AES-256 opcional no backup. |
| **RNF-06** | Manutenibilidade | Documentação viva (`REGRAS.md`, `MANUAL.md`, `CHANGELOG.md`, `docs/adr/`, `docs/specs/`) e validação automatizada de versão. |

---

## 8. Critérios de Aceite

- **CA-01:** Não é possível agendar dois atendimentos sobrepostos para o mesmo profissional ou fora do expediente/almoço.
- **CA-02:** Fechamento de comanda atualiza automaticamente caixa, saldo do cliente e comissões sem divergência de centavos.
- **CA-03:** Exportação de backup com senha gera arquivo cifrado AES-256 que só abre com a senha correta; arquivo corrompido é rejeitado sem alterar dados locais.
- **CA-04:** `node tools/verifica-versao.mjs` retorna sucesso confirmando alinhamento SemVer em todos os artefatos.
- **CA-05:** App funciona normalmente em modo avião após primeira abertura.

---

## 9. Critérios de Teste

| Camada | Ferramenta / Pasta | Escopo |
| :--- | :--- | :--- |
| **Unitários** | `testes/unit/` | Regras de agenda, comissões em centavos, comanda, caixa e validações de backup. |
| **Versionamento** | `node tools/verifica-versao.mjs` | Validação de sincronia SemVer entre `app.js`, `sw.js`, `README.md`, `CHANGELOG.md` e `hom/sw.js`. |
| **Manual / Campo** | `MANUAL.md` | Fluxos de backup, troca de aparelho, recuperação, PIN e biometria em Android/iOS. |

---

## 10. Glossário

- **AES-256:** Algoritmo de criptografia simétrica de 256 bits utilizado na proteção opcional do arquivo de backup.
- **Comanda:** Agrupamento de atendimentos realizados por um cliente em um dia para fechamento financeiro.
- **Local-First:** Modelo arquitetural onde os dados permanecem no dispositivo do usuário, sem dependência de servidor remoto.
- **PWA:** Progressive Web App — aplicação web instalável com suporte offline via Service Worker.
- **SemVer:** Versionamento Semântico (`MAJOR.MINOR.PATCH`).

---

## 11. Referências

- **Repositório GitHub:** https://github.com/CelsoAlmeidaLF/zion-agenda
- **Aplicação em Produção:** https://celsoalmeidalf.github.io/zion-agenda/
- **Documentação Interna:** `README.md`, `REGRAS.md`, `MANUAL.md`, `CHANGELOG.md`, `design-tokens.md`, `docs/STATUS.md`, `docs/adr/`, `docs/specs/`
- **App Complementar:** `ZION Clientes (Android)` (`04. STK-CRM-ZION-AGENDA/android/stk-app-zion-clientes-android`)
