# Testes do ZION Agenda

Suíte de ponta a ponta (Chrome headless via CDP, sem Playwright) para o ZION Agenda.

> **ATENÇÃO — esta pasta NÃO vai para o site.** `testes/` é só de desenvolvimento/QA. Exclua-a da publicação
> (GitHub Pages/deploy), como `tools/`. Ela não é carregada pelo app nem pelo service worker.

## Rodar

```bash
./testes/rodar.sh                    # tudo (cerca de 1,5 min)
./testes/rodar.sh t4_sw.py           # só um arquivo
```

Requisitos: `python3`, `google-chrome` (ou `CHROME=/caminho`) e `pip install websockets`.
Cada arquivo roda com servidor estático e Chrome novos, **portas livres** e **perfil descartável** (apagado no fim).
Nada é gravado fora de `testes/saida/` (capturas; ignorado pelo git). Sai com código 1 se algum caso falhar.

## Arquivos

| Arquivo | Cobre |
|---|---|
| `t1_dados.py` | primeira abertura vazia, demo, XSS por rota e por backup, backup inválido sem perda, base corrompida sem seed, migração `studioAgenda.v1` → `zion-agenda.v1`, falha de gravação, centavos, lembrete de backup, CSP |
| `t2_agenda.py` | agendar/conflito/expediente, cadastros, fechamento, backup, datas e horário de verão, volume, 320 px |
| `t3_ui.py` | teclado na grade, foco, menu lateral, contraste, diálogo em 360/390 px, celular deitado |
| `t4_sw.py` | SW preserva caches de outros apps, remove os antigos do ZION, offline, dados sobrevivem |
| `t5_atualizacao.py` | **atualização real v0.1.4 → HEAD pelo SW** com dados de uma usuária (commit `237484b`, `ZION_COMMIT_ANTIGO` para trocar) |
| `t6_estorno.py` | **estorno de fechamento (RN-10)**: parcial/total/varios, recusas, comissao proporcional em centavos (contra referencia independente), forma `conta`, caixa, backup antigo (v1/v2) e validador v3, dialogo (foco, Esc, 360 px, escape de HTML) |
| `t7_qa_estorno.py` | **QA independente do estorno**: 400 cenarios aleatorios de centavos/comissao (com e sem comissao ja paga), caixa e conta, backup adulterado (15 casos), valores digitados, duplo envio/clique/Enter, estorno repetido, duas abas, a11y e 360 px. Pendencias QA-B-01 a QA-B-06 como XFAIL |
| `t8_migracao_v020.py` | **atualizacao real v0.2.0 -> HEAD pelo SW** (esquema v2 -> v3) com dados no formato da usuaria; estorno sobre fechamento antigo com comissao ja paga; backup v2 entra, backup v3 e recusado pela v0.2.0 (`ZION_COMMIT_ANTIGO` troca o commit) |
| `t9_reteste_rev_parsemoney.py` | reteste do QA do estorno: leitura de valores digitados (`parseMoney`), revisão de gravação (duas abas) e limites de dinheiro |
| `t10_v040.py` | **v0.4.0**: horário do estúdio e grade, bloqueios pela tela, editar/remarcar, folga e almoço fixos, inativar profissional, serviços, comissão por serviço, fechamento sem gorjeta (histórico preservado), pagamento livre, periodicidade, backup v3/v4; regressões B-40-01 (salvar Identificação) e B-40-02 (dia fechado) |
| `t11_migracao_v030.py` | **atualização real v0.3.0 → v0.4.0 pelo SW** (esquema v3 → v4) com gorjeta e estorno parcial; cópia automática, backup v3 entra, backup v4 recusado pela v0.3.0, offline |
| `t12_qa_v040.py` | **QA independente da v0.4.0** (Thiago): 185 casos adversariais sobre horário, edição, bloqueios, comissões, estorno e migração |
| `t13_v050.py` | **v0.5.0 (parte 1)**: Configurações em seções (ordem, 360 e 1440 px), Backup (exportar, importar com cópia automática, data do último backup, lembrete 7/15/30/desligado), Instalar o app (prompt, standalone, instruções), Sobre, Privacidade (armazenamento persistente, apagar tudo com backup + APAGAR + cópia automática, bloco reservado e ponto de extensão do Pedro), contraste AA e teclado nos diálogos, esquema v5 e migração v4 → v5 (e v1 a v3), validador do backup |
| `t16_prof_v050.py` | **v0.5.0, cadastro do profissional (RN-47)**: Serviços que faz no lugar de Área (vínculo nos dois sentidos, inativo preservado, tx, aviso de "sem serviços", filtro e Marcar todos), serviços na Equipe, ficha e agendamento, backup antigo com área, almoço com as opções da grade (15, 30 e 60), padrão do estúdio, fora da grade preservado, Sem almoço, texto B-50-04, a11y (360 e 1440 px) |
| `t17_auditoria_negocio_seguranca.py` | **Auditoria de negócio e segurança (v0.5.0)**: regressões `SEC-01`..`SEC-10` (XSS em `dlgInativar`, lock screen bypass e vazamento em `document.title`, lockout sob `QuotaExceededError`/concorrência, fail-closed, WebAuthn RP ID/`rawId`/`crossOrigin`, prototype lookup em `FORMAS`, integridade em `validarDb`/`validarEnvelope`, escopo SW, CSPRNG em `uid`, `noopener noreferrer`) e `NEG-01`..`NEG-09` (`mudarStatus` cancelado→ativo, validações de `criarAgendamento`, limites de schema nos formulários, `addCreditoCliente`, `validarBloqueio` na grade, desconto negativo/100%, ordenação numérica de horários, `atende:false`, `seed` v5) |
| `t18_importacao_planilhas.py` | **Importação em massa (Excel `.xlsx`, CSV e ZION Clientes)**: card em Configurações (360 px, sem emoji), download de modelos (`.xlsx` multi-aba e 3 CSVs), leitura nativa de `.xlsx` (Deflate + `sharedStrings` + células esparsas), importação de profissionais, serviços e clientes do ZION Clientes (CSV/XLSX/JSON, normalização `+55`, aniversário em obs, deduplicação, escape XSS, bloqueio com PIN e persistência pós-F5) |
| `lib.py` / `runner.py` | cliente CDP, ambiente efêmero, relato |

## Resultado dos casos

`PASS`, `FAIL` (reprova), `XFAIL` (falha já registrada como pendência: não reprova, mas fica visível) e `XPASS`
(pendência que passou a passar: tire a marca `conhecido=`). Pendências atuais (B-08 e criar bloqueio foram resolvidas na 0.4.0):
serviço duplicado e NB-01 (cache HTTP quente na atualização do SW).

## Convenções

- Espere por **estado** (`E.ate`, `p.esperar`), nunca por tempo. `p.esperar` só aceita expressão síncrona; para Promise use `E.ate`.
- Não grave JSON na mão para montar dados de aceite quando der para usar a interface/regras do app (veja `t5`).
