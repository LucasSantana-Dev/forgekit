import { test, expect } from "@jest/globals";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const root = new URL("../", import.meta.url);
const read = (relative) => readFileSync(new URL(relative, root), "utf8");
const catalog = "packages/catalog/catalog/";

test("the legacy RAG catalog ID discovers the maintained LoreKite server", () => {
  const server = parse(read(`${catalog}servers/rag-index.yaml`));
  const index = JSON.parse(read(`${catalog}index.json`));
  const entry = index.entries.find(
    (item) => item.kind === "server" && item.id === "rag-index",
  );
  expect(server.id).toBe("rag-index");
  expect(server.command).toBe("sqlrecall-mcp");
  expect(server.name).toContain("LoreKite");
  expect(server.translations["pt-BR"].name).toContain("LoreKite");
  expect(entry.tags).toEqual(expect.arrayContaining(["lorekite", "sqlrecall"]));
  expect(server.args).toEqual([]);
  expect(server.homepage).toBe("https://github.com/LucasSantana-Dev/lorekite");
  expect(server.usage.prerequisites.join(" ")).toContain("lorekite-build");
  expect(entry.name).toBe(server.name);
  expect(entry.description).toBe(server.description);
  expect(entry.collectionMembership).toContain("context-rag-launchpad");
});

test("both locale guides point to LoreKite rather than the frozen engine", () => {
  for (const guide of [
    "packages/core/kit/rag/README.md",
    "locales/pt-BR/kit/rag/README.md",
  ]) {
    const text = read(guide);
    expect(text).toContain("https://github.com/LucasSantana-Dev/lorekite");
    expect(text).toContain("lorekite-build");
    expect(text).toContain("sqlrecall-mcp");
    expect(text).not.toContain("https://github.com/LucasSantana-Dev/shelfmark");
    expect(text).not.toContain("cp -r kit/rag/scripts/");
  }
});

test("the related Codex parity guide uses the same maintained MCP contract", () => {
  const guide = read(`${catalog}docs/codex-parity.md`);
  const server = parse(read(`${catalog}servers/rag-index.yaml`));
  expect(guide).toContain(`[mcp_servers.${server.id}]`);
  expect(guide).toContain(`command = "${server.command}"`);
  expect(guide).toContain("lorekite-build");
  expect(guide).not.toContain(".claude/rag-index/venv/bin/python");
});

test("the rebuild skill separates public LoreKite setup from private scripts", () => {
  const server = parse(read(`${catalog}servers/rag-index.yaml`));
  const id = "adt-rag-index-rebuild";
  const skill = `${catalog}skills/${id}/`;
  const manifest = JSON.parse(read(`${skill}manifest.json`));
  const entry = JSON.parse(read(`${catalog}index.json`)).entries.find(
    (item) => item.kind === "skill" && item.id === id,
  );
  expect(entry.description).toBe(manifest.description);
  expect(entry.description).toContain("LoreKite");
  expect(entry.description).toMatch(/\breindex\b/i);
  const [guide, personal] = read(`${skill}SKILL.md`).split(/^## Private workflow/m);
  expect(guide).toContain(server.homepage);
  expect(guide).toContain(server.command);
  expect(guide).toMatch(/lorekite-build[\s\S]*sources\.yaml[\s\S]*lorekite-build/);
  expect(guide).not.toMatch(/\.claude\/rag-index|build\.py/);
  expect(personal).toContain("build.py --incremental");
});

test("public setup uses an installable source checkout across the catalog", () => {
  const server = parse(read(`${catalog}servers/rag-index.yaml`));
  const skill = read(`${catalog}skills/adt-rag-index-rebuild/SKILL.md`);
  const parity = read(`${catalog}docs/codex-parity.md`);
  const prerequisites = server.usage.prerequisites.join(" ");
  for (const text of [skill, parity, prerequisites]) {
    expect(text).not.toMatch(/\bpipx?\s+install\s+(?:lorekite|sqlrecall)\b/i);
    expect(text).toContain("pip install -e .");
  }
  for (const guide of [skill.split(/^## Private workflow/m)[0], parity]) {
    expect(guide).toContain(`git clone ${server.homepage}.git`);
    expect(guide).toContain("cd lorekite &&");
    expect(guide).toContain("python3 -m venv .venv");
    expect(guide).toContain(". .venv/bin/activate");
  }
});

test("structured transfer discovery connects the existing skills to one pinned Profile guide", () => {
  const entries = JSON.parse(read(`${catalog}index.json`)).entries.filter(
    (item) =>
      item.kind === "skill" &&
      item.tags.includes("handoff") &&
      item.tags.includes("lorekite"),
  );
  const guide = read("README.md").match(
    /https:\/\/github\.com\/LucasSantana-Dev\/sharekit-profile\/blob\/[a-f0-9]{40}\/claude\/skills\/handoff\/references\/v1\.md/,
  )[0];
  for (const id of ["adt-knowledge-loop", "adt-resume"]) {
    const entry = entries.find((item) => item.id === id);
    const folder = `${catalog}skills/${id}`;
    const manifest = JSON.parse(read(`${folder}/manifest.json`));
    expect(entry.description).toBe(manifest.description);
    expect(entry.description).toContain("handoff.v1");
    expect(manifest.translations["pt-BR"].description).toContain("handoff.v1");
    for (const path of [manifest.source.path, `${folder}/SKILL.md`]) {
      expect(read(path)).toContain(guide);
    }
  }
  expect(read("locales/pt-BR/kit/core/skills/resume.md")).toContain(guide);
  const install = read("README.md").match(
    /lorekite\[handoff\] @ git\+https:\/\/github\.com\/LucasSantana-Dev\/lorekite\.git@[a-f0-9]{40}/,
  )[0];
  expect(read("README.pt-BR.md")).toContain(guide);
  expect(read("README.pt-BR.md")).toContain(install);
  for (const path of ["README.md", "README.pt-BR.md"]) {
    expect(read(path)).toContain(guide.replace("/v1.md", "/memory.md"));
  }
});
