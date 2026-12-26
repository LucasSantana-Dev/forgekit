---
id: codex-parity
title: Codex–Claude Parity Setup
description: Bring an OpenAI Codex CLI installation into full parity with Claude Code on the same machine — share the skill catalog via symlink, mirror per-project memory into the repo, add a composite-first principle to AGENTS.md, and verify the shared RAG index works from both tools.
tags:
- best-practice
- ai-dev-toolkit
- codex
- claude-code
- setup
source:
  path: ai-dev-toolkit/packages/catalog/catalog/docs/codex-parity.md
  license: MIT
translations:
  pt-BR:
    title: Setup de Paridade Codex–Claude
    description: Coloque uma instalação do OpenAI Codex CLI em paridade total com o Claude Code na mesma máquina — compartilhe o catálogo de skills via symlink, espelhe a memória por projeto dentro do repo, adicione um princípio composite-first ao AGENTS.md, e verifique que o índice RAG compartilhado funciona dos dois lados.
---

# Codex–Claude Parity Setup

> Goal: a Codex CLI session in any repo behaves like a Claude Code session there — same skills, same project memory, same composite-skill routing, same RAG recall.

## Why parity matters

When you switch between Claude Code and Codex on the same workstation, a parity gap creates friction:

- A skill that works in one tool is invisible to the other.
- Project memory written from one tool isn't read by the other on session start.
- A composite skill (`/merge-confidently`, `/ship-it`, `/research-and-decide`) fires in Claude but Codex falls back to running sub-skills individually, breaking the auto-chain contract.
- A `rag_query` recall hits in Claude but Codex's MCP isn't wired the same way.

Each gap forces context re-discovery and wastes tokens. Parity closes them with four pieces of plumbing that each take ten minutes.

## The four pieces

### 1. Share the skill catalog

