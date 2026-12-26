import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

type Item = { kind: "skill" | "server"; id: string };
const scriptsRoot = fileURLToPath(new URL("../", import.meta.url));

function metadata(id: string) {
  return {
    id,
    name: id,
    description: "Synthetic catalog fixture",
    translations: { "pt-BR": { name: id, description: "Fixture de catálogo" } },
  };
}

function validateCollections(collections: Record<string, Item[]>) {
  const fixture = mkdtempSync(path.join(tmpdir(), "forgekit-collection-test-"));
  try {
    const scripts = path.join(fixture, "scripts");
    const catalog = path.join(fixture, "catalog");
    mkdirSync(path.join(scripts, "lib"), { recursive: true });
    writeFileSync(
      path.join(scripts, "package.json"),
      JSON.stringify({ type: "module" }),
    );
    symlinkSync(
      path.join(scriptsRoot, "node_modules"),
      path.join(scripts, "node_modules"),
      "junction",
    );
    cpSync(
      path.join(scriptsRoot, "validate-catalog.ts"),
      path.join(scripts, "validate-catalog.ts"),
    );
    cpSync(
      path.join(scriptsRoot, "lib/catalog.ts"),
      path.join(scripts, "lib/catalog.ts"),
    );
    cpSync(
      path.join(scriptsRoot, "../schemas"),
      path.join(fixture, "schemas"),
      { recursive: true },
    );
    mkdirSync(path.join(catalog, "skills/shared-entry"), { recursive: true });
    mkdirSync(path.join(catalog, "servers"), { recursive: true });
    mkdirSync(path.join(catalog, "collections"), { recursive: true });
    writeFileSync(
      path.join(catalog, "skills/shared-entry/manifest.json"),
      JSON.stringify({
        ...metadata("shared-entry"),
        version: "1.0.0",
        tags: ["test"],
        provider: "any",
      }),
    );
    writeFileSync(
      path.join(catalog, "servers/shared-entry.yaml"),
      yaml.dump({
        ...metadata("shared-entry"),
        transport: "stdio",
        command: "node",
        tags: ["test"],
        provider: "any",
      }),
    );
    for (const [id, items] of Object.entries(collections)) {
      writeFileSync(
        path.join(catalog, "collections", `${id}.yaml`),
        yaml.dump({ ...metadata(id), items }),
      );
    }
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", path.join(scripts, "validate-catalog.ts")],
      {
        cwd: scriptsRoot,
        encoding: "utf8",
        timeout: 15_000,
      },
    );
    if (result.error) throw result.error;
    return result;
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

const skill: Item = { kind: "skill", id: "shared-entry" };
const server: Item = { kind: "server", id: "shared-entry" };

test("rejects duplicate (kind, id) pairs and identifies the collection and entry", () => {
  const result = validateCollections({
    "duplicate-collection": [skill, server, { id: skill.id, kind: skill.kind }],
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(
    result.stderr,
    /collection duplicate-collection.*duplicate.*skill:shared-entry/,
  );
  assert.doesNotMatch(result.stderr, /references missing/);
});

test("allows the same id in different kinds and repeated entries across collections", () => {
  const result = validateCollections({
    "first-collection": [skill, server],
    "second-collection": [skill],
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /catalog valid/);
});

test("still rejects missing references", () => {
  const result = validateCollections({
    "missing-collection": [{ kind: "server", id: "missing-entry" }],
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(
    result.stderr,
    /collection missing-collection references missing server:missing-entry/,
  );
});
