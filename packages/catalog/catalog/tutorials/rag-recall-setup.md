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
    id: adt-rag-index-rebuild
translations:
  pt-BR:
    title: "Configurar RAG recall na sua sessão do Claude Code"
    description: "Como instalar e configurar o conjunto de skills adt-rag para que o Claude recupere conhecimento do projeto sem reler arquivos a cada prompt."
---

## Overview

ForgeKit provides the setup instructions. The sqlrecall MCP server searches your local index and returns source citations to Claude Code.

This tutorial covers:
1. Installing the RAG and index setup skills
2. Indexing your project
3. Checking retrieval in a prompt
4. Summarizing the relevant files with citations

## Prerequisites

- Claude Code CLI installed (`npm i -g @anthropic-ai/claude-code`)
- A project with at least a few source files or docs

---

## Step 1 — Install the skills

[Build the CLI](https://github.com/LucasSantana-Dev/forgekit/blob/main/packages/cli/README.md#install) with Node.js 22+ and pnpm 9.12.0. Run these commands from the ForgeKit root.

```bash
node packages/cli/dist/index.js install adt-rag
node packages/cli/dist/index.js install adt-rag-index-rebuild
```

Each command copies the skill markdown into `~/.claude/skills/`.

Verify:
```bash
ls ~/.claude/skills/ | grep rag
```

You should see the directories `adt-rag` and `adt-rag-index-rebuild`.

---

## Step 2 — Index your project

Follow the public sqlrecall steps in `~/.claude/skills/adt-rag-index-rebuild/SKILL.md`. Stop at “Stop here for sqlrecall” in that guide. Select your project in `sources.yaml`, run `sqlrecall-build` in the activated environment and verify a known phrase. Connect [sqlrecall-mcp](https://github.com/LucasSantana-Dev/sqlrecall#mcp-server-agent-integration) to Claude Code.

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

## Step 4 — Summarize the evidence for a task

In the same Claude Code session, adapt this prompt to a task in your project.

```text
Use rag_query to find the payment flow and its tests. Summarize the
relevant code and cite the returned file paths for each claim.
Flag any missing evidence before suggesting changes.
```

Open a cited file and check that it supports the summary. If the results are sparse, try a specific function name from your project.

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
- Repeat the cited query after reindexing to check that the results reflect your changes
