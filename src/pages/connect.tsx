import { RefreshCw, ShieldCheck, ShieldQuestion, Clock3 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { executeRequest, normalizeBaseUrl, prettyJson } from "@/lib/api-client";
import { useApp } from "@/state/app";
import type { ApiError, ExplorerSettings, ServerConfig } from "@/lib/types";

const DEFAULT_AUTH_CHECK = "/app/info";

export interface ConnectCheck {
  status: number;
  ok: boolean;
  authOk: boolean;
  message: string;
  body?: string;
  version?: string;
}

/** Cek auth memakai endpoint ber-auth (default /app/info). 2xx = koneksi + kredensial OK. */
export async function checkAuthEndpoint(server: ServerConfig, settings: ExplorerSettings, path: string): Promise<ConnectCheck> {
  const endpoint = { method: "GET" as const, path: path || DEFAULT_AUTH_CHECK, auth: server.authType === "none" ? ("none" as const) : ("server-config" as const) };
  try {
    const res = await executeRequest({ server, settings, endpoint });
    const body = prettyJson(res.body).slice(0, 500);
    let version: string | undefined;
    try {
      const parsed = JSON.parse(res.body);
      const v = parsed?.results?.version ?? parsed?.version;
      if (typeof v === "string") version = v;
    } catch {
      /* bukan JSON */
    }
    if (res.status >= 200 && res.status < 300)
      return { status: res.status, ok: true, authOk: true, message: `LIVE · ${path} → ${res.status}${version ? ` · ${version}` : ""}`, body, version };
    if (res.status === 401) return { status: res.status, ok: false, authOk: false, message: `401 Unauthorized — username/password salah (${path}).`, body };
    if (res.status === 403) return { status: res.status, ok: false, authOk: false, message: `403 Forbidden — auth diterima tetapi akses ditolak (${path}).`, body };
    if (res.status === 404) return { status: res.status, ok: false, authOk: true, message: `404 — path ${path} tidak ada di versi server ini. Coba path lain.`, body };
    return { status: res.status, ok: false, authOk: res.status !== 500, message: `HTTP ${res.status} dari ${path}.`, body };
  } catch (e) {
    const err = e as ApiError;
    return {
      status: 0,
      ok: false,
      authOk: false,
      message:
        err.kind === "cors"
          ? "Diblokir CORS/network saat browser memanggil server. Aktifkan mode Proxy di Settings atau jalankan `npm start`."
          : err.message,
    };
  }
}

export function ConnectServerPage() {
  const { connect, settings, updateSettings } = useApp();
  const navigate = useNavigate();
  const [baseUrl, setBaseUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [authType, setAuthType] = useState<ServerConfig["authType"]>("basic");
  const [healthPath, setHealthPath] = useState(settings.directHealthPath);
  const [authPath, setAuthPath] = useState(settings.authCheckPath);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; body?: string } | null>(null);

  const doConnect = () => {
    setResult(null);
    setLoading(true);
    (async () => {
      try {
        const nextSettings: ExplorerSettings = { ...settings, directHealthPath: healthPath, authCheckPath: authPath };
        if (healthPath !== settings.directHealthPath || authPath !== settings.authCheckPath) updateSettings({ directHealthPath: healthPath, authCheckPath: authPath });
        const server: ServerConfig = {
          baseUrl: normalizeBaseUrl(baseUrl),
          username,
          password,
          authType,
          deviceId,
          status: "unverified",
          connectedAt: Date.now(),
        };
        const check = await checkAuthEndpoint(server, nextSettings, authPath);
        if (check.ok) {
          connect({ ...server, status: "connected", version: check.version });
          navigate("/docs");
          return;
        }
        if (check.authOk) {
          connect({ ...server, status: "connected" });
          setResult({ ok: true, message: `Terhubung, tetapi ${check.message}`, body: check.body });
          return;
        }
        setResult({ ok: false, message: check.message, body: check.body });
      } catch (e) {
        setResult({ ok: false, message: e instanceof Error ? e.message : String(e) });
      } finally {
        setLoading(false);
      }
    })();
  };

  const doConnectUnverified = () => {
    setResult(null);
    try {
      connect({
        baseUrl: normalizeBaseUrl(baseUrl),
        username,
        password,
        authType,
        deviceId,
        status: "unverified",
        connectedAt: Date.now(),
      });
      navigate("/dashboard");
    } catch (e) {
      setResult({ ok: false, message: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2563EB] text-lg font-black text-white">G</div>
        <div>
          <h1 className="text-lg font-bold">GOWA API Explorer</h1>
          <p className="text-xs text-slate-500">Dokumentasi & pengujian API untuk server GOWA Anda</p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-sm font-semibold">Connect to GOWA</h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            doConnect();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="url">GOWA Server URL</Label>
            <Input id="url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://gowa.example.com" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="user">Username</Label>
            <Input id="user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pass">Password</Label>
            <Input id="pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Authentication</Label>
              <select
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                value={authType}
                onChange={(e) => setAuthType(e.target.value as ServerConfig["authType"])}
              >
                <option value="basic">HTTP Basic</option>
                <option value="none">None</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Device ID (opsional)</Label>
              <Input value={deviceId} onChange={(e) => setDeviceId(e.target.value)} placeholder="my-device" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Auth check path</Label>
            <Input value={authPath} onChange={(e) => setAuthPath(e.target.value)} placeholder="/app/info" />
            <p className="text-[11px] text-slate-400">
              2xx = koneksi + kredensial valid. 401 = password salah. 404 = path tidak ada (tetap terhubung, status live tidak terkonfirmasi).
            </p>
          </div>
          <details className="text-[11px] text-slate-400">
            <summary className="cursor-pointer">Health check path (opsional)</summary>
            <Input className="mt-1" value={healthPath} onChange={(e) => setHealthPath(e.target.value)} placeholder="/health" />
          </details>

          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Connect to Server
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setBaseUrl("");
                setUsername("");
                setPassword("");
                setDeviceId("");
                setResult(null);
              }}
            >
              Clear Form
            </Button>
          </div>
          <Button type="button" variant="ghost" size="sm" className="w-full" disabled={loading || !baseUrl} onClick={doConnectUnverified}>
            <ShieldQuestion className="h-3.5 w-3.5" /> Connect Without Verification
          </Button>
        </form>

        {result && (
          <Alert variant={result.ok ? "success" : "error"} title={result.ok ? "Terhubung" : "Verifikasi gagal"} className="mt-4">
            {result.message}
            {result.body && (
              <pre className="mt-2 max-h-32 overflow-auto rounded bg-black/5 p-2 text-[10px] dark:bg-white/5">{result.body}</pre>
            )}
          </Alert>
        )}
      </div>

      <div className="mt-4 space-y-2 text-[11px] text-slate-500">
        <p className="flex items-center gap-1">
          <Clock3 className="h-3 w-3" /> Kredensial disimpan sementara di session memory browser (sessionStorage) dan dihapus saat Disconnect / tab ditutup.
        </p>
        <p>Verifikasi berhasil → langsung masuk API Documentation dengan server aktif.</p>
      </div>
    </div>
  );
}
