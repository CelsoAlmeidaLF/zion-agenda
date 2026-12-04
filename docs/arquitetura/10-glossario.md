---
tipo: documentacao-arquitetura
secao: 10 - Glossário
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente
---

# 10. Glossário

## Negócio

| Termo | Significado |
|---|---|
| **Agendamento** (item) | Um serviço marcado para um cliente, com profissional, data, início, duração e preço congelados. Na comanda é chamado de "item" |
| **Bloqueio** | Período em que um profissional não atende num dia específico (curso, consulta, folga de algumas horas) |
| **Folga fixa / almoço fixo** | Indisponibilidade recorrente do profissional, toda semana (RN-34) |
| **Horário de funcionamento** | Para cada dia da semana: aberto ou fechado, entrada, almoço opcional e fechamento (RN-11) |
| **Grade** (intervalo da grade, passo) | 15, 30 ou 60 min; os inícios de agendamento, bloqueio e almoço caem nela |
| **Expediente** | As faixas atendíveis do dia: entrada–almoço e almoço–fechamento |
| **Comanda** | Os agendamentos do mesmo cliente no mesmo dia (RN-05) |
| **Fechamento** | O ato de cobrar os itens abertos da comanda; gera um número de 6 dígitos |
| **Fechado (pendente)** | Fechamento sem pagamento: vira débito na conta do cliente até ser recebido |
| **Quitação** | Recebimento de um fechamento pendente |
| **Estorno** | Devolução ao cliente de parte ou de todo um fechamento pago (RN-10) |
| **Saldo estornável** | Total do fechamento menos os estornos já feitos |
| **Conta corrente do cliente** | Lançamentos de crédito (sinal, vale, estorno em crédito) e débito (pendente, pagamento com crédito) do cliente |
| **Crédito do cliente** (forma `conta`) | Pagar usando o saldo da conta corrente; não passa pelo caixa |
| **Caixa do dia** | Valor inicial + entradas − saídas da data, por forma de pagamento |
| **Movimento** | Uma entrada ou saída no caixa |
| **Comissão** | % sobre o valor líquido do serviço, que o profissional recebe (RN-08). Não há gorjeta (RN-37) |
| **% padrão** | Comissão do profissional para qualquer serviço sem regra própria |
| **Regra de comissão** | % específico de um profissional para um serviço (RN-32) |
| **% congelado** | % gravado no item no fechamento, que não muda depois (RN-33) |
| **Periodicidade** | Semanal, quinzenal ou mensal; organiza a tela de comissões (RN-36) |
| **Adiantamento** | Pagamento de comissão acima do saldo, que deixa o saldo negativo (RN-35) |
| **Quem executa / Serviços que faz** | O mesmo vínculo entre serviço e profissional, visto de cada lado (RN-47) |
| **Inativo** | Profissional fora da equipe: some da agenda, mantém histórico (RN-30); serviço desativado: some das opções, mantém histórico (RN-31) |
| **Gestor** | Quem usa o app; não há perfis |

## Dados e segurança

| Termo | Significado |
|---|---|
| **Base** / `db` | O objeto com todos os dados, gravado em `zion-agenda.v1` |
| **Esquema** (v5) | O formato da base; `db.v` guarda a versão |
| **Migração** | Conversão automática de uma base ou backup de esquema antigo para o atual |
| **Backup** | Arquivo `.json` exportado com a base inteira (em claro ou cifrado) |
| **Backup com senha** / backup cifrado | Backup no formato `zion-agenda-backup-cifrado` v1, AES-256-GCM com chave derivada da senha (RN-46) |
| **Cópia automática** | Cópia da base guardada em `zion-agenda.bak` antes de operação destrutiva |
| **Resgate** | Texto original de uma base ilegível, guardado em `zion-agenda.corrompido.*` |
| **Revisão** (`rev`) | Contador gravado junto com a base para detectar outra aba |
| **PIN** | 6 números que trancam a tela do app; não cifra dados (RN-41) |
| **Biometria** | Digital ou rosto do celular via WebAuthn, atalho do PIN (RN-43) |
| **Lockout** (espera) | Espera crescente depois de 5 erros de PIN (RN-42) |
| **Fail-closed** | Estado de bloqueio ilegível mantém o app trancado |

## Técnicos

| Termo | Significado |
|---|---|
| **PWA** | Site instalável que funciona offline |
| **Service worker (SW)** | Script do navegador que guarda os arquivos do app e responde offline |
| **SHELL** | Lista de arquivos que o SW guarda no cache |
| **ES module** | Arquivo JavaScript com `import`/`export`, carregado pelo navegador sem build |
| **Arquitetura hexagonal** (portas e adaptadores) | Domínio no centro; o mundo externo (tela, armazenamento, cripto) liga-se por portas implementadas por adaptadores |
| **Domínio** | As regras de negócio, sem dependência de tela ou navegador |
| **Value object** | Objeto imutável definido pelo valor (ex.: `Dinheiro`) |
| **Entidade** | Objeto com identidade (ex.: um agendamento); no ZION, envolve o registro gravado |
| **Serviço de domínio** | Regra que envolve várias entidades (ex.: fechar a comanda) |
| **Caso de uso** | Uma intenção do usuário, coordenada pela aplicação (ex.: `FecharComandaUseCase`) |
| **Porta** | Contrato que a aplicação precisa do mundo externo (ex.: `RepositorioEstadoPort`) |
| **Adaptador** | Implementação de uma porta (ex.: `LocalStorageRepositorioEstado`) |
| **Composition root** | O único lugar que cria e liga os objetos: `src/program.js` |
| **Unidade de trabalho** | Executa uma alteração de forma atômica: tudo grava ou nada muda (o antigo `tx`) |
| **EventBus** | Canal síncrono por onde os casos de uso avisam fatos (`fechamento.realizado`) |
| **Ponte dos testes** | `testes/ponte-e2e.js`: nomes globais antigos para os testes e2e; fora do produto, carregada pelo harness (`__zionAntesDoBoot`) |
| **Contexto da UI** | `src/ui/contexto.js`: ligações vivas entre módulos de tela e a composição |
| **Strangler fig** | Migração por substituição gradual, com o sistema funcionando em cada passo |
| **CDP** | Chrome DevTools Protocol, usado pelos testes e2e |
| **XFAIL / XPASS** | Falha já conhecida (não reprova) / falha conhecida que passou a passar |
| **Hom** | Homologação, em `gh-pages:/hom/` |
| **SP** | Story points (Fibonacci), estimativa relativa de esforço |

---
Anterior: [9. Critérios de teste](09-criterios-de-teste.md) · Próxima: [11. Referências](11-referencias.md)
