---
tipo: adr
data: 2026-12-03
autor: Paulo (Tech Lead)
status: Proposto (aguarda as 4 decisões do Celso, seção 10)
projeto: ZION Agenda (04. STK-CRM-ZION-AGENDA/zion-agenda)
revisao: 2027-03-01 (ou ao chegar a 10 estúdios)
---

# ADR-001: API em .NET 10, banco PostgreSQL na nuvem e plataforma padrão da Systekna

**Data:** 2026-12-03 · **Autor:** Paulo · **Status:** Proposto

> Numeração própria do ZION (`docs/adr/`). Não se confunde com ADR-002 e ADR-007 de `.documents/AGENDAS/adr/`.

## Resumo em 6 linhas

1. **API:** ASP.NET Core em **.NET 10 LTS** (o .NET 8 saiu de suporte em 10/11/2026), hexagonal (Domain, Application, Infrastructure, Api).
2. **Hospedagem recomendada:** Google **Cloud Run** em São Paulo + **Neon Postgres** em São Paulo + **Firebase Hosting** para a PWA, com domínio próprio (resolve o S-10).
3. **Custo para 1 estúdio:** **cerca de R$ 37/mês, R$ 479/ano** com o domínio. Hom sai de graça. Para 10 estúdios: cerca de **R$ 112/mês, R$ 1.385/ano**.
4. **Banco relacional (PostgreSQL).** A regra RN-02 (sem sobreposição) vira restrição no próprio banco.
5. **Offline continua:** a PWA grava numa fila local e sincroniza depois. O servidor dá a palavra final nos conflitos.
6. **Fases:** MVP da API, depois sync offline, comanda/comissões e clientes. São **10 a 12 semanas** até produção.

Câmbio usado em todo o documento: **PTAX venda de 02/12/2026, R$ 5,5912 por US$ 1** (a de 03/12 ainda não tinha saído na consulta). Fonte: [Banco Central, API PTAX](https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/). Os valores em reais não incluem IOF nem impostos do cartão internacional.

---

## 1. Contexto

- A ZION Agenda é uma PWA em JS puro (`app.js`, `sw.js`). Os dados ficam no `localStorage` (chave `zion-agenda.v1`, esquema **v5**), **num aparelho só**, sem servidor.
- Produção roda a 0.4.0 em `celsoalmeidalf.github.io/zion-agenda/`. **A hom já está na 0.8.0**, não na 0.5.0 (gh-pages, commit `d293ffe`, 02/12/2026). Os backups 0.5.0 a 0.8.0 usam o mesmo esquema v5, então isso não muda este ADR.
- **Pedido do Celso (02 e 03/12/2026):** uma base de dados para todos os profissionais, com projeto e banco hospedados e a API em .NET Core. Depois ele ampliou para uma hospedagem barata, que sirva de padrão para banco, API .NET e site React ou Angular, com valores por mês e por ano.
- **Choques com o que existe hoje (precisam de aceite explícito):**
  - **A diretriz "Zero-Knowledge Local-First"** (`GITHUB/AGENTS.md` §4) e a promessa do README ("Nada é enviado para a Systekna") deixam de valer para o ZION. A Systekna passa a ser **operadora** pela LGPD, e o estúdio continua controlador. O README, o MANUAL e a política de privacidade precisam ser reescritos, e vale ter um termo de tratamento de dados com a Fabiane.
  - **.NET não está na stack de referência da Systekna** (Java e Node). É escolha do Celso e foi aceita. O risco é a curva de aprendizado do João (seção 9).
  - **Cifrar de ponta a ponta (zero-knowledge) não é compatível** com o servidor validar conflito de horário, comissão e comanda: o servidor precisa ler os dados. O que fica: TLS no caminho, cifra em repouso do provedor e segredos no Secret Manager.

## 2. Decisão: arquitetura alvo

```
 Celular / PC (PWA)                     Google Cloud · southamerica-east1 (SP)        AWS sa-east-1 (SP)
 ┌──────────────────────┐  HTTPS     ┌───────────────────────────────┐          ┌──────────────────┐
 │ index.html, app.js   │──────────▶ │ Firebase Hosting (PWA estática)│          │ Neon PostgreSQL  │
 │ IndexedDB: dados +   │  /api/**   │   └ rewrite /api → Cloud Run   │  TLS     │ prod (Launch)    │
 │ fila de sincronização│──────────▶ │ Cloud Run: zion-api (.NET 10)  │────────▶ │ hom  (Free)      │
 │ PIN/biometria = tela │            │ Secret Manager · Logging       │          │ PITR + pg_dump   │
 └──────────────────────┘            └───────────────────────────────┘          └──────────────────┘
```

**Camadas da API** (um repositório novo, `zion-api`, com uma solução .NET):

| Projeto | O que tem | Depende de |
|---|---|---|
| `Zion.Domain` | entidades, value objects (`Dinheiro` em centavos, `Periodo`), RN-01 a RN-47 como código puro, sem EF | nada |
| `Zion.Application` | casos de uso (`AgendarAtendimento`, `FecharComanda`, `ProcessarLoteSync`), portas (`IAgendaRepository`, `IRelogio`, `IUnitOfWork`) | Domain |
| `Zion.Infrastructure` | EF Core 10 + Npgsql, repositórios, Identity, change log, outbox de e-mail | Application |
| `Zion.Api` | Minimal APIs `/api/v1`, autenticação, rate limit, ProblemDetails, OpenAPI | Application, Infrastructure (só na composição) |

- **Testes:** `Zion.Domain.Tests` (unidade, as RN com os exemplos do REGRAS.md), `Zion.Api.IntegrationTests` (Testcontainers com Postgres real, sem mock de banco) e os testes de contrato do Thiago.
- **Por que hexagonal:** é a diretriz do workspace (AGENTS.md §4). As regras de agenda e comissão são o ativo do produto e precisam ser testáveis sem banco. E a escolha de nuvem fica reversível: trocar Neon por Cloud SQL ou Azure muda só a Infrastructure.
- **Multi-tenant desde o início** (`tenant_id` = estúdio em todas as tabelas), porque o pedido é uma plataforma padrão. Há um filtro global no EF Core e, como segunda barreira, Row-Level Security no Postgres (decisão do Pedro na Fase 1).

### Onde fica a PWA (resolve o S-10)

| Opção | Custo | Cabeçalhos HTTP próprios (CSP, frame-ancestors) | Mesma origem da API | Veredito |
|---|---|---|---|---|
| GitHub Pages com domínio próprio | R$ 0 | não | não | resolve o S-10, mas continua sem cabeçalhos |
| Servida pela própria API | R$ 0 | sim | sim | descartada: o cold start da API atrasaria a abertura do app, e o deploy da tela fica preso ao da API |
| Azure Static Web Apps Free | R$ 0 | sim | só no plano Standard (linked backend) | boa no caminho Azure |
| **Firebase Hosting** | **R$ 0** | **sim** (`firebase.json`) | **sim** (rewrite `/api/**` para o Cloud Run) | **escolhida** |

