# Claude Code Implementation

Comprehensive reference implementation of AI Dev Toolkit patterns for [Claude Code](https://claude.com/claude-code).

## Overview

Claude Code is Anthropic's official CLI and VSCode extension for Claude. It excels at:

- Deep codebase exploration with built-in search tools
- Persistent memory across sessions
- Extensibility via MCP servers, skills, and hooks
- Multi-model routing (Fable, Opus, Sonnet)
- Tool-calling workflow with confirmation gates

This implementation shows how to apply the toolkit patterns to Claude Code's architecture.

The stable parts of Claude Code guidance are:

- `CLAUDE.md` for repository behavior
- hierarchical `settings.json` files for actual tool config
- hooks for guardrails and automation
- a small always-on plugin set
- project-local memory and context files

Keep model names and plugin choices in config. Keep workflow rules in `CLAUDE.md`.

## Quick Start

```bash
# Install (macOS/Linux)
curl -fsSL https://claude.com/install.sh | sh

# Initialize project
cd your-project
cp implementations/claude-code/example-claude-md.md CLAUDE.md

# Setup memory structure
mkdir -p ~/.claude/projects/$(pwd | sed 's/\//-/g')/memory
echo "# Memory Index" > ~/.claude/projects/$(pwd | sed 's/\//-/g')/memory/MEMORY.md

# Add starter settings (optional)
mkdir -p .claude
cp implementations/claude-code/settings.project.example.json .claude/settings.json
cp implementations/claude-code/settings.user.example.json ~/.claude/settings.json

# Start session
claude
```

## Settings Hierarchy

Claude Code's official configuration surface is hierarchical:

- `~/.claude/settings.json` for global settings
- `.claude/settings.json` for project-shared settings
- `.claude/settings.local.json` for local project settings that should not be committed

Use `/config` inside Claude Code when you want to inspect or change settings interactively.

Best practice:

- keep global settings minimal
- put team-shared behavior in project `CLAUDE.md`
- put risky experiments in `.claude/settings.local.json`
- keep hooks, permissions, plugins, attribution, and model overrides in `settings.json`

Starter templates:

- [settings.user.example.json](./settings.user.example.json)
- [settings.project.example.json](./settings.project.example.json)

## oh-my-claudecode Compatibility

Use [oh-my-claudecode.md](./oh-my-claudecode.md) as the ownership boundary when combining
`forge-kit` with oh-my orchestration.

`forge-kit` can install this reference to `~/.claude/oh-my-claudecode.md` with:

```bash
FORGE_KIT_DIR=./kit sh kit/install.sh --tools claude-code --oh-my-compat
```

## Agent Organizations

The `companies/` directory provides pre-built teams of specialized agents with defined roles,
skills, and routing protocols. These are toolkit-native agent definitions, not Claude-native
subagents by themselves.

```bash
# Export or adapt a toolkit agent into Claude's native subagent format
mkdir -p .claude/agents
cp implementations/claude-code/subagents/react-engineer.md .claude/agents/react-engineer.md
```

Claude subagents are markdown files placed directly in `.claude/agents/` or
`~/.claude/agents/` with Claude-native frontmatter such as `name` and `description`.
Treat `companies/` as the source material and export or adapt it for the target tool.

See
[companies/README.md](../../companies/README.md) for available companies and agent list.

## Context Building

### CLAUDE.md Layering

Claude Code loads `CLAUDE.md` files with directory hierarchy precedence:

```
your-project/
  CLAUDE.md                    # Project-wide rules (always loaded)
  apps/
    web/
      CLAUDE.md                # Web-specific rules (loaded when in apps/web)
  packages/
    ui/
      CLAUDE.md                # UI library rules (loaded when in packages/ui)
```

**Best practices:**

- Root CLAUDE.md: architecture, tech stack, workflow, gotchas
- Subdirectory CLAUDE.md: module-specific conventions, APIs, testing patterns
- Keep under 500 lines per file (Claude Code loads entire file into context)
- Use `@filename` references instead of describing file locations

**Structure template:**

```markdown
# Project Name

## Quick Reference

- Stack: TypeScript, React, Supabase
- Build: `npm run build`
- Test: `npm test`
- Deploy: `npm run deploy`

## Architecture

[2-3 paragraph overview]

## Code Standards

- Functions: <50 lines, cyclomatic complexity <10
- No comments unless required for complex logic
- Prefer composition over inheritance

## Workflow

- Branch: feature/_ or fix/_
- Commit: Conventional Commits format
- Test before PR, lint on pre-commit

## Testing Strategy

- Unit: business logic, edge cases
- Integration: API routes, database interactions
- E2E: critical user paths

## Gotchas

- [Specific issues that waste time]

## Security

- Never commit .env files
- Use secret scanning in CI
```

See [example-claude-md.md](./example-claude-md.md) for full reference.

### Memory System

Claude Code maintains persistent memory at `~/.claude/projects/<path>/memory/`.

**Structure:**

```
~/.claude/projects/-home-user-myproject/
  memory/
    MEMORY.md              # Index file (200 line limit, always loaded)
    architecture.md        # Detailed architectural decisions
    gotchas.md            # Known issues and workarounds
    dependencies.md       # Package-specific notes
    workflows.md          # Common task sequences
```

**MEMORY.md template:**

```markdown
# Memory Index

## Quick Facts

- Last deployed: 2026-03-10
- Current version: v1.2.3
- Active branch: feature/new-auth

## Key Decisions

- [2026-03-10] Switched to Supabase Auth (see architecture.md)
- [2026-03-05] Adopted Conventional Commits (see workflows.md)

## Active Tasks

- [ ] Implement OAuth flow (PR #42)
- [ ] Fix mobile responsiveness (issue #38)

## Gotchas Index

- See gotchas.md for full list
- Husky pre-commit fails on WSL → use HUSKY=0
- Docker build requires 16GB RAM minimum

## Learning

- [Key insights from recent work]

File paths: [link to topic files]
```

**Memory management workflow:**

1. **Session start**: Claude auto-loads MEMORY.md
2. **During work**: Update relevant topic files when you discover new patterns
3. **Session end**: Run `/sync-memories` skill (or manually update MEMORY.md index)
4. **Cleanup**: Keep MEMORY.md under 200 lines, move details to topic files

**Mapping to toolkit patterns:**

- MEMORY.md = [Memory Systems: Session Memory](../../patterns/memory-systems.md#session-memory)
- Topic files = [Memory Systems: Knowledge Base](../../patterns/memory-systems.md#knowledge-base)
- Update workflow = [Memory Systems: Update Protocol](../../patterns/memory-systems.md#update-protocol)

## Hooks

Claude Code hooks are configured in `settings.json`, not by dropping shell scripts into
`~/.claude/hooks/`.

Use hooks for:

- blocking destructive actions
- adding explicit review gates
- logging or notifying after tool use
- lightweight validation that does not silently rewrite user files

The example scripts in [`hooks/`](./hooks/) are starter commands you can wire from
`settings.json`. They read hook payload JSON from stdin and are safe to adapt.

### PreToolUse Hook

Runs **before** Claude executes a tool. Use for:

- Blocking dangerous commands
- Adding confirmation gates
- Rewriting commands before execution (e.g. RTK token compression)
- Injecting environment setup

**Example:** See [hooks/pre-tool-use.sh](./hooks/pre-tool-use.sh)

**Example `settings.json` wiring:**

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "$PROJECT_ROOT/implementations/claude-code/hooks/pre-tool-use.sh"
          }
        ]
      }
    ]
  }
}
```

**Common patterns:**

```text
# Block dangerous operations
deny when command matches destructive patterns

