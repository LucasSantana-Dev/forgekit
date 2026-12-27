[English](README.md) | [Português](README.pt-BR.md)

# Forge Kit

**Entregue mais rápido com IA: regras, skills e workflows testados em batalha para todos os principais agentes de código.**

[![Licença MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Última Release](https://img.shields.io/github/v/release/LucasSantana-Dev/forgekit)](https://github.com/LucasSantana-Dev/forgekit/releases)

**Funciona com:** Claude Code · Cursor · Windsurf · Codex · Copilot · Zed · VSCode · Kimi Code · OpenCode

**Navegue tudo em [forgekit.lucassantana.tech](https://forgekit.lucassantana.tech/)**: catálogo pesquisável de todas as skills, agentes, hooks, servidores MCP e coleções, com comando de instalação por entrada.

---

## Começo rápido

**Opção 1, um arquivo de regras (30 segundos).** Copie um arquivo de convenções para o seu projeto; o agente passa a segui-lo imediatamente:

```bash
git clone https://github.com/LucasSantana-Dev/forgekit.git && cd forgekit
cp packages/core/rules/CLAUDE.md ~/meu-projeto/CLAUDE.md   # Claude Code / OpenCode
```

Outras ferramentas: `.cursorrules` (Cursor), `.windsurfrules` (Windsurf), `AGENTS.md` (Codex), `COPILOT.md` (Copilot); todos em [`packages/core/rules/`](packages/core/rules/).

**Opção 2, instalar uma entrada do catálogo.** Na raiz do repositório clonado acima, use Node.js 22+ e pnpm 9.12.0 para compilar a CLI e instalar uma skill de exemplo.

```bash
pnpm --filter forge-kit install --frozen-lockfile --ignore-scripts
pnpm run cli:build
node packages/cli/dist/index.js install prompting-discipline
```

Você pode pular a cópia do arquivo de regras. Substitua `prompting-discipline` pelo ID de outra skill do [catálogo](https://forgekit.lucassantana.tech/). Nas próximas instalações, execute apenas o último comando.

Para configurar o gateway a partir da raiz, use `node --env-file=infra/gateway/.env packages/cli/dist/index.js setup claude-code` após [preparar o gateway](docs/guides/installing.md#mode-b--via-the-local-gateway-advanced).

**Opção 3, toolkit completo (um comando).** Regras, skills, hooks e config MCP para cada ferramenta detectada:

```bash
FORGE_KIT_DIR=./packages/core/kit sh packages/core/kit/install.sh --profile standard
```

Flags (`--tools`, `--dry-run`, `--status`, `--uninstall`), perfis e o wizard interativo (`setup.sh`) estão no [guia de instalação](docs/guides/installing.md).

---

## O que tem dentro

| Componente | Qtde | Navegar |
| --- | --- | --- |
| Skills | 125 | [catálogo](https://forgekit.lucassantana.tech/skills/) · [`packages/catalog/catalog/skills/`](packages/catalog/catalog/skills/) |
| Hooks | 28 | [catálogo](https://forgekit.lucassantana.tech/hooks/) |
| Agentes | 22 | [catálogo](https://forgekit.lucassantana.tech/agents/) |
| Servidores MCP | 22 | [catálogo](https://forgekit.lucassantana.tech/servers/) |
| Coleções | 21 | [catálogo](https://forgekit.lucassantana.tech/collections/) |
| Padrões de playbook | 33 | [`packages/core/patterns/`](packages/core/patterns/) |
| Ferramentas | 14 | [catálogo](https://forgekit.lucassantana.tech/tools/) |
| Arquivos de regras drop-in | 9 | [`packages/core/rules/`](packages/core/rules/) |

Tudo com tradução pt-BR ([`locales/pt-BR/`](locales/pt-BR/)).

---

## Como funciona

```
forgekit/
├── apps/web              # Site do catálogo (Astro)
├── packages/catalog      # Fonte do catálogo + validação
├── packages/cli          # CLI forge-kit
├── packages/setup        # Bootstrap de máquina
├── packages/core         # Regras, skills, padrões, agentes, instalador do kit
└── locales/pt-BR         # Espelho em português
```

Agentes executam em fases com gates (`PLAN → IMPLEMENT → VERIFY → REVIEW → SECURE → COMMIT`), corrigindo lint/tipos/testes sozinhos e sempre pausando para ações destrutivas (deploys, migrations, force push). Agentes especialistas roteiam por domínio e referenciam *tiers* de modelo (`sonnet`/`opus`/`fable`), permitindo trocar de provider sem tocar nas definições. Detalhes: [primitives](docs/guides/primitives.md) · [agents vs skills](docs/guides/agents-vs-skills.md) · [tool matrix](docs/guides/tool-matrix.md).

---

## Projetos complementares

Descubra componentes individuais no ForgeKit. Para um setup de código portátil e versionado, use o [ShareKit](https://github.com/LucasSantana-Dev/sharekit) para pré-visualizar, instalar, atualizar e reverter um [ShareKit Profile](https://github.com/LucasSantana-Dev/sharekit-profile). Comece com `npx @lucassantana/sharekit preview LucasSantana-Dev`; revise e habilite explicitamente os hooks executáveis antes de instalá-los. Instale o perfil por apenas um método de distribuição para evitar hooks duplicados.

Para memória local e busca de código com citações, configure o [LoreKite](https://github.com/LucasSantana-Dev/lorekite) com suas próprias fontes. A [entrada rag-index do catálogo](https://forgekit.lucassantana.tech/servers/rag-index/) mantém o comando `sqlrecall-mcp` por compatibilidade com LoreKite e SQLRecall. Instale e inicie o LoreKite separadamente.

Experimente a [demonstração offline opcional do ecossistema](examples/ecosystem-smoke/README.md) com snapshots locais confiáveis e um corpus sintético.

**Transferir trabalho em andamento.** Solicite explicitamente `knowledge-loop --v1` para preparar uma transferência ou `resume --v1` para recebê-la. O [guia do ShareKit Profile](https://github.com/LucasSantana-Dev/sharekit-profile/blob/a464e75722ed92ede5de7b75ecea0b00cbd14305/claude/skills/handoff/references/v1.md) detalha o `handoff.v1`, inclusive como recuperar uma resposta perdida. Os fluxos padrão continuam iguais.

Para uma decisão selecionada explicitamente, use o [guia de citação manual memory.v1](https://github.com/LucasSantana-Dev/sharekit-profile/blob/a464e75722ed92ede5de7b75ecea0b00cbd14305/claude/skills/handoff/references/memory.md) nesse checkout confiável do Profile. Compare a versão citada e a vigente em dois instantes UTC antes do ACK. Pause se houver mudança ou faltar evidência.

Use um servidor MCP autorizado explicitamente e vinculado ao checkout verificado, cliente e workspace, ou a CLI com banco privado, camada, projeto e workspace explícitos. Mantenha tokens fora de conversas e logs. O MCP estruturado está desativado no Windows. Sem adaptador privado, transfira JSON ou Markdown manualmente, sem dados sensíveis, reserva ou exclusividade.

Versão Git opcional só para handoff, em ambiente virtual separado, sem depender de publicação no PyPI.

```bash
python -m pip install 'lorekite[handoff] @ git+https://github.com/LucasSantana-Dev/lorekite.git@650ae42cb05af663b3c9d6ef295af71d02187b69'
```

---

## Guias

- **Novo por aqui:** [começo em 10 minutos](docs/guides/ten-minute-start.md) · [escolha sua primeira ferramenta](docs/guides/pick-your-first-tool.md) · [primeiros passos](docs/guides/getting-started.md)
- **Adotando:** [trilha iniciante](docs/guides/adoption-beginner.md) · [trilha avançada](docs/guides/adoption-advanced.md) · [para times](docs/guides/for-teams.md)
- **Operando:** [instalação](docs/guides/installing.md) · [modelos locais](docs/guides/local-models.md) · [servidores MCP](docs/guides/mcp-servers.md) · [higiene de segredos](docs/guides/secret-hygiene.md)
- **Mantendo este repo:** [manutenção e quality gates](docs/guides/maintenance.md) · [solução de problemas](docs/guides/troubleshooting.md)

---

## Herança do ecossistema

O Forge Kit consolida quatro repos antes separados; os aposentados ficam arquivados como somente-leitura com um ponteiro de volta para cá.

| Repo | Agora vive em | Status |
| --- | --- | --- |
| `ai-dev-toolkit` | este repo | Renomeado para `forgekit` em 2026-04-25 |
| [`ai-dev-toolkit-library`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-library) | `packages/catalog`, `packages/cli`, `apps/web`, `infra/gateway` | Arquivado em 2026-08-13 (commit pré-arquivamento `8d9ead5`) |
| [`ai-dev-toolkit-setup`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-setup) | `packages/setup` | Ainda não arquivado |
| [`ai-dev-toolkit-pt-br`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-pt-br) | `locales/pt-BR` | Ainda não arquivado |

---

## Contribuindo

Áreas de alto impacto: implementações de referência, refinamento de padrões, melhorias de adapters e docs/traduções. Veja [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licença

[MIT](LICENSE) · Mais contexto: [`CONTEXT.md`](CONTEXT.md) · [`CHANGELOG.md`](CHANGELOG.md) · [`BACKLOG.md`](BACKLOG.md)
