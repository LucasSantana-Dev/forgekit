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

type Fixture = {
  kind: "skill" | "doc" | "tutorial";
  id: string;
  pt: Record<string, unknown>;
};

const scriptsRoot = fileURLToPath(new URL("../", import.meta.url));

function writeEntry(catalog: string, { kind, id, pt }: Fixture) {
  const common = {
    id,
    description: "Synthetic catalog fixture",
    tags: ["test"],
    translations: { "pt-BR": pt },
  };
  if (kind === "skill") {
    const dir = path.join(catalog, "skills", id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "manifest.json"),
      JSON.stringify({
        ...common,
        name: id,
        version: "1.0.0",
        provider: "any",
      }),
    );
    return;
  }
  const dir = path.join(catalog, kind === "doc" ? "docs" : "tutorials");
  mkdirSync(dir, { recursive: true });
  const data = {
    ...common,
    title: id,
    ...(kind === "tutorial"
      ? { relates_to: [{ kind: "skill", id: "valid-skill" }] }
      : {}),
  };
  writeFileSync(
    path.join(dir, `${id}.md`),
    `---\n${yaml.dump(data)}---\nFixture\n`,
  );
}

function validate(fixtures: Fixture[]) {
  const fixture = mkdtempSync(path.join(tmpdir(), "forgekit-i18n-test-"));
  try {
    const scripts = path.join(fixture, "scripts");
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
    for (const entry of fixtures)
      writeEntry(path.join(fixture, "catalog"), entry);
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", path.join(scripts, "validate-catalog.ts")],
      {
        cwd: scriptsRoot,
        env: { ...process.env, FORGE_KIT_SKIP_I18N_CHECK: "0" },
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

const valid: Fixture[] = [
  {
    kind: "skill",
    id: "valid-skill",
    pt: { name: "Habilidade", description: "Descrição" },
  },
  {
    kind: "doc",
    id: "valid-doc",
    pt: { title: "Documento", description: "Descrição" },
  },
  {
    kind: "tutorial",
    id: "valid-tutorial",
    pt: { title: "Tutorial", description: "Descrição" },
  },
];

test("accepts nonblank translated name or title and description", () => {
  const result = validate(valid);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /catalog valid/);
});

test("reports every invalid translated field and entry without aborting parity validation", () => {
  const result = validate([
    ...valid,
    {
      kind: "skill",
      id: "bad-type",
      pt: { name: 42, description: ["invalid"] },
    },
    { kind: "skill", id: "bad-blank", pt: { name: "", description: " \t" } },
    { kind: "doc", id: "bad-doc", pt: { title: {}, description: "" } },
    {
      kind: "tutorial",
      id: "bad-tutorial",
      pt: { title: " ", description: false },
    },
  ]);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  for (const [kind, id, field] of [
    ["skill", "bad-type", "name"],
    ["skill", "bad-blank", "name"],
    ["doc", "bad-doc", "title"],
    ["tutorial", "bad-tutorial", "title"],
  ]) {
    const header = result.stderr
      .split("\n")
      .findIndex(
        (line) =>
          line.includes(`i18n parity ${kind} ${id} (`) &&
          line.includes(kind === "skill" ? "manifest.json" : `${id}.md`),
      );
    assert.notEqual(header, -1, result.stderr);
    const reasons = result.stderr
      .split("\n")
      .slice(header + 1, header + 3)
      .join("\n");
    assert.ok(reasons.includes(`translations.pt-BR.${field}`), reasons);
    assert.ok(reasons.includes("translations.pt-BR.description"), reasons);
  }
  assert.doesNotMatch(result.stderr, /TypeError/);
  assert.match(result.stderr, /validation errors/);
});