# Warn on destructive git operations
require confirmation or deny when command force-pushes protected branches

# Inject setup
allow only lightweight, explicit setup checks
```

Additional hook events worth knowing:

- `PostToolUse`
- `SessionStart`
- `UserPromptSubmit`
- `SessionEnd`
- `PreCompact`
- `SubagentStop`

Use hooks for guardrails and lightweight automation, not for hiding critical workflow logic that should live in `CLAUDE.md`.

#### RTK: Token-Compressing Hook

[RTK (Rust Token Killer)](https://github.com/rtk-ai/rtk) is a PreToolUse hook that
transparently rewrites Bash commands to pipe output through a Rust binary before it
lands in the context window. 60-90% savings on `git`, `npm`, `ls`, and other
high-volume dev commands.

**Install and wire (macOS):**

```bash
brew install rtk
rtk init -g   # installs hook + patches settings.json
```

## Plugin and Tool Surface

Keep the always-on surface small.

A strong default is:

- core Claude features
- a small number of high-value plugins
- project-local hooks
- project-local memory

Prefer on-demand skills and temporary tool activation over a large permanently enabled plugin set. This reduces noise, cost, and unexpected behavior drift.

## High-Value Settings to Document Explicitly

The most important Claude settings to standardize are:

- `permissions`
- `hooks`
- `statusLine`
- `enabledPlugins`
- `extraKnownMarketplaces`
- `modelOverrides`
- `attribution`

Useful environment-driven overrides:

- `CLAUDE_CODE_SUBAGENT_MODEL`
- any project-specific env var needed by hooks or MCP servers

Keep the team guidance generic in `CLAUDE.md`, and keep machine-specific choices in
`settings.json`.

## Subagents

Claude Code subagents should be treated as a scaling tool, not the default for every task.

Use subagents when:

- tasks are independent
- the write surfaces are disjoint
- the main agent can continue useful work in parallel

Avoid subagents when:

- the next step is blocked on the answer
- the task is tightly coupled to the current local context
- orchestration overhead exceeds the value of parallelism

**Install and wire (Linux):**

```bash
curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
rtk init -g
```

**Verify:**

```bash
rtk --version   # rtk 0.x.x
rtk gain        # shows cumulative token savings
```

The hook uses an exit-code protocol: exit 0 = rewrite+allow, exit 1 = pass through
unchanged, exit 2 = deny (let Claude Code handle), exit 3 = rewrite+prompt user.
Commands RTK doesn't know how to compress pass through at exit 1 with zero overhead.

### PostToolUse Hook

Runs **after** tool execution. Use for:

- Running non-mutating checks
- Validating outputs
- Logging/metrics

**Example:** See [hooks/post-tool-use.sh](./hooks/post-tool-use.sh)

**Example `settings.json` wiring:**

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "$PROJECT_ROOT/implementations/claude-code/hooks/post-tool-use.sh"
          }
        ]
      }
    ]
  }
}
```

