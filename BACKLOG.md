# forgekit Backlog Map

_Last updated: 2026-12-27_

## Snapshot

- Current branch inspected: `main`
- Default branch: `main`
- Current version (`package.json`): `0.32.1`
- Primary backlog source: `backlog.json`
- Strategic roadmap source: `docs/roadmap.md` (regenerated from `docs/specs/`)

## Evidence Summary

### Confirmed recent shipments

- `v0.17.0` released (latest, v0.18.0 pending).
- Catalog pruned: 60 unused local skills removed, 6 dead catalog entries removed.
- `professional-work-toolkit` collection added (enterprise-safe, bilingual).
- Web: nav reorder, collections sort by size, hero note shows collection count.
- Dependabot PRs #122 (marked), #123 (astro), #124 (wrangler) merged.
- `v0.16.0` released (PR #79).
- Dev-assets-sync workspace backup skill shipped (PR #81).
- Vendor-neutral `SKILL.md` adoption pattern shipped (PR #80).
- Autonomous routing skills (`loop`, `route`, `orchestrate`, `dispatch`, `fallback`, `add`, `secure`) shipped (PR #78).
- MCP tool lazy-loading + agent-evals-as-CI patterns shipped (PR #76).
- Benchmark-reality gap pattern shipped (PR #77).
- EN→PT sync skill shipped (PR #72).
- AI Guides wave 1 — primitives, hooks pack, governance, benchmarks, adoption playbook, agents migration, index — shipped (PR #61).
- RAG kit + specs kit shipped.
- Portable hook manifest (`kit/core/hooks.json`) + schema shipped.
- MCP tool registry (`kit/core/mcp.json`) shipped with 10 servers across 3 profiles.
- `parity-audit-script` (`scripts/parity-audit.js`) shipped.
- `memory-skill`, `dispatch-skill`, `schedule-skill` shipped.
- Formal JSON schemas for all kit/core configs shipped.

### Confirmed remaining gaps

- Complete forgekit rename in pt-BR locale (185 files, PR in progress).
- Externalize homepage curation config from curation.ts to YAML (PR in progress).
- Enable Dependabot alerts (manual: GitHub Settings → Code security).
- `kit/plugins/` missing (design phase only — not queued for near-term).
- Additional company templates beyond `fullstack-forge` (deferred until core parity stabilizes).

---

## Now

_(No pending release cut — `0.32.1` is current on `main`; see open GitHub issues for active work.)_

---

## Next

_(Tracked in the GitHub issue tracker.)_

---

## Later

### 1. Plugin system design

**Why later**

- Broad architecture surface; depends on parity + core config maturity being stable.
- `backlog.json → plugin-system` is `low+backlog`, gated on `hooks-manifest` (now done).

**First action**

- Write a short architecture note clarifying plugin boundaries: skills, hooks, MCP config, providers.

### 2. Company template breadth

Expand beyond `packages/core/companies/fullstack-forge` to cover `solopreneur` and `startup-mvp` adoption paths once core surface is stable.

---

## Cleanup / De-risking

### A. Drift detection

Weekly GitHub Action `backlog-triage` runs `npm run backlog:check`. Any drift between `backlog.json` and shipped artifacts must be reconciled in the same cycle.

### B. Release-gate guard

Release pipeline already fails if:

- branch name implies a higher version than `package.json`
- `CHANGELOG.md` unreleased content exists for a tagged release branch
- GitHub release/tag state does not match the intended version

### C. Keep local install noise out of planning

Keep planning and backlog work in a clean worktree to avoid `node_modules/` noise.

---

## Recommended execution order

1. Cut `v0.17.0` (ships resume skill, tier governance, state reconciliation)
2. Plugin system design note
3. Additional company templates

---

## Immediate recommended next task

Track active bugs and enhancements in GitHub Issues and keep `backlog.json` / `BACKLOG.md` aligned with shipped releases.