`~/.codex/skills` becomes a symlink to `~/.agents/skills` (or vice versa — pick whichever you've already invested in). Both tools then enumerate the exact same SKILL.md files.

```bash
# One-shot fold + symlink (back up first)
mkdir -p ~/.agents/skills/_imported-backup
cp -R ~/.codex/skills/. ~/.agents/skills/_imported-backup/

# Move any codex-only skills you want to keep into ~/.agents/skills/
# (each skill should be its own directory with a SKILL.md at minimum)

mv ~/.codex/skills ~/.codex/skills.pre-symlink-bak
ln -s ~/.agents/skills ~/.codex/skills
```

Verify:

```bash
find ~/.codex/skills -maxdepth 2 -name SKILL.md | wc -l
```

The count should match `find ~/.agents/skills -maxdepth 2 -name SKILL.md | wc -l`.

### 2. Mirror per-project memory

Claude Code stores per-project memory at `~/.claude/projects/<slug>/memory/`. Codex's startup sequence inspects `<repo>/.agents/memory/` instead. Bridge them with symlinks inside the repo, gitignored:

```bash
cd <repo>
mkdir -p .agents/memory
for f in ~/.claude/projects/<slug>/memory/*.md; do
  ln -s "$f" .agents/memory/$(basename "$f")
done

# Confirm .agents/ is gitignored
grep -q '^\.agents/' .gitignore || echo '.agents/' >> .gitignore
```

Now both tools load the same `MEMORY.md` index and the same individual memory files. Edits propagate immediately because symlinks resolve to the canonical Claude path.

### 3. Add the composite-first principle to AGENTS.md

`AGENTS.md` is to Codex what `CLAUDE.md` is to Claude Code. Without an explicit directive, Codex will split user intent into individual sub-skills instead of using composites.

Add a section like this to `~/.codex/AGENTS.md`:

```markdown
<!-- section: composite-first -->
## Composite-first principle (mandatory)

When the user's intent matches a composite skill, ALWAYS invoke the composite — never the individual sub-skills.

The full trigger map lives in `~/.agents/skills/standards/skill-auto-invoke.md`. Composites take precedence over individual skills:

- "merge this PR" → `/merge-confidently` (NOT `/ship`, `/pr-merge-readiness`, `/ci-watch` separately)
- "test suite is bad" → `/fix-the-suite`
- "deploy to prod" → `/ship-it`
- "build this page" → `/repaint`
- "should we use X or Y" → `/research-and-decide`
- "prod is down" → `/production-incident`
- "audit my site" → `/seo-a11y-audit`

Bailing out of a composite at one of its phases violates the contract — the composite exists specifically to enforce the chain.
<!-- /section -->
```

Verify by asking Codex `"merge this PR"` — it should propose `/merge-confidently`, not `/ship` + `/ci-watch` separately.

### 4. Verify the shared RAG index

Both tools should query the same [sqlrecall](https://github.com/LucasSantana-Dev/sqlrecall) corpus (formerly Shelfmark). Use Git and Python 3.10+ on the machine running the MCP servers. Keep the checkout in place for the editable install. In a POSIX shell, run the following for a new installation.

```bash
git clone https://github.com/LucasSantana-Dev/sqlrecall.git &&
cd sqlrecall &&
python3 -m venv .venv &&
. .venv/bin/activate &&
python -m pip install -e . &&
sqlrecall-build --help # creates a starter sources.yaml on a fresh setup
```

Review your sources before running the build.

```bash
# Edit ~/.sqlrecall/sources.yaml (or the configured RAG_HOME) to select your sources.
sqlrecall-build
sqlrecall-query --fast "a known topic in one of your indexed files"
```

The first build downloads the embedding model. Once the model is cached, configure the server in `~/.codex/config.toml` (keep the existing catalog ID `rag-index`). Back up any existing block before changing it.

```toml
[mcp_servers.rag-index]
command = "sqlrecall-mcp"
args = []

[mcp_servers.rag-index.env]
HF_HUB_OFFLINE = "1"
TRANSFORMERS_OFFLINE = "1"
```

If the MCP host cannot find `sqlrecall-mcp` on its PATH, use the absolute path printed by `command -v sqlrecall-mcp` in the activated shell. Configure Claude Code to use the same sqlrecall installation and index using its [MCP server instructions](https://github.com/LucasSantana-Dev/sqlrecall#mcp-server-agent-integration); if you use a custom `RAG_HOME`, set it consistently for the build and both MCP clients. Review sources and client-layer isolation before sharing the index.

From inside Codex, invoke `rag_query` with a known-good query and confirm the corresponding file and source citation appear in the top results. Repeat in Claude Code. Older ForgeKit hooks and skills that refer to the frozen RAG snapshot's executable paths do not automatically migrate with this MCP configuration.

If registering through `forge-kit add-server rag-index`, install the executable, cached model and index in the gateway runtime. Export optional `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1` in the shell issuing that command after the model is cached: the CLI forwards those values to the registered upstream.

## Project-scoped vs global memory priority

Once `.agents/memory/` exists, AGENTS.md should instruct Codex to read it **before** the global memory index:

```markdown
## User Context
Read memory in this order — project-scoped first, global second:

1. `./.agents/memory/MEMORY.md` (if present in CWD)
2. `~/.claude/projects/-Users-<you>/memory/MEMORY.md` (fallback)
```

Without the explicit ordering, Codex tends to surface global memory hits first, missing the more relevant project-scoped entries.

## Verification checklist

After all four pieces land, from a fresh Codex session in your repo:

| Check | Expected |
|-------|----------|
| `ls ~/.codex/skills \| wc -l` | matches `ls ~/.agents/skills \| wc -l` |
| `readlink ~/.codex/skills` | points to your shared skill directory |
| `ls .agents/memory/` (in the repo) | shows symlinks to the Claude memory files |
| `grep -c 'composite-first' ~/.codex/AGENTS.md` | ≥ 1 |
| Ask Codex `"merge this PR"` | proposes `/merge-confidently` |
| Ask Codex a recall question | answer cites a `.agents/memory/` file |

## Rollback

Each piece is independently reversible:

```bash
# Skills
rm ~/.codex/skills && mv ~/.codex/skills.pre-symlink-bak ~/.codex/skills

# Project memory
find .agents/memory -type l -delete

# AGENTS.md
cp ~/.codex/AGENTS.md.bak-<timestamp> ~/.codex/AGENTS.md
```

If the RAG MCP block was new, remove the `[mcp_servers.rag-index]` block and its environment subsection from `config.toml` to revert it. If you replaced a legacy configuration, restore your saved block instead. Neither action deletes the sqlrecall index.

## When NOT to use this pattern

- You're only ever in one tool. Don't add Codex parity if you never run Codex.
- Your machine is shared and you don't want both tools reading the same secrets. Memory files can contain sensitive context — review what `.agents/memory/` resolves to before symlinking.
- Your skill catalog is small enough (<20 entries) that maintaining two copies costs less than the parity setup.

Otherwise: this pattern saves hours of duplicated work and prevents the slow drift where one tool quietly becomes more capable than the other.
