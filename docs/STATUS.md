---
tipo: status
data: 2026-12-04
autor: Paulo (Tech Lead)
status: vigente
---

# STATUS — ZION Agenda

- **Código:** 0.14.0 na branch `feat/v0.5.0` (refatoração hexagonal concluída: etapas 1 a 12 da SPEC-001; sem push). Produção 0.4.0; hom 0.12.0 (Gemini).
- **Refatoração hexagonal (SPEC-001):** a versão passou de 0.9.0 para **0.13.0** porque o Gemini (Antigravity) publicou a 0.10.0 a 0.12.1 no meio; o trabalho dele está em commits próprios (autor Gemini). Documentação em `docs/arquitetura/`.
- **Bloqueio:** nenhum. Decisões do Celso de 03/12/2026 aplicadas (ADR-002 aceito, `docs/` versionado).
- **João:** SPEC-001 concluída (0.14.0): 246 unitários (98,98% de linhas nos módulos testados) e e2e t1 a t20 verdes; `src/legado` e `src/compat` removidos, ponte e2e em `testes/ponte-e2e.js`. Fixes 0.13.2 e 0.13.3 (ZA-SEC-06/07, HOM-01 a 03) commitados. Aguarda validação do Thiago.
- **Thiago:** validar a 0.14.0 pelo DoD (§7): regressão e2e (a ponte agora vem do harness), fumaça no Chrome e ida e volta do backup 0.8.0.
- **Pedro:** revisar a etapa 8 (segurança: cofre, WebCrypto, backup cifrado, WebAuthn, casos de uso de PIN e biometria, incluindo a tela de PIN e o primeiro acesso da 0.12.0) e a ponte global.
- **Também proposto:** ADR-001 (API .NET + Postgres), aguardando 4 decisões do Celso.

## Log

- 2026-12-04 — João: etapas 10 a 12 da SPEC-001 e fixes 0.13.2 (ZA-SEC-06/07) e 0.13.3 (HOM-02/03; HOM-01 já resolvido) commitados em `feat/v0.5.0` (sem push); versão 0.14.0. Boot carrega ~140 módulos (t2 Z07c ganhou espera de 3 s).
- 2026-12-03 — João: etapas 1 a 9 da SPEC-001 commitadas em `feat/v0.5.0` (sem push); commits do Gemini 0.10.0 a 0.12.0 separados; fix 0.12.1 (lembrete de backup em data local); refatoração versionada como 0.13.0; desvios registrados no CHANGELOG e no handoff ao Thiago.
