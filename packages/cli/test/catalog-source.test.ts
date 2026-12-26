import { test, after, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const tmp = await mkdtemp(path.join(os.tmpdir(), "forgekit-catalog-source-"));
const initialCwd = process.cwd();
// All CLI writes (including the cached index) and gateway calls are isolated.
process.env.HOME = tmp;
process.env.USERPROFILE = tmp;
process.env.CLAUDE_HOME = path.join(tmp, ".claude");
process.env.ADTL_GATEWAY_URL = "https://gateway.invalid";
process.env.ADTL_GATEWAY_TOKEN = "fixture-only";
const { runAddServer } = await import("../src/commands/add-server.js");
const { runInstall } = await import("../src/commands/install.js");
const { loadIndex, fetchRawFile } = await import("../src/lib/catalog.js");
after(async () => {
  process.chdir(initialCwd);
  await rm(tmp, { recursive: true, force: true });
});

const index = (id: string, kind = "server") => ({
  version: 1,
  entries: [{ id, kind, name: id, description: "fixture", tags: [] }],
});
const server = (id: string, command: string) =>
  `id: ${id}\ndescription: fixture\ntransport: stdio\ncommand: ${command}\nargs: []\n`;
async function put(root: string, relative: string, content: string) {
  const dest = path.join(root, relative);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, content);
}
async function checkout(name: string) {
  const cwd = path.join(tmp, name);
  await mkdir(cwd, { recursive: true });
  process.chdir(cwd);
  return cwd;
}

function stubFetch(t: TestContext, remote: Record<string, string>) {
  const catalogRequests: string[] = [];
  const registrations: Record<string, unknown>[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://gateway.invalid/health") return new Response("ok");
      if (url === "https://gateway.invalid/gateways") {
        if (init?.method === "POST") {
          registrations.push(JSON.parse(String(init.body)));
          return Response.json({ id: "fixture-id" });
        }
        return Response.json([]);
      }
      catalogRequests.push(url);
      const content = remote[url];
      return content === undefined
        ? new Response("missing", { status: 404 })
        : new Response(content);
    },
  );
  return { catalogRequests, registrations };
}
const raw =
  "https://raw.githubusercontent.com/LucasSantana-Dev/forgekit/main/packages/catalog/catalog";

test("add-server reads from the selected monorepo catalog despite another catalog or remote", async (t) => {
  const cwd = await checkout("server-monorepo");
  const local = path.join(cwd, "packages/catalog/catalog");
  const legacy = path.join(cwd, "catalog");
  await put(local, "index.json", JSON.stringify(index("fixture-server")));
  await put(
    local,
    "servers/fixture-server.yaml",
    server("fixture-server", "local-command"),
  );
  await put(legacy, "index.json", JSON.stringify(index("fixture-server")));
  await put(
    legacy,
    "servers/fixture-server.yaml",
    server("fixture-server", "other-command"),
  );
  const result = stubFetch(t, {
    [`${raw}/servers/fixture-server.yaml`]: server(
      "fixture-server",
      "remote-command",
    ),
  });
  await runAddServer(["fixture-server"]);
  assert.equal(result.registrations[0]?.command, "local-command");
  assert.deepEqual(result.catalogRequests, []);
});

test("install uses the same local catalog for manifest and body, never remote optional references", async (t) => {
  const cwd = await checkout("skill-monorepo");
  const local = path.join(cwd, "packages/catalog/catalog");
  const legacy = path.join(cwd, "catalog");
  await put(
    local,
    "index.json",
    JSON.stringify(index("fixture-skill", "skill")),
  );
  await put(
    local,
    "skills/fixture-skill/manifest.json",
    JSON.stringify({ name: "local" }),
  );
  await put(local, "skills/fixture-skill/SKILL.md", "local body");
  await put(
    legacy,
    "skills/fixture-skill/manifest.json",
    JSON.stringify({ name: "other" }),
  );
  await put(legacy, "skills/fixture-skill/SKILL.md", "other body");
  const result = stubFetch(t, {
    [`${raw}/skills/fixture-skill/REFERENCE.md`]: "unrelated remote reference",
  });
  await runInstall(["fixture-skill"]);
  const target = path.join(tmp, ".claude/skills/fixture-skill");
  assert.deepEqual(
    JSON.parse(await readFile(path.join(target, "manifest.json"), "utf8")),
    { name: "local" },
  );
  assert.equal(
    await readFile(path.join(target, "SKILL.md"), "utf8"),
    "local body",
  );
  await assert.rejects(readFile(path.join(target, "REFERENCE.md")), {
    code: "ENOENT",
  });
  assert.deepEqual(result.catalogRequests, []);
});

test("missing required local manifest does not silently borrow remote manifest", async (t) => {
  const cwd = await checkout("missing-local");
  await put(
    cwd,
    "packages/catalog/catalog/index.json",
    JSON.stringify(index("missing-server")),
  );
  const result = stubFetch(t, {
    [`${raw}/servers/missing-server.yaml`]: server(
      "missing-server",
      "remote-command",
    ),
  });
  await assert.rejects(
    runAddServer(["missing-server"]),
    /missing-server\.yaml/,
  );
  assert.deepEqual(result.catalogRequests, []);
  assert.deepEqual(result.registrations, []);
});