**Important gotchas:**

- PostToolUse hooks that modify files can create edit loops
- Prefer notify, lint, or log behavior over hidden edits
- For multi-file bulk edits, keep hooks lightweight or disable them temporarily

**Mapping to toolkit patterns:**

- PreToolUse = [Agent Gotchas](../../patterns/agent-gotchas.md)
- PostToolUse = [Workflow Best Practices](../../best-practices/workflow.md)

## Skills

Skills are reusable AI workflows defined in markdown files.

**Structure:**

```markdown
---
name: skill-name
description: What this skill does
triggers:
  - keyword or phrase that suggests this skill
  - another trigger phrase
---

# Skill Instructions

[Detailed instructions for Claude to execute]

## Steps

1. First do X
2. Then do Y
3. Finally Z

## Important Notes

- [Constraints or gotchas]
```

**Location:** `~/.claude/skills/` (global) or `.claude/skills/` (project-local)

**Examples:**

- [skills/verify.md](./skills/verify.md) - Quality gate (lint, type-check, test, build)
- [skills/ship.md](./skills/ship.md) - Git workflow skill

**Best practices:**

- Keep skills focused (one workflow per skill)
- Include error handling instructions
- Specify success criteria
- Document prerequisite tools/setup

**Creating custom skills:**

````markdown
---
name: deploy-staging
description: Deploy current branch to staging environment
triggers:
  - deploy to staging
  - staging deployment
---

# Deploy to Staging

## Prerequisites

Check that:

1. All tests pass (`npm test`)
2. No uncommitted changes (`git status`)
3. Current branch is pushed to remote

## Steps

1. **Build production bundle**
   ```bash
   npm run build
   ```
````

2. **Deploy to Vercel staging**

   ```bash
   vercel deploy --prebuilt
   ```

