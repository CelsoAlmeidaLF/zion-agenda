# Manual rápido — ZION Agenda

Para a Fabiane. Cinco coisas: **backup toda semana**, **como trocar de celular**, **o que fazer se aparecer a tela de recuperação**, **como estornar um pagamento** e **o que mudou na versão 0.5.0**.

Endereço do app: **https://celsoalmeidalf.github.io/zion-agenda/**

> Os dados da agenda ficam **só neste celular**. O app não manda nada para a internet. Por isso o backup é tão importante: se o celular quebrar, for roubado ou o navegador apagar os dados do site, **só o backup traz tudo de volta**.

---

## 1. Backup toda semana

1. Abra o menu, toque em **Configurações** e, na seção **Backup**, toque em **Exportar backup**. (Desde a versão 0.5.0 o backup não está mais no menu lateral.)
2. Um arquivo chamado `zion-agenda-backup-AAAA-MM-DD.json` vai para a pasta **Downloads**.
3. **Tire o arquivo do celular:** mande para o seu e-mail, salve no Google Drive ou passe para um computador.
4. Pronto. Guarde os últimos backups, não só o mais novo.

- Se passar do prazo sem backup, o app mostra um aviso no alto da tela com o botão **Exportar backup**. O prazo é de 7 dias e você muda em **Configurações > Backup > Lembrete de backup** (7, 15 ou 30 dias, ou desligado). A mesma seção mostra a data do último backup.
- **Backup feito a partir da versão 0.3.0 (inclusive os da 0.4.0 e da 0.5.0) não abre em versão anterior do app** (ele é recusado como "versão mais nova"). Se for trocar de celular, use a mesma versão ou mais nova nos dois.
- **O arquivo não tem senha.** Quem abrir o arquivo vê nomes, telefones e valores dos clientes. Guarde-o como guardaria o caderno de clientes e não envie para outras pessoas.

---

## 2. Trocar de celular

1. **No celular antigo:** faça um backup (parte 1) e confira se o arquivo chegou ao e-mail ou ao Drive.
2. **No celular novo:** abra o endereço do app no Chrome (Android) ou no Safari (iPhone) e instale:
   - Android: menu de três pontos › **Instalar app**;
   - iPhone: **Compartilhar** › **Adicionar à Tela de Início**.
3. Baixe o arquivo de backup no celular novo.
4. No app, abra o menu, toque em **Configurações**, depois em **Importar backup** (seção Backup) e escolha o arquivo.
5. O app confere o arquivo e mostra um resumo. Confirme. Se o arquivo estiver estragado, nada muda.
6. Confira a agenda dos próximos dias. Só depois disso apague o app do celular antigo.

Dica: use o app num celular só. O que você faz num aparelho **não aparece** no outro.

---

## 3. Se aparecer a tela "Recuperação de dados"

Essa tela aparece quando o app não consegue ler os dados guardados (arquivo danificado, por exemplo).

**Calma: os seus dados não foram apagados nem trocados.** O app parou de gravar justamente para não estragar nada.

Faça nesta ordem:

1. Toque em **Exportar dados originais**. Isso baixa o conteúdo como estava (`zion-agenda-dados-originais-....json`). Guarde esse arquivo fora do celular e **avise o Celso**.
2. Se você tem um backup recente, toque em **Importar um backup** e escolha o arquivo. Os dados voltam como estavam no dia do backup.
3. Só use **Começar com base vazia** se não tiver backup e o Celso disser que pode. Mesmo assim, o conteúdo original não é apagado: ele continua guardado no celular e pode ser exportado depois.

Se a tela disser **"Armazenamento indisponível"**, o navegador não deixou o app ler os dados (por exemplo, numa aba anônima). Feche e abra o app pelo ícone instalado, fora do modo anônimo. Nada foi alterado.

---

## 4. Estornar um pagamento (devolver dinheiro ao cliente)

Use quando o cliente pagou e você precisa devolver o valor, **todo ou só uma parte**. Só dá para estornar um fechamento que já está **pago**. Se estiver "pendente", ainda não entrou dinheiro e não há o que estornar.

1. Abra a **comanda** do cliente (ou a ficha dele, na aba **Fechamentos**) e toque em **Estornar** no fechamento.
2. Confira o resumo: **Total**, **já estornado** e **máximo** que ainda dá para devolver.
3. Em **Valor a estornar**, deixe o valor que veio ou **troque** pelo que será devolvido (de R$ 0,01 até o máximo). Abaixo do campo o app mostra **quanto sobra de saldo** no fechamento. Para voltar ao valor total, toque em **Usar o máximo**.
4. Em **Devolver como**, escolha:
   - **Pix, Dinheiro, Crédito ou Débito:** o app lança uma **saída** no caixa de hoje.
   - **Crédito do cliente:** o valor fica de saldo para a cliente usar depois e **não mexe no caixa**.
