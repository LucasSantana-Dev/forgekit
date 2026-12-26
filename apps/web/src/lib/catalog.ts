import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import matter from "gray-matter";

function findCatalogDir(): string {
  const marker = "packages/catalog/catalog";
  // Try progressively from the compiled module location upward, then from cwd.
  // Astro/Vite may place the compiled chunk at different depths depending on
  // build mode (source → 4 up; dist/_astro → 4 up; .astro → 3 up; etc.).
  const fromMeta = path.dirname(fileURLToPath(import.meta.url));
  for (const candidate of [
    path.resolve(fromMeta, "../../../.."),
    path.resolve(fromMeta, "../../.."),
    path.resolve(process.cwd(), "../.."),
    process.cwd(),
  ]) {
    const dir = path.join(candidate, marker);
    if (existsSync(dir)) return dir;
  }
  return path.join(fromMeta, "../../../..", marker);
}

const CATALOG = findCatalogDir();

export type Kind = "skill" | "server" | "collection" | "doc" | "agent" | "hook" | "command" | "tool" | "tutorial";
export type CollectionItemKind = Exclude<Kind, "collection">;

export interface CollectionItem {
  kind: CollectionItemKind;
  id: string;
}

export interface Usage {
  use_when?: string;
  skip_when?: string;
  prerequisites?: string[];
  resources?: {
    ram?: string;
    storage?: string;
    compute?: "cpu-light" | "cpu-moderate" | "cpu-heavy" | "gpu-optional" | "gpu-required";
    network?: "offline" | "online" | "online-optional";
    cost?: "free" | "paid-optional" | "paid-required" | "metered-api";
  };
  install_difficulty?: "easy" | "medium" | "hard";
  time_to_setup?: "seconds" | "minutes" | "hours";
  good_for?: string[];
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  version?: string;
  tags: string[];
  editors?: string[];
  source?: { path?: string; repo?: string };
  homepage?: string;
  license?: string;
  body: string;
  usage?: Usage;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export interface Server {
  id: string;
  name: string;
  description: string;
  transport: string;
  command?: string;
  args?: string[];
  url?: string;
  env?: Array<{ name: string; description?: string; required?: boolean; default?: string }>;
  tags: string[];
  homepage?: string;
  license?: string;
  usage?: Usage;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  items: CollectionItem[];
  tags?: string[];
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export const COLLECTION_ITEM_ROUTES: Record<CollectionItemKind, string> = {
  skill: "skills",
  server: "servers",
  doc: "docs",
  agent: "agents",
  hook: "hooks",
  command: "commands",
  tool: "tools",
  tutorial: "tutorials",
};

export function collectionItemPath(item: CollectionItem): string {
  return `${COLLECTION_ITEM_ROUTES[item.kind]}/${encodeURIComponent(item.id)}/`;
}

export interface CatalogData {
  skills: Skill[];
  servers: Server[];
  docs: Doc[];
  agents: Agent[];
  hooks: Hook[];
  commands: Command[];
  tools: Tool[];
  tutorials: Tutorial[];
  collections: Collection[];
}

export interface Doc {
  id: string;
  title: string;
  description: string;
  tags: string[];
  body: string;
  source?: { path?: string; upstream?: string; license?: string };
  translations?: { "pt-BR"?: { title?: string; description?: string } };
}

export interface Tutorial {
  id: string;
  title: string;
  description: string;
  tags: string[];
  relates_to: Array<{ kind: Exclude<Kind, "tutorial">; id: string }>;
  difficulty?: "beginner" | "intermediate" | "advanced";
  time_estimate?: string;
  body: string;
  translations?: { "pt-BR"?: { title?: string; description?: string } };
}

async function listFiles(dir: string, ext: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const { readdir } = await import("node:fs/promises");
  return (await readdir(dir)).filter((f) => f.endsWith(ext)).sort();
}

async function listDirs(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const { readdir, stat } = await import("node:fs/promises");
  const entries = await readdir(dir);
  const out: string[] = [];
  for (const e of entries) {
    if ((await stat(path.join(dir, e))).isDirectory()) out.push(e);
  }
  return out.sort();
}

// Guard the minimum display/routing fields after decoding. The separate
// catalog:validate command still validates the complete per-kind schemas.
async function readCatalogEntry<T>(
  file: string,
  parse: (raw: string) => unknown,
  label: "name" | "title" = "name",
): Promise<T | null> {
  const raw = await readFile(file, "utf8");
  let data: unknown;
  try {
    data = parse(raw);
  } catch {
    console.warn(`Skipping invalid catalog entry ${file}: could not parse metadata`);
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    console.warn(`Skipping invalid catalog entry ${file}: expected an object`);
    return null;
  }
  const record = data as Record<string, unknown>;
  const missing = ["id", label, "description"].filter((field) => {
    const value = record[field];
    return typeof value !== "string" || value.trim().length === 0;
  });
  if (missing.length > 0) {
    console.warn(`Skipping invalid catalog entry ${file}: expected non-empty ${missing.join(", ")}`);
    return null;
  }
  return data as T;
}

function parseMarkdown(raw: string): unknown {
  const { data, content } = matter(raw);
  return { ...data, body: content };
}

export async function getSkills(): Promise<Skill[]> {
  const dir = path.join(CATALOG, "skills");
  const out: Skill[] = [];
  for (const slug of await listDirs(dir)) {
    const mPath = path.join(dir, slug, "manifest.json");
    const sPath = path.join(dir, slug, "SKILL.md");
    if (!existsSync(mPath)) continue;
    const manifest = await readCatalogEntry<Omit<Skill, "body">>(mPath, JSON.parse);
    if (!manifest) continue;
    const body = existsSync(sPath) ? matter(await readFile(sPath, "utf8")).content : "";
    out.push({ ...manifest, body });
  }
  return out;
}

export async function getServers(): Promise<Server[]> {
  const dir = path.join(CATALOG, "servers");
  const out: Server[] = [];
  for (const file of await listFiles(dir, ".yaml")) {
    const data = await readCatalogEntry<Server>(path.join(dir, file), yaml.load);
    if (data) out.push(data);
  }
  return out;
}

export async function getCollections(): Promise<Collection[]> {
  const dir = path.join(CATALOG, "collections");
  const out: Collection[] = [];
  for (const file of await listFiles(dir, ".yaml")) {
    const data = await readCatalogEntry<Collection>(path.join(dir, file), yaml.load);
    if (data) out.push(data);
  }
  return out;
}

export async function getDocs(): Promise<Doc[]> {
  const dir = path.join(CATALOG, "docs");
  const out: Doc[] = [];
  for (const file of await listFiles(dir, ".md")) {
    const data = await readCatalogEntry<Doc>(path.join(dir, file), parseMarkdown, "title");
    if (data) out.push(data);
  }
  return out;
}

export async function getTutorials(): Promise<Tutorial[]> {
  const dir = path.join(CATALOG, "tutorials");
  const out: Tutorial[] = [];
  for (const file of await listFiles(dir, ".md")) {
    const data = await readCatalogEntry<Tutorial>(path.join(dir, file), parseMarkdown, "title");
    if (data) out.push(data);
  }
  return out;
}

let catalogDataPromise: Promise<CatalogData> | null = null;

export async function getCatalogData(): Promise<CatalogData> {
  catalogDataPromise ??= (async () => {
    const [skills, servers, docs, agents, hooks, commands, tools, tutorials, collections] = await Promise.all([
      getSkills(),
      getServers(),
      getDocs(),
      getAgents(),
      getHooks(),
      getCommands(),
      getTools(),
      getTutorials(),
      getCollections(),
    ]);
    return { skills, servers, docs, agents, hooks, commands, tools, tutorials, collections };
  })();
  return catalogDataPromise;
}

export interface ResolvedCollectionItem {
  kind: CollectionItemKind;
  id: string;
  name: string;
  description: string;
  href: string;
}

type NamedEntry = { id: string; name?: string; title?: string; description: string };

interface CatalogLike {
  skills: NamedEntry[];
  servers: NamedEntry[];
  docs: NamedEntry[];
  agents: NamedEntry[];
  hooks: NamedEntry[];
  commands: NamedEntry[];
  tools: NamedEntry[];
  tutorials: NamedEntry[];
  collections?: NamedEntry[];
}

type ResolvableItem = CollectionItem | { kind: Exclude<Kind, "tutorial">; id: string };

export function buildCollectionItemResolver(
  catalog: CatalogLike,
  hrefFor: (item: ResolvableItem) => string,
): (item: ResolvableItem) => ResolvedCollectionItem {
  const maps: Record<CollectionItemKind, Map<string, NamedEntry>> = {
    skill: new Map(catalog.skills.map((e) => [e.id, e])),
    server: new Map(catalog.servers.map((e) => [e.id, e])),
    doc: new Map(catalog.docs.map((e) => [e.id, e])),
    agent: new Map(catalog.agents.map((e) => [e.id, e])),
    hook: new Map(catalog.hooks.map((e) => [e.id, e])),
    command: new Map(catalog.commands.map((e) => [e.id, e])),
    tool: new Map(catalog.tools.map((e) => [e.id, e])),
    tutorial: new Map(catalog.tutorials.map((e) => [e.id, e])),
  };
  const collectionMap = new Map((catalog.collections ?? []).map((e) => [e.id, e]));
  return (item) => {
    const entry =
      item.kind === "collection"
        ? collectionMap.get(item.id)
        : maps[item.kind as CollectionItemKind].get(item.id);
    return {
      kind: item.kind as CollectionItemKind,
      id: item.id,
      name: entry?.name ?? entry?.title ?? item.id,
      description: entry?.description ?? "",
      href: hrefFor(item),
    };
  };
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  version: string;
  tags: string[];
  model?: string;
  level?: number;
  disallowed_tools?: string[];
  source?: { path?: string; repo?: string };
  homepage?: string;
  license?: string;
  body: string;
  usage?: Usage;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export async function getAgents(): Promise<Agent[]> {
  const dir = path.join(CATALOG, "agents");
  const out: Agent[] = [];
  for (const file of await listFiles(dir, ".md")) {
    const data = await readCatalogEntry<Agent>(path.join(dir, file), parseMarkdown);
    if (data) out.push(data);
  }
  return out;
}

export interface Hook {
  id: string;
  name: string;
  description: string;
  version: string;
  tags: string[];
  event: string;
  matcher?: string;
  runtime: string;
  install?: { copy_to?: string; chmod_exec?: boolean };
  source?: { type?: string; path?: string; repo?: string };
  license?: string;
  author?: string;
  script: string;
  usage?: Usage;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export async function getHooks(): Promise<Hook[]> {
  const base = path.join(CATALOG, "hooks");
  const out: Hook[] = [];
  for (const slug of await listDirs(base)) {
    const manifestPath = path.join(base, slug, "manifest.json");
    if (!existsSync(manifestPath)) continue;
    const data = await readCatalogEntry<Omit<Hook, "script">>(manifestPath, JSON.parse);
    if (!data) continue;
    // Find the script next to manifest.json.
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(path.join(base, slug));
    const scriptFile = files.find((f) => /^script\./.test(f)) ?? files.find((f) => /\.(sh|py|bash|zsh)$/.test(f));
    const script = scriptFile ? await readFile(path.join(base, slug, scriptFile), "utf8") : "";
    out.push({ ...data, script });
  }
  return out;
}

export interface Command {
  id: string;
  name: string;
  description: string;
  version: string;
  tags: string[];
  category?: string;
  argument_hint?: string;
  source?: { type?: string; path?: string; repo?: string };
  license?: string;
  author?: string;
  body: string;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export async function getCommands(): Promise<Command[]> {
  const base = path.join(CATALOG, "commands");
  const out: Command[] = [];
  for (const slug of await listDirs(base)) {
    const manifestPath = path.join(base, slug, "manifest.json");
    if (!existsSync(manifestPath)) continue;
    const data = await readCatalogEntry<Omit<Command, "body">>(manifestPath, JSON.parse);
    if (!data) continue;
    const cmdPath = path.join(base, slug, "command.md");
    const body = existsSync(cmdPath) ? await readFile(cmdPath, "utf8") : "";
    out.push({ ...data, body });
  }
  return out;
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  version: string;
  tags: string[];
  runtime: string;
  category: string;
  install?: { copy_to?: string; chmod_exec?: boolean; dependencies?: string[] };
  usage?: Usage;
  source?: { type?: string; path?: string; repo?: string };
  license?: string;
  author?: string;
  script: string;
  translations?: { "pt-BR"?: { name?: string; description?: string } };
}

export async function getTools(): Promise<Tool[]> {
  const base = path.join(CATALOG, "tools");
  const out: Tool[] = [];
  for (const slug of await listDirs(base)) {
    const manifestPath = path.join(base, slug, "manifest.json");
    if (!existsSync(manifestPath)) continue;
    const data = await readCatalogEntry<Omit<Tool, "script">>(manifestPath, JSON.parse);
    if (!data) continue;
    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(path.join(base, slug), { withFileTypes: true });
    const scriptFile = entries.find((e) => e.isFile() && e.name !== "manifest.json")?.name;
    const script = scriptFile ? await readFile(path.join(base, slug, scriptFile), "utf8") : "";
    out.push({ ...data, script });
  }
  return out;
}
