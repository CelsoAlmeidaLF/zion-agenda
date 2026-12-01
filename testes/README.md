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
| `lib.py` / `runner.py` | cliente CDP, ambiente efêmero, relato |

## Resultado dos casos

`PASS`, `FAIL` (reprova), `XFAIL` (falha já registrada como pendência: não reprova, mas fica visível) e `XPASS`
(pendência que passou a passar: tire a marca `conhecido=`). Pendências atuais: B-08 (editar/remarcar), criar bloqueio,
serviço duplicado e NB-01 (cache HTTP quente na atualização do SW).

## Convenções

- Espere por **estado** (`E.ate`, `p.esperar`), nunca por tempo. `p.esperar` só aceita expressão síncrona; para Promise use `E.ate`.
- Não grave JSON na mão para montar dados de aceite quando der para usar a interface/regras do app (veja `t5`).
