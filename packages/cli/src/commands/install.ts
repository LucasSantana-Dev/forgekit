import { writeFile, mkdir, chmod } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import kleur from "kleur";
import { catalogFetchSignal, loadCatalog, type Catalog } from "../lib/catalog.js";
import {
  ensureSkillsDir,
  ensureAgentsDir,
  ensureHooksDir,
  ensureCommandsDir,
  ensureBinDir,
  skillInstallPath,
  agentInstallPath,
  hookInstallPath,
  commandInstallPath,
  toolInstallPath,
} from "../lib/claude-config.js";

const INSTALLABLE_KINDS = ["skill", "agent", "hook", "command", "tool"] as const;

export async function runInstall(args: string[]): Promise<void> {
  const id = args[0];
  if (!id) {
    console.error("Usage: forge-kit install <id>   (skill | agent | hook | command | tool)");
    process.exit(2);
  }
  const force = args.includes("--force") || args.includes("-f");

  const catalog = await loadCatalog();
  const entry = catalog.index.entries.find(
    (e) => INSTALLABLE_KINDS.includes(e.kind as (typeof INSTALLABLE_KINDS)[number]) && e.id === id,
  );
  if (!entry) {
    console.error(kleur.red(`✗ no installable entry with id '${id}'`));
    console.error(kleur.dim(`  run \`forge-kit list\` and look for: ${INSTALLABLE_KINDS.join(", ")}`));
    process.exit(1);
  }

  switch (entry.kind) {
    case "skill":
      return installSkill(id, force, catalog);
    case "agent":
      return installAgent(id, force, catalog);
    case "hook":
      return installHook(id, force, catalog);
    case "command":
      return installCommand(id, force, catalog);
    case "tool":
      return installTool(id, force, catalog);
    default:
      console.error(kleur.red(`✗ cannot install kind '${entry.kind}'`));
      process.exit(1);
  }
}

async function installSkill(id: string, force: boolean, catalog: Catalog) {
  await ensureSkillsDir();
  const target = skillInstallPath(id);
  if (existsSync(target) && !force) return abortExists(target);

  const manifestRaw = await catalog.loadFile(`catalog/skills/${id}/manifest.json`);
  // forgekit does not vendor bodies for externally-sourced skills — it links to
  // them. When the body isn't in the catalog, fetch it from the skill's upstream
  // source on demand (so `install` still works without re-hosting a copy).
  let body = await catalog.tryLoadFile(`catalog/skills/${id}/SKILL.md`);
  if (body === null) {
    const manifest = JSON.parse(manifestRaw) as {
      source?: { repo?: string; ref?: string; path?: string };
      homepage?: string;
    };
    const url = rawSourceUrl(manifest.source);
    if (!url) {
      console.error(kleur.red(`✗ '${id}' is an external skill with no resolvable source`));
      if (manifest.homepage) console.error(kleur.dim(`  get it from: ${manifest.homepage}`));
      process.exit(1);
    }
    const res = await fetch(url, { signal: catalogFetchSignal() });
    if (!res.ok) {
      console.error(kleur.red(`✗ could not fetch '${id}' from source (GET ${url} → ${res.status})`));
      console.error(kleur.dim(`  get it from: ${manifest.homepage ?? manifest.source?.repo}`));
      process.exit(1);
    }
    body = await res.text();
    console.log(kleur.dim(`  ↗ external skill — fetched from source: ${url}`));
  }

  await mkdir(target, { recursive: true });
  await writeFile(path.join(target, "manifest.json"), manifestRaw);
  await writeFile(path.join(target, "SKILL.md"), body);
  const refContent = await catalog.tryLoadFile(`catalog/skills/${id}/REFERENCE.md`);
  if (refContent) await writeFile(path.join(target, "REFERENCE.md"), refContent);
  success("skill", id, target, "Claude Code picks this up on next session start.");
}

/** Build a raw-content URL for a GitHub git source, or null if unresolvable. */
function rawSourceUrl(source?: { repo?: string; ref?: string; path?: string }): string | null {
  if (!source?.repo || !source.path) return null;
  const ref = source.ref || "main";
  const gh = source.repo.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (gh) return `https://raw.githubusercontent.com/${gh[1]}/${gh[2]}/${ref}/${source.path}`;
  return null;
}

