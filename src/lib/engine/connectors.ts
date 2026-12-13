/**
 * Connector Lab engine (inspired by reverse-api-engineer, MIT).
 *
 * Turns captured traffic (HAR) or an OpenAPI spec into a deduplicated
 * endpoint list, a typed TypeScript client, and a GuruStudio model-binding
 * draft. Pure functions only — the network probe lives in
 * src/routes/api/connectors/probe. Secrets are never embedded: generated
 * code refers to an env var (`<API_KEY_ENV>`), shown as a placeholder.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface ConnectorEndpoint {
  id: string;
  method: HttpMethod;
  /** Absolute URL template (may contain {path} params for OpenAPI). */
  url: string;
  /** Host part, for grouping. */
  host: string;
  /** Path template, e.g. /v1/images/generations or /items/{id}. */
  path: string;
  summary: string;
  authHeader?: string;
  queryParams: string[];
  from: 'har' | 'openapi';
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'endpoint';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseHostPath(url: URL): { host: string; path: string } {
  return { host: url.host, path: decodeURIComponent(url.pathname) };
}

function dedupe(endpoints: ConnectorEndpoint[]): ConnectorEndpoint[] {
  const seen = new Map<string, ConnectorEndpoint>();
  for (const endpoint of endpoints) {
    const key = `${endpoint.method} ${endpoint.url.split('?')[0]}`;
    if (!seen.has(key)) seen.set(key, endpoint);
  }
  return [...seen.values()];
}

/** Parse a HAR log object ({ log: { entries: [...] } }) into endpoints. */
export function parseHar(har: unknown): ConnectorEndpoint[] {
  if (!isRecord(har) || !isRecord(har.log) || !Array.isArray(har.log.entries)) return [];
  const out: ConnectorEndpoint[] = [];
  for (const entry of har.log.entries) {
    if (!isRecord(entry) || !isRecord(entry.request)) continue;
    const methodRaw = String(entry.request.method ?? 'GET').toUpperCase();
    const method = (METHODS.includes(methodRaw as HttpMethod) ? methodRaw : 'GET') as HttpMethod;
    const rawUrl = String(entry.request.url ?? '');
    if (!rawUrl) continue;
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      continue;
    }
    const { host, path } = parseHostPath(url);
    const headers = Array.isArray(entry.request.headers) ? entry.request.headers : [];
    const auth = headers.find((header) => isRecord(header) && String(header.name ?? '').toLowerCase() === 'authorization');
    const queryParams = [...url.searchParams.keys()];
    out.push({
      id: `har-${slugify(`${method}-${path}`)}`,
      method,
      url: `${url.origin}${url.pathname}`,
      host,
      path,
      summary: `${method} ${path}`,
      authHeader: auth ? 'Authorization' : undefined,
      queryParams,
      from: 'har'
    });
  }
  return dedupe(out);
}

/** Parse an OpenAPI/Swagger document into endpoints. */
export function parseOpenApi(spec: unknown, baseUrl = ''): ConnectorEndpoint[] {
  if (!isRecord(spec) || !isRecord(spec.paths)) return [];
  const out: ConnectorEndpoint[] = [];
  const servers = Array.isArray(spec.servers) ? spec.servers : [];
  const serverUrl = baseUrl || (isRecord(servers[0]) ? String(servers[0].url ?? '') : '');
  for (const [path, operations] of Object.entries(spec.paths)) {
    if (!isRecord(operations)) continue;
    for (const methodRaw of Object.keys(operations)) {
      const methodUpper = methodRaw.toUpperCase();
      if (!METHODS.includes(methodUpper as HttpMethod)) continue;
      const operation = isRecord(operations[methodRaw]) ? operations[methodRaw] : {};
      const parameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      const queryParams = parameters
        .filter((param) => isRecord(param) && param.in === 'query' && typeof param.name === 'string')
        .map((param) => String((param as Record<string, unknown>).name));
      let host = '';
      let origin = '';
      try {
        const absolute = new URL(path, serverUrl || 'https://api.example.com');
        host = absolute.host;
        origin = absolute.origin;
      } catch {
        host = 'api.example.com';
        origin = 'https://api.example.com';
      }
      out.push({
        id: `api-${slugify(`${methodUpper}-${path}`)}`,
        method: methodUpper as HttpMethod,
        url: `${origin}${path}`,
        host,
        path,
        summary: String(operation.summary ?? operation.operationId ?? `${methodUpper} ${path}`),
        authHeader: 'Authorization',
        queryParams,
        from: 'openapi'
      });
    }
  }
  return dedupe(out);
}

