import { test } from "node:test";
import assert from "node:assert/strict";
import { toolScriptCandidates } from "../src/commands/install.js";

test("resolves install-windows.ps1 for runtime 'other'", () => {
  const candidates = toolScriptCandidates("install-windows", {
    runtime: "other",
    source: { path: "packages/core/tools/install-windows.ps1" },
  });
  assert.equal(candidates[0], "install-windows.ps1");
  assert.ok(candidates.includes("install-windows.sh"));
});

test("probes .ps1 even when source.path is omitted for runtime 'other'", () => {
  const candidates = toolScriptCandidates("win-helper", { runtime: "other" });
  assert.deepEqual(candidates, ["win-helper.ps1", "win-helper.sh", "win-helper.bash"]);
});

test("preserves existing runtime candidates and deduplicates source basename", () => {
  assert.deepEqual(
    toolScriptCandidates("mcp-health", {
      runtime: "python",
      source: { path: "packages/core/tools/mcp-health.py" },
    }),
    ["mcp-health.py"],
  );
  assert.deepEqual(toolScriptCandidates("demo", { runtime: "node" }), [
    "demo.mjs",
    "demo.js",
    "demo.ts",
  ]);
  assert.deepEqual(
    toolScriptCandidates("review-tools", {
      runtime: "bash",
      source: { path: "packages/core/review-tools/install.sh" },
    }),
    ["install.sh", "review-tools.sh", "review-tools.bash"],
  );
});
