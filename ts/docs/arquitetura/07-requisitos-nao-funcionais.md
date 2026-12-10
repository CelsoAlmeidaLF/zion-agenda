---
tipo: documentacao-arquitetura
secao: 7 - Requisitos não funcionais
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente; RNF-15 a RNF-19 entram com a 0.9.0
---

# 7. Requisitos não funcionais

| RNF | Categoria | Requisito | Como se verifica |
|---|---|---|---|
| RNF-01 | Disponibilidade | Funciona **offline** depois da primeira abertura; atualização na abertura seguinte com internet, sem perder dados | `t4_sw.py`, `t5`, `t8`, `t11` |
| RNF-02 | Privacidade | **Local-first:** os dados ficam só no aparelho; nada é enviado a servidor, sem telemetria, sem propaganda, fonte local | CSP `connect-src 'self'`; revisão; `t1` (CSP) |
| RNF-03 | Dependências | Sem dependência externa, sem build, sem CDN | RT-05, RT-06; `verifica-camadas` |
| RNF-04 | Hospedagem | GitHub Pages, origem compartilhada; o SW só mexe nos caches `zion-agenda-*` e no próprio escopo | `t4`, `t17` (SEC-08) |
| RNF-05 | Integridade de dados | Gravação atômica; nunca sobrescrever outra aba; base ilegível preservada e nunca semeada; cópia automática antes de operação destrutiva | `t1`, `t7`, `t9`, `t17` |
| RNF-06 | Compatibilidade de dados | Abre backups v1 a v5 e cifrado v1; esquema v5 inalterado na 0.9.0 | `t6`, `t8`, `t10`, `t11`, `t13`, `t15`; casos de ouro unitários |
| RNF-07 | Exatidão financeira | Centavos inteiros e rateio em `BigInt`; soma das comissões igual ao arredondamento do total | `t6`, `t7` (400 cenários), unitários |
| RNF-08 | Segurança | CSP sem script inline; HTML escapado; validação inteira de entrada não confiável; anti prototype pollution; neutralização de fórmula em planilha; anti zip-bomb | `t1`, `t14`, `t17`, `t18` |
| RNF-09 | Segurança (PIN) | PBKDF2-SHA256 600.000 iterações, sal 16 B; espera crescente; fail-closed se o estado estiver ilegível | `t14`, `t15`, `t17` |
| RNF-10 | Segurança (backup) | PBKDF2-SHA256 1.000.000 iterações + AES-256-GCM, AAD, IV de 12 B, sal de 16 B | `t14`, `t15`; unitários da etapa 8 |
| RNF-11 | Capacidade | Cabe nos ~5 MB do `localStorage` (dividido com outros apps da origem); falha de gravação desfaz e avisa | `t1` (falha de gravação), `t2` (volume) |
| RNF-12 | Acessibilidade | WCAG 2.2 nível AA de contraste; operável por teclado; leitor de tela (rótulos, `aria-live`, radiogroup real); foco preservado e levado ao conteúdo novo | `t3`, `t13`, `t16` |
| RNF-13 | Responsividade | De 320 px ao desktop largo (painel lateral a partir de 1440 px); celular deitado | `t2` (320 px), `t3`, `t13`, `t16` |
| RNF-14 | Usabilidade | Mensagens em português simples; confirmação antes de ação irreversível; nenhum emoji como ícone | `t12`, `t15` (varredura de emoji) |
| RNF-15 | Manutenibilidade | Arquitetura hexagonal com regra de dependência verificada; uma classe por arquivo; arquivos de até ~400 linhas | `verifica-camadas.mjs` |
| RNF-16 | Testabilidade | Domínio e casos de uso testáveis em Node sem navegador; suíte unitária em segundos | `node --test testes/unit/` |
| RNF-17 | Rastreabilidade | Toda RN tem dono em `src/domain/` e teste nomeado pela RN | `03-regras-de-negocio.md`, nomes dos testes |
| RNF-18 | Versionamento | SemVer com versão única em 4 pontos; SHELL completo | `verifica-versao.mjs` |
| RNF-19 | Desempenho | Primeira abertura (sem cache) em até 3 s num 4G comum; aberturas seguintes, a partir do cache, sem espera de rede; redesenho de tela sem atraso perceptível com o volume do `t2` | medição manual na hom (DevTools, "Fast 4G"); `t2` |
| RNF-20 | Navegadores | Chrome/Edge atuais e Safari do iOS que suportem ES modules, service worker e WebCrypto; biometria só onde há autenticador de plataforma; APK nativo só Android (fora deste repositório) | `t*` em Chrome headless; Safari sem automação (limitação conhecida) |
| RNF-21 | Desenvolvimento | Rodar por servidor HTTP (`python3 -m http.server`); **abrir por `file://` não é suportado** a partir da 0.9.0 | README |

---
Anterior: [6. Requisitos funcionais](06-requisitos-funcionais.md) · Próxima: [8. Critérios de aceite](08-criterios-de-aceite.md)
