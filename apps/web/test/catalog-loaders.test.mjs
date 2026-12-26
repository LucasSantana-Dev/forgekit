import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

// Place a copy of the real loader beside a disposable catalog. Its existing
// discovery logic resolves the fixture without changing cwd or production code.
async function fixture(t) {
  const root = await mkdtemp(fileURLToPath(new URL("../.catalog-fixture-", import.meta.url)));
  t.after(() => rm(root, { recursive: true, force: true }));
  const module = path.join(root, "apps/web/src/lib/catalog.ts");
  await mkdir(path.dirname(module), { recursive: true });
  await copyFile(new URL("../src/lib/catalog.ts", import.meta.url), module);
  const catalog = path.join(root, "packages/catalog/catalog");
  await mkdir(catalog, { recursive: true });
  return {
    catalog,
    loaders: await import(pathToFileURL(module).href),
    async put(relative, contents) {
      const file = path.join(catalog, relative);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, contents, "utf8");
    },
  };
}

const kinds = [
  ["skills", "getSkills", "name", "json"],
  ["servers", "getServers", "name", "yaml"],
  ["collections", "getCollections", "name", "yaml"],
  ["docs", "getDocs", "title", "md"],
  ["tutorials", "getTutorials", "title", "md"],
  ["agents", "getAgents", "name", "md"],
  ["hooks", "getHooks", "name", "json"],
  ["commands", "getCommands", "name", "json"],
  ["tools", "getTools", "name", "json"],
];

function entryPath(kind, id, format) {
  return format === "json"
    ? `${kind}/${id}/manifest.json`
    : `${kind}/${id}.${format}`;
}
function encode(data, format) {
  // JSON is also valid YAML. Markdown uses YAML front matter.
  return format === "md"
    ? `---\n${JSON.stringify(data)}\n---\nFixture body\n`
    : JSON.stringify(data);
}
function valid(label) {
  return { id: "good-entry", [label]: "Fixture name", description: "Fixture description", tags: ["test"] };
}

test("all web catalog loaders skip invalid required text fields and retain valid entries", async (t) => {
  const { loaders, put } = await fixture(t);
  const warnings = [];
  t.mock.method(console, "warn", (...args) => warnings.push(args.join(" ").split(path.sep).join("/")));
  for (const [kind, loader, label, format] of kinds) {
    const good = valid(label);
    const invalid = {
      "bad-id": { ...good, id: 123 },
      "bad-name": { ...good, id: "bad-name", [label]: undefined },
      "bad-description": { ...good, id: "bad-description", description: "  \t" },
    };
    await put(entryPath(kind, good.id, format), encode(good, format));
    for (const [id, data] of Object.entries(invalid)) {
      await put(entryPath(kind, id, format), encode(data, format));
    }
    const result = await loaders[loader]();
    assert.deepEqual(result.map((entry) => entry.id), [good.id], kind);
    assert.equal(result[0][label], good[label]);
    for (const id of Object.keys(invalid)) {
      assert.ok(warnings.some((message) => message.includes(entryPath(kind, id, format))), id);
    }
  }
  assert.equal(warnings.length, kinds.length * 3);
});

test("malformed and non-object parsed entries do not prevent valid siblings from loading", async (t) => {
  const { loaders, put } = await fixture(t);
  const warnings = [];
  t.mock.method(console, "warn", (...args) => warnings.push(args.join(" ").split(path.sep).join("/")));
  await put("skills/good-entry/manifest.json", encode(valid("name"), "json"));
  await put("skills/broken/manifest.json", "{bad");
  await put("skills/array/manifest.json", "[]");
  await put("servers/good-entry.yaml", encode(valid("name"), "yaml"));
  await put("servers/broken.yaml", "id: [");
  await put("servers/null.yaml", "null");
  await put("docs/good-entry.md", encode(valid("title"), "md"));
  await put("docs/broken.md", "---\nid: [\n---\nbody");
  assert.deepEqual((await loaders.getSkills()).map((entry) => entry.id), ["good-entry"]);
  assert.deepEqual((await loaders.getServers()).map((entry) => entry.id), ["good-entry"]);
  assert.deepEqual((await loaders.getDocs()).map((entry) => entry.id), ["good-entry"]);
  for (const invalid of ["skills/broken/manifest.json", "skills/array/manifest.json",
    "servers/broken.yaml", "servers/null.yaml", "docs/broken.md"]) {
    assert.ok(warnings.some((message) => message.includes(invalid)), invalid);
  }
});
