---
tipo: documentacao-arquitetura
secao: 5 - Casos de uso
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente (comportamento da 0.8.0); coluna "Classe" é o alvo da etapa 10 da SPEC-001; implementados na 0.13.0: os casos de uso de segurança (UC de PIN, biometria, Esqueci o PIN, backup com senha); os demais continuam como funções do legado até a etapa 10
---

# 5. Casos de uso

## 5.1 Atores

| Ator | Quem é | Observação |
|---|---|---|
| **Gestor** | Quem usa o app no aparelho (Fabiane ou a recepção). Identificado só pelo nome em "Quem está usando" | O app não tem perfis nem permissões: quem abre o app (e passa do PIN, se ligado) pode tudo |
| **Navegador** | Relógio, armazenamento, service worker, outra aba aberta | Dispara recarga entre abas, tranca por inatividade, atualização do app |

## 5.2 Catálogo

| UC | Caso de uso | Ator | Regras | Classe (alvo; etapa 10) | Tela |
|---|---|---|---|---|---|
| UC-01 | Agendar atendimento (com cadastro rápido de cliente) | Gestor | RN-01, 02, 03, 11, 22, 34, 47, 48, 49, 51 | `AgendarAtendimentoUseCase` | Agenda, Comandas, Ficha do cliente |
| UC-02 | Editar ou remarcar agendamento | Gestor | RN-19 a 22 | `EditarAgendamentoUseCase` | Comanda |
| UC-03 | Mudar status do agendamento | Gestor | RN-04 | `MudarStatusUseCase` | Comanda |
| UC-04 | Excluir item da comanda | Gestor | RN-52 | `ExcluirItemComandaUseCase` | Comanda |
| UC-05 | Bloquear horário de profissional (criar, editar, remover) | Gestor | RN-03, 23, 24 | `SalvarBloqueioUseCase`, `RemoverBloqueioUseCase` | Agenda |
| UC-06 | Ver a agenda do dia em grade e filtrar profissionais | Gestor | RN-11, 34 | `ConsultasAgenda` | Agenda |
| UC-07 | Ver comandas do dia | Gestor | RN-05 | `ConsultasAgenda` | Comandas |
| UC-08 | Fechar comanda pagando agora | Gestor | RN-05 a 08, 33, 37, 53 | `FecharComandaUseCase` | Fechamento |
| UC-09 | Fechar comanda deixando pendente | Gestor | RN-07, 53 | `FecharComandaUseCase` (`pagarAgora: false`) | Fechamento |
| UC-10 | Receber fechamento pendente | Gestor | RN-07, 54 | `ReceberPendenteUseCase` | Ficha do cliente |
| UC-11 | Estornar fechamento (total ou parcial) | Gestor | RN-10 | `PlanejarEstornoUseCase`, `EstornarFechamentoUseCase` | Comanda, Ficha do cliente |
| UC-12 | Adicionar crédito ou sinal do cliente | Gestor | RN-09 | `AdicionarCreditoUseCase` | Ficha do cliente |
| UC-13 | Cadastrar e editar cliente; buscar cliente | Gestor | RN-48, 49 | `SalvarClienteUseCase`, `ConsultasCadastros` | Clientes |
| UC-14 | Cadastrar e editar profissional (serviços, folga, almoço) | Gestor | RN-34, 47, 50 | `SalvarProfissionalUseCase` | Equipe |
| UC-15 | Inativar e reativar profissional | Gestor | RN-30 | `InativarProfissionalUseCase`, `ReativarProfissionalUseCase` | Ficha do profissional |
| UC-16 | Cadastrar, editar, desativar, reativar e excluir serviço | Gestor | RN-31 | `SalvarServicoUseCase`, `AtivarServicoUseCase`, `ExcluirServicoUseCase` | Serviços |
| UC-17 | Definir comissão por serviço do profissional | Gestor | RN-32, 33 | `SalvarRegraComissaoUseCase`, `RemoverRegraComissaoUseCase` | Ficha do profissional |
| UC-18 | Pagar comissões | Gestor | RN-35, 36 | `PagarComissoesUseCase` | Ficha do profissional |
| UC-19 | Ver o caixa do dia; lançar entrada ou saída; definir valor inicial | Gestor | RN-55, 56 | `ConsultasFinanceiro`, `LancarMovimentoUseCase`, `DefinirCaixaInicialUseCase` | Caixa |
| UC-20 | Configurar identificação | Gestor | RN-57 | `SalvarIdentificacaoUseCase` | Configurações |
| UC-21 | Configurar horário de funcionamento e grade | Gestor | RN-11 | `SalvarHorarioUseCase` | Configurações |
| UC-22 | Configurar periodicidade das comissões | Gestor | RN-36 | `SalvarPeriodoUseCase` | Configurações |
| UC-23 | Exportar backup (com ou sem senha); baixar cópia automática; configurar lembrete | Gestor | RN-38, 46 | `ExportarBackupUseCase`, `ExportarCopiaAutomaticaUseCase`, `SalvarLembreteUseCase` | Configurações, aviso no topo |
| UC-24 | Restaurar backup | Gestor | RN-46, RT-26, RT-29 | `RestaurarBackupUseCase` | Configurações, Recuperação |
| UC-25 | Importar planilha (serviços, clientes, profissionais) e baixar modelos | Gestor | RN-58 a 60 | `PlanejarImportacaoPlanilhaUseCase`, `AplicarImportacaoPlanilhaUseCase` | Configurações |
| UC-26 | Apagar todos os dados do aparelho | Gestor | RN-39 | `ApagarTudoUseCase` | Configurações |
| UC-27 | Recuperar de base ilegível (exportar originais, importar, começar vazia) | Gestor | RT-27 | `ExportarBackupUseCase`, `RestaurarBackupUseCase`, `ComecarVazioUseCase` | Recuperação |
| UC-28 | Ativar, trocar e desligar o PIN | Gestor | RN-41, 45 | `AtivarPinUseCase`, `TrocarPinUseCase`, `DesligarPinUseCase` | Privacidade e Segurança |
| UC-29 | Desbloquear o app (PIN ou biometria) | Gestor | RN-41, 42, 43 | `ConferirPinUseCase`, `DesbloquearPorBiometriaUseCase` | Tela de bloqueio |
| UC-30 | Ativar e desligar biometria | Gestor | RN-43 | `AlternarBiometriaUseCase` | Privacidade e Segurança |
| UC-31 | Ligar e desligar backup com senha | Gestor | RN-45, 46 | `AlternarBackupSenhaUseCase` | Privacidade e Segurança |
| UC-32 | Esqueci o PIN | Gestor | RN-44 | `EsqueciPinUseCase` | Tela de bloqueio |
| UC-33 | Trancar por inatividade ou segundo plano | Navegador | RN-41 | `SessaoDeBloqueioUseCase` | — |
| UC-34 | Acompanhar alteração feita em outra aba | Navegador | RT-28 | `UnidadeDeTrabalho.recarregarDeOutraAba` | — |
| UC-35 | Instalar o app; proteger o armazenamento | Gestor | — | adaptadores de instalação e armazenamento persistente | Configurações |
| UC-36 | Carregar dados de demonstração (`?demo=1`) | Gestor | RT-29 | `CarregarDemoUseCase` | — |

