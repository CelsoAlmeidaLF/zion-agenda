---
tipo: documentacao-arquitetura
secao: 8 - Critérios de aceite
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente; 8.1 é o aceite da 0.9.0
---

# 8. Critérios de aceite

## 8.1 Aceite da 0.9.0 (refatoração hexagonal)

A 0.9.0 só é aceita com **todos** os itens marcados (repete a SPEC-001 §11, que é a fonte):

- [ ] CA-R01: não existe `app.js` na raiz; `index.html` carrega `src/program.js` como `type="module"`; toda a lógica está em `src/`.
- [ ] CA-R02: `node tools/verifica-camadas.mjs` OK (regra de dependência, sem API de navegador no domínio e na aplicação, sem import circular).
- [ ] CA-R03: `node tools/verifica-versao.mjs` OK com **0.9.0** em `src/program.js`, `sw.js`, README e CHANGELOG, e todo `src/**/*.js` no SHELL.
- [ ] CA-R04: suíte e2e inteira (`./testes/rodar.sh`): zero FAIL; XFAIL só os da 0.8.0 (serviço duplicado, NB-01).
- [ ] CA-R05: `node --test testes/unit/` verde, com 100% das funções públicas de `src/domain/` cobertas e todo caso de uso com caminho feliz e um erro.
- [ ] CA-R06: toda RN de [03-regras-de-negocio.md](03-regras-de-negocio.md) com dono preenchido e ao menos um teste unitário nomeado pela RN.
- [ ] CA-R07: dado um backup v5 exportado pela 0.8.0, quando importado na 0.9.0 e exportado de novo, então o texto é igual (exceto datas do dia); backups v1 a v4 e cifrado v1 abrem.
- [ ] CA-R08: dada uma usuária com dados na 0.8.0, quando o SW atualiza para a 0.9.0, então os dados ficam intactos e o app abre offline.
- [ ] CA-R09: nenhuma diferença visível: mesmas telas, textos, ícones, foco e mensagens (inspeção do Thiago em 360 px e 1440 px, comparando com a 0.8.0).
- [ ] CA-R10: Pedro revisou a etapa 8 e a ponte; Cristovon deu o go para produção.

## 8.2 Aceite funcional (vale para qualquer versão; formato Dado/Quando/Então)

### Agenda

- **CA-01 (RN-02):** dado que a Ana tem atendimento das 10:00 às 11:00, quando agendo outro com a Ana às 10:30, então o app recusa com "Conflito com <cliente> às 10:00." e nada é gravado; quando agendo às 11:00, então é aceito.
- **CA-02 (RN-01/RN-11):** dado o horário 08:00-20:00, quando agendo um serviço de 30 min às 19:45, então o app recusa com "Fora do expediente (08:00–20:00)."; num dia fechado, recusa com "Fechado neste dia (<dia>)."
- **CA-03 (RN-34):** dado que a Ana tem folga fixa no domingo, quando agendo com ela num domingo, então o app recusa com "Profissional bloqueado: folga fixa (domingo)."
- **CA-04 (RN-24):** dado um atendimento marcado das 13:00 às 14:00, quando bloqueio a mesma profissional das 13:00 às 15:00, então o primeiro envio lista o atendimento e troca o botão para "Bloquear mesmo assim"; o segundo grava o bloqueio e o atendimento continua marcado.
- **CA-05 (RN-21):** dado um agendamento Confirmado, quando mudo a hora, então ele volta a Marcado; quando mudo só o preço, então continua Confirmado.
- **CA-06 (B-07):** dado o cadastro de cliente novo dentro de um agendamento que conflita, quando envio, então nem o cliente nem o agendamento são gravados.

### Comanda e dinheiro

- **CA-07 (RN-06/RN-08):** dados itens de R$ 100,00 (Ana, 40%) e R$ 50,00 (Bia, 50%) e desconto de R$ 15,00, quando fecho no Pix, então o total é R$ 135,00, a entrada no caixa é R$ 135,00, Ana recebe R$ 36,00 e Bia R$ 22,50.
- **CA-08 (RN-07):** dado um cliente com saldo de R$ 100,00, quando fecho R$ 146,00 com "crédito do cliente", então o app recusa com "Saldo do cliente insuficiente."; quando fecho pendente, então o saldo vai a −R$ 146,00 e, ao receber, volta a R$ 0,00 e os itens viram Pago.
- **CA-09 (RN-10):** dado o fechamento de CA-07, quando estorno R$ 67,50, então a sugestão é Ana R$ 18,00 e Bia R$ 11,25, a saída no caixa é R$ 67,50 e a comanda mostra "Estorno parcial R$ 67,50"; quando estorno o resto, então o fechamento vira "Estornado" e a sugestão de cada uma é o que ainda falta.
- **CA-10 (RN-35):** dado saldo de comissão de R$ 40,00, quando pago R$ 100,00, então o saldo fica −R$ 60,00 e há saída de R$ 100,00 no caixa.
- **CA-11 (RN-33):** dado um fechamento feito com Ana a 40%, quando mudo a Ana para 50%, então o fechamento já feito não muda.

### Dados e segurança

- **CA-12 (RT-27):** dado um `zion-agenda.v1` ilegível, quando abro o app, então vejo a tela de recuperação, os dados originais continuam guardados e nada é gravado por cima.
- **CA-13 (RT-28):** dadas duas abas abertas, quando a aba A grava depois da B, então a A recarrega os dados e avisa "Os dados foram alterados em outra aba...", sem sobrescrever a B.
- **CA-14 (RN-46):** dado o backup com senha ligado, quando exporto, então o arquivo sai `-cifrado.json` no formato `zion-agenda-backup-cifrado` versão 1; quando importo com a senha errada, então vejo "Senha incorreta, ou o arquivo foi alterado..." e nada muda.
- **CA-15 (RN-42):** dado o PIN ligado, quando erro 5 vezes seguidas, então espero 30 s (e nem o PIN certo entra durante a espera); recarregar a página não zera o contador.
- **CA-16 (RN-39):** dado que não exportei backup na janela nem marquei "Já tenho", quando confirmo "Apagar tudo" com APAGAR, então o app recusa.
- **CA-17 (RN-58):** dada uma planilha de clientes com um celular "+55 11 91234-5678" já cadastrado como (11) 91234-5678, quando importo, então ele conta como "Já existentes" e não é duplicado.

---
Anterior: [7. Requisitos não funcionais](07-requisitos-nao-funcionais.md) · Próxima: [9. Critérios de teste](09-criterios-de-teste.md)
