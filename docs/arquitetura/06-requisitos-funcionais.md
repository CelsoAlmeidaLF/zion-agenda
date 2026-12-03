---
tipo: documentacao-arquitetura
secao: 6 - Requisitos funcionais
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente (todos implementados na 0.8.0; a 0.9.0 não acrescenta nem remove requisito funcional)
---

# 6. Requisitos funcionais

> Numeração própria do ZION (RF-Z). Não confundir com os RF da agenda genérica (ex.: RF-75 de `05. STK-CRM-AGENDA`). Todos estão **implementados** na 0.8.0.

## Agenda

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z01 | Mostrar a agenda de um dia em grade, uma coluna por profissional ativo que atende, com horas, linha do "agora", trechos fechados (antes de abrir, almoço, depois de fechar), folga e almoço fixos e bloqueios | UC-06 | RN-11, 34 |
| RF-Z02 | Navegar entre dias (anterior, próximo, hoje, seletor de data) e filtrar os profissionais visíveis | UC-06 | — |
| RF-Z03 | Criar agendamento pelo toque na grade, pelo botão "+" ou pelo botão por profissional (acessível por teclado) | UC-01 | RN-01, 02, 03, 51 |
| RF-Z04 | Cadastrar cliente novo (nome e celular) dentro do agendamento, numa transação só | UC-01 | RN-48, 49 |
| RF-Z05 | Editar e remarcar agendamento aberto (data, hora, profissional, serviço, preço) | UC-02 | RN-19 a 22 |
| RF-Z06 | Trocar status manual do agendamento | UC-03 | RN-04 |
| RF-Z07 | Excluir item ainda não fechado da comanda | UC-04 | RN-52 |
| RF-Z08 | Criar, editar e remover bloqueio de horário, com aviso de atendimentos já marcados | UC-05 | RN-23, 24 |

## Comanda, pagamento e comissão

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z09 | Listar as comandas do dia com horário, itens, profissional e situação (aberta com total, pendente, cancelada, paga) | UC-07 | RN-05 |
| RF-Z10 | Mostrar a comanda com itens, saldo do cliente, observação, fechamentos e estornos; em tela larga, num painel lateral | UC-07 | RN-05, 10 |
| RF-Z11 | Fechar a comanda com desconto e forma de pagamento (Pix, dinheiro, crédito, débito, crédito do cliente) | UC-08 | RN-05 a 08, 33, 53 |
| RF-Z12 | Fechar a comanda como pendente e receber depois | UC-09, UC-10 | RN-07, 53, 54 |
| RF-Z13 | Estornar fechamento pago, total ou parcial, com decisão da comissão devolvida por profissional | UC-11 | RN-10 |
| RF-Z14 | Calcular e lançar a comissão de cada item no fechamento, com % por serviço ou padrão | UC-08 | RN-08, 32, 33 |
| RF-Z15 | Mostrar o extrato e o saldo de comissões do profissional, a comissão do período e o próximo vencimento | UC-18 | RN-36 |
| RF-Z16 | Pagar comissões com valor livre (inclusive adiantamento) | UC-18 | RN-35 |
| RF-Z17 | Manter regras de % por serviço do profissional | UC-17 | RN-32 |

## Caixa

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z18 | Mostrar o caixa do dia: saldo final, valor inicial, entradas, saídas, saldo por forma, lista filtrável (todos, entradas, saídas); sem navegar para o futuro | UC-19 | RN-56 |
| RF-Z19 | Lançar entrada ou saída manual | UC-19 | RN-55 |
| RF-Z20 | Definir o valor inicial do caixa do dia | UC-19 | RN-56 |

