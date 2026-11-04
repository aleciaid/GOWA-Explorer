import type {
  ApiResponse,
  EndpointDef,
  ExplorerSettings,
  ServerConfig,
  Transport,
} from "./types";
import { ApiError as Err } from "./types";

export { ApiError } from "./types";

export const DEFAULT_SETTINGS: ExplorerSettings = {
  transport: "direct",
  proxyUrl: "/api/proxy",
  allowedHosts: [],
  authCheckPath: "/app/info",
  directHealthPath: "/health",
  confirmDestructive: true,
};

export function normalizeBaseUrl(input: string): string {
  const raw = input.trim().replace(/\/+$/, "");
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Err("invalid-url", "URL tidak valid. Contoh: https://gowa.example.com");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Err("invalid-url", "Hanya protokol http:// atau https:// yang diizinkan.");
  }
  if (!u.hostname) throw new Err("invalid-url", "Host tidak boleh kosong.");
  return u.origin + u.pathname.replace(/\/+$/, "");
}

export function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

const SENSITIVE_HEADERS = ["authorization", "cookie", "proxy-authorization", "x-api-key", "x-device-token"];

export function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    out[k] = SENSITIVE_HEADERS.includes(k.toLowerCase()) ? maskValue(v) : v;
  }
  return out;
}

export function maskValue(v: string): string {
  if (v.length <= 8) return "********";
  const prefix = v.startsWith("Basic ") || v.startsWith("Bearer ") ? v.split(" ")[0] + " " : "";
  return prefix + "********";
}

export interface RequestArgs {
  server: ServerConfig;
  settings: ExplorerSettings;
  endpoint: Pick<EndpointDef, "method" | "path" | "auth" | "headers">;
  pathValues?: Record<string, string>;
  queryValues?: Record<string, string>;
  body?: string;
  extraHeaders?: Record<string, string>;
}

export function buildUrl(args: RequestArgs, opts: { includeQuery: boolean }): string {
  const { server, endpoint, pathValues = {}, queryValues = {} } = args;
  let path = endpoint.path.replace(/\{([^}]+)\}/g, (_, k) => encodeURIComponent(pathValues[k] ?? ""));
  const url = new URL(server.baseUrl + path);
  if (opts.includeQuery) {
    for (const [k, v] of Object.entries(queryValues)) {
      if (v !== "" && v !== undefined && v !== null) url.searchParams.set(k, v);
    }
    if (!url.searchParams.has("device_id") && server.deviceId) url.searchParams.set("device_id", server.deviceId);
  }
  return url.toString();
}

export function buildHeaders(args: RequestArgs): Record<string, string> {
  const { server, endpoint, extraHeaders = {} } = args;
  const headers: Record<string, string> = {};
  if (args.body !== undefined && args.body !== "") headers["Content-Type"] = "application/json";
  if (server.deviceId) headers["X-Device-Id"] = server.deviceId;
  Object.assign(headers, endpoint.headers ?? {}, extraHeaders);
  if (endpoint.auth !== "none" && server.username && server.password) {
    if (server.authType === "basic") headers["Authorization"] = "Basic " + toBase64(`${server.username}:${server.password}`);
  }
  return headers;
}

function isCorsError(e: unknown): boolean {
  return e instanceof TypeError;
}

export async function executeRequest(args: RequestArgs): Promise<ApiResponse> {
  const url = buildUrl(args, { includeQuery: true });
  const headers = buildHeaders(args);
  const method = args.endpoint.method;
  const transport = args.settings.transport;

  if (transport === "direct") {
    return directFetch(method, url, headers, args.body);
  }
  return proxyFetch(args, method, url, headers);
}

async function directFetch(method: string, url: string, headers: Record<string, string>, body?: string): Promise<ApiResponse> {
  const start = performance.now();
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: method === "GET" || method === "DELETE" ? undefined : body,
      credentials: "omit",
    });
    const text = await res.text();
    const h: Record<string, string> = {};
    res.headers.forEach((v, k) => (h[k] = v));
    return { status: res.status, statusText: res.statusText, headers: h, body: text, responseTime: Math.round(performance.now() - start), transport: "direct" };
  } catch (e: unknown) {
    throw translateFetchError(e, method, url);
  }
}

function translateFetchError(e: unknown, _method: string, url: string): Err {
  if (isCorsError(e)) {
    return new Err(
      "cors",
      `Request ke ${new URL(url).host} diblokir (CORS / network gagal). Browser tidak bisa membaca response jika server tidak mengirim header Access-Control-Allow-Origin. Aktifkan mode Proxy di Settings jika backend proxy aplikasi tersedia.`,
    );
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (/timeout|timed out/i.test(msg)) return new Err("timeout", "Request timeout. Server lambat atau tidak merespons.");
  if (/Failed to fetch|NetworkError|load failed/i.test(msg))
    return new Err("connection-refused", "Tidak bisa menghubungi server (connection refused / DNS gagal / CORS). Periksa URL dan pastikan server GOWA berjalan.");
  return new Err("network", msg);
}

async function proxyFetch(args: RequestArgs, method: string, url: string, headers: Record<string, string>): Promise<ApiResponse> {
  const start = performance.now();
  let res: Response;
  try {
    res = await fetch(args.settings.proxyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: url, method, headers, body: method === "GET" ? undefined : args.body }),
    });
  } catch {
    throw new Err("proxy-unavailable", "Backend proxy tidak tersedia. Jalankan `npm start` (atau dev server dengan proxy) lalu coba lagi.");
  }
  const elapsed = Math.round(performance.now() - start);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Err("proxy-unavailable", json?.error ? `Proxy menolak request: ${json.error}` : "Backend proxy mengembalikan response tidak valid.");
  }
  return {
    status: json.status,
    statusText: json.statusText ?? "",
    headers: json.headers ?? {},
    body: json.body ?? "",
    responseTime: elapsed,
    transport: "proxy",
  };
}

export function classifyStatus(status: number): Err | null {
  if (status < 400) return null;
  return new Err("http", statusMessage(status), status);
}

export function statusMessage(status: number): string {
  const map: Record<number, string> = {
    400: "400 Bad Request — parameter/body tidak valid.",
    401: "401 Unauthorized — username/password salah atau auth tidak aktif.",
    403: "403 Forbidden — akses ditolak.",
    404: "404 Not Found — endpoint tidak ada atau device tidak ditemukan.",
    422: "422 Validation Error — data ditolak oleh validasi server.",
    500: "500 Internal Server Error — error di server GOWA.",
    502: "502 Bad Gateway — server upstream bermasalah.",
    503: "503 Service Unavailable — layanan tidak tersedia.",
  };
  return map[status] ?? `HTTP ${status}`;
}

export function prettyJson(s: string): string {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

export function isJsonContent(headers: Record<string, string>, body: string): boolean {
  const ct = Object.entries(headers).find(([k]) => k.toLowerCase() === "content-type")?.[1] ?? "";
  if (ct.includes("json")) return true;
  const t = body.trim();
  return t.startsWith("{") || t.startsWith("[");
}

export function transportLabel(t: Transport): string {
  return t === "direct" ? "Direct (browser)" : "Proxy";
}
