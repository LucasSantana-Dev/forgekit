import { test, expect } from "@jest/globals";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const cli = JSON.parse(read("packages/cli/package.json"));
const bin = `packages/cli/${cli.bin["forge-kit"].replace(/^\.\//, "")}`;

test("both quickstarts build the workspace CLI and install a bundled skill", () => {
  const catalog = JSON.parse(read("packages/catalog/catalog/index.json"));
  for (const file of ["README.md", "README.pt-BR.md"]) {
    const blocks = [...read(file).matchAll(/```bash\n([\s\S]*?)```/g)];
    const example = blocks.find(([, body]) => body.includes(`node ${bin} install `));
    expect(example).toBeDefined();
    const commands = example[1].trim().split("\n");
    expect(commands.slice(0, 2)).toEqual([
      `pnpm --filter ${cli.name} install --frozen-lockfile --ignore-scripts`,
      "pnpm run cli:build",
    ]);
    const id = commands[2].split(" ").at(-1);
    expect(commands[2]).toBe(`node ${bin} install ${id}`);
    expect(catalog.entries).toContainEqual(expect.objectContaining({ id, kind: "skill" }));
    expect(read(`packages/catalog/catalog/skills/${id}/SKILL.md`).trim()).toBeTruthy();
  }
});

test("CLI and install guides do not require a registry release", () => {
  for (const file of ["packages/cli/README.md", "docs/guides/installing.md"]) {
    expect(read(file)).not.toMatch(/\b(?:npx|npm (?:i|install) -g) forge-kit\b/);
  }
});

test("source builds use the workspace Node.js minimum", () => {
  const { engines } = JSON.parse(read("package.json"));
  const minimum = engines.node.replace(/^>=/, "");
  for (const file of ["README.md", "README.pt-BR.md", "packages/cli/README.md"]) {
    expect(read(file)).toContain(`Node.js ${minimum}+`);
  }
});

test("gateway examples load the configured env file from the repository root", () => {
  const guides = ["packages/cli/README.md", "docs/guides/installing.md"];
  for (const file of ["README.md", "README.pt-BR.md", ...guides]) {
    expect(read(file)).toContain(`node --env-file=infra/gateway/.env ${bin} setup `);
  }
  for (const file of guides) {
    const guide = read(file);
    expect(guide).toContain("cd infra/gateway");
    expect(guide).toContain("cd ../..");
    expect(guide).not.toContain("cp .env.example .env");
  }
});