/** Auto-detect HAR vs OpenAPI and parse whichever it is. */
export function parseCapture(input: unknown, baseUrl = ''): ConnectorEndpoint[] {
  const fromHar = parseHar(input);
  if (fromHar.length) return fromHar;
  return parseOpenApi(input, baseUrl);
}

export interface BindingDraft {
  id: string;
  label: string;
  provider: 'remote';
  endpoint: string;
  method: HttpMethod;
  auth: { header: string; env: string };
  notes: string;
}

/** GuruStudio ModelBinding-shaped draft (provider remote, key via env). */
export function toBindingDraft(endpoint: ConnectorEndpoint, label?: string): BindingDraft {
  const name = label?.trim() || endpoint.summary;
  return {
    id: slugify(name),
    label: name,
    provider: 'remote',
    endpoint: endpoint.url,
    method: endpoint.method,
    auth: { header: endpoint.authHeader ?? 'Authorization', env: 'CONNECTOR_API_KEY' },
    notes: 'Draft generated by Connector Lab. Store the real key in a server secret (CONNECTOR_API_KEY) — never in client code.'
  };
}

// Minimal structural types so the generated client can be pasted anywhere.
function fnName(endpoint: ConnectorEndpoint): string {
  const words = endpoint.path.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const base = words.map((word, index) => (index === 0 ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1).toLowerCase())).join('') || 'endpoint';
  return `${endpoint.method.toLowerCase()}${base[0].toUpperCase()}${base.slice(1)}`;
}

/** Typed TypeScript fetch client with placeholders instead of secrets. */
export function toTypeScriptClient(endpoints: ConnectorEndpoint[], baseName = 'api'): string {
  const lines: string[] = [
    `// Generated by GuruStudio Connector Lab — endpoints captured from HAR/OpenAPI (design inspired by reverse-api-engineer, MIT).`,
    `// Set CONNECTOR_API_KEY in your server environment. Never hard-code keys.`,
    ``,
    `const BASE = process.env.CONNECTOR_BASE_URL ?? '${endpoints[0]?.host ? `https://${endpoints[0].host}` : 'https://api.example.com'}';`,
    `const KEY = process.env.CONNECTOR_API_KEY ?? '';`,
    ``,
    `async function call<T>(method: string, path: string, body?: unknown): Promise<T> {`,
    `  const response = await fetch(\`\${BASE}\${path}\`, {`,
    `    method,`,
    `    headers: { 'content-type': 'application/json', authorization: \`Bearer \${KEY}\` },`,
    `    body: body === undefined ? undefined : JSON.stringify(body)`,
    `  });`,
    `  if (!response.ok) throw new Error(\`Connector ${baseName} \${method} \${path} failed: \${response.status}\`);`,
    `  return (await response.json()) as T;`,
    `}`,
    ``
  ];
  for (const endpoint of endpoints) {
    const name = fnName(endpoint);
    const pathTemplate = endpoint.path.replace(/\{(\w+)\}/g, '__$1__');
    lines.push(`/** ${endpoint.summary} */`);
    if (endpoint.method === 'GET' || endpoint.method === 'DELETE' || endpoint.method === 'HEAD') {
      lines.push(`export const ${name} = (params: Record<string, string | number> = {}) =>`);
      lines.push(`  call<unknown>('${endpoint.method}', \`${pathTemplate}\`);`);
    } else {
      lines.push(`export const ${name} = (body: Record<string, unknown>) =>`);
      lines.push(`  call<unknown>('${endpoint.method}', \`${pathTemplate}\`, body);`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** cURL equivalent for a single endpoint (key redacted). */
export function toCurl(endpoint: ConnectorEndpoint): string {
  const hasBody = ['POST', 'PUT', 'PATCH'].includes(endpoint.method);
  const parts = [
    `curl -X ${endpoint.method} '${endpoint.url.replaceAll("'", "'\\''")}'`,
    `-H 'authorization: Bearer $CONNECTOR_API_KEY'`
  ];
  if (hasBody) parts.push(`-H 'content-type: application/json'`, `--data '{"prompt":"…"}'`);
  return parts.join(' \\\n  ');
}
