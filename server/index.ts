import express from "express";
import path from "node:path";
import dns from "node:dns/promises";
import net from "node:net";

/**
 * Backend proxy GOWA API Explorer.
 * Bukan bagian dari server GOWA — jalankan terpisah (`npm start`).
 * Melindungi session & mencegah SSRF.
 */

const PORT = Number(process.env.PORT ?? 8787);
const ALLOWED_HOSTS = (process.env.PROXY_ALLOWED_HOSTS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const ALLOW_PRIVATE = process.env.PROXY_ALLOW_PRIVATE === "1";
const MAX_BODY = 5 * 1024 * 1024;
const TIMEOUT_MS = 60_000;

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: MAX_BODY }));

const rate = new Map<string, { count: number; reset: number }>();
app.use("/api/proxy", (req, res, next) => {
  const key = req.ip ?? "anon";
  const now = Date.now();
  const entry = rate.get(key);
  if (!entry || entry.reset < now) rate.set(key, { count: 1, reset: now + 60_000 });
  else if (++entry.count > 120) return res.status(429).json({ error: "rate limit" });
  next();
});

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) return true;
  if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
  return false;
}

async function validateTarget(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("protocol tidak diizinkan");
  if (url.username || url.password) throw new Error("userinfo pada URL tidak diizinkan");
  const host = url.hostname.toLowerCase();
  if (ALLOWED_HOSTS.length > 0 && !ALLOWED_HOSTS.includes(host)) throw new Error(`host ${host} tidak ada di whitelist`);
  if (!ALLOW_PRIVATE) {
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (addrs.some((a) => isPrivateIp(a.address))) throw new Error("tujuan mengarah ke alamat privat (SSRF diblokir)");
  }
  return url;
}

app.post("/api/proxy", async (req, res) => {
  const { target, method = "GET", headers = {}, body } = req.body ?? {};
  if (typeof target !== "string") return res.status(400).json({ error: "target wajib" });
  const allowedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"];
  if (!allowedMethods.includes(String(method).toUpperCase())) return res.status(400).json({ error: "method tidak diizinkan" });

  let url: URL;
  try {
    url = await validateTarget(target);
  } catch (e) {
    return res.status(400).json({ error: e instanceof Error ? e.message : "target tidak valid" });
  }

  const safeHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
    if (["host", "content-length", "connection"].includes(k.toLowerCase())) continue;
    if (typeof v === "string") safeHeaders[k] = v;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      method: String(method).toUpperCase(),
      headers: safeHeaders,
      body: ["GET", "HEAD"].includes(String(method).toUpperCase()) ? undefined : body,
      signal: controller.signal,
      redirect: "manual",
    });
    const text = await r.text();
    const out: Record<string, string> = {};
    r.headers.forEach((v, k) => (out[k] = v));
    res.json({ status: r.status, statusText: r.statusText, headers: out, body: text });
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    res.status(aborted ? 504 : 502).json({ error: aborted ? "timeout" : e instanceof Error ? e.message : "proxy error" });
  } finally {
    clearTimeout(timer);
  }
});

const dist = path.join(process.cwd(), "dist");
app.use(express.static(dist));
app.use((_req: express.Request, res: express.Response) => {
  res.sendFile(path.join(dist, "index.html"));
});

app.listen(PORT, () => {
  console.log(`GOWA API Explorer running at http://localhost:${PORT}`);
  console.log(ALLOWED_HOSTS.length ? `Whitelist: ${ALLOWED_HOSTS.join(", ")}` : "Whitelist: (semua host publik)");
  if (ALLOW_PRIVATE) console.log("WARNING: PROXY_ALLOW_PRIVATE=1 — SSRF ke alamat privat diizinkan.");
});
