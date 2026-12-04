---
tipo: status
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente
---

# STATUS — ZION Agenda

- **Código:** 0.13.0 em andamento na branch `feat/v0.5.0` (refatoração hexagonal, etapas 1 a 9 de 12 feitas). Produção 0.4.0; hom 0.12.0 (Gemini).
- **Refatoração hexagonal (SPEC-001):** a versão passou de 0.9.0 para **0.13.0** porque o Gemini (Antigravity) publicou a 0.10.0 a 0.12.1 no meio; o trabalho dele está em commits próprios (autor Gemini). Documentação em `docs/arquitetura/`.
- **Bloqueio:** nenhum. Decisões do Celso de 03/12/2026 aplicadas (ADR-002 aceito, `docs/` versionado).
- **João:** etapas 1 a 9 commitadas, e2e (t1 a t19) e 203 unitários verdes. **Faltam as etapas 10 (casos de uso e consultas), 11 (UI em módulos) e 12 (fim do legado).** Docs de arquitetura atualizadas até a etapa 9. Handoff ao Thiago e aviso ao Pedro enviados.
- **Thiago:** adaptou o harness ao `dlgConfirmar` (0.12.0) e criou o t19; valida a entrega das etapas 6 a 9 pelo DoD (§7).
- **Pedro:** revisar a etapa 8 (segurança: cofre, WebCrypto, backup cifrado, WebAuthn, casos de uso de PIN e biometria, incluindo a tela de PIN e o primeiro acesso da 0.12.0) e a ponte global.
- **Também proposto:** ADR-001 (API .NET + Postgres), aguardando 4 decisões do Celso.

## Log

- 2026-12-03 — João: etapas 1 a 9 da SPEC-001 commitadas em `feat/v0.5.0` (sem push); commits do Gemini 0.10.0 a 0.12.0 separados; fix 0.12.1 (lembrete de backup em data local); refatoração versionada como 0.13.0; desvios registrados no CHANGELOG e no handoff ao Thiago.