3. **Verify deployment**
   - Check deployment URL works
   - Run smoke tests if available
   - Update MEMORY.md with deployment URL and timestamp

## Success Criteria

- Deployment URL returned
- No build errors
- Staging environment accessible

## Rollback

If deployment fails:

```bash
vercel rollback
```

```

**Mapping to toolkit patterns:**
- Skills = [Task Orchestration: Reusable Workflows](../../patterns/task-orchestration.md#reusable-workflows)
- Skill triggers = [Task Orchestration: Trigger Patterns](../../patterns/task-orchestration.md)

## MCP Server Strategy

Claude Code supports Model Context Protocol servers for extending capabilities.

**Config file locations:**

```
~/.claude/.mcp.json              # Global user-level servers (correct path)
your-project/.mcp.json           # Project-specific servers
```

> **Note:** The correct global config file is `~/.claude/.mcp.json` — not `~/.claude/config.json`
> or `~/.claude/settings.json`. The `mcpServers` key is **not** valid in `settings.json`;
> adding it there will produce a schema validation error at startup.

**Global config example:**

```json
// ~/.claude/.mcp.json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    },
    "tavily": {
      "command": "npx",
      "args": ["-y", "tavily-mcp@latest"],
      "env": {
        "TAVILY_API_KEY": "${TAVILY_API_KEY}"
      }
    }
  }
}
```

**Project config example:**

```json
// your-project/.mcp.json
{
  "mcpServers": {
    "supabase": {
      "command": "npx",
      "args": ["-y", "@supabase/mcp-server"],
      "env": {
        "SUPABASE_URL": "${SUPABASE_URL}",
        "SUPABASE_KEY": "${SUPABASE_KEY}"
      }
    }
  }
}
```

**Recommended global servers:**

- `@modelcontextprotocol/server-github` - GitHub API access
- `tavily-mcp` - Web search
- `@upstash/context7-mcp` - Library documentation lookup

**Recommended per-project:**

- Cloud provider SDKs (Supabase, Vercel, AWS)
- Custom business logic servers
- Domain-specific tools

**Performance tips:**

- Keep total servers under 10 (context overhead)
- Keep total tools under 80 (tool selection accuracy)
- Use project-local `.mcp.json` for environment-specific tools

### Plugin System and Dual Registration

Claude Code's plugin marketplace can also register MCP servers. This creates a
**dual-registration problem** you should be aware of:

- A server added to `.mcp.json` registers as `mcp__<server>__*`
- The same server enabled via a plugin registers as `mcp__plugin_<id>_<server>__*`
- If both exist, every tool appears **twice** in the tool list — doubling context overhead

**Audit your active tools periodically:**

```bash
# List installed plugins and their status
claude plugin list

# Disable a plugin (use marketplace format)
claude plugin disable <plugin-name>@claude-plugins-official

# Check what's in your .mcp.json
cat ~/.claude/.mcp.json
```

**Rule of thumb:** For servers you use constantly (github, tavily, playwright), register
them in `.mcp.json` directly and disable the corresponding plugin. For specialized servers
used occasionally, prefer the plugin marketplace.

### Agent Teams Env Var Warning

If you see `mcp__agents__*` tool names in your session (e.g. `mcp__agents__github__*`),
the `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` environment variable is set. This duplicates
**all** registered MCP tools under an `agents` namespace — adding ~70+ extra tool name
entries to the context window even when no teams are configured.

**Fix:**

```json
// ~/.claude/settings.json — remove this line
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1" // <-- remove
  }
}
```

Only set this if you are actively using the agent teams feature with a configured `teams`
key in `settings.json`.

**Mapping to toolkit patterns:**

- MCP servers = [Context Building](../../patterns/context-building.md)
- Server configuration = [Context Building](../../patterns/context-building.md)

## Multi-Model Routing

Claude Code routes across three live model tiers (Haiku was retired on 2026-09-17):

| Model            | ID               | Use For                                     | Cost (in/out)  | Context |
| ---------------- | ---------------- | ------------------------------------------- | -------------- | ------- |
| claude-sonnet-5-5 | Sonnet 5.5      | Default work, sub-agents, quick checks      | $3/$15         | 200K    |
| claude-opus-5-5  | Opus 5.5         | Complex architecture, deep analysis         | see price page | 1M      |
| claude-fable-5-2 | Fable 5.2        | Apex reasoning (Opus is the fallback)       | see price page | 1M      |

Haiku 4.5 ($1/$5) was retired on 2026-09-17. Route what used to go to Haiku to Sonnet.

**Routing strategy:**

```markdown
## Multi-Model Routing (in CLAUDE.md)

