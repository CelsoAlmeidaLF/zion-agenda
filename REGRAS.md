---
tipo: regras-de-negocio
data: 2026-11-26
autor: Paulo (Tech Lead)
status: vigente (v0.3.0), com 2 regras a confirmar
---

# Regras de negócio — ZION Agenda (v0.3.0)

Estas são as regras **como o código as aplica hoje** (`app.js`, bloco `/* domínio / regras de negócio */`). A numeração RN-01 a RN-10 é a dos comentários do código e é **própria do ZION**: não corresponde às RN da agenda genérica (`05. STK-CRM-AGENDA`), onde, por exemplo, RN-05 é a grade e comanda e comissão ficam em RN-17 a RN-32.

Mudou uma regra no código? Atualize este arquivo no mesmo commit.

---

## Agenda

### RN-01: Expediente
**Descrição:** um agendamento precisa começar e terminar dentro do expediente, das **08:00 às 20:00** (`EXPEDIENTE`, passo de 15 min).
**Ação:** fora disso, o agendamento é recusado com a mensagem "Fora do expediente (08:00–20:00)".
**Exemplos:** 19:30 com serviço de 30 min: aceito (termina 20:00). 19:45 com 30 min: recusado. 07:45: recusado.

### RN-02: Sem sobreposição para o mesmo profissional
**Descrição:** no mesmo dia, o mesmo profissional não pode ter dois agendamentos que se sobreponham. Agendamentos **cancelados** não contam.
**Ação:** recusa com "Conflito com <cliente> às <hora>".
**Exemplos:** Ana tem 10:00 a 11:00. Um novo agendamento às 10:30 com a Ana é recusado. Às 11:00 é aceito (encostar não é sobrepor). Às 10:30 com outro profissional é aceito. Se o das 10:00 for cancelado, 10:30 passa a ser aceito.

### RN-03: Bloqueio do profissional
**Descrição:** um bloqueio (folga, almoço, curso) impede agendamento que o toque, no mesmo dia e profissional.
**Ação:** recusa com "Profissional bloqueado: <motivo> (<início>–<fim>)".
**Exceção:** hoje não há tela para criar bloqueio. Eles só chegam por backup ou pelo modo demonstração (pendência `XFAIL` nos testes).

**Complementos da agenda** (no código, sem número):
- A duração e o preço vêm do serviço **no momento de agendar** e ficam gravados no agendamento. Mudar o serviço depois não altera agendamentos antigos.
- Agendar hoje num horário que já passou pede confirmação.
- Um agendamento criado não se edita nem se remarca: é preciso cancelar e criar outro (pendência B-08).

### RN-04: Status manuais
**Descrição:** à mão, o status só pode ser trocado entre **Marcado, Confirmado, Em espera, Iniciado, Atrasado e Cancelado**, em qualquer ordem. **Pago** e **Fechado (pendente)** só vêm do fechamento (RN-05).
**Ação:** item já fechado não muda mais de status ("Item já fechado: o status não pode mais ser alterado").
**Exemplos:** Marcado para Iniciado: aceito. Iniciado para Marcado: aceito. Item pago para Cancelado: recusado.

---

## Comanda, fechamento e pagamento

### RN-05: Comanda e fechamento
**Descrição:** a comanda é o conjunto de agendamentos do **mesmo cliente no mesmo dia**. O fechamento pega todos os itens ainda abertos e não cancelados dessa comanda.
**Ação:** gera um número sequencial de 6 dígitos (000001, 000002...) e marca os itens como Pago ou Fechado (pendente).
**Exceções:** sem item aberto, o fechamento é recusado ("Não há itens em aberto nesta comanda"). Um item agendado para o mesmo cliente e dia **depois** do fechamento entra numa comanda nova (outro fechamento).

### RN-06: Desconto, gorjeta e total
**Descrição:** total = soma dos preços dos itens − desconto + gorjeta. Os cálculos são feitos em centavos inteiros.
**Validação:** desconto entre R$ 0,00 e o subtotal; gorjeta maior ou igual a zero.
**Exemplos:** itens de R$ 100,00 e R$ 50,00, desconto de R$ 15,00 e gorjeta de R$ 11,00: total de **R$ 146,00**. Desconto de R$ 151,00 sobre subtotal de R$ 150,00: recusado.

### RN-07: Forma de pagamento e fechamento pendente
**Descrição:** no fechamento, a escolha é entre **pagar agora** ou **deixar pendente**.
- Pagar agora exige forma: Pix, dinheiro, crédito, débito ou **crédito do cliente**. As quatro primeiras lançam entrada no caixa do dia. O crédito do cliente debita da conta corrente do cliente e **exige saldo suficiente**.
- Pendente: lança um débito na conta corrente do cliente e marca os itens como "Fechado (pendente)". O recebimento depois (Pix, dinheiro, crédito ou débito, nunca crédito do cliente) quita o débito, lança a entrada no caixa e marca os itens como Pago.
**Exemplos:** cliente com saldo de R$ 100,00 e total de R$ 146,00 pago com "crédito do cliente": recusado. Pendente de R$ 146,00: saldo do cliente vai a −R$ 146,00, e volta a zero ao receber.

### RN-08: Comissão do profissional
**Descrição:** cada item gera comissão de **percentual do profissional × valor líquido do item**. O líquido é o preço com o desconto distribuído na proporção do preço.
**Arredondamento:** feito sobre o acumulado, para que a soma das comissões do fechamento seja exatamente o arredondamento do total. O centavo que sobra vai para o último item.
**Exemplo (sem gorjeta):** item A de R$ 100,00 (Ana, 40%) e item B de R$ 50,00 (Bia, 50%), desconto de R$ 15,00. O líquido é R$ 135,00. Ana recebe R$ 36,00 e Bia recebe R$ 22,50.