## Cadastros

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z21 | Listar e buscar clientes por nome ou telefone, com saldo | UC-13 | — |
| RF-Z22 | Ficha do cliente: dados, WhatsApp e ligar, última e próxima visita, agendamentos, conta corrente, fechamentos (receber, estornar) | UC-13 | — |
| RF-Z23 | Cadastrar e editar cliente | UC-13 | RN-48, 49 |
| RF-Z24 | Adicionar crédito ou sinal na conta do cliente | UC-12 | RN-09 |
| RF-Z25 | Listar a equipe (ativos e inativos) com serviços, % e saldo | UC-14 | RN-47 |
| RF-Z26 | Cadastrar e editar profissional: nome, cor, comissão, aparece na agenda, serviços que faz, folga, almoço | UC-14 | RN-34, 47, 50 |
| RF-Z27 | Inativar (com lista de futuros abertos) e reativar profissional | UC-15 | RN-30 |
| RF-Z28 | Listar serviços por categoria, com desativados à parte | UC-16 | RN-31 |
| RF-Z29 | Cadastrar, editar, desativar, reativar e excluir serviço, com "Quem executa" | UC-16 | RN-31 |

## Configurações, backup e importação

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z30 | Configurações em seções fixas: Identificação, Horário de funcionamento, Pagamento de comissões, Backup, Importar planilhas, Instalar o app, Privacidade e Segurança, Sobre | UC-20 a 23 | RN-40 |
| RF-Z31 | Editar identificação (estabelecimento e quem usa) | UC-20 | RN-57 |
| RF-Z32 | Editar o horário de funcionamento por dia e a grade, avisando quantos atendimentos futuros ficam fora | UC-21 | RN-11 |
| RF-Z33 | Escolher a periodicidade das comissões | UC-22 | RN-36 |
| RF-Z34 | Exportar backup (em claro ou com senha) e mostrar a data do último | UC-23 | RN-46 |
| RF-Z35 | Lembrete de backup configurável, no topo da tela | UC-23 | RN-38 |
| RF-Z36 | Importar backup (v1 a v5, em claro ou cifrado) com validação inteira e cópia automática | UC-24 | RN-46 |
| RF-Z37 | Baixar a cópia automática | UC-23 | — |
| RF-Z38 | Importar serviços, clientes e profissionais por `.xlsx`, `.csv` ou `.json` (clientes), com prévia (novos, já existentes, erros) | UC-25 | RN-58 a 60 |
| RF-Z39 | Baixar modelos de planilha (`.xlsx` com várias abas e três `.csv`) | UC-25 | — |
| RF-Z40 | Apagar todos os dados do aparelho com backup e confirmação por APAGAR | UC-26 | RN-39 |
| RF-Z41 | Tela de recuperação quando a base não pode ser lida | UC-27 | — |
| RF-Z42 | Instalar o app (botão quando o navegador permite, "Já instalado", ou instruções por plataforma) | UC-35 | — |
| RF-Z43 | Mostrar e pedir a proteção do armazenamento contra limpeza automática | UC-35 | — |
| RF-Z44 | Mostrar a versão, as novidades da versão e a licença da fonte | — | — |

## Segurança

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z45 | Bloqueio do app com PIN de 6 números, com tela explicativa antes de ativar | UC-28 | RN-41, 45 |
| RF-Z46 | Trancar por tempo sem uso (1, 5, 15, 30 min ou nunca), ao abrir, sob comando ("Bloquear agora") e esconder o conteúdo em segundo plano | UC-33 | RN-41 |
| RF-Z47 | Espera crescente depois de 5 erros de PIN | UC-29 | RN-42 |
| RF-Z48 | Biometria como atalho do desbloqueio | UC-29, UC-30 | RN-43 |
| RF-Z49 | Esqueci o PIN: apagar tudo do aparelho e importar backup | UC-32 | RN-44 |
| RF-Z50 | Backup com senha (ligar, desligar, exportar e importar cifrado) | UC-31 | RN-46 |

## Outros

| RF | Requisito | UC | RN |
|---|---|---|---|
| RF-Z51 | Recarregar e avisar quando outra aba altera os dados; nunca sobrescrever | UC-34 | RT-28 |
| RF-Z52 | Funcionar sem internet depois da primeira abertura e se atualizar sozinho na abertura seguinte com internet | — | RNF-01 |
| RF-Z53 | Modo demonstração só com `?demo=1`, com confirmação e cópia automática | UC-36 | — |

---
Anterior: [5. Casos de uso](05-casos-de-uso.md) · Próxima: [7. Requisitos não funcionais](07-requisitos-nao-funcionais.md)