- **Default: Sonnet** - Most development work
- **Use Opus for:**
  - Architectural decisions affecting >3 files
  - Complex debugging requiring deep trace analysis
  - Refactoring with cross-cutting concerns
  - Security-critical code review
- **Use Fable for:**
  - Apex reasoning calls where Opus is not enough (fall back to Opus if unavailable)
- **Keep Sonnet for:**
  - Formatting/linting fixes
  - Simple test generation
  - Documentation updates
```

**Model selection workflow:**

1. Start with Sonnet for general work
2. Switch to Opus if Claude struggles after 2-3 turns
3. Reserve Fable for the hardest reasoning calls, with Opus as the fallback

### Sub-Agent Model Routing

Claude Code spawns sub-agents for background work (compaction, parallel tasks). By default they
use the same model as your main session. Route them to Sonnet automatically:

In `~/.claude/settings.json` (or run `bash tools/setup-claude-code.sh` — it does this for you):

```json
{
  "env": {
    "CLAUDE_CODE_SUBAGENT_MODEL": "claude-sonnet-5-5"
  }
}
```

Expected savings: 60-80% on sub-agent costs with no quality impact on main session work.

### Claude Code Router (CCR)

[CCR](https://github.com/musistudio/claude-code-router) is a local proxy that routes Claude Code
requests to different model slots, enabling finer-grained cost control.

**Install:**

```bash
npm install -g @musistudio/claude-code-router
```

**Preset** (`~/.claude-code-router/presets/<name>/manifest.json`):

```json
{
  "name": "my-preset",
  "PORT": 3456,
  "Providers": [
    {
      "name": "anthropic",
      "api_base_url": "https://api.anthropic.com/v1/messages",
      "api_key": "$ANTHROPIC_API_KEY",
      "models": [
        "claude-sonnet-5-5",
        "claude-opus-5-5",
        "claude-fable-5-2"
      ],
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

Slots: `default` (interactive work), `background` (auto-compaction, sub-agents), `think` (complex reasoning), `longContext` (>120K tokens).

```bash
ccr my-preset start && eval "$(ccr activate)" && claude
```

**Mapping to toolkit patterns:**

- Model routing = [Multi-Model Routing](../../patterns/multi-model-routing.md)
- Cost optimization = [Context Management](../../best-practices/context-management.md)

## Session Workflow

Recommended workflow for effective sessions:

### Session Start

```bash
# 1. Navigate to project
cd ~/projects/myproject

# 2. Start Claude Code
claude

# Claude auto-loads:
# - CLAUDE.md (project root + subdirectory)
# - MEMORY.md (session memory)
# - MCP servers (global + project)

# 3. (Optional) Load specific context
# @path/to/file.ts - File reference
# @**/*.test.ts - Glob pattern
```

**Automatic checks** (via skill or manual):

- Check git status, current branch
- Review open issues/PRs
- Check active tasks from MEMORY.md

### During Work

**Context management:**

- Use `@filename` references instead of describing locations
- Run `/compact` when context reaches **60-70%** of 200K tokens — don't wait until 90%
- Use `/clear` between unrelated tasks

**Quality gates:**

- Run `/verify` skill after significant changes
- Commit frequently with meaningful messages
- Update MEMORY.md when discovering new patterns

**Gotcha prevention:**

- Read existing files before editing (Edit tool requires prior Read)
- Check test output for false positives
- Validate CI passes before requesting PR creation

### Session End

```markdown
## End-of-Session Checklist (via skill or manual)

1. **Commit work**
   - [ ] All changes staged
   - [ ] Conventional commit message
   - [ ] Pushed to remote

2. **Update documentation**
   - [ ] CHANGELOG.md updated (if applicable)
   - [ ] README.md updated (if API changed)
   - [ ] MEMORY.md updated with new insights

3. **Sync memories**
   - [ ] Run `/sync-memories` skill
   - [ ] Move MEMORY.md details to topic files if over 200 lines

4. **Cleanup**
   - [ ] Delete temporary scripts
   - [ ] Remove debug code
   - [ ] Close unused branches
```

**Mapping to toolkit patterns:**

- Session workflow = [Session Management](../../patterns/session-management.md)
- Commit workflow = [Workflow Best Practices](../../best-practices/workflow.md)
- Memory sync = [Memory Systems: Update Protocol](../../patterns/memory-systems.md#update-protocol)

## Task Orchestration

For multi-step workflows, use skills with explicit state management:

````markdown
---
name: feature-flow
description: Complete feature development workflow
---

# Feature Development Flow

## Input Required

- Feature name
- Target branch (default: main)

## Steps

1. **Create feature branch**
   ```bash
   git checkout -b feature/[feature-name]
   ```
````

2. **Implement feature**
   - Write code
   - Add tests
   - Update CHANGELOG.md

3. **Quality gates**
   - Run `/verify` skill
   - Fix any issues
   - Commit: `feat: [description]`

4. **Create PR**
   - Push branch
   - Run `/ship` skill
   - Link related issues

5. **Update memory**
   - Add to MEMORY.md active tasks
   - Document any gotchas discovered

```

**Progress tracking:**

Use MEMORY.md for lightweight tracking:

```markdown
## Active Tasks

### Feature: OAuth Integration (PR #42)
- [x] Setup Supabase auth config
- [x] Implement login flow
- [ ] Add logout handler
- [ ] Write E2E tests
- [ ] Update docs

Next: Write logout handler, then E2E tests
```

For complex projects, use external tools (Linear, GitHub Projects) and sync via MCP.

**Mapping to toolkit patterns:**

- Multi-step workflows = [Task Orchestration](../../patterns/task-orchestration.md)
- Progress tracking = [Task Orchestration: State Management](../../patterns/task-orchestration.md#state-management)

## Security & Safety

### Secret Management

**Prevention (PreToolUse hook):**

```bash
# Block commits containing secrets
if [[ "$TOOL_NAME" == "Bash" ]] && [[ "$COMMAND" =~ "git commit" ]]; then
  if git diff --cached | grep -qE 'sk_live_|AKIA|-----BEGIN PRIVATE KEY-----'; then
    echo "BLOCKED: Potential secret detected"
    exit 1
  fi
fi
```

**Detection (PostToolUse hook):**

```bash
# Scan written files for secrets
if [[ "$TOOL_NAME" == "Write" ]] || [[ "$TOOL_NAME" == "Edit" ]]; then
  if command -v gitleaks &> /dev/null; then
    gitleaks detect --no-git --source="$FILE_PATH"
  fi
}
```

**Best practices:**

- Use environment variables for all secrets
- Add `.env` to `.gitignore`
- Use secret scanning in CI (GitGuardian, Gitleaks, Trivy)
- Never put secrets in CLAUDE.md or memory files

### Tool Safeguards

See [hooks/pre-tool-use.sh](./hooks/pre-tool-use.sh) for comprehensive examples:

- Block `rm -rf /`, `dd`, `mkfs` (destructive file operations)
- Warn on `git push --force` to protected branches
- Confirm `git branch -D` (permanent deletion)
- Validate database migrations before applying

**Mapping to toolkit patterns:**

- Secret scanning = [Security Best Practices](../../best-practices/security.md)
- Safeguards = [Agent Gotchas](../../patterns/agent-gotchas.md)

### Permission Rules for Credentials and Force Pushes

`settings.user.example.json` ships `permissions.deny` and `permissions.ask` rules that cover what a hook cannot see or should not decide alone:

- `deny` Read on credential locations (`~/.ssh`, `~/.aws`, `~/.config/gcloud`, `~/.kube`, `~/.gnupg`, `~/.netrc`, `~/.npmrc`, the Docker config, the `gh` hosts file) and on `.env` variants. The `!` entries carve out template files (`.env.example`, `.env.sample`, `.env.template`, `.env.dist`, `.env.defaults`) so they stay readable.
- `ask` on `git push` with `--force`, `-f`, a `+refspec` or `--mirror`, so history rewrites need a human yes instead of being silently blocked or silently allowed.

Deny rules win over `allow`, so the starter `Read` allow entry does not re-open these paths. Rules guard Claude's own Read tool; pair them with a Bash hook such as `secret-detection` and the `computer-use-guard` hook (matcher `mcp__computer-use__request_access`) so a shell, Finder or password manager cannot become a side door to the same files.

## Performance Optimization

### Token Budget Management

Claude Code has a 200K token context window (Sonnet) or 1M (Opus).

**Monitoring:**

- Check token usage in bottom status bar
- Run `/compact` at **60-70%** (120-140K tokens for Sonnet) — waiting until 90% risks hitting session limits on long tasks
- Use `/clear` between unrelated tasks

**Reduction strategies:**

1. **RTK hook (highest impact, zero workflow change)**
   Install RTK to compress Bash outputs before they reach the model. A single
   `git log` can produce 10K tokens of raw output; RTK filters it to under 1K.

   ```bash
   brew install rtk && rtk init -g   # macOS
   # or: curl installer + rtk init -g  (Linux)
   ```

   See [RTK hook setup](#rtk-token-compressing-hook) for full instructions.

2. **Targeted file reading**

   ```
   Instead of: "Read all files in src/"
   Do: "@src/components/Button.tsx @src/hooks/useAuth.ts"
   ```

3. **Glob patterns for specific files**

   ```
   Instead of: "@**/*"
   Do: "@**/*.test.ts" or "@src/lib/**/*.ts"
   ```

4. **Summarize before loading**

   ```
   "List files in src/components/, then I'll tell you which to read"
   ```

5. **Use memory files**
   - Store architectural decisions in memory/architecture.md
   - Reference: "Check architecture.md for DB schema"
   - Avoids re-reading large files

### Caching

Claude Code caches tool definitions and file contents between turns.

**Optimization:**

- Re-use `@filename` references (cached after first read)
- Keep CLAUDE.md stable (re-parsed on change)
- Minimize MCP server restarts (tools re-indexed on restart)

**Mapping to toolkit patterns:**

- Token management = [Context Management](../../best-practices/context-management.md)
- Caching = [Context Management](../../best-practices/context-management.md)

## Testing Strategy

### Test Generation

Use skills for consistent test generation:

```markdown
---
name: generate-tests
description: Generate comprehensive tests for a module
---

# Generate Tests

## Inputs

- Target file path
- Test type (unit, integration, e2e)

## Steps

1. **Analyze target file**
   - Read target file
   - Identify exported functions/classes
   - Note edge cases, error conditions

2. **Create test file**
   - Follow project naming convention (_.test.ts or _.spec.ts)
   - Import testing framework (Jest, Vitest, Playwright)
   - Setup mocks if needed

3. **Write test cases**
   - Happy path (primary use case)
   - Edge cases (empty inputs, boundary values)
   - Error conditions (invalid inputs, failures)
   - Integration points (if applicable)

4. **Verify**
   - Run tests: `npm test path/to/test.ts`
   - Check coverage meets threshold (>80%)
   - Verify no false positives
```

### Quality Gates

Integrate with existing CI:

```yaml
# .github/workflows/quality.yml
name: Quality Gates

on: [pull_request]

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4

      - name: Install dependencies
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: Type check
        run: npm run type-check

      - name: Test
        run: npm test -- --coverage

      - name: Build
        run: npm run build
```

**Local verification** (via `/verify` skill):

```bash
npm run lint && \
npm run type-check && \
npm test && \
npm run build
```

**Mapping to toolkit patterns:**

- Test generation = [Testing](../../patterns/testing.md)
- Quality gates = [Workflow Best Practices](../../best-practices/workflow.md)

## Troubleshooting

### Common Issues

**1. Edit tool fails with "file not read"**

```
Solution: Read file first with @filename or Read tool
Always: Read → Edit workflow
```

**2. Hooks create infinite loops**

```
Problem: PostToolUse hook modifies file → triggers another Edit
Solution: Add conditional check in hook to skip if already formatted
```

**3. MCP server timeout**

```
Problem: Server takes >30s to respond
Solution: Reduce tool count, optimize server startup, check network
```

**4. Memory file not loading**

```
Problem: MEMORY.md over 200 lines
Solution: Move details to topic files, keep index under limit
```

**5. Git hooks conflict with Claude Code hooks**

```
Problem: Pre-commit hook fails but Claude Code proceeds
Solution: PreToolUse hook should exit 1 on failure to block
```

**6. RTK not rewriting commands**

```
Problem: rtk binary not in PATH when hook runs
Solution: Use full path in hook or ensure PATH includes ~/.local/bin
         Run: rtk --version to confirm binary is reachable
```

### Debug Mode

Enable verbose logging:

```bash
# Set environment variable
export CLAUDE_DEBUG=1

# Or run with flag
claude --debug
```

**Log locations:**

- `~/.claude/logs/` - Session logs
- `~/.claude/mcp-logs/` - MCP server logs

## Advanced Patterns

### Parallel Sub-Agents

For independent tasks, invoke multiple Claude instances:

```bash
# Terminal 1: Frontend work
cd apps/web && claude --prompt "Implement login form"

# Terminal 2: Backend work
cd apps/api && claude --prompt "Add authentication endpoint"

# Terminal 3: Testing
cd apps/web && claude --prompt "Write E2E tests for login"
```

**When to use:**

- 3+ independent tasks
- No shared state/files
- Clear file boundaries
- Parallel CI jobs

**Coordination:**

- Use git branches (merge after completion)
- Update shared MEMORY.md last (to avoid conflicts)
- Communication via GitHub issues/PRs

### Sequential Dependencies

For tasks where B depends on A output:

```markdown
## Workflow: API + Client Generation

### Step 1: Update API schema

1. Modify `schema.prisma`
2. Run `prisma generate`
3. Commit schema changes

### Step 2: Generate client types

1. Wait for Step 1 completion
2. Run `npm run codegen` (generates types from schema)
3. Verify types in `src/generated/`

### Step 3: Update frontend

1. Wait for Step 2 completion
2. Update React components with new types
3. Run type-check to verify
```

Use skills to encode these dependencies:

```markdown
---
name: schema-update-flow
description: Complete flow for schema changes (API → types → frontend)
---

# Schema Update Flow

## Step 1: Update Schema

[Instructions...]

## Step 2: Generate Types (requires Step 1)

Check that Step 1 completed:

- [ ] schema.prisma modified
- [ ] prisma generate ran successfully
- [ ] Changes committed

Then run: `npm run codegen`

## Step 3: Update Frontend (requires Step 2)

Check that Step 2 completed:

- [ ] Types generated in src/generated/
- [ ] No type errors in codegen output

Then update components...
```

**Mapping to toolkit patterns:**

- Parallel work = [Task Orchestration: Parallel Execution](../../patterns/task-orchestration.md#parallel-execution)
- Sequential deps = [Task Orchestration: Dependency Management](../../patterns/task-orchestration.md#dependency-management)

## Examples

See the following files for complete examples:

- [example-claude-md.md](./example-claude-md.md) - Full CLAUDE.md for TypeScript + React + Supabase project
- [hooks/pre-tool-use.sh](./hooks/pre-tool-use.sh) - PreToolUse hook with safeguards
- [hooks/post-tool-use.sh](./hooks/post-tool-use.sh) - PostToolUse hook with formatting
- [skills/verify.md](./skills/verify.md) - Quality gate skill
- [skills/ship.md](./skills/ship.md) - Git workflow skill

## Contributing

Improvements welcome! If you discover better patterns or encounter issues:

1. Open an issue describing the pattern/problem
2. Submit a PR with example code
3. Update this README with lessons learned

## Resources

- [Claude Code Documentation](https://docs.anthropic.com/en/docs/claude-code/overview)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [AI Dev Toolkit Patterns](../../patterns/)

## License

MIT