### RN-09: Crédito do cliente e pagamento de comissões
**Descrição:**
- Crédito ou sinal do cliente: valor maior que zero, forma diferente de "crédito do cliente". Entra na conta corrente do cliente e como entrada no caixa.
- Pagamento de comissões: paga **todo** o saldo de comissões do profissional de uma vez. Lança uma saída no caixa e zera o saldo. Sem saldo, é recusado.
**Exemplo:** Ana com R$ 41,50 a receber: pagar comissões lança uma saída de R$ 41,50 no caixa e o saldo dela vai a R$ 0,00.

### RN-10: Estorno de fechamento
**Descrição:** o gestor pode devolver ao cliente o valor de um fechamento **pago**, no todo ou em parte, com o valor editável.
- **Só fechamento pago.** Pendente não tem estorno (não entrou dinheiro). Fechamento já estornado por inteiro também não.
- **Valor:** de R$ 0,01 até o **saldo estornável** (total do fechamento menos os estornos anteriores). O campo já vem com esse saldo. Pode haver vários estornos parciais até zerar. Zero, negativo e valor acima do saldo são recusados.
- **Motivo obrigatório:** de 3 a 200 caracteres.
- **Como devolver:** Pix, dinheiro, crédito ou débito lançam uma **saída** no caixa do dia do estorno (categoria "Estorno", título "Estorno do fechamento nº X", motivo na descrição). **Crédito do cliente** não mexe no caixa: lança o valor como crédito positivo na conta corrente do cliente. A forma original do fechamento vem pré-selecionada, mas pode ser trocada.
- **Registro:** cada estorno fica no fechamento (`estornos`: data, hora, valor, forma, motivo e quem fez). Quando a soma chega ao total, o fechamento passa a **Estornado**. Os agendamentos **mantêm o status** (o atendimento aconteceu). A comanda mostra "Estornado" ou "Estorno parcial R$ X".
- **Confirmação:** o app pede uma confirmação final antes de gravar. O estorno não pode ser desfeito.
- **Comissão [A CONFIRMAR com o Celso]:** cada profissional **devolve na mesma proporção** do estorno (valor estornado ÷ total do fechamento) sobre a comissão que recebeu naquele fechamento, gorjeta inclusa, como lançamento negativo. Contas em centavos com arredondamento acumulado (o resto cai no último), como na RN-08. No estorno que zera o fechamento, cada profissional devolve **exatamente** o que ainda falta, então a soma dos estornos parciais nunca perde centavo. **Vale mesmo se a comissão já foi paga:** o saldo do profissional fica **negativo** e é descontado no próximo pagamento.
**Exemplo:** fechamento de R$ 146,00 pago no Pix, com Ana recebendo R$ 41,50 e Bia R$ 28,00 de comissão. Estorno parcial de R$ 73,00 (metade): saída de R$ 73,00 no caixa; Ana devolve R$ 20,75 e Bia R$ 14,00. Estorno dos outros R$ 73,00: fechamento vira "Estornado" e as comissões voltam a zero.

> Observação: o comentário do código agrupa "RN-05..09" num bloco só (fechamento, pagamento, comissão). A divisão de RN-05 a RN-09 acima é a leitura deste documento sobre esse bloco. Se o código ganhar comentários por regra, eles devem seguir esta numeração.

---

## Comissão no estorno  [A CONFIRMAR com o Celso]

**Como está hoje (v0.3.0):** o estorno devolve comissão **proporcionalmente** (RN-10), inclusive a parte vinda da gorjeta, e **mesmo que a comissão já tenha sido paga** (o saldo do profissional fica negativo e desconta no próximo pagamento).

**Perguntas para o Celso:**
1. Em estorno parcial, a comissão deve mesmo ser proporcional, ou só o estorno total tira comissão?
2. Se a comissão já foi paga, o saldo negativo no próximo pagamento é o desejado, ou o ZION deve só avisar?
3. A parte da gorjeta também deve ser devolvida pelo profissional?

Até a resposta, **não altere** esta regra no código.

---

## Gorjeta na comissão  [A CONFIRMAR com a Fabiane/Celso]

**Como está hoje (v0.3.0):** a gorjeta do fechamento é **rateada em partes iguais entre os itens**, e cada parte **entra na comissão** do profissional daquele item. O centavo que sobra vai para o último item.

**Exemplo:** o fechamento da RN-08 com gorjeta de R$ 11,00 (2 itens, R$ 5,50 cada). Ana: R$ 36,00 + R$ 5,50 = **R$ 41,50**. Bia: R$ 22,50 + R$ 5,50 = **R$ 28,00**. O cliente paga R$ 146,00.

**Por que está marcada:** a agenda genérica faz diferente (RN-21 e RN-28 de lá). Nela, a gorjeta fica fora da base de comissão e vai **inteira para o profissional indicado**. No ZION, a gorjeta é dividida por item e não pergunta para quem é. O comentário em `app.js` registra: "A gorjeta continuar entrando na comissão é regra vigente (decisão pendente do Celso): não alterada aqui."

**Perguntas para a Fabiane:**
1. A gorjeta é de quem atendeu ou é dividida entre todos os que atenderam o cliente naquele dia?
2. A gorjeta deve aparecer junto com a comissão ou separada no extrato do profissional?

Até a resposta, **não altere** esta regra no código.

---

## Caixa do dia (referência)

O resumo do caixa de uma data é: valor inicial + entradas − saídas, com o saldo separado por forma de pagamento. Não há abertura nem fechamento formal do caixa no ZION (a agenda genérica tem).