5. Escreva o **motivo** (de 3 a 200 letras). Ele fica registrado.
6. Toque em **Revisar estorno**. A tela mostra valor, forma, motivo e o saldo que sobra. Se estiver certo, toque em **Confirmar estorno**; para corrigir algo, toque em **Voltar e editar**. **Depois de confirmar, não dá para desfazer.**

- Dá para estornar **mais de uma vez** o mesmo fechamento, até chegar ao total. Quando chegar, ele passa a aparecer como **Estornado**.
- O atendimento continua na agenda como realizado.
- **Comissão no estorno:** depois do valor e da forma, o app mostra, para cada profissional, **quanto de comissão ela devolve**. Ele sugere o proporcional; você pode aceitar, **mudar o valor** ou tocar em **Não devolver**. Se a comissão daquele fechamento já foi paga, o app avisa antes de confirmar (por exemplo: "O saldo da Ana ficará negativo em R$ 12,00 e será descontado no próximo pagamento"). Você confirma ou zera.
- Fez errado? Não apague nada: fale com o Celso.

---

## 5. O que mudou na versão 0.5.0

**Configurações agora tem seções**, nesta ordem: Identificação, Horário de funcionamento, Pagamento de comissões, **Backup**, **Instalar o app**, **Privacidade e Segurança** e **Sobre**.
- **Backup:** **Exportar backup** e **Importar backup** saíram do menu lateral e ficam aqui, com a data do último backup e o lembrete (a cada 7, 15 ou 30 dias, ou desligado).
- **Instalar o app:** botão **Instalar** quando o navegador permite; "Já instalado" quando já está instalado; senão, o passo a passo para Android, iPhone e computador.
- **Privacidade e Segurança:** mostra que os dados ficam só neste aparelho e se o navegador protege o armazenamento (há um botão para pedir a proteção). **Apagar todos os dados deste aparelho** pede um backup antes e que você digite APAGAR; o app ainda guarda uma cópia automática, que dá para baixar em Backup. O **Bloqueio do app** (PIN, biometria, backup com senha) aparece como "Em breve": vem na próxima parte da versão.
- **Sobre:** versão, o que o app faz, novidades da versão, licença da fonte e a política de privacidade em uma linha.

### O que mudou na versão 0.4.0

**Em Configurações (do estúdio):**
- **Horário de funcionamento:** para cada dia da semana, marque aberto ou fechado e ponha entrada, almoço e fechamento. Dia fechado não aceita agendamento.
- **Intervalo da grade:** 15, 30 ou 60 minutos.
- **Pagamento de comissões:** semanal, quinzenal ou mensal. A tela de comissões mostra o saldo do período e o vencimento. O valor que você paga continua livre (pode pagar menos ou mais que o saldo).

**Na tela de cada profissional:**
- **Folga e almoço fixos:** aparecem na agenda como indisponível e não deixam marcar. Para uma folga de um dia só, use **Bloquear horário** na agenda. Se já houver cliente marcada nesse horário, o app avisa, lista as clientes e deixa bloquear.
- **Comissão por serviço:** defina o percentual de cada serviço que ela faz. Sem percentual próprio vale o percentual padrão dela. **A comissão é a única coisa que a profissional recebe: o ZION não tem gorjeta.** Fechamentos antigos que tinham gorjeta continuam como estavam, só para consulta.

- **Inativar profissional:** na tela dela, toque em inativar. O app lista os atendimentos futuros dela antes de confirmar. Ela some da agenda, mas o histórico e as comissões ficam, e dá para reativar depois.

**Na agenda:**
- Dá para **editar e remarcar** um agendamento (data, horário, profissional, serviço e preço), enquanto ele não foi fechado.
- Dá para lançar atendimento de um **dia que já passou**: o app pede confirmação.
- Cliente que ainda não está cadastrada é cadastrada **na hora de agendar**, só com nome e celular.

**Nos serviços:** a duração é livre, de 5 em 5 minutos (de 5 minutos até 12 horas). Serviço que já foi usado não pode ser excluído: desative (ele some das opções, mas os agendamentos antigos ficam) e reative quando quiser.

---

## Outros avisos que podem aparecer

- **"Não foi possível salvar no aparelho"**: a última alteração foi desfeita. Exporte um backup na hora e avise o Celso. Pode ser falta de espaço.
- **"Os dados foram alterados em outra aba"**: o app estava aberto em duas abas e a outra gravou primeiro. A tela já foi atualizada; refaça a operação. Prefira usar uma aba só.
- **Cópia automática:** antes de importar um backup (e antes de atualizar os dados para uma versão nova), o app guarda uma cópia dos dados atuais. Se ela existir, **Configurações > Backup** mostra **Baixar cópia automática**.

Dúvidas: fale com o Celso.