## 5.3 Casos de uso detalhados

### UC-01 Agendar atendimento

- **Pré-condições:** existe ao menos um profissional ativo, que atende e tem serviço ativo marcado; app destrancado; base legível.
- **Fluxo principal:** (1) Gestor toca num horário da grade, no "+" ou em "Novo horário com <profissional>". (2) O app abre o diálogo com o profissional, o primeiro serviço dele, a data e o próximo horário da grade (hoje: o próximo a partir de agora; outros dias: o primeiro a partir das 09:00). (3) Gestor escolhe cliente, serviço, data, início e status inicial (Marcado ou Confirmado). (4) O app grava, fecha o diálogo, mostra "Agendado: HH:MM · Cliente" e vai para o dia do agendamento.
- **FA-01 Cliente novo:** em "+ Novo cliente", informa nome e celular; cliente e agendamento são gravados juntos (se o agendamento falhar, o cliente não é criado).
- **FA-02 Data ou horário passado:** pede confirmação ("Esta data já passou..." / "Esse horário de hoje já passou..."); cancelar não grava nada.
- **FA-03 Toque fora do expediente na grade:** mostra a mensagem de RN-01 e não abre o diálogo.
- **Exceções:** conflito, bloqueio, folga, almoço, fora da grade, profissional inativo ou que não executa o serviço, serviço desativado, celular inválido ou já cadastrado: mensagem no diálogo, campo marcado, nada gravado. Falha de gravação: "Não foi possível salvar no aparelho. A alteração NÃO foi feita." e aviso fixo.

