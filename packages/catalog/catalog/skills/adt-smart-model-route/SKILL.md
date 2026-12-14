---
name: smart-model-route
description: Auto-classify prompt complexity via Sonnet (with heuristic fallback) and inject model routing hints for Agent tool calls. Wired as a UserPromptSubmit hook — fires on every prompt, routes low and standard tasks to Sonnet, complex to Sonnet with thorough reasoning, and critical (security/arch/migrations) to Opus, with Fable for apex reasoning. Haiku is retired. Handles model selection, for example choose model by task complexity.
triggers:
  - smart model routing
  - model selection
  - route by complexity
  - choose model
  - auto model
  - task complexity
---

# Smart Model Route

Classifies each incoming prompt and injects a `systemMessage` telling the AI which model to pass to `Agent` tool calls and what reasoning depth to use. Uses Sonnet for classification when `ANTHROPIC_API_KEY` is available; otherwise falls back to keyword heuristics.

## How It Works

1. `UserPromptSubmit` hook fires on every prompt
2. Sends prompt to `claude-sonnet-5-5` with a classification system prompt
3. Returns `low | medium | high | critical`
4. Injects a `[AUTO:sonnet]` or `[AUTO:heuristic]` system message for non-medium tasks
5. Claude uses this to calibrate reasoning depth and `model:` parameter on Agent calls

## Classification Rules

| Level | Signals | Agent model |
|-------|---------|-------------|
| **low** | Search, grep, read, git status, quick questions, <20 words | `claude-sonnet-5-5` |
| **medium** | Standard coding, bug fixes, typical tasks (default) | `claude-sonnet-5-5` (env) |
| **high** | Implement, refactor, debug, optimize, PR review, >15 words | `claude-sonnet-5-5` |
| **critical** | Security, OAuth, CVE, arch decisions, prod deploys, migrations | `claude-opus-5-5` |

## Installation

1. Copy `complexity-classifier.sh` to `~/.claude/hooks/`
2. Make it executable: `chmod +x ~/.claude/hooks/complexity-classifier.sh`
3. Add to `settings.json`:

```json
"UserPromptSubmit": [{
  "matcher": "*",
  "hooks": [{
    "type": "command",
    "command": "/path/to/hooks/complexity-classifier.sh",
    "timeout": 5
  }]
}]
```

4. To enable Sonnet-based classification (vs heuristic fallback):

```json
"env": {
  "ANTHROPIC_API_KEY": "your-key"
}
```

Or to route through a local LiteLLM / Ollama proxy (set these to your own host + key):

```json
"env": {
  "ANTHROPIC_API_KEY": "${LITELLM_MASTER_KEY}",
  "ANTHROPIC_BASE_URL": "http://<your-litellm-host>:4000"
}
```

## Using in Agent Calls

Once the hook is active, Claude reads the injected hint and applies it:

```python
# For clearly simple tasks (Haiku is retired; Sonnet is the floor)
Agent(model="sonnet", prompt="search for all TODO comments")

# For complex tasks (override default)
Agent(model="opus", prompt="design the auth architecture for multi-tenant SaaS")
```

## Session Model Override

For architecture or security sessions, switch the main model:

```
/model claude-opus-5-5
```

Switch back when done:

```
/model claude-sonnet-5-5
```

## Dependencies

- `anthropic` Python SDK (for Sonnet classification): `pip install anthropic`
- Heuristic fallback requires no dependencies
