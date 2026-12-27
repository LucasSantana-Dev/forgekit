import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

export interface GatewayConfig {
  baseUrl: string;
  adminUser: string;
  adminToken: string;
  port: number;
}

// Parse the single-line token from the gateway's Compose .env. Keep literal
// values (no interpolation or shell evaluation) and Node 20.11 compatibility.
function parseGatewayAdminToken(raw: string): string {
  const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\" };
  let token = "";
  for (const line of raw.split(/\r?\n/)) {
    const assignment = /^\s*(?:export\s+)?GATEWAY_ADMIN_TOKEN\s*=(.*)$/.exec(line);
    if (!assignment) continue;
    const value = assignment[1].trim();
    const quoted = /^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$|^'((?:[^'\\]|\\.)*)'\s*(?:#.*)?$/.exec(value);
    if (quoted?.[1] !== undefined) {
      token = quoted[1].replace(/\\([nrt"\\])/g, (_, escape: string) => escapes[escape]);
    } else if (quoted?.[2] !== undefined) {
      token = quoted[2].replace(/\\'/g, "'");
    } else if (!/^["']/.test(value)) {
      token = assignment[1].replace(/\s+#.*$/, "").trim();
    }
  }
  return token;
}

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

function gatewayRequestSignal(): AbortSignal {
  return AbortSignal.timeout(DEFAULT_REQUEST_TIMEOUT_MS);
}

export async function loadGatewayConfig(repoRoot?: string): Promise<GatewayConfig> {
  // Priority:
  //   1. process.env (ADTL_GATEWAY_URL / ADTL_GATEWAY_TOKEN / ADTL_GATEWAY_USER)
  //   2. infra/gateway/.env in the provided repoRoot (fallback: legacy gateway/.env)
  //   3. Defaults (localhost:4444, admin, unset token — will fail at request time)
  const port = Number(process.env.GATEWAY_PORT ?? 4444);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`GATEWAY_PORT must be an integer between 1 and 65535 (got: ${port})`);
  }
  const baseUrl = process.env.ADTL_GATEWAY_URL ?? `http://127.0.0.1:${port}`;
  const adminUser = process.env.ADTL_GATEWAY_USER ?? process.env.ADMIN_USER ?? "admin";
  let adminToken = process.env.ADTL_GATEWAY_TOKEN ?? process.env.GATEWAY_ADMIN_TOKEN ?? "";

  if (!adminToken && repoRoot) {
    const candidates = [
      path.join(repoRoot, "infra", "gateway", ".env"),
      path.join(repoRoot, "gateway", ".env"),
    ];
    for (const envFile of candidates) {
      if (existsSync(envFile)) {
        const raw = await readFile(envFile, "utf8");
        adminToken = parseGatewayAdminToken(raw);
        break;
      }
    }
  }

  return { baseUrl, adminUser, adminToken, port };
}

function authHeader(cfg: GatewayConfig): string {
  const creds = Buffer.from(`${cfg.adminUser}:${cfg.adminToken}`).toString("base64");
  return `Basic ${creds}`;
}

export async function pingGateway(cfg: GatewayConfig): Promise<boolean> {
  try {
    const res = await fetch(`${cfg.baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function listUpstreams(cfg: GatewayConfig): Promise<Array<{ id: string; name: string }>> {
  const res = await fetch(`${cfg.baseUrl}/gateways`, {
    headers: { Authorization: authHeader(cfg) },
    signal: gatewayRequestSignal(),
  });
  if (!res.ok) throw new Error(`GET /gateways → ${res.status}`);
  return (await res.json()) as Array<{ id: string; name: string }>;
}

export async function registerUpstream(
  cfg: GatewayConfig,
  spec: Record<string, unknown>,
): Promise<{ id: string; name: string }> {
  const existing = await listUpstreams(cfg);
  const name = spec.name ?? spec.id;
  const match = existing.find((g) => g.name === name);
  const method = match ? "PUT" : "POST";
  const urlPath = match ? `/gateways/${match.id}` : "/gateways";
  const res = await fetch(`${cfg.baseUrl}${urlPath}`, {
    method,
    headers: {
      Authorization: authHeader(cfg),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(spec),
    signal: gatewayRequestSignal(),
  });
  if (!res.ok) throw new Error(`${method} ${urlPath} → ${res.status} ${await res.text().catch(() => "")}`);
  return (await res.json()) as { id: string; name: string };
}

export async function getVirtualServerByName(
  cfg: GatewayConfig,
  name: string,
): Promise<{ id: string; name: string } | null> {
  const res = await fetch(`${cfg.baseUrl}/servers`, {
    headers: { Authorization: authHeader(cfg) },
    signal: gatewayRequestSignal(),
  });
  if (!res.ok) throw new Error(`GET /servers → ${res.status}`);
  const arr = (await res.json()) as Array<{ id: string; name: string }>;
  return arr.find((s) => s.name === name) ?? null;
}
