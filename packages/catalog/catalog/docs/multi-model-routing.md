---
id: multi-model-routing
title: Multi-Model Routing
description: Using a frontier model for every task wastes money and time. Using a
  weak model for hard tasks wastes your time fixing its output. The optimal strategy
  routes tasks to the right capability tier.
tags:
- skill-md
- claude
- testing
- agents
source:
  path: ai-dev-toolkit/packages/core/patterns/multi-model-routing.md
  license: MIT
translations:
  pt-BR:
    title: Roteamento Multi-Modelo
    description: Usar um modelo frontier para toda tarefa desperdiça dinheiro e tempo.
      Usar um modelo fraco para tudo degrada qualidade. Rode o request ao modelo certo.
---
> Use the cheapest model that can do the job. Escalate only when needed.

## The Problem

Using a frontier model for every task wastes money and time. Using a weak model for hard tasks wastes your time fixing its output. The optimal strategy routes tasks to the right capability tier.

## The Pattern

### Three-Tier Routing

| Tier | Use For | Examples |
|------|---------|---------|
| **Fast** (Sonnet on Claude; GPT-5.4 mini, Flash elsewhere) | Simple edits, formatting, config changes, file renames, quick lookups | Fix a typo, rename a variable, update a dependency version |
| **Standard** (Sonnet, GPT-5.4, Pro) | Implementation, debugging, refactoring, test writing | Build a feature, fix a bug, write tests, code review |
| **Deep** (Opus, GPT-5-Codex, Deep Research) | Architecture design, cross-system impact, complex debugging, planning | Design an API, analyze a race condition, plan a migration |

### Routing Heuristics

**Route to Fast when:**
- The task is mechanical (formatting, renaming, moving)
- The output is easily verified (linting, type errors)
- The context is small (<5 files)
- You could do it yourself in 2 minutes

**Route to Standard when:**
- The task requires understanding business logic
- Multiple files need coordinated changes
- Tests need to be written or fixed
- The output needs code review

**Route to Deep when:**
- The decision has cross-repo impact
- Multiple valid approaches exist and the tradeoffs matter
- The problem requires reasoning across >10 files
- You're planning, not implementing

### Cost Math

| Tier | Relative Cost | Speed |
|------|--------------|-------|
| Fast | 1x | Instant |
| Standard | 5-10x | Fast |
| Deep | 20-50x | Slow |

A typical day might be: 70% Fast, 25% Standard, 5% Deep.

## Tool-Specific Mapping

| Tier | Claude | OpenAI | Google |
|------|--------|--------|--------|
| Fast | Sonnet 5.5 (Haiku retired 2026-09-17) | GPT-5.4 mini | Flash 2.5 |
| Standard | Sonnet 5.5 | GPT-5.4 | Pro 2.5 |
| Deep | Opus 5.5 (Fable 5.2 for apex reasoning) | GPT-5-Codex | Deep Research |

## Implementation

### Agent Definitions

Define named agents with fixed model assignments:

```json
{
  "agents": {
    "fast": { "model": "fast-tier", "tools": ["read", "write", "edit", "bash"] },
    "primary": { "model": "standard-tier", "tools": ["all"] },
    "architect": { "model": "deep-tier", "tools": ["all"] }
  }
}
```

### Tool Allocation

Not every agent needs every tool:
- **Fast**: Core only (read, write, edit, bash, glob, grep)
- **Standard**: All tools including web fetch, task management
- **Deep**: All tools — the cost is in reasoning, not tool calls

### Anti-Patterns

- **Always-Opus syndrome**: Using the most expensive model for everything "just to be safe"
- **Penny-wise routing**: Using Fast for tasks that clearly need Standard, then spending 3x the tokens fixing the output
- **No routing at all**: One model, one agent, one price for everything
- **Ignoring sub-agents**: Claude Code spawns sub-agents for compaction and background work — they use your default model unless you override `CLAUDE_CODE_SUBAGENT_MODEL`

## Sub-Agent Routing

Claude Code sub-agents (background compaction, parallel task agents) default to the same model as the main session. This is wasteful — sub-agents do summarization and simple coordination, not complex reasoning.

**Override in `settings.json` `env` block:**

```json
{
  "env": {
    "CLAUDE_CODE_SUBAGENT_MODEL": "claude-sonnet-5-5"
  }
}
```

`bash packages/core/tools/setup-claude-code.sh` sets this automatically.

Expected savings: 60-80% on sub-agent costs with no quality impact on main session work.

## Claude Code Router (CCR)

[CCR](https://github.com/musistudio/claude-code-router) is a local proxy for Claude Code that
routes requests to different models based on request slot type.

**Slots:**

| Slot | Triggered by | Recommended model |
|------|-------------|-------------------|
| `default` | Interactive work | Sonnet |
| `background` | Auto-compaction, sub-agents | Sonnet |
| `think` | Complex reasoning tasks | Opus |
| `longContext` | Conversations > threshold | Opus |

**Minimal preset** (`~/.claude-code-router/presets/<name>/manifest.json`):

```json
{
  "name": "my-preset",
  "PORT": 3456,
  "Providers": [
    {
      "name": "anthropic",
      "api_base_url": "https://api.anthropic.com/v1/messages",
      "api_key": "$ANTHROPIC_API_KEY",
      "models": ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-2"],
      "transformer": { "use": ["Anthropic"] }
    }
  ],
  "Router": {
    "default": "anthropic,claude-sonnet-5-5",
    "background": "anthropic,claude-sonnet-5-5",
    "think": "anthropic,claude-opus-5-5",
    "longContext": "anthropic,claude-opus-5-5",
    "longContextThreshold": 120000
  }
}
```

**Use:**
```bash
npm install -g @musistudio/claude-code-router
ccr my-preset start
eval "$(ccr activate)"   # sets ANTHROPIC_BASE_URL for current shell
claude
```

CCR and `CLAUDE_CODE_SUBAGENT_MODEL` are complementary — CCR handles slot routing for the main session flow, `CLAUDE_CODE_SUBAGENT_MODEL` handles agent spawning.
