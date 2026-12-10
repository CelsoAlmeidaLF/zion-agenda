---
tipo: documentacao-arquitetura
secao: 11 - Referências
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente
---

# 11. Referências

## 11.1 Do projeto

| Documento | Caminho |
|---|---|
| README (uso, instalação, privacidade, parte técnica) | [`README.md`](../../README.md) |
| Regras de negócio (canônico) | [`REGRAS.md`](../../REGRAS.md) |
| Manual da Fabiane | [`MANUAL.md`](../../MANUAL.md) |
| Histórico de versões | [`CHANGELOG.md`](../../CHANGELOG.md) |
| Cores, fontes e medidas | [`design-tokens.md`](../../design-tokens.md) |
| Testes e2e | [`testes/README.md`](../../testes/README.md) |
| ADR-001: API .NET e banco (proposto) | [`docs/adr/ADR-001-api-dotnet-e-banco.md`](../adr/ADR-001-api-dotnet-e-banco.md) |
| ADR-002: arquitetura hexagonal em ES modules | [`docs/adr/ADR-002-arquitetura-hexagonal-es-modules.md`](../adr/ADR-002-arquitetura-hexagonal-es-modules.md) |
| SPEC-001: migração para `src/` | [`docs/specs/SPEC-001-migracao-hexagonal.md`](../specs/SPEC-001-migracao-hexagonal.md) |
| Diretrizes do workspace | `/home/celso/Documentos/GITHUB/AGENTS.md` |
| Achados da análise de 26/11/2026 (códigos B-, S-, T-, U-, N-, NB-) | `.documents/AGENDAS/analise-2026-11-26/` (citado no CHANGELOG) |
| Código de referência da migração | `app.js` da 0.8.0, commit `bcde93b` |

## 11.2 Padrões e documentação oficial

| Assunto | Fonte |
|---|---|
| Arquitetura hexagonal (Ports and Adapters), Alistair Cockburn | https://alistair.cockburn.us/hexagonal-architecture/ |
| ES modules no navegador (MDN) | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules |
| `<script type="module">` (HTML Living Standard) | https://html.spec.whatwg.org/multipage/scripting.html#the-script-element |
| Service Worker API (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API |
| Cache API `addAll` (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/Cache/addAll |
| Content Security Policy `script-src` (MDN) | https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/script-src |
| Web Crypto API (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API |
| Web Authentication Level 2 (W3C) | https://www.w3.org/TR/webauthn-2/ |
| Web Storage, `storage` event (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event |
| Storage API, `persist()` (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist |
| Test runner `node:test` (Node.js 20) | https://nodejs.org/docs/latest-v20.x/api/test.html |
| Pacotes e `"type": "module"` (Node.js 20) | https://nodejs.org/docs/latest-v20.x/api/packages.html#type |
| CSV, RFC 4180 | https://www.rfc-editor.org/rfc/rfc4180 |
| Office Open XML (ECMA-376) | https://ecma-international.org/publications-and-standards/standards/ecma-376/ |
| OWASP Password Storage Cheat Sheet (PBKDF2) | https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html |
| OWASP CSV Injection (CWE-1236) | https://owasp.org/www-community/attacks/CSV_Injection |
| WCAG 2.2 (W3C) | https://www.w3.org/TR/WCAG22/ |
| Versionamento Semântico 2.0.0 | https://semver.org/lang/pt-BR/ |
| Keep a Changelog 1.1.0 | https://keepachangelog.com/pt-BR/1.1.0/ |
| LGPD, Lei 13.709/2018 | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm |
| SOLID (Robert C. Martin, "Design Principles and Design Patterns", 2000) | referência clássica; aplicação no ZION em [04-regras-tecnicas.md](04-regras-tecnicas.md) |

---
Anterior: [10. Glossário](10-glossario.md) · Voltar ao [Índice](README.md)