### UC-08 Fechar comanda pagando agora

- **Pré-condições:** comanda com ao menos um item aberto e não cancelado.
- **Fluxo principal:** (1) Na comanda, "Fechamento · R$ X". (2) O app lista os itens abertos, subtotal e total. (3) Gestor informa desconto (opcional; total recalculado a cada tecla) e escolhe a forma. (4) "Confirmar pagamento". (5) O app gera o número, marca os itens como Pago, congela o % de comissão de cada item, lança as comissões (RN-08), lança a entrada no caixa ou o débito na conta do cliente, mostra "Fechamento nº X pago · R$ Y" e volta às comandas do dia.
- **FA-01 Crédito do cliente:** só habilitado com saldo positivo; exige saldo ≥ total.
- **Exceções:** desconto inválido, negativo ou maior que o subtotal; forma não escolhida; saldo insuficiente; total acima do limite.

### UC-11 Estornar fechamento

- **Pré-condições:** fechamento **pago** com saldo estornável > 0.
- **Fluxo principal:** (1) "Estornar" na comanda ou na ficha. (2) Passo 1: valor (vem com o saldo estornável; "máximo" preenche), forma (vem a original), motivo (3 a 200) e, para cada profissional, comissão a devolver (vem a sugestão proporcional; "Não devolver" zera). O saldo depois do estorno é recalculado a cada tecla. (3) Passo 2: conferência com o resumo e avisos de saldo negativo de profissional. (4) Confirmar: grava o estorno, a saída no caixa (ou o crédito na conta) e os lançamentos negativos de comissão; se zerou, o fechamento vira Estornado.
- **FA-01 Voltar:** do passo 2 ao passo 1 sem perder o que foi digitado.
- **Exceções:** pendente ou já estornado; valor zero, negativo ou acima do saldo; motivo curto; devolução acima do que falta; duplo envio (trava de reentrada).

### UC-24 Restaurar backup

- **Pré-condições:** app destrancado.
- **Fluxo principal:** (1) Configurações > Backup > Importar backup, escolhe o arquivo. (2) Se cifrado, pede a senha. (3) O app valida o arquivo inteiro. (4) Confirma com o resumo ("N clientes, N agendamentos, N fechamentos"). (5) Guarda a cópia automática da base atual. (6) Troca a base, grava e redesenha. (7) "Backup restaurado".
- **FA-01 Sem espaço para a cópia automática:** oferece baixar uma cópia da base atual antes; recusar cancela.
- **Exceções:** arquivo acima de 20 MB, inválido, de versão mais nova, senha errada ou arquivo adulterado (mesma mensagem), cancelamento: "Nada foi alterado". Tela que não renderiza com a base nova: volta a base anterior.

### UC-28 Ativar o PIN

- **Fluxo principal:** (1) Privacidade e Segurança > Ativar PIN. (2) Tela explicativa com data do último backup e três caixas "Entendi". (3) Novo PIN e repetição. (4) O app grava só sal, iterações e hash em `zion-agenda.seg` e passa a abrir trancado.
- **Exceções:** menos de três caixas marcadas; PIN que não tem 6 números; PIN fácil; repetição diferente; sem espaço para gravar ("O bloqueio NÃO foi ativado").

### UC-29 Desbloquear o app

- **Fluxo principal:** digitar os 6 números (envia sozinho ao completar) ou "Usar biometria". Acerto zera o contador e libera.
- **Exceções:** erro conta a falha antes de conferir; a partir da 5ª, espera crescente com contagem na tela; configuração ilegível: só "Esqueci o PIN".

---
Anterior: [4. Regras técnicas](04-regras-tecnicas.md) · Próxima: [6. Requisitos funcionais](06-requisitos-funcionais.md)
