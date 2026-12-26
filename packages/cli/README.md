# forge-kit

CLI for [Forge Kit](https://github.com/LucasSantana-Dev/forgekit) —
browse Skills and MCP servers, install them into Claude Code, and wire up your local MCP gateway
to Claude Code, Codex, Cursor, Gemini, Windsurf, or Claude Desktop.

## Install

Use Node.js 22+ and pnpm 9.12.0. From a fresh checkout, build once and browse the local catalog.

```bash
git clone https://github.com/LucasSantana-Dev/forgekit.git && cd forgekit
pnpm --filter forge-kit install --frozen-lockfile --ignore-scripts
pnpm run cli:build
node packages/cli/dist/index.js list --kind skill
```

In the command tables below, replace `forge-kit` with `node packages/cli/dist/index.js` from the repository root.

The old `adtl` binary remains available as a compatibility alias.

## Commands

| Command | What it does |
|---|---|
| `forge-kit list [--kind K] [--tag T] [query]` | Browse the catalog. |
| `forge-kit search <query>` | Alias for `list`. |
| `forge-kit install <skill-or-agent-id> [--force]` | Copies a skill to `~/.claude/skills/<id>/` or an agent to `~/.claude/agents/<id>.md`. |
| `forge-kit add-server <server-id>` | Registers a catalog MCP server with your local gateway. |
| `forge-kit setup <editor>` / `forge-kit setup --all` / `forge-kit setup --list` | Wire one or more editors' MCP configs to the local gateway. |
| `forge-kit doctor` | Verifies catalog + gateway + editor configs are healthy. |

### Per-editor aliases

Every adapter also has a dedicated command — identical to `forge-kit setup <editor>`, shorter to type:

| Alias | Editor | Writes |
|---|---|---|
| `forge-kit setup-claude` | Claude Code | `~/.claude/settings.json` |
| `forge-kit setup-claude-desktop` | Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) / `%APPDATA%/Claude/…` (Win) / `~/.config/Claude/…` (Linux) |
| `forge-kit setup-codex` | Codex CLI | `~/.codex/config.toml` |
| `forge-kit setup-cursor` | Cursor | `~/.cursor/mcp.json` |
| `forge-kit setup-gemini` | Gemini CLI | `~/.gemini/settings.json` |
| `forge-kit setup-windsurf` | Windsurf | `~/.codeium/windsurf/mcp_config.json` |

Every setup command:
- Merges into existing config (your other MCP servers are preserved).
- Writes a `.bak` of the previous file before overwriting.
- Uses `npx -y mcp-remote <gateway-url>` inline — no wrapper script, no repo clone required.

### Setup flags

- `--all` — install into every editor whose config directory already exists on disk (auto-detect).
- `--gateway-url <url>` — override gateway URL. Default: `http://127.0.0.1:4444`.
- `--server-uuid <uuid>` — skip the live gateway probe and hard-code the virtual-server UUID. Useful when running against a pinned or remote gateway.

## First-time setup

```bash
# 1. Start your local gateway (one-time)
cd infra/gateway
# Create .env per the gateway README. Set GATEWAY_ADMIN_TOKEN, ADMIN_USER and GATEWAY_PORT.
docker compose up -d
python seeds/seed.py

# 2. Wire every installed editor
cd ../..
node --env-file=infra/gateway/.env packages/cli/dist/index.js setup --all

# 3. Browse + install
node packages/cli/dist/index.js list --kind skill
node packages/cli/dist/index.js install prompting-discipline
node --env-file=infra/gateway/.env packages/cli/dist/index.js doctor
```

## Data sources

- **Catalog index**: read from the local checkout when available, otherwise fetched from `main` (cached under `~/.cache/forge-kit/`). If the remote request fails or times out, the cached index is used when available. Remote catalog index, entry-file, and external skill source requests time out after 10 seconds by default; set `FORGE_KIT_FETCH_TIMEOUT_MS` to a positive integer in milliseconds to override it. Invalid values use the default.
- **Running from inside a cloned repo**: local `packages/catalog/catalog/index.json` wins.

## License

MIT.
