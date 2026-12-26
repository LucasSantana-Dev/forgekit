import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { installCommand } from "../src/lib/ui.ts";

const root = new URL("../../../", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");

test("copy commands match the English and Portuguese source quickstarts", () => {
  const cli = "node packages/cli/dist/index.js";
  const gateway = "node --env-file=infra/gateway/.env packages/cli/dist/index.js";
  for (const file of ["README.md", "README.pt-BR.md"]) {
    const guide = read(file);
    assert.ok(guide.includes(installCommand("skill", "prompting-discipline")), file);
    assert.ok(guide.includes(`${gateway} setup claude-code`), file);
  }
  for (const kind of ["skill", "agent", "hook", "command", "tool"]) {
    assert.equal(installCommand(kind, "sample"), `${cli} install sample`);
  }
  assert.equal(installCommand("server", "rag-index"), `${gateway} add-server rag-index`);
  assert.equal(installCommand("collection", "sample"), null);
  assert.ok(read("infra/gateway/README.md").includes(`${gateway} setup claude-code`));
});

test("public examples do not require an unpublished forge-kit package", () => {
  const files = [
    "infra/gateway/README.md",
    "apps/web/public/og-image.svg",
    "packages/catalog/catalog/tutorials/rag-recall-setup.md",
    ...readdirSync(new URL("apps/web/src/", root), { recursive: true })
      .filter((file) => /\.(astro|ts)$/.test(file))
      .map((file) => `apps/web/src/${file}`),
  ];
  assert.deepEqual(files.filter((file) => /\b(?:npx|npm (?:i|install) -g) forge-kit\b/.test(read(file))), []);
});

test("the published RAG tutorial installs catalog skills and delegates indexing to sqlrecall", () => {
  const tutorial = read("packages/catalog/catalog/tutorials/rag-recall-setup.md");
  const catalog = JSON.parse(read("packages/catalog/catalog/index.json"));
  const commands = tutorial.match(/^node .* install .+$/gm);
  assert.ok(commands?.length);
  for (const command of commands) {
    const id = command.split(" ").at(-1);
    assert.equal(command, installCommand("skill", id));
    assert.ok(catalog.entries.some((entry) => entry.kind === "skill" && entry.id === id), id);
  }
  assert.ok(tutorial.includes("sqlrecall-build"));
  assert.doesNotMatch(tutorial, /\brag index \./);
});

test("the RAG tutorial uses public MCP retrieval for a cited summary", () => {
  const tutorial = read("packages/catalog/catalog/tutorials/rag-recall-setup.md");
  assert.doesNotMatch(tutorial, /adt-rag-context-pack|\.claude\/rag-index|pack\.py/);
  const summary = tutorial.split("## Step 4")[1].split("## Troubleshooting")[0];
  assert.match(summary, /rag_query/);
  assert.match(summary, /summari[sz]e/i);
  assert.match(summary, /cite/i);
});
