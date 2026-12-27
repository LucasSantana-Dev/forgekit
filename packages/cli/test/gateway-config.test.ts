import { test, beforeEach, afterEach, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadGatewayConfig, registerUpstream } from "../src/lib/gateway.js";

// Never read or use a real gateway .env or inherited configuration. The test
// process restores its original environment object after each fixture.
const savedEnv = process.env;
const tmpRoot = os.tmpdir();
beforeEach(() => {
  process.env = {};
});
afterEach(() => {
  process.env = savedEnv;
});

async function fixture(t: TestContext, text?: string) {
  const root = await mkdtemp(path.join(tmpRoot, "forgekit-env-"));
  t.after(async () => rm(root, { recursive: true, force: true }));
  const gateway = path.join(root, "gateway");
  await mkdir(gateway);
  if (text !== undefined) await writeFile(path.join(gateway, ".env"), text);
  return root;
}

test("preserves equals and literal hashes, removes whitespace-separated comments", async (t) => {
  const root = await fixture(
    t,
    [
      "# ignored",
      "",
      "OTHER=irrelevant",
      "GATEWAY_ADMIN_TOKEN_BACKUP=ignored",
      "GATEWAY_ADMIN_TOKEN = first=second#literal # trailing comment",
      "ADMIN_USER=ignored-file-user",
      "GATEWAY_PORT=9999",
    ].join("\r\n"),
  );
  assert.deepEqual(await loadGatewayConfig(root), {
    baseUrl: "http://127.0.0.1:4444",
    adminUser: "admin",
    adminToken: "first=second#literal",
    port: 4444,
  });
});

test("preserves quoted whitespace, equals and literal comment characters", async (t) => {
  const root = await fixture(
    t,
    'export GATEWAY_ADMIN_TOKEN="  fixture # value=with spaces  " # annotation\n',
  );
  assert.equal(
    (await loadGatewayConfig(root)).adminToken,
    "  fixture # value=with spaces  ",
  );
});

test("decodes double-quoted escapes without interpreting expressions", async (t) => {
  const root = await fixture(
    t,
    String.raw`GATEWAY_ADMIN_TOKEN="fixture \"quoted\"\\path\tend\nline\rreturn $UNEXPANDED"`,
  );
  assert.equal(
    (await loadGatewayConfig(root)).adminToken,
    'fixture "quoted"\\path\tend\nline\rreturn $UNEXPANDED',
  );
});

test("single-quoted tokens are literal except for an escaped quote", async (t) => {
  const root = await fixture(
    t,
    String.raw`GATEWAY_ADMIN_TOKEN='fixture # = it\'s \t $UNEXPANDED' # comment`,
  );
  assert.equal(
    (await loadGatewayConfig(root)).adminToken,
    "fixture # = it's \\t $UNEXPANDED",
  );
});

test("last valid assignment wins, including an explicitly empty value", async (t) => {
  const root = await fixture(
    t,
    "GATEWAY_ADMIN_TOKEN=first\nGATEWAY_ADMIN_TOKEN= # unset\n",
  );
  assert.equal((await loadGatewayConfig(root)).adminToken, "");
});

test("unterminated quote is not returned as a token", async (t) => {
  const root = await fixture(t, 'GATEWAY_ADMIN_TOKEN="unfinished\n');
  assert.equal((await loadGatewayConfig(root)).adminToken, "");
});

test("environment priority, defaults and file read errors are unchanged", async (t) => {
  const root = await fixture(t);
  await mkdir(path.join(root, "gateway", ".env")); // reading it would be an error
  process.env = {
    ADTL_GATEWAY_TOKEN: "fixture-env-preferred",
    GATEWAY_ADMIN_TOKEN: "fixture-env-fallback",
    ADTL_GATEWAY_URL: "http://gateway.invalid",
    ADTL_GATEWAY_USER: "fixture-user",
    ADMIN_USER: "ignored",
    GATEWAY_PORT: "5555",
  };
  assert.deepEqual(await loadGatewayConfig(root), {
    adminToken: "fixture-env-preferred",
    adminUser: "fixture-user",
    baseUrl: "http://gateway.invalid",
    port: 5555,
  });
  delete process.env.ADTL_GATEWAY_TOKEN;
  delete process.env.ADTL_GATEWAY_USER;
  delete process.env.ADTL_GATEWAY_URL;
  assert.deepEqual(await loadGatewayConfig(root), {
    adminToken: "fixture-env-fallback",
    adminUser: "ignored",
    baseUrl: "http://127.0.0.1:5555",
    port: 5555,
  });
  delete process.env.GATEWAY_ADMIN_TOKEN;
  await assert.rejects(loadGatewayConfig(root), { code: "EISDIR" });
});

test("missing file or repository root preserves unset token and default settings", async (t) => {
  const root = await fixture(t);
  const defaults = {
    adminToken: "",
    adminUser: "admin",
    baseUrl: "http://127.0.0.1:4444",
    port: 4444,
  };
  assert.deepEqual(await loadGatewayConfig(root), defaults);
  assert.deepEqual(await loadGatewayConfig(), defaults);
});

test("accepts the full valid gateway port range", async () => {
  for (const port of [1, 4444, 65535]) {
    process.env.GATEWAY_PORT = String(port);
    const config = await loadGatewayConfig();
    assert.equal(config.port, port);
    assert.equal(config.baseUrl, `http://127.0.0.1:${port}`);
  }
});

test("rejects invalid gateway ports before building the URL", async () => {
  for (const input of ["0", "-1", "65536", "99999", "1.5", "not-a-port", "Infinity", ""]) {
    process.env.GATEWAY_PORT = input;
    await assert.rejects(loadGatewayConfig(), {
      message: `GATEWAY_PORT must be an integer between 1 and 65535 (got: ${Number(input)})`,
    });
  }
});

test("prefers infra/gateway/.env over legacy gateway/.env", async (t) => {
  const root = await fixture(t, "GATEWAY_ADMIN_TOKEN=legacy-token\n");
  const infraGateway = path.join(root, "infra", "gateway");
  await mkdir(infraGateway, { recursive: true });
  await writeFile(path.join(infraGateway, ".env"), "GATEWAY_ADMIN_TOKEN=infra-token\n");
  assert.equal((await loadGatewayConfig(root)).adminToken, "infra-token");
});

test("registerUpstream propagates listUpstreams errors instead of swallowing them", async (t) => {
  const origFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = origFetch;
  });
  globalThis.fetch = async () => new Response("unauthorized", { status: 401 });
  await assert.rejects(
    registerUpstream(
      { baseUrl: "http://gateway.invalid", adminUser: "admin", adminToken: "bad", port: 4444 },
      { name: "demo" },
    ),
    { message: "GET /gateways → 401" },
  );
});

test("rejects invalid gateway ports even with an explicit URL", async () => {
  process.env.GATEWAY_PORT = "0";
  process.env.ADTL_GATEWAY_URL = "http://gateway.invalid";
  await assert.rejects(loadGatewayConfig(), {
    message: "GATEWAY_PORT must be an integer between 1 and 65535 (got: 0)",
  });
});
