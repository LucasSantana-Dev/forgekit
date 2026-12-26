import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

export interface IndexEntry {
  kind: "skill" | "server" | "collection" | "doc" | "agent" | "hook" | "command" | "tool";
  id: string;
  name: string;
  description: string;
  tags: string[];
  version?: string;
  deprecated?: boolean;
}

export interface CatalogIndex {
  version: number;
  entries: IndexEntry[];
}

export interface Catalog {
  index: CatalogIndex;
  loadFile(repoRelativePath: string): Promise<string>;
  tryLoadFile(repoRelativePath: string): Promise<string | null>;
}

const REPO_RAW_BASE = "https://raw.githubusercontent.com/LucasSantana-Dev/forgekit/main";
const CATALOG_REPO_PATH = "packages/catalog/catalog";
const CATALOG_URL = `${REPO_RAW_BASE}/${CATALOG_REPO_PATH}/index.json`;

const CACHE_PATH = path.join(os.homedir(), ".cache", "forge-kit", "catalog-index.json");

const DEFAULT_FETCH_TIMEOUT_MS = 10_000;

export function catalogFetchSignal(): AbortSignal {
  const timeout = Number(process.env.FORGE_KIT_FETCH_TIMEOUT_MS);
  // Avoid invalid or overflowing timers; missing and invalid overrides use
  // the default rather than disabling the timeout.
  const duration =
    Number.isInteger(timeout) && timeout > 0 && timeout <= 2_147_483_647
      ? timeout
      : DEFAULT_FETCH_TIMEOUT_MS;
  return AbortSignal.timeout(duration);
}

async function fetchRemoteIndex(): Promise<CatalogIndex | null> {
  try {
    const res = await fetch(CATALOG_URL, { signal: catalogFetchSignal() });
    if (!res.ok) return null;
    return (await res.json()) as CatalogIndex;
  } catch {
    return null;
  }
}

async function readCachedIndex(): Promise<CatalogIndex | null> {
  if (!existsSync(CACHE_PATH)) return null;
  try {
    return JSON.parse(await readFile(CACHE_PATH, "utf8"));
  } catch {
    return null;
  }
}

async function writeCache(index: CatalogIndex): Promise<void> {
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await writeFile(CACHE_PATH, JSON.stringify(index, null, 2));
}

async function readLocalCatalog(): Promise<Catalog | null> {
  // Select the index and its files from the same checkout. Never mix a local
  // index with another catalog or with raw files from the remote main branch.
  const candidates = [
    path.resolve(process.cwd(), CATALOG_REPO_PATH),
    path.resolve(process.cwd(), "catalog"),
  ];
  for (const root of candidates) {
    const candidate = path.join(root, "index.json");
    if (!existsSync(candidate)) continue;
    try {
      const index = JSON.parse(await readFile(candidate, "utf8")) as CatalogIndex | null;
      return index ? catalogFrom(index, root) : null;
    } catch {
      return null;
    }
  }
  return null;
}

function catalogPath(repoRelativePath: string): string {
  return repoRelativePath.startsWith("catalog/")
    ? repoRelativePath.slice("catalog/".length)
    : repoRelativePath;
}

function catalogFrom(index: CatalogIndex, root?: string): Catalog {
  async function loadFile(repoRelativePath: string): Promise<string> {
    if (!root) return fetchRawFile(repoRelativePath);
    const candidate = path.resolve(root, catalogPath(repoRelativePath));
    const relative = path.relative(root, candidate);
    if (
      !relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)
    ) {
      throw new Error(`Invalid catalog path: ${repoRelativePath}`);
    }
    return readFile(candidate, "utf8");
  }
  return {
    index,
    loadFile,
    async tryLoadFile(repoRelativePath) {
      try {
        return await loadFile(repoRelativePath);
      } catch (err) {
        // A missing optional local file is not a reason to borrow from main.
        // Preserve errors such as an unreadable local file; remote probes
        // retain their existing best-effort behavior.
        if (!root || (err as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw err;
      }
    },
  };
}

export async function loadCatalog(opts: { offline?: boolean } = {}): Promise<Catalog> {
  const local = await readLocalCatalog();
  if (local) return local;

  if (!opts.offline) {
    const remote = await fetchRemoteIndex();
    if (remote) {
      await writeCache(remote).catch(() => {});
      return catalogFrom(remote);
    }
  }

  const cached = await readCachedIndex();
  if (cached) return catalogFrom(cached);

  throw new Error(
    `Could not load catalog index. Network unavailable and no cache at ${CACHE_PATH}.\n` +
      `Try running from inside the Forge Kit repo, or retry with network.`,
  );
}

export async function loadIndex(opts: { offline?: boolean } = {}): Promise<CatalogIndex> {
  return (await loadCatalog(opts)).index;
}

export async function fetchRawFile(repoRelativePath: string): Promise<string> {
  const url = `${REPO_RAW_BASE}/${CATALOG_REPO_PATH}/${catalogPath(repoRelativePath)}`;
  const res = await fetch(url, { signal: catalogFetchSignal() });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return await res.text();
}
