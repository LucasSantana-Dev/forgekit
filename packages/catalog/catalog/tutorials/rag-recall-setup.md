---
id: rag-recall-setup
title: "Set up RAG recall in your Claude Code session"
description: "How to install and configure the adt-rag skill suite so Claude can retrieve project knowledge without re-reading files on every prompt."
tags:
  - rag
  - skill-md
  - setup
difficulty: beginner
time_estimate: "~10 min"
relates_to:
  - kind: skill
    id: adt-rag
  - kind: skill
    id: adt-rag-context-pack
translations:
  pt-BR:
    title: "Configurar RAG recall na sua sessão do Claude Code"
    description: "Como instalar e configurar o conjunto de skills adt-rag para que o Claude recupere conhecimento do projeto sem reler arquivos a cada prompt."
---

## Overview

The `adt-rag` skill suite gives Claude persistent memory across prompts in a session. Instead of re-reading the same files repeatedly, Claude retrieves relevant context from a local vector index — keeping your context window lean and responses faster.

This tutorial covers:
1. Installing the three RAG skills
2. Indexing your project
3. Checking retrieval in a prompt
4. Packing context for a dense, focused session

## Prerequisites

- Claude Code CLI installed (`npm i -g @anthropic-ai/claude-code`)
- A project with at least a few source files or docs

---

## Step 1 — Install the skills

[Build the CLI](https://github.com/LucasSantana-Dev/forgekit/blob/main/packages/cli/README.md#install) with Node.js 22+ and pnpm 9.12.0. Run these commands from the ForgeKit root.

```bash
node packages/cli/dist/index.js install adt-rag
node packages/cli/dist/index.js install adt-rag-index-rebuild
node packages/cli/dist/index.js install adt-rag-context-pack
```

Each command copies the skill markdown into `~/.claude/skills/`.

Verify:
```bash
ls ~/.claude/skills/ | grep rag
```

You should see the directories `adt-rag`, `adt-rag-index-rebuild` and `adt-rag-context-pack`.

---

## Step 2 — Index your project

Follow the public sqlrecall steps in `~/.claude/skills/adt-rag-index-rebuild/SKILL.md`. Select your project in `sources.yaml`, run `sqlrecall-build` in the activated environment and verify a known phrase. Connect [sqlrecall-mcp](https://github.com/LucasSantana-Dev/sqlrecall#mcp-server-agent-integration) to Claude Code.

---

## Step 3 — Use recall in a prompt

Open Claude Code in your project:

```bash
cd my-project
claude
```

Then in a prompt:

```
Use rag_query to explain the auth middleware and cite the source files.
```

Claude retrieves the most relevant files from the index and answers without reading every source file.

---

## Step 4 — Pack context for a focused session

Before starting a complex task, run:

```
/adt-rag-context-pack Refactor the payment flow
```

Claude builds a dense context pack — a ranked summary of the files most relevant to the task — and loads it into the session. This reduces back-and-forth for tasks that touch multiple files.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `index not found` error | Check your configured sources and run `sqlrecall-build` |
| Stale results after big refactor | Re-run the index command |
| Index too large | Narrow the sources in `sources.yaml` |

---

## Next steps

- Combine with `adt-context` to give Claude a curated view of the codebase before indexing
- Use `adt-rag-context-pack` at the start of each new session for long-running projects
