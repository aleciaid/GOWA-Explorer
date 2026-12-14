import { Play, Loader2, RotateCcw, AlertTriangle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { JsonViewer } from "@/components/json-viewer";
import { Alert } from "@/components/ui/alert";
import { DeprecatedBadge, MethodBadge, StatusPill, VerifiedBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ApiError, buildUrl, executeRequest, isJsonContent, prettyJson } from "@/lib/api-client";
import type { ApiResponse, EndpointDef } from "@/lib/types";
import { makeRecord, useApp } from "@/state/app";

interface TryItOutArgs {
  pathValues: Record<string, string>;
  queryValues: Record<string, string>;
  body: string;
  extraHeaders: Record<string, string>;
}

function defaultArgs(endpoint: EndpointDef): TryItOutArgs {
  const pathValues: Record<string, string> = {};
  const queryValues: Record<string, string> = {};
  for (const p of endpoint.params ?? []) {
    const v = p.example !== undefined ? String(p.example) : "";
    if (p.in === "path") pathValues[p.name] = v;
    else queryValues[p.name] = v;
  }
  const body = endpoint.bodyExample !== undefined ? JSON.stringify(endpoint.bodyExample, null, 2) : endpoint.bodyRawExample ?? "";
  return { pathValues, queryValues, body, extraHeaders: {} };
}

export function EndpointCard({ endpoint, defaultOpen = false }: { endpoint: EndpointDef; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [args, setArgs] = useState<TryItOutArgs>(() => defaultArgs(endpoint));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<ApiError | string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { server, settings, addRecord } = useApp();

  useEffect(() => {
    setArgs(defaultArgs(endpoint));
  }, [endpoint.id, endpoint.path, endpoint.method]);

  const fullUrl = useMemo(() => {
    if (!server) return "";
    try {
      return buildUrl({ server, settings, endpoint, pathValues: args.pathValues, queryValues: args.queryValues }, { includeQuery: true });
    } catch {
      return "";
    }
  }, [server, settings, endpoint, args]);

  const hasBody = endpoint.method !== "GET" && endpoint.method !== "DELETE";

  const run = async () => {
    if (!server) return;
    setConfirmOpen(false);
    setLoading(true);
    setError(null);
    setResult(null);
    const started = performance.now();
    try {
      const res = await executeRequest({
        server,
        settings,
        endpoint,
        pathValues: args.pathValues,
        queryValues: args.queryValues,
        body: hasBody && args.body.trim() ? args.body : undefined,
        extraHeaders: args.extraHeaders,
      });
      setResult(res);
      addRecord(
        makeRecord(server, settings, endpoint, { ...args, body: hasBody ? args.body : undefined, transport: settings.transport }, {
          status: res.status,
          ok: res.status < 400,
          responseTime: res.responseTime,
          responseHeaders: res.headers,
          responseBody: res.body.slice(0, 20000),
        }),
      );
    } catch (e) {
      const err = e as ApiError;
      setError(err.message ?? String(e));
      addRecord(
        makeRecord(server, settings, endpoint, { ...args, body: hasBody ? args.body : undefined, transport: settings.transport }, {
          status: null,
          ok: false,
          responseTime: Math.round(performance.now() - started),
          error: err.message,
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  const executeClick = () => {
    if (endpoint.destructive && settings.confirmDestructive) setConfirmOpen(true);
    else run();
  };

  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button className="flex w-full items-start gap-2 p-3 text-left sm:items-center sm:gap-3" onClick={() => setOpen((o) => !o)}>
        <MethodBadge method={endpoint.method} className="mt-0.5 shrink-0 sm:mt-0" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
          <span className="break-all font-mono text-xs hover:underline sm:text-sm">{endpoint.path}</span>
          <span className="truncate text-[11px] text-slate-500 sm:text-xs md:hidden">{endpoint.name}</span>
          <span className="hidden min-w-0 flex-1 truncate text-xs text-slate-500 md:inline">{endpoint.name}</span>
        </span>
        {endpoint.deprecated ? <DeprecatedBadge /> : <VerifiedBadge verified={endpoint.verified} />}
      </button>

      {open && (
        <div className="min-w-0 space-y-4 border-t border-slate-100 p-3 dark:border-slate-800 sm:p-4">
          <p className="break-words text-sm text-slate-600 dark:text-slate-300">{endpoint.description}</p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
            <span>Auth: <b className="text-slate-700 dark:text-slate-200">{endpoint.auth === "none" ? "None" : "Server config"}</b></span>
            <span>Category: <b className="text-slate-700 dark:text-slate-200">{endpoint.category}</b></span>
            {endpoint.destructive && (
              <span className="inline-flex items-center gap-1 text-amber-600">
                <AlertTriangle className="h-3 w-3" /> Mengubah data
              </span>
            )}
          </div>

          {endpoint.deprecated && (
            <Alert variant="warn" title="Endpoint legacy v9">
              Endpoint ini dihapus di GOWA v10. Pakai padanan <code>/devices/{"{device_id}"}/*</code> bila server Anda v10.
            </Alert>
          )}

          {!endpoint.verified && !endpoint.deprecated && (
            <Alert variant="warn" title="Belum Diverifikasi">
              Format endpoint/payload untuk versi GOWA Anda belum diuji. Ini bukan endpoint yang diklaim resmi — edit payload bila perlu.
            </Alert>
          )}

          <div className="rounded-md bg-slate-50 p-2 font-mono text-xs break-all dark:bg-slate-950">
            <span className="font-bold">{endpoint.method}</span> {fullUrl || <span className="text-slate-400">Belum terhubung</span>}
          </div>

          {endpoint.verified && (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">Response Example</p>
              <JsonViewer value={JSON.stringify(endpoint.responseExample, null, 2)} maxHeight="14rem" />
            </div>
          )}

          <div className="grid gap-3">
            {(endpoint.params ?? []).length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {endpoint.params!.map((p) => (
                  <div key={`${p.in}-${p.name}`} className="space-y-1">
                    <Label>
                      {p.name} <span className="text-slate-400">({p.in})</span>
                      {p.required && <span className="text-red-500"> *</span>}
                    </Label>
                    <Input
                      value={(p.in === "path" ? args.pathValues : args.queryValues)[p.name] ?? ""}
                      onChange={(e) =>
                        setArgs((a) => (p.in === "path"
                          ? { ...a, pathValues: { ...a.pathValues, [p.name]: e.target.value } }
                          : { ...a, queryValues: { ...a.queryValues, [p.name]: e.target.value } }))
                      }
                      placeholder={p.description}
                    />
                  </div>
                ))}
              </div>
            )}

            {hasBody && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label>Request Body (JSON)</Label>
                  <button className="text-[11px] text-[#2563EB] hover:underline" onClick={() => setArgs((a) => ({ ...a, body: a.body ? prettyJson(a.body) : "{}" }))}>
                    Format
                  </button>
                </div>
                <Textarea className="code min-h-[160px]" value={args.body} onChange={(e) => setArgs((a) => ({ ...a, body: e.target.value }))} spellCheck={false} />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" className="flex-1 sm:flex-none" onClick={executeClick} disabled={loading || !server}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Execute
            </Button>
            <Button size="sm" variant="outline" className="flex-1 sm:flex-none" onClick={() => { setArgs(defaultArgs(endpoint)); setResult(null); setError(null); }}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
          </div>

          {error && (
            <Alert variant="error" title="Request gagal">
              {typeof error === "string" ? error : (error as ApiError).message}
              {typeof error !== "string" && (error as ApiError).kind === "cors" && (
                <p className="mt-1">
                  Aktifkan mode Proxy di Settings untuk melewati batasan CORS browser (proxy berjalan terpisah, bukan di server GOWA).
                </p>
              )}
            </Alert>
          )}

          {result && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <StatusPill status={result.status} ok={result.status < 400} />
                <span>{result.responseTime} ms</span>
                <span>{result.transport === "direct" ? "Direct" : "Proxy"}</span>
                <span className="truncate font-mono">{result.statusText}</span>
              </div>
              {result.status >= 400 && (
                <Alert variant="error" title={`HTTP ${result.status}`}>
                  {statusHint(result.status)}
                </Alert>
              )}
              <JsonViewer value={isJsonContent(result.headers, result.body) ? result.body : result.body || "(empty body)"} />
              <details>
                <summary className="cursor-pointer text-xs text-slate-500">Response headers</summary>
                <JsonViewer value={JSON.stringify(result.headers, null, 2)} maxHeight="12rem" />
              </details>
            </div>
          )}
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi request</DialogTitle>
            <DialogDescription>
              Endpoint ini berpotensi mengubah data di server GOWA. Kirim <b>{endpoint.method} {endpoint.path}</b> ke {server?.baseUrl}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Batal</Button>
            <Button variant="destructive" onClick={run}>Ya, Kirim</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function statusHint(status: number) {
  const map: Record<number, string> = {
    400: "Data request tidak valid (body/param salah).",
    401: "Unauthorized: cek username/password atau tipe auth server.",
    403: "Akses ditolak.",
    404: "Endpoint/device tidak ditemukan.",
    422: "Validasi gagal: periksa format payload.",
    500: "Server GOWA error. Cek log server.",
  };
  return map[status] ?? `Server merespons HTTP ${status}.`;
}