- **Domínio:** `zion.<dominio>.com.br` (prod) e `hom-zion.<dominio>.com.br` (hom). São **origens separadas** entre si e do `github.io`. Isso encerra o S-10 e também a mitigação por prefixo de chave.
- **Mesma origem para `/api`:** dispensa CORS em prod e deixa o refresh token num cookie `HttpOnly; Secure; SameSite=Strict`.

## 3. Comparação de hospedagem: plataforma padrão da Systekna

### 3.1 Premissas de carga

- **1 estúdio:** 5 profissionais, 40 atendimentos/dia, 3 a 5 aparelhos. Estimo cerca de 1.500 chamadas/dia, uns 45 mil/mês, e menos de 50 MB de banco em 2 anos (o backup atual tem menos de 5 MB).
- **10 estúdios:** cerca de 450 mil chamadas/mês e 0,5 a 1 GB de banco.
- **Consumo de CPU** (cerca de 100 ms por chamada, estimativa a medir na PoC): uns 4.500 vCPU-s/mês para 1 estúdio e 45 mil para 10. **Os dois cabem na franquia gratuita** do Cloud Run e do Container Apps (180 mil vCPU-s/mês).

### 3.2 Os caminhos A a H, item a item (1 estúdio, prod + hom)

**Caminho A: Azure** (Static Web Apps + Container Apps + Azure SQL)

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: Static Web Apps Free | 0 | 0 | 0 |
| API: Container Apps (consumo, escala a zero, dentro da franquia) | 0 | 0 | 0 |
| Banco prod: Azure SQL **Basic** 5 DTU, 2 GB (US$ 0,1948/dia) | 5,93 | 33,16 | 397,87 |
| Banco hom: Azure SQL **oferta gratuita** | 0 | 0 | 0 |
| Backup: PITR de 7 dias incluso no Basic | 0 | 0 | 0 |
| SSL: incluso no SWA e no Container Apps | 0 | 0 | 0 |
| Domínio .com.br | - | 3,33 | 40,00 |
| **Total** | **5,93 + domínio** | **36,49** | **437,87** |

- **Alternativas no Azure:**
  - App Service B1 Linux, sempre ligado e sem cold start: US$ 14,60/mês (R$ 81,63; R$ 979,58/ano).
  - PostgreSQL Flexible B1MS com 32 GB: US$ 32,54/mês (R$ 181,94; **R$ 2.183,39/ano**). Pela conta gratuita nova do Azure, sai grátis nos 12 primeiros meses (750 h de B1MS + 32 GB). **Não conferi essa oferta nesta pesquisa:** confira antes de contar com ela. O tier Burstable **não tem reserva** na tabela de preços consultada.
  - O F1 (grátis) não serve para produção: 60 min de CPU/dia e sem domínio próprio com SSL.
- **Por que a oferta gratuita do Azure SQL não serve para prod:**
  - São 100.000 vCore-s/mês **por banco**. O banco pausa depois de 15 minutos sem uso, e esse tempo é fixo.
  - Com o estúdio usando o app o dia inteiro, o banco fica acordado umas 10 h/dia com no mínimo 0,5 vCore. Isso dá cerca de 18.000 vCore-s/dia, e **a franquia acaba em uns 6 dias**.
  - Depois disso, ou o banco **fica pausado até o mês seguinte**, ou cobra o excedente a US$ 0,99/vCore-h em Brazil South (cerca de US$ 120/mês).
  - Ela não tem SLA. Serve bem para a **hom**.
- **Região Brasil:** Brazil South para tudo, menos o SWA, que é global com CDN.
- **Cold start:** o Container Apps a zero leva alguns segundos (estimativa). Dá para manter 1 réplica só no horário do estúdio com o scaler `cron`, por até US$ 3/mês.
- **SLA:** 99,99% no Azure SQL Basic. A oferta gratuita e o SWA Free não têm.
- **Operação:** baixa. **CI/CD:** bom, com `azure/login` por OIDC e ACR ou GHCR.
- **Ponto contra:** o banco é SQL Server, não Postgres. O Postgres é o padrão da Systekna, e o SQL Server não tem a restrição de exclusão que a RN-02 usa (seção 4).

**Caminho B: Google + Neon (recomendado)** (Firebase Hosting + Cloud Run + Neon)

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: Firebase Hosting (cota gratuita: 10 GB, 360 MB/dia) | 0 | 0 | 0 |
| API: Cloud Run SP, cobrança por requisição, dentro da franquia | 0 | 0 | 0 |
| Banco prod: **Neon Launch** SP (cerca de 60 CU-h × US$ 0,106 + armazenamento) | 6,50 | 36,34 | 436,11 |
| Banco hom: **Neon Free** (projeto separado) | 0 | 0 | 0 |
| Backup extra: `pg_dump` cifrado diário no Cloud Storage | 0,05 | 0,28 | 3,35 |
| Artifact Registry (imagem até 0,5 GB grátis) e Secret Manager | cerca de 0 | cerca de 0 | cerca de 0 |
| SSL: incluso no Hosting | 0 | 0 | 0 |
| Domínio .com.br | - | 3,33 | 40,00 |
| **Total** | **6,55 + domínio** | **39,95** | **479,47** |

