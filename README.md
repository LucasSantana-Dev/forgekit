[English](README.md) | [Português](README.pt-BR.md)

# Forge Kit

**Ship faster with AI: battle-tested rules, skills, and workflows for every major coding agent.**

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Latest Release](https://img.shields.io/github/v/release/LucasSantana-Dev/forgekit)](https://github.com/LucasSantana-Dev/forgekit/releases)

**Works with:** Claude Code · Cursor · Windsurf · Codex · Copilot · Zed · VSCode · Kimi Code · OpenCode

**Browse everything at [forgekit.lucassantana.tech](https://forgekit.lucassantana.tech/)**: searchable catalog of every skill, agent, hook, MCP server, and collection, with per-entry install commands.

---

## Quick start

**Option 1, one rule file (30 seconds).** Copy a convention file into your project; your agent follows it immediately:

```bash
git clone https://github.com/LucasSantana-Dev/forgekit.git && cd forgekit
cp packages/core/rules/CLAUDE.md ~/my-project/CLAUDE.md   # Claude Code / OpenCode
```

Other tools: `.cursorrules` (Cursor), `.windsurfrules` (Windsurf), `AGENTS.md` (Codex), `COPILOT.md` (Copilot); all in [`packages/core/rules/`](packages/core/rules/).

**Option 2, install a single catalog entry.** From the root of the clone above, use Node.js 22+ and pnpm 9.12.0 to build the CLI and install an example skill.

```bash
pnpm --filter forge-kit install --frozen-lockfile --ignore-scripts
pnpm run cli:build
node packages/cli/dist/index.js install prompting-discipline
```

You can skip copying the rule file. Replace `prompting-discipline` with another skill ID from the [catalog](https://forgekit.lucassantana.tech/). Run only the last command for subsequent installs.

For gateway setup from the repository root, run `node --env-file=infra/gateway/.env packages/cli/dist/index.js setup claude-code` after [preparing the gateway](docs/guides/installing.md#mode-b--via-the-local-gateway-advanced).

**Option 3, full toolkit (one command).** Rules, skills, hooks, and MCP config for every detected tool:

```bash
FORGE_KIT_DIR=./packages/core/kit sh packages/core/kit/install.sh --profile standard
```

Flags (`--tools`, `--dry-run`, `--status`, `--uninstall`), profiles, and the interactive wizard (`setup.sh`) are covered in the [install guide](docs/guides/installing.md).

---

## What's inside

| Component | Count | Browse |
| --- | --- | --- |
| Skills | 125 | [catalog](https://forgekit.lucassantana.tech/skills/) · [`packages/catalog/catalog/skills/`](packages/catalog/catalog/skills/) |
| Hooks | 28 | [catalog](https://forgekit.lucassantana.tech/hooks/) |
| Agents | 22 | [catalog](https://forgekit.lucassantana.tech/agents/) |
| MCP servers | 22 | [catalog](https://forgekit.lucassantana.tech/servers/) |
| Collections | 21 | [catalog](https://forgekit.lucassantana.tech/collections/) |
| Playbook patterns | 33 | [`packages/core/patterns/`](packages/core/patterns/) |
| Tools | 14 | [catalog](https://forgekit.lucassantana.tech/tools/) |
| Drop-in rule files | 9 | [`packages/core/rules/`](packages/core/rules/) |

Everything ships with pt-BR translations ([`locales/pt-BR/`](locales/pt-BR/)).

---

## How it works

```
forgekit/
├── apps/web              # Astro catalog site
├── packages/catalog      # Catalog source + validation
├── packages/cli          # forge-kit CLI
├── packages/setup        # Machine bootstrap
├── packages/core         # Rules, skills, patterns, agents, kit installer
└── locales/pt-BR         # Portuguese mirror
```

Agents execute in gated phases (`PLAN → IMPLEMENT → VERIFY → REVIEW → SECURE → COMMIT`), auto-fixing lint/type/test failures, and always pausing for destructive actions (deploys, migrations, force pushes). Specialist agents route by domain and reference model *tiers* (`sonnet`/`opus`/`fable`), so you can swap providers without touching definitions. Details: [primitives](docs/guides/primitives.md) · [agents vs skills](docs/guides/agents-vs-skills.md) · [tool matrix](docs/guides/tool-matrix.md).

---

## Companion projects

Discover individual building blocks in ForgeKit. For a portable, versioned coding setup, use [ShareKit](https://github.com/LucasSantana-Dev/sharekit) to preview, install, update, and roll back a [ShareKit Profile](https://github.com/LucasSantana-Dev/sharekit-profile). Start with `npx @lucassantana/sharekit preview LucasSantana-Dev`; review and explicitly opt into executable hooks before installing them. Install a profile through one distribution method to avoid duplicate hooks.

For source-cited local memory and code retrieval, configure [LoreKite](https://github.com/LucasSantana-Dev/lorekite) with your own sources. The [rag-index catalog entry](https://forgekit.lucassantana.tech/servers/rag-index/) keeps the `sqlrecall-mcp` command for compatibility with both LoreKite and SQLRecall. Install and start LoreKite separately.

Try the [opt-in offline ecosystem smoke demo](examples/ecosystem-smoke/README.md) with trusted local snapshots and a synthetic corpus.

**Transfer unfinished work.** Explicitly request `knowledge-loop --v1` to prepare a handoff or `resume --v1` to receive it. The [ShareKit Profile guide](https://github.com/LucasSantana-Dev/sharekit-profile/blob/23f1d3616fe95f088df470b21467a3d492649f49/claude/skills/handoff/references/v1.md) covers `handoff.v1`, including recovery after a lost response. Default workflows stay unchanged.

For an explicitly selected decision, use the [manual memory.v1 citation guide](https://github.com/LucasSantana-Dev/sharekit-profile/blob/23f1d3616fe95f088df470b21467a3d492649f49/claude/skills/handoff/references/memory.md) from that trusted Profile checkout. Compare the cited and effective versions at two UTC instants before ACK. Pause on changes or missing evidence.

Use an explicitly authorized MCP server bound to the verified checkout, client and workspace, or the CLI with a private database and explicit layer, project and workspace. Keep tokens out of transcripts and logs. Structured MCP is disabled on Windows. Without a private adapter, exchange redacted JSON or Markdown manually, with no lease or exclusive claim.

Optional source pin for handoff only, in a separate virtual environment (no PyPI release required).

```bash
python -m pip install 'lorekite[handoff] @ git+https://github.com/LucasSantana-Dev/lorekite.git@650ae42cb05af663b3c9d6ef295af71d02187b69'
```

---

## Guides

- **New here:** [10-minute start](docs/guides/ten-minute-start.md) · [pick your first tool](docs/guides/pick-your-first-tool.md) · [getting started](docs/guides/getting-started.md)
- **Adopting:** [beginner path](docs/guides/adoption-beginner.md) · [advanced path](docs/guides/adoption-advanced.md) · [for teams](docs/guides/for-teams.md)
- **Operating:** [installing](docs/guides/installing.md) · [local models](docs/guides/local-models.md) · [MCP servers](docs/guides/mcp-servers.md) · [secret hygiene](docs/guides/secret-hygiene.md)
- **Maintaining this repo:** [maintenance & quality gates](docs/guides/maintenance.md) · [troubleshooting](docs/guides/troubleshooting.md)

---

## Ecosystem heritage

Forge Kit consolidates four formerly-separate repos; retired ones are archived read-only with a pointer back here.

| Repo | Now lives at | Status |
| --- | --- | --- |
| `ai-dev-toolkit` | this repo | Renamed to `forgekit` on 2026-04-25 |
| [`ai-dev-toolkit-library`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-library) | `packages/catalog`, `packages/cli`, `apps/web`, `infra/gateway` | Archived 2026-08-13 (pre-archive commit `8d9ead5`) |
| [`ai-dev-toolkit-setup`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-setup) | `packages/setup` | Not yet archived |
| [`ai-dev-toolkit-pt-br`](https://github.com/LucasSantana-Dev/ai-dev-toolkit-pt-br) | `locales/pt-BR` | Not yet archived |

---

## Contributing

High-impact areas: reference implementations, pattern refinements, adapter improvements, and docs/translations. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

[MIT](LICENSE) · More context: [`CONTEXT.md`](CONTEXT.md) · [`CHANGELOG.md`](CHANGELOG.md) · [`BACKLOG.md`](BACKLOG.md)