test("standalone catalog uses local server and remote-only mode retains raw downloads", async (t) => {
  const cwd = await checkout("standalone");
  await put(cwd, "catalog/index.json", JSON.stringify(index("legacy-server")));
  await put(
    cwd,
    "catalog/servers/legacy-server.yaml",
    server("legacy-server", "legacy-command"),
  );
  const result = stubFetch(t, {
    [`${raw}/index.json`]: JSON.stringify(index("remote-server")),
    [`${raw}/servers/remote-server.yaml`]: server(
      "remote-server",
      "remote-command",
    ),
  });
  await runAddServer(["legacy-server"]);
  assert.equal(result.registrations[0]?.command, "legacy-command");
  assert.deepEqual(result.catalogRequests, []);
  await checkout("remote-only");
  await runAddServer(["remote-server"]);
  assert.equal(result.registrations[1]?.command, "remote-command");
  assert.deepEqual(result.catalogRequests, [
    `${raw}/index.json`,
    `${raw}/servers/remote-server.yaml`,
  ]);
});

test("cached remote index does not borrow unindexed local manifest", async (t) => {
  const cached = await checkout("cached-remote");
  await put(
    tmp,
    ".cache/forge-kit/catalog-index.json",
    JSON.stringify(index("remote-server")),
  );
  await put(
    cached,
    "catalog/servers/remote-server.yaml",
    server("remote-server", "unindexed-command"),
  );
  const offlineIndex = stubFetch(t, {
    [`${raw}/servers/remote-server.yaml`]: server(
      "remote-server",
      "remote-command",
    ),
  });
  await runAddServer(["remote-server"]);
  assert.equal(offlineIndex.registrations[0]?.command, "remote-command");
  assert.deepEqual(offlineIndex.catalogRequests, [
    `${raw}/index.json`,
    `${raw}/servers/remote-server.yaml`,
  ]);
});

async function externalSkillCheckout(name: string, id = "external-skill") {
  const cwd = await checkout(name);
  await put(
    cwd,
    "packages/catalog/catalog/index.json",
    JSON.stringify(index(id, "skill")),
  );
  await put(
    cwd,
    `packages/catalog/catalog/skills/${id}/manifest.json`,
    JSON.stringify({
      source: {
        repo: "https://github.com/fixture/upstream",
        ref: "abc123",
        path: "SKILL.md",
      },
    }),
  );
}

test("external skill uses its manifest source when local body is absent", async (t) => {
  await externalSkillCheckout("external");
  const upstream =
    "https://raw.githubusercontent.com/fixture/upstream/abc123/SKILL.md";
  const result = stubFetch(t, { [upstream]: "explicit upstream body" });
  await runInstall(["external-skill"]);
  assert.equal(
    await readFile(
      path.join(tmp, ".claude/skills/external-skill/SKILL.md"),
      "utf8",
    ),
    "explicit upstream body",
  );
  assert.deepEqual(result.catalogRequests, [upstream]);
});

function stallFetch(t: TestContext) {
  const previous = process.env.FORGE_KIT_FETCH_TIMEOUT_MS;
  process.env.FORGE_KIT_FETCH_TIMEOUT_MS = "15";
  t.after(() => {
    if (previous === undefined) delete process.env.FORGE_KIT_FETCH_TIMEOUT_MS;
    else process.env.FORGE_KIT_FETCH_TIMEOUT_MS = previous;
  });
  let signal: AbortSignal | null | undefined;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string | URL, init?: RequestInit) => {
      signal = init?.signal;
      await new Promise<never>((_, reject) => {
        const timer = setTimeout(
          () => reject(new Error("watchdog: signal never aborted")),
          250,
        );
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(signal!.reason);
          },
          { once: true },
        );
      });
      throw new Error("unreachable");
    },
  );
  return () => signal?.aborted;
}

test("stalled upstream skill download respects the catalog timeout", async (t) => {
  await externalSkillCheckout("external-timeout", "stalled-skill");
  const aborted = stallFetch(t);
  await assert.rejects(runInstall(["stalled-skill"]), { name: "TimeoutError" });
  assert.equal(aborted(), true);
});

test("stalled remote index aborts and returns the cached index", async (t) => {
  await checkout("timeout-index");
  const fallback = index("cached-timeout");
  await put(
    tmp,
    ".cache/forge-kit/catalog-index.json",
    JSON.stringify(fallback),
  );
  const aborted = stallFetch(t);
  assert.deepEqual(await loadIndex(), fallback);
  assert.equal(
    aborted(),
    true,
    "the remote request must be aborted, not merely rejected by the watchdog",
  );
});

test("catalog fetch uses the default timeout for invalid overrides and bounds raw file requests", async (t) => {
  const previous = process.env.FORGE_KIT_FETCH_TIMEOUT_MS;
  t.after(() => {
    if (previous === undefined) delete process.env.FORGE_KIT_FETCH_TIMEOUT_MS;
    else process.env.FORGE_KIT_FETCH_TIMEOUT_MS = previous;
  });
  const durations: number[] = [];
  const signal = new AbortController().signal;
  t.mock.method(AbortSignal, "timeout", (duration: number) => {
    durations.push(duration);
    return signal;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string | URL, init?: RequestInit) => {
      assert.equal(init?.signal, signal);
      return new Response("fixture");
    },
  );
  for (const override of [
    undefined,
    "abc",
    "0",
    "-1",
    "1.5",
    "999999999999",
    "1200",
  ]) {
    if (override === undefined) delete process.env.FORGE_KIT_FETCH_TIMEOUT_MS;
    else process.env.FORGE_KIT_FETCH_TIMEOUT_MS = override;
    assert.equal(await fetchRawFile("catalog/servers/sample.yaml"), "fixture");
  }
  assert.deepEqual(durations, [10000, 10000, 10000, 10000, 10000, 10000, 1200]);
});