- **Versão tudo grátis:** prod também no Neon Free, pagando só o domínio (R$ 40/ano). É aceitável **só no piloto**: não tem SLA, a restauração cobre só 6 horas e o banco **para se acabarem as 100 CU-h/mês**. Com 1 estúdio, o uso estimado é de 60 a 90 CU-h, perto do limite.
- **Cloud SQL** (`db-f1-micro`, SP) custaria de US$ 12 a 20/mês. Esse valor vem de fontes de terceiros ([Bytebase](https://www.bytebase.com/dbcost/cloudsql/instance/db-f1-micro/), [Spare Cores](https://sparecores.com/database/gcp/db-f1-micro)). **Não confirmei na página oficial**, que não abriu.
- **Região Brasil:** o Cloud Run fica em `southamerica-east1` (Osasco/SP) e o Neon em `aws-sa-east-1` (SP), na mesma região metropolitana. A latência entre os dois é baixa (a medir na PoC).
- **Cold start:** o Cloud Run a zero leva de 1 a 3 s com .NET 10 e ReadyToRun (estimativa; a PoC mede). O Neon acorda em centenas de ms. Para mitigar: `min-instances=1` no horário comercial, por cerca de US$ 5/mês, só se a Fabiane reclamar.
- **Backup:** PITR de 7 dias no Launch, mais um `pg_dump` diário pelo GitHub Actions, cifrado com `age`, para outro provedor. Teste de restauração todo mês.
- **SLA:** o Cloud Run tem. O Neon Launch **não tem** (só o plano Scale).
- **Operação:** baixa. **CI/CD:** excelente (`google-github-actions/auth` por Workload Identity Federation, sem chave JSON).
- **O Cloud Run exige conta de faturamento** (plano Blaze no Firebase). Ative o alerta de orçamento.

**Caminho C: PaaS barato** (Fly.io ou Render + Neon + Cloudflare Pages)

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: Cloudflare Pages Free (500 builds/mês, 100 domínios) | 0 | 0 | 0 |
| API: Fly.io `shared-cpu-1x` 512 MB com autostop (preço de `iad`; **o de `gru` pode ser maior**) | 3,69 | 20,63 | 247,58 |
| Banco: Neon Launch SP (hom no Free) | 6,50 | 36,34 | 436,11 |
| SSL: 10 certificados grátis no Fly | 0 | 0 | 0 |
| Domínio | - | 3,33 | 40,00 |
| **Total (Fly)** | **10,19 + domínio** | **60,30** | **723,69** |

- **Render:** Web Service de 512 MB por US$ 7 + Postgres de 256 MB por US$ 6 = US$ 13/mês (R$ 72,69; R$ 912,23/ano). **Não tem região na América do Sul** (só EUA, Frankfurt e Singapura). O Free dele hiberna e demora para voltar.
- **Railway:** o Hobby custa US$ 5/mês, com US$ 5 de uso. A página não mostra região no Brasil.
- **Cold start:** o Fly com autostop volta em cerca de 1 a 2 s (estimativa).
- **Operação:** baixa a média: são 3 fornecedores e 3 faturas. **CI/CD:** bom (`flyctl deploy`).

**Caminho D: uma VPS com Docker Compose** (Nginx + API + PostgreSQL + backup)

| Item | R$/mês | R$/ano |
|---|---|---|
| VPS Hostinger KVM 1 (1 vCPU, 4 GB, 50 GB NVMe, Brasil), contrato de 24 meses (R$ 719,76 à vista) | 29,99 (US$ 5,36) | 359,88 |
| Renovação **a partir do 3º ano** | 59,99 (US$ 10,73) | 719,88 |
| Backup: semanal incluso, que **não basta**. Somar `pg_dump` diário em storage externo | cerca de 1 | cerca de 12 |
| SSL: Let's Encrypt pelo Caddy ou Certbot | 0 | 0 |
| Domínio | 3,33 | 40,00 |
| **Total nos anos 1 e 2** | **34,32** | **411,88** |
| **Trabalho de manutenção** (suposição: 4 h/mês a R$ 100/h, ajuste o valor/hora) | **400,00** | **4.800,00** |

- **Outras VPS:**
  - **Oracle Always Free** (regiões São Paulo e Vinhedo): R$ 0 para sempre, com ARM de 2 OCPU e 12 GB. Dois riscos: a Oracle **pode recuperar a VM ociosa** (CPU p95, rede e memória abaixo de 20% em 7 dias, exatamente o perfil de um estúdio) e há relatos de conta suspensa sem aviso. Só vale passando a conta para Pay As You Go.
  - **Hetzner:** a partir de € 5,49/mês, mas não tem Brasil (o mais perto é Ashburn, EUA).
  - **Contabo:** a partir de € 4,40/mês em contrato de 24 meses, sem Brasil na página.
  - **Magalu Cloud:** VM no Brasil cobrada em reais. Os preços estão no caminho H. Locaweb não pesquisei.
- **O que a manutenção cobre:** atualizações do SO, do Docker e do Postgres, firewall, fail2ban, monitoramento do disco, rotação de logs, renovação de certificado, teste de restauração e resposta a incidente, tudo com a Systekna. Um ponto único de falha, sem SLA de banco.
- **Cold start:** nenhum. **CI/CD:** médio (SSH, `docker compose pull`, migração manual com cuidado).
- **Pagamento:** em reais, no cartão nacional, sem IOF.

> **Meio de pagamento nos caminhos A, B, C, E, F e G:** a cobrança é em dólar, no cartão internacional, e soma **IOF de 3,5%**. É a alíquota citada para dezembro de 2026 por fontes de terceiros ([ARQ](https://www.arqfinance.com/pt-BR/articles/tabela-atualizada-iof-cartao-credito), [Canaltech](https://canaltech.com.br/e-commerce/aumento-no-iof-comprar-no-exterior-vai-ficar-mais-caro-entenda/)); não conferi no Diário Oficial. A conversão pela PTAX também é aproximada, porque o banco do cartão usa o câmbio dele. As tabelas item a item vêm **sem IOF**, e a tabela-resumo traz uma coluna **com IOF**.

**Caminho E: AWS** (sa-east-1, São Paulo)

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: S3 + CloudFront, plano **Free** de preço fixo (1 milhão de requisições e 100 GB/mês) | 0 | 0 | 0 |
| API prod: ECS **Fargate** ARM com 0,25 vCPU e 0,5 GB, ligado 24 h (US$ 0,0557/vCPU-h e US$ 0,00612/GB-h) | 12,40 | 69,33 | 831,91 |
| API hom: outra tarefa Fargate igual | 12,40 | 69,33 | 831,91 |
| Application Load Balancer, um só para prod e hom (US$ 0,034/h, sem contar as LCUs de uso) | 24,82 | 138,77 | 1.665,28 |
| IPv4 público, 2 endereços do ALB (US$ 0,005/h cada) | 7,30 | 40,82 | 489,79 |
| Banco: RDS PostgreSQL **db.t4g.micro** Single-AZ (US$ 0,034/h) + 20 GB gp3 (US$ 0,219/GB); hom é outro database na mesma instância | 29,20 | 163,26 | 1.959,16 |
| Backup: automático de 7 dias, incluso até o tamanho do banco | 0 | 0 | 0 |
| SSL: ACM grátis no ALB e no CloudFront | 0 | 0 | 0 |
| Domínio | - | 3,33 | 40,00 |
| **Total** | **86,12 + domínio** | **484,85** | **5.818,17** |

- **App Runner está descartado.** Fechou para clientes novos em 30/04/2026 ([aviso da AWS](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)), e a tabela de preços dele não tem `sa-east-1`. O substituto que a AWS indica é o ECS Express Mode, que também usa ALB.
- **Aurora Serverless v2 escala a zero** (mínimo de 0 ACU com pausa automática; no PostgreSQL, a partir da 16.3), mas **leva cerca de 15 s para acordar** ([documentação](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2-auto-pause.html)). Acordado, custa US$ 0,25/ACU-h em São Paulo. Com cerca de 150 ACU-h/mês, dá **US$ 37,69/mês (R$ 210,73)**, mais caro que o RDS micro, e a primeira chamada de cada manhã leva 15 s. Por isso não entra.
- **O RDS não escala a zero.** Ele só pode ser parado por até 7 dias, e depois religa sozinho.
- **Free tier:**
  - **Conta criada depois de 15/07/2025:** até **US$ 200 em créditos** (US$ 100 na criação e mais US$ 100 por usar alguns serviços) e um plano Free de **até 6 meses** ([RDS Free](https://aws.amazon.com/rds/free/), [anúncio](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan)). Os créditos cobrem só os 2 primeiros meses deste desenho. O 1º ano já desconta os US$ 200.
  - **Conta antiga:** os 12 meses do legado valem só para contas ativadas antes de 15/07/2025.
- **Cold start:** nenhum, porque o Fargate fica sempre ligado. **SLA:** existe para tudo. **Operação:** média a alta (VPC, ALB, IAM, ECS e RDS). **CI/CD:** bom (`aws-actions/configure-aws-credentials` por OIDC e push no ECR).
- **Por que fica caro:** o custo fixo vem do ALB e do IPv4, cerca de US$ 32/mês antes de rodar qualquer coisa. Uma alternativa sem ALB é Lambda + API Gateway com escala a zero. **Não fiz o preço dela**, porque exige outro modelo de hospedagem para .NET.

**Caminho F: Render + Neon**

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: Render Static Site | 0 | 0 | 0 |
| API prod: Web Service `0.5c-512mb`, Docker com .NET 10 | 7,00 | 39,14 | 469,66 |
| API hom: Web Service Free | 0 | 0 | 0 |
| Banco prod: Neon Launch (hom no Free) | 6,50 | 36,34 | 436,11 |
| SSL: automático (o Hobby inclui 2 domínios próprios) | 0 | 0 | 0 |
| Domínio | - | 3,33 | 40,00 |
| **Total** | **13,50 + domínio** | **78,81** | **945,77** |

- **Região:** o Render **não tem região na América do Sul** (só Oregon, Ohio, Virgínia, Frankfurt e Singapura). Isso obriga a uma de duas escolhas:
  - Neon na **Virgínia** (`aws-us-east-1`): os dados saem do Brasil. A LGPD permite transferência internacional, mas com cláusulas.
  - Neon em **São Paulo**: cada consulta faz ida e volta entre os EUA e o Brasil.
  - De qualquer jeito, o celular fica a uns 120 a 150 ms da API (estimativa).
- **Cold start:** o plano pago fica sempre ligado. O Free hiberna e demora para voltar; a página de preços não diz quanto.
- **Backup:** o PITR do Neon (7 dias no Launch).
- **Operação:** baixa. **CI/CD:** bom (deploy hook ou integração com o GitHub).

**Caminho G: DigitalOcean** (App Platform + Managed PostgreSQL)

| Item | US$/mês | R$/mês | R$/ano |
|---|---|---|---|
| Site: App Platform Static Site (3 grátis) | 0 | 0 | 0 |
| API prod: contêiner de 1 vCPU fixo e 512 MiB | 5,00 | 27,96 | 335,47 |
| API hom: outro contêiner igual | 5,00 | 27,96 | 335,47 |
| Banco: Managed PostgreSQL de 1 GiB, 1 vCPU e 10 GiB (hom é outro database no mesmo cluster) | 15,15 | 84,71 | 1.016,48 |
| Backup: **não confirmado** na página de preços | ? | ? | ? |
| SSL: automático | 0 | 0 | 0 |
| Domínio | - | 3,33 | 40,00 |
| **Total** | **25,15 + domínio** | **143,95** | **1.727,42** |

- **Região:** **sem Brasil** ([regiões](https://docs.digitalocean.com/platform/regional-availability/)). O mais perto é Nova York ou Atlanta.
- **Cold start:** nenhum, mas **também não escala a zero**: o autoscaling só existe nas instâncias dedicadas.
- **Dev Database (US$ 7):** existe, mas não é para produção.
- **Operação:** baixa. **CI/CD:** bom (`doctl` ou deploy no push).

**Caminho H: Magalu Cloud** (Brasil, **cobrança em reais com impostos inclusos e nota fiscal brasileira, sem IOF**)

| Item | R$/mês | R$/ano |
|---|---|---|
| API + Nginx + site: VM **BV1-2-10** (1 vCPU, 2 GB, 10 GB), R$ 0,061630/h | 44,99 | 539,88 |
| Banco: **DBaaS PostgreSQL** Single Instance (1 vCPU, 4 GB, 10 GB), R$ 0,129068/h | 94,22 | 1.130,64 |
| Hom: database separado no mesmo DBaaS e outro contêiner na mesma VM | 0 | 0 |
| Backup do DBaaS: retenção e preço **não confirmados** | ? | ? |
| IP público: hoje não é cobrado ("pode passar a ser") | 0 | 0 |
| SSL: Let's Encrypt na VM | 0 | 0 |
| Domínio | 3,33 | 40,00 |
| **Total (VM + DBaaS)** | **142,54** | **1.710,52** |
| **Alternativa só VM** (Postgres no Docker, BV1-2-10) **+ trabalho de VPS** | 48,32 + trabalho | 579,88 + trabalho |

- **Fontes:** [preços de VM](https://docs.magalu.cloud/docs/computing/virtual-machine/instance-types-and-pricing/pricing) e [preços de DBaaS](https://docs.magalu.cloud/docs/dbaas/prices). A cobrança é por segundo, e os valores mensais são de referência (730 h).
- **Região:** Sudeste (SE1) e Nordeste (NE1), mesmo preço nas duas.
- **Contêiner:** não achei serviço de contêiner serverless, só Kubernetes gerenciado, que é demais para o porte. **Cold start:** nenhum (VM).
- **Desconto por reserva:** **não confirmado** (a página não menciona). **Meios de pagamento:** **não confirmados**.
- **Operação:** média. O banco é gerenciado, mas a VM com a API é da Systekna (atualização do SO e do Docker, firewall e certificado), cerca de 2 h/mês. **CI/CD:** médio (SSH ou registry próprio, com `docker compose pull`).

### 3.3 Tabela-resumo do custo total (com domínio, prod + hom)

As colunas "sem IOF" usam a PTAX de 02/12/2026 (R$ 5,5912). A última coluna soma IOF de 3,5% só nos caminhos cobrados em dólar. Magalu e VPS são em reais.

**Cenário atual: 1 estúdio**

| Caminho | R$/mês | R$/ano (1º ano) | R$/ano (2º ano em diante) | 2º ano com IOF |
|---|---|---|---|---|
| A. Azure (SWA + Container Apps + SQL Basic) | 36,49 | 437,87 | 437,87 | 451,80 |
| A2. Azure com PG Flexible B1MS | 185,27 | 40,00 (se valer a conta grátis) | 2.223,25 | 2.299,67 |
| **B. Google + Neon Launch** | **39,96** | **479,47** | **479,47** | **494,85** |
| B0. Google + Neon Free (só piloto) | 3,33 | 40,00 | 40,00 | 40,00 |
| C. Fly.io + Neon + Cloudflare | 60,31 | 723,69 | 723,69 | 747,62 |
| C2. Render + Render Postgres | 76,02 | 912,23 | 912,23 | 942,76 |
| D. VPS Hostinger (sem o trabalho) | 34,32 | 411,88 | 411,88 (3º ano: 771,88) | 411,88 |
| D. VPS Hostinger (com 4 h/mês de trabalho) | 434,32 | 5.211,88 | 5.211,88 | 5.211,88 |
| E. AWS (Fargate + ALB + RDS t4g.micro) | 484,85 | 4.699,93 (com US$ 200 de crédito) | 5.818,17 | 6.020,41 |
| F. Render + Neon | 78,81 | 945,77 | 945,77 | 977,48 |
| G. DigitalOcean (App Platform + Managed PG) | 143,95 | 1.727,42 | 1.727,42 | 1.786,48 |
| H. Magalu (VM + DBaaS PostgreSQL) | 142,54 | 1.710,52 | 1.710,52 | 1.710,52 (sem IOF) |
| H2. Magalu só VM (sem o trabalho) | 48,32 | 579,88 | 579,88 | 579,88 (sem IOF) |
| H2. Magalu só VM (com 2 h/mês de trabalho) | 248,32 | 2.979,88 | 2.979,88 | 2.979,88 |

**Cenário com 10 estúdios** (uma instalação multi-tenant, um domínio só, com subdomínios)

| Caminho | R$/mês | R$/ano (1º ano) | R$/ano (2º ano em diante) | 2º ano com IOF |
|---|---|---|---|---|
| A. Azure (SQL **S0** a US$ 0,5855/dia + réplica no horário comercial) | 119,69 | 1.436,23 | 1.436,23 | 1.485,10 |
| **B. Google + Neon Launch (cerca de 150 CU-h + `min-instances` no horário)** | **115,44** | **1.385,24** | **1.385,24** | **1.432,33** |
| C. Fly.io 1 GB + Neon | 126,34 | 1.516,08 | 1.516,08 | 1.567,74 |
| D. VPS Hostinger KVM 2 (sem o trabalho) | 47,32 | 567,88 | 567,88 (3º ano: 987,88) | 567,88 |
| D. VPS com trabalho (6 h/mês a R$ 100/h) | 647,32 | 7.767,88 | 7.767,88 | 7.767,88 |
| E. AWS (Fargate 0,5 vCPU/1 GB + RDS t4g.small) | 697,03 | 7.246,16 | 8.364,40 | 8.655,76 |
| F. Render `1c-2g` + Neon | 226,98 | 2.723,78 | 2.723,78 | 2.817,71 |
| G. DigitalOcean (contêiner de 1 GiB + PG de 1 GiB) | 183,09 | 2.197,08 | 2.197,08 | 2.272,58 |
| H. Magalu (VM de 2 vCPU/2 GB + DBaaS) | 157,54 | 1.890,52 | 1.890,52 | 1.890,52 (sem IOF) |
| H2. Magalu só VM BV2-2-20 (com 3 h/mês de trabalho) | 373,32 | 4.479,88 | 4.479,88 | 4.479,88 |

- **Leitura da tabela:**
  - A, B e C ficam todos na casa de **R$ 35 a 60/mês** hoje. A diferença real está no Postgres, na região Brasil e na operação, não no preço.
  - **AWS (E) é de 10 a 12 vezes mais cara** neste porte. O ALB e o IPv4 já custam cerca de US$ 32/mês antes da primeira chamada, e o RDS não escala a zero.
  - **DigitalOcean (G) e Render (F)** não têm região no Brasil e custam de 2 a 4 vezes o caminho B.
  - **Magalu (H)** é a única nuvem gerenciada cobrada em reais, com nota fiscal e sem IOF. O DBaaS mínimo tem 4 GB de RAM e custa R$ 94,22, mais do que o estúdio precisa hoje. Com 10 estúdios, a diferença para o caminho B cai para uns R$ 460/ano.
  - **A VPS só sai mais barata se o trabalho da Systekna valer zero.** Não vale: é o mesmo tempo que sai do desenvolvimento.
  - **Pagamento anual:** só a VPS tem desconto relevante, e ele já está na tabela. No Azure, a reserva não se aplica ao SQL Basic nem ao Burstable. Cloud Run e Neon não têm plano anual nessa faixa.

**Fontes oficiais dos preços** (todas consultadas em 03/12/2026):

| Serviço | Fonte |
|---|---|
| Azure (SQL Basic, S0, serverless; PG B1MS; App Service B1; Container Apps em Brazil South) | [API de preços do Azure](https://prices.azure.com/api/retail/prices) |
| Azure SQL, oferta gratuita | [Azure SQL free tier](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier) |
| Container Apps | [Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/) |
| Static Web Apps | [Static Web Apps pricing](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) |
| Cloud Run | [Cloud Run pricing](https://cloud.google.com/run/pricing) |
| Firebase | [Firebase pricing](https://firebase.google.com/pricing) |
| Neon | [preços](https://neon.com/pricing) e [regiões](https://neon.com/docs/introduction/regions) |
| Supabase | [Supabase pricing](https://supabase.com/pricing) |
| Render | [preços](https://render.com/pricing) e [regiões](https://render.com/docs/regions) |
| Railway | [Railway pricing](https://railway.com/pricing) |
| Fly.io | [preços](https://docs.fly.io/about/pricing) e [regiões](https://docs.fly.io/reference/regions) |
| Cloudflare Pages | [limites](https://developers.cloudflare.com/pages/platform/limits/) |
| Hostinger | [VPS](https://www.hostinger.com/br/servidor-vps) |
| Hetzner | [Cloud](https://www.hetzner.com/cloud/) |
| Contabo | [VPS](https://contabo.com/en/vps/) |
| Oracle | [Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) e [regiões](https://docs.oracle.com/en-us/iaas/Content/General/Concepts/regions.htm) |
| AWS (Fargate, RDS, Aurora, ALB e IPv4 em sa-east-1) | [AWS Price List API](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json), [RDS PostgreSQL](https://aws.amazon.com/rds/postgresql/pricing/), [Fargate](https://aws.amazon.com/fargate/pricing/) |
| AWS CloudFront (plano Free) | [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/) |
| AWS Free Tier 2025 | [RDS Free](https://aws.amazon.com/rds/free/) e [anúncio](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan) |
| DigitalOcean | [App Platform](https://www.digitalocean.com/pricing/app-platform), [Managed Databases](https://www.digitalocean.com/pricing/managed-databases) e [regiões](https://docs.digitalocean.com/platform/regional-availability/) |
| Magalu Cloud | [VM](https://docs.magalu.cloud/docs/computing/virtual-machine/instance-types-and-pricing/pricing) e [DBaaS](https://docs.magalu.cloud/docs/dbaas/prices) |
| .NET | [política de suporte](https://dotnet.microsoft.com/platform/support/policy/dotnet-core) |

- **Domínio:** R$ 40/ano para .com.br no Registro.br é o valor de referência citado por terceiros ([Hostinger](https://www.hostinger.com/br/tutoriais/quanto-custa-um-dominio-de-site/), [Nuvemshop](https://www.nuvemshop.com.br/blog/quanto-custa-dominio-de-site/)). A página do Registro.br não abriu: **confirme lá**.
- **Supabase** ficou fora da tabela porque o Free pausa o projeto depois de 1 semana sem uso e não tem backup, e o Pro custa US$ 25/mês (R$ 139,78), caro para o porte.

### 3.4 Recomendação

- **Agora (poucos clientes, orçamento mínimo): caminho B**, Firebase Hosting + Cloud Run SP + Neon SP.
  - Postgres é o padrão Systekna e garante a RN-02 no próprio banco.
  - Tudo roda no Brasil.
  - As franquias valem para sempre: nada aqui é trial de 12 meses.
  - Escala a zero.
  - A API fica na mesma origem do site, pelo rewrite.
  - Hom de graça e prod por cerca de **R$ 40/mês**.
  - **O mesmo molde serve para os próximos projetos:** cada SPA React ou Angular num site do Firebase Hosting, cada API .NET num serviço do Cloud Run e cada banco num projeto Neon.
- **Quando houver mais clientes:** manter o Cloud Run e **levar o banco para um Postgres gerenciado com SLA**: Neon Scale ou Cloud SQL SP com alta disponibilidade. Como a camada é hexagonal e o Postgres é o mesmo, a migração é um `pg_dump`/`pg_restore`, sem mudar código.
- **Gatilho para migrar** (o primeiro que acontecer):
  - (a) um cliente exigir SLA em contrato;
  - (b) mais de 10 estúdios pagantes, ou de 300 CU-h/mês no Neon;
  - (c) a fatura do Neon passar de US$ 40/mês, que é o custo de um Cloud SQL dedicado pequeno;
  - (d) a latência p95 da API passar de 500 ms no horário do estúdio.
- **Segunda opção: caminho A** (Azure com SQL Basic). Sai um pouco mais barato e tem SLA no banco, mas troca o Postgres pelo SQL Server e o controle de sobreposição volta para a aplicação. Faz sentido se o Celso preferir o Azure por crédito ou por relação comercial.
- **Revisão de 03/12/2026, com os caminhos E a H: a recomendação continua a mesma (B).**
  - **AWS:** de 10 a 12 vezes mais cara neste porte.
  - **DigitalOcean e Render:** sem Brasil e de 2 a 4 vezes mais caros.
  - **Magalu:** é a melhor opção se pagar **em reais, com nota fiscal e sem IOF**, for requisito, por exemplo para lançar a despesa no PJ. Fica em São Paulo, é Postgres gerenciado e não tem cold start, mas custa cerca de **R$ 1.711/ano** contra R$ 495 do caminho B com IOF. Tem também três lacunas não confirmadas: backup, reserva e meios de pagamento.
- **Gatilho para considerar a Magalu:**
  - a fatura em dólar virar problema contábil;
  - um cliente exigir nota fiscal brasileira do provedor;
  - houver 10 estúdios ou mais, quando a diferença para o caminho B cai para uns R$ 460/ano.
  - Antes de migrar, confirmar o backup e o SLA do DBaaS.

## 4. Dados

- **Relacional: PostgreSQL 17 ou mais novo.** Comanda, fechamento, estorno, caixa e comissão são transações que mexem em várias tabelas ao mesmo tempo, com dinheiro. Precisam de ACID, chave estrangeira e restrições.
- **Firestore (a minha recomendação anterior, de R$ 0/mês) foi descartado agora que existe uma API .NET.** Ele não tem unicidade nem restrição de sobreposição, as consultas por período e profissional são limitadas e as somas de caixa e comissão teriam de ser feitas na mão.

**Tabelas** (todas com `tenant_id`, PK `(tenant_id, id)` com `id varchar(40)`, o mesmo formato do `uid()` atual, e mais `version bigint`, `updated_at`, `updated_by` e `deleted_at` para o sync):

| Tabela | Vem de (esquema v5) | Observação |
|---|---|---|
| `tenants` | `config.estabelecimento` | um estúdio |
| `usuarios` (ASP.NET Identity) | novo | `role` (gestora, profissional) e `profissional_id` opcional |
| `config` | `config` (passo, `comissaoPeriodo`, `lembreteBackupDias`) | `config.seguranca` (PIN) **não sobe**: é do aparelho |
| `horario_semana` | `config.horario.dias[0..6]` | `dia`, `aberto`, `entrada`, `almoco_ini`, `almoco_fim`, `saida` (minutos) |
| `profissionais` | `profissionais` | `area` mantida só como legado (RN-47); `folga_dias smallint[]`; `almoco int4range` |
| `servicos` | `servicos` | `preco numeric(12,2)` |
| `servico_profissional` | `servicos[].profs` | N:N, o vínculo dos dois sentidos da RN-47 |
| `regras_comissao` | `regrasComissao` | único por `(prof, servico)` (RN-32) |
| `clientes` | `clientes` | `tel` indexado (normalizado como no ZION Clientes) |
| `agendamentos` | `agendamentos` | `data date`, `inicio`/`duracao` em minutos e `periodo tsrange` gerado; `comissao_pct` congelado (RN-33) |
| `bloqueios` | `bloqueios` | |
| `fechamentos` | `fechamentos` | `numero` único por tenant, **gerado pelo servidor** (RN-05) |
| `estornos`, `estorno_comissoes` | `fechamentos[].estornos[]` e `.comissoes` | saem do JSON aninhado para tabela |
| `movimentos` | `movimentos` | caixa do dia |
| `caixa_inicial` | `caixaInicial{data: valor}` | PK `(tenant, data)` |
| `conta_cliente` | `contaCliente` | |
| `comissoes` | `comissoes` | extrato do profissional |
| `change_log` | novo | `seq bigserial`, entidade, id, operação: é o cursor do pull |
| `comandos_processados` | novo | `command_id` único: idempotência do push |

- **RN-02 no banco:** `EXCLUDE USING gist (tenant_id WITH =, prof_id WITH =, periodo WITH &&) WHERE (status <> 'cancelado' AND deleted_at IS NULL)`, com a extensão `btree_gist`, que o Neon suporta.
- **Bloqueio, folga e almoço (RN-03 e RN-34)** são conferidos no caso de uso, dentro da transação, com `pg_advisory_xact_lock` por profissional e dia. Assim duas gravações ao mesmo tempo não passam juntas.
- **Dinheiro:** `numeric(12,2)` no banco e `decimal` no C#. **Na API vai como inteiro em centavos** (`precoCentavos`), para não depender de float em JS. Hoje a PWA guarda reais em `number`, e o adaptador da PWA converte.

### Migração dos dados do aparelho (backup JSON v1 a v5)

1. A gestora loga, vai em Configurações e escolhe **"Enviar meus dados para a nuvem"**. A PWA lê o backup, ou o próprio `localStorage`, e o valida com o `validarDb` que já existe.
2. **Backup cifrado (RN-46):** a PWA decifra no aparelho e manda o JSON já aberto por TLS. **A senha do backup nunca vai ao servidor.**
3. `POST /api/v1/import/backup?dryRun=true` devolve as contagens e os conflitos (por exemplo, uma sobreposição que a validação local deixou passar) sem gravar. Depois vem a mesma chamada sem `dryRun`, **numa transação só**.
4. Se o tenant já tiver dados, o servidor recusa. Só aceita com `replace=true` e confirmação. Os IDs atuais são mantidos, sem remapeamento.
5. **Dia D:** depois do expediente, exportar o backup (que fica como garantia), importar e conferir os totais (clientes, agendamentos futuros, saldo de cada profissional, caixa do dia). Só então a PWA passa a usar a nuvem.
6. **ZION Clientes (APK sem INTERNET):** continua exportando o arquivo que a PWA importa (fluxo da v0.6.0). **O APK não ganha permissão de rede** nesta fase.

## 5. Offline

- **Armazenamento local:** sai do `localStorage` (5 MB, dividido com a origem) e vai para o **IndexedDB**, em dois stores: `dados` (o espelho do que o usuário pode ver) e `fila` (comandos pendentes). O esquema local passa a **v6**.
- **Fila de comandos, não de diferenças:** cada ação vira um comando com `commandId` (UUID gerado no aparelho), `tipo` (`AgendarAtendimento`, `AlterarStatus`, ...), `payload` e `baseVersion`.
  - O push (`POST /api/v1/sync/push`) manda até 100 comandos em ordem.
  - O servidor **reaplica as regras de negócio** e responde para cada comando: aplicado, rejeitado com motivo ou conflito.
  - Reenviar o mesmo `commandId` não duplica nada.
- **Pull:** `GET /api/v1/sync/pull?cursor=<seq>` devolve as mudanças do `change_log` que o usuário pode ver, incluindo os excluídos. Roda ao abrir o app, ao voltar a ter rede e a cada 60 s com o app aberto.
- **Conflitos:**
  - **Mesmo horário (RN-02/03/34):** quem chega primeiro ao servidor fica. O segundo agendamento volta **rejeitado**, fica na tela como "Não sincronizado: conflito com Maria às 10:00" e a gestora remarca ou cancela. **O servidor nunca apaga nem move o atendimento sozinho.**
  - **Mesmo registro editado em dois aparelhos:** concorrência otimista por `version`. Se o `baseVersion` estiver desatualizado, o comando volta em conflito com o estado atual, e a PWA mostra "alterado por outra pessoa, confira".
  - **Número da comanda (RN-05):** fechamento feito offline ganha número provisório (`P-0001`), e o número sequencial definitivo sai do servidor na sincronização. A comissão (RN-08) é **recalculada no servidor**: o valor local é só prévia.
- **O que funciona sem internet:** agenda (criar, editar, status, bloqueio), clientes e fechamento de comanda. **Só com internet:** estorno, pagamento de comissão, importação e cadastro de usuário, porque são operações raras, de dinheiro que sai e da gestora.
- **Versionamento:** API em `/api/v1` (mudança incompatível vira `/v2`, com 3 meses de convivência). O comando leva `schemaVersion`. A API recusa PWA velha demais com `426` e a PWA pede para atualizar. O SW continua com a regra de versão única.

## 6. Autenticação e autorização

| Opção | Prós | Contras | Veredito |
|---|---|---|---|
| **ASP.NET Core Identity + JWT** | sem fornecedor extra, sem limite de MAU, usuários no nosso banco, portável entre nuvens | nós cuidamos do fluxo de senha, do bloqueio e do reset | **escolhida** |
| Entra External ID | MFA e social prontos, 50 mil MAU grátis | amarra ao Azure e a configuração é complexa para 5 usuários | descartada |
| Firebase Auth | simples, 50 mil MAU grátis | amarra ao Google e a validação no .NET é manual | plano B |

- **Tokens:** access token JWT de 15 min, assinado com chave do Secret Manager, e refresh token rotativo de 30 dias em cookie `HttpOnly; Secure; SameSite=Strict`. Reuso de refresh token derruba a família toda.
- **Offline:** o app continua funcionando com o token vencido, e a fila espera. Quando a rede volta, ele renova. Se o refresh também venceu, pede login **sem perder a fila**.
- **Papéis:**
  - **gestora:** vê e faz tudo do tenant.
  - **profissional:** vê a **própria** coluna da agenda e o **próprio** extrato de comissões. Das outras colunas vê só "ocupado", sem nome da cliente. Dos clientes vê nome e celular só de quem tem atendimento com ela.
  - O filtro é aplicado **no servidor**, no pull e em cada endpoint (política de autorização por recurso). Nunca só na tela.
- **PIN e biometria (RN-41 a RN-45)** continuam como **trava de tela local** e não substituem o login.

**Para o Pedro (bloqueia o go-live):**
- [ ] Modelo de ameaças STRIDE da API e do sync (principalmente IDOR entre profissionais e entre tenants).
- [ ] **OWASP API Security Top 10 (2023):** BOLA/BFLA nos endpoints, mass assignment nos DTOs, consumo de recursos (tamanho do lote de sync).
- [ ] **Rate limit** (`Microsoft.AspNetCore.RateLimiting`): login em 5/min por IP+usuário, além do lockout do Identity. Sync em 60/min por usuário.
- [ ] **CORS:** desligado em prod (mesma origem). Em hom, allowlist exata. Nunca `*` com credenciais.
- [ ] **Segredos** no Secret Manager (string do Neon, chave JWT, SMTP). GitHub Actions por **Workload Identity Federation**, sem chave JSON no repositório.
- [ ] Cabeçalhos (CSP sem `unsafe-inline`, HSTS, `frame-ancestors 'none'`) no `firebase.json`.
- [ ] Revisão da RLS no Postgres e de logs sem PII.
- [ ] **Pentest em hom** antes da migração dos dados reais.
- [ ] **LGPD:** registro de tratamento, termo operador/controlador, exportação e exclusão de cliente por pedido.

## 7. Ambientes e CI/CD

| | Hom | Prod |
|---|---|---|
| URL | `hom-zion.<dominio>` | `zion.<dominio>` |
| Projeto Google | `stk-zion-hom` | `stk-zion-prod` |
| Banco | Neon `zion-hom` (Free) | Neon `zion-prod` (Launch) |
| Deploy | automático a cada push em `develop` | tag `v*` + aprovação manual no environment `production` (go do Cristovon) |
| Dados | fictícios (`?demo=1`, seed) | reais |

- **Fluxo do GitHub Actions** (`zion-api`):
  1. build e testes (`dotnet test` com Testcontainers);
  2. testes de contrato (Thiago);
  3. imagem `chiseled` com ReadyToRun, publicada no Artifact Registry;
  4. migração com o EF Core migration bundle, num job separado e antes do deploy;
  5. `gcloud run deploy`;
  6. smoke test (`/health` e login de teste);
  7. aviso por e-mail.
- **A PWA** é publicada no mesmo fluxo, com `firebase deploy --only hosting:<site>`.
- **E-mail ao Celso quando a hom subir:** um passo depois do smoke test que manda a versão, o commit e a URL por SMTP (senha de app do Gmail em secret do GitHub), com action fixada por SHA e revisada pelo Pedro. Se o smoke test falhar, sai um e-mail de falha.
- **Orçamento:** alerta de 50%, 80% e 100% no Google Billing, mais o aviso de gasto do Neon.

## 8. Plano em fases

| Fase | Entrega | Quem | Prazo |
|---|---|---|---|
| 0. PoC (critério: cold start p95 abaixo de 3 s e chamada quente p95 abaixo de 300 ms em 4G em SP) | Cloud Run + Neon + Hosting em hom, esqueleto hexagonal, CI/CD, e-mail de hom | João (API), Paulo (revisão), Pedro (WIF e segredos) | 1 semana |
| 1. MVP online | login e papéis, tenants, profissionais, serviços, horário, agenda, bloqueios (RN-01/02/03/11/19 a 24/30/31/34/47), importação do backup | João (API), Filipe (login, cliente da API, IndexedDB), Thiago (contrato e integração) | 3 semanas |
| 2. Sync offline | fila, push e pull, conflitos na tela, esquema local v6 | João + Filipe, Thiago (cenários de dois aparelhos e queda de rede) | 2 a 3 semanas |
| 3. Dinheiro | comanda, fechamento, caixa, comissões, pagamento, estorno (RN-05 a 10, 32 a 37) | João, Thiago (os exemplos do REGRAS.md viram testes) | 2 semanas |
| 4. Clientes e LGPD | clientes, conta corrente, importação do ZION Clientes, exportação e exclusão | João, Filipe, Pedro | 1 semana |
| 5. Go-live | pentest, go/no-go, dia D da migração, novo README, MANUAL e privacidade | Pedro, Cristovon, Paulo, Celso | 1 semana |

**Total: 10 a 12 semanas de calendário.** Considera o João dedicado ao ZION. Se ele dividir o tempo com outros projetos, o prazo cresce na mesma proporção.

**Riscos e mitigações:**
- **Sync offline é a parte mais difícil.** Mitigação: comandos com regra no servidor, que é mais simples que CRDT; Fase 2 isolada; testes de dois aparelhos pelo Thiago.
- **.NET novo para o time.** Mitigação: PoC na Fase 0, revisão minha em todo PR das Fases 0 e 1, e o João mantém o domínio sem framework.
- **Franquias gratuitas mudam.** O Neon, por exemplo, deixou de aceitar projetos novos nas regiões Azure em 2026. Mitigação: Postgres padrão e camada hexagonal: trocar de fornecedor é um dump.
- **Migração do aparelho da Fabiane.** Mitigação: `dryRun`, backup guardado e conferência dos totais com ela.
- **Cold start incomoda.** Mitigação: `min-instances=1` no horário do estúdio, por cerca de US$ 5/mês.
- **LGPD e mudança da promessa de privacidade.** Mitigação: termo com o estúdio, região Brasil e textos novos antes do go-live.

## 9. Consequências

- **Positivas:**
  - Vários aparelhos com os mesmos dados.
  - Cada profissional vê o que é dela.
  - Fim do risco de perder tudo com um celular.
  - Fim do S-10.
  - Base pronta para outros estúdios e para os próximos projetos.
- **Negativas:**
  - Passa a existir custo mensal (cerca de R$ 40) e operação de nuvem.
  - O ZION deixa de ser local-first e zero-knowledge.
  - A Systekna vira operadora LGPD.
  - Entra uma stack nova (.NET).
  - O sync acrescenta complexidade real.
- **Prazo de suporte:** o .NET 10 tem suporte até **14/11/2028**. Planejar a ida para o próximo LTS até meados de 2028.

## 10. Decisões do Celso (4 perguntas)

1. **Nuvem e saída dos dados do aparelho:** os dados vão para a nuvem no Brasil, e o ZION deixa de ser local-first (exceção registrada à diretriz do AGENTS.md). Em qual caminho?
   **Recomendo B (Google Cloud Run + Neon + Firebase Hosting).** Se preferir Azure, o caminho A também atende.
2. **Domínio:** qual registrar?
   **Recomendo um domínio da Systekna** (`.com.br`, R$ 40/ano), com `zion.` e `hom-zion.` como subdomínios. Ele serve para os próximos clientes sem custo novo. Já existe algum domínio da Systekna?
3. **Offline:** a PWA continua funcionando sem internet?
   **Recomendo sim** para agenda, clientes e fechamento, e só online para estorno e pagamento de comissão. Dizer não corta umas 3 semanas (Fase 2), mas o estúdio para de agendar quando a internet cai.
4. **Orçamento máximo por mês:** qual o teto?
   **Recomendo US$ 15/mês (cerca de R$ 84)** para o ZION em prod, com alertas, e banco prod no Neon Launch desde o dia D. O Neon Free só serve no piloto, sem dado real.
