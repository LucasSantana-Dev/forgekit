import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile, chmod } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { backupAndWrite } from "../src/lib/editors.js";

test("backupAndWrite writes config and backup with 0600 mode on POSIX", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "forgekit-editors-"));
  t.after(async () => rm(dir, { recursive: true, force: true }));

  const target = path.join(dir, "mcp.json");
  await writeFile(target, '{"old":true}\n', { mode: 0o644 });
  if (process.platform !== "win32") await chmod(target, 0o644);

  const nextContent = '{"mcpServers":{"library":{"command":"npx"}}}\n';
  await backupAndWrite(target, nextContent);

  assert.equal(await readFile(target, "utf8"), nextContent);
  assert.equal(await readFile(`${target}.bak`, "utf8"), '{"old":true}\n');

  if (process.platform !== "win32") {
    assert.equal((await stat(target)).mode & 0o777, 0o600);
    assert.equal((await stat(`${target}.bak`)).mode & 0o777, 0o600);
  }
});