async function installAgent(id: string, force: boolean, catalog: Catalog) {
  await ensureAgentsDir();
  const target = agentInstallPath(id);
  if (existsSync(target) && !force) return abortExists(target);
  await writeFile(target, await catalog.loadFile(`catalog/agents/${id}.md`));
  success("agent", id, target, "Claude Code picks this up on next session start.");
}

async function installHook(id: string, force: boolean, catalog: Catalog) {
  await ensureHooksDir();
  const target = hookInstallPath(id);
  if (existsSync(target) && !force) return abortExists(target);

  // Find the hook's source script. We probe `script.sh` then `script.py`.
  let scriptBody: string | null = null;
  for (const name of ["script.sh", "script.py"]) {
    scriptBody = await catalog.tryLoadFile(`catalog/hooks/${id}/${name}`);
    if (scriptBody) break;
  }
  if (!scriptBody) {
    console.error(kleur.red(`✗ hook '${id}' has no script.sh or script.py in catalog`));
    process.exit(1);
  }
  await writeFile(target, scriptBody);
  await chmod(target, 0o755);
  success(
    "hook",
    id,
    target,
    "Add a matching entry under `hooks` in ~/.claude/settings.json for it to fire.",
  );
}

async function installCommand(id: string, force: boolean, catalog: Catalog) {
  await ensureCommandsDir();
  const target = commandInstallPath(id);
  if (existsSync(target) && !force) return abortExists(target);
  await writeFile(target, await catalog.loadFile(`catalog/commands/${id}/command.md`));
  success("command", id, target, "Restart Claude Code; the slash command will be available.");
}

export function toolScriptCandidates(
  id: string,
  manifest: { runtime?: string; source?: { path?: string } },
): string[] {
  const candidates: string[] = [];
  const sourceBase = manifest.source?.path ? path.basename(manifest.source.path) : "";
  if (sourceBase && sourceBase !== "." && sourceBase !== "..") {
    candidates.push(sourceBase);
  }
  const byRuntime =
    manifest.runtime === "python"
      ? [`${id}.py`]
      : manifest.runtime === "node"
      ? [`${id}.mjs`, `${id}.js`, `${id}.ts`]
      : manifest.runtime === "other"
      ? [`${id}.ps1`, `${id}.sh`, `${id}.bash`]
      : [`${id}.sh`, `${id}.bash`];
  for (const name of byRuntime) {
    if (!candidates.includes(name)) candidates.push(name);
  }
  return candidates;
}

async function installTool(id: string, force: boolean, catalog: Catalog) {
  await ensureBinDir();
  const target = toolInstallPath(id);
  if (existsSync(target) && !force) return abortExists(target);

  // Read the manifest to find the exact script filename in the tool dir.
  const manifestText = await catalog.loadFile(`catalog/tools/${id}/manifest.json`);
  const manifest = JSON.parse(manifestText) as {
    runtime?: string;
    source?: { path?: string };
  };
  const candidates = toolScriptCandidates(id, manifest);
  let body: string | null = null;
  for (const name of candidates) {
    body = await catalog.tryLoadFile(`catalog/tools/${id}/${name}`);
    if (body) break;
  }
  if (!body) {
    console.error(kleur.red(`✗ tool '${id}' source script not found (tried ${candidates.join(", ")})`));
    process.exit(1);
  }
  await writeFile(target, body);
  await chmod(target, 0o755);
  success("tool", id, target, "Ensure ~/.local/bin is on your $PATH.");
}

function success(kind: string, id: string, target: string, hint: string) {
  console.log(kleur.green(`✓ installed ${kind} '${id}'`));
  console.log(kleur.dim(`  → ${target}`));
  console.log(kleur.dim(`  ${hint}`));
}

function abortExists(target: string) {
  console.error(kleur.yellow(`✗ ${target} already exists. Pass --force to overwrite.`));
  process.exit(1);
}
