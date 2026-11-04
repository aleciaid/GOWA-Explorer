import { Eye, Copy, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { JsonViewer } from "@/components/json-viewer";
import { MethodBadge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatTime } from "@/lib/utils";
import type { RequestRecord } from "@/lib/types";
import { useApp } from "@/state/app";

export function HistoryPage() {
  const { history, clearHistory } = useApp();
  const [selected, setSelected] = useState<RequestRecord | null>(null);
  const navigate = useNavigate();

  const copyRequest = async (h: RequestRecord) => {
    const curl = [
      `curl -X ${h.method} '${h.url}'`,
      ...Object.entries(h.requestHeaders).map(([k, v]) => `  -H '${k}: ${v}'`),
      ...(h.requestBody ? [`  --data '${h.requestBody.replace(/'/g, "'\\''")}'`] : []),
    ].join(" \\\n");
    await navigator.clipboard.writeText(curl);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Request History</h1>
          <p className="text-sm text-slate-500">{history.length} request tersimpan di sesi ini. Authorization/password disensor.</p>
        </div>
        <Button variant="outline" disabled={history.length === 0} onClick={clearHistory}>
          <Trash2 className="h-3.5 w-3.5" /> Clear History
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {history.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">Belum ada request.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                <MethodBadge method={h.method} />
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{h.endpoint}</span>
                <span className="hidden text-[11px] text-slate-400 md:inline">{formatTime(h.timestamp)}</span>
                <span className="text-[11px] text-slate-500">{h.responseTime}ms</span>
                <span className="rounded bg-slate-100 px-1.5 text-[10px] text-slate-500 dark:bg-slate-800">{h.transport}</span>
                <StatusPill status={h.status} ok={h.ok} />
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" title="View Detail" onClick={() => setSelected(h)}><Eye className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" title="Copy Request (curl)" onClick={() => copyRequest(h)}><Copy className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" title="Replay Request" onClick={() => navigate(`/explorer?endpoint=${encodeURIComponent(h.endpoint)}&method=${h.method}`)}><RotateCcw className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="text-[11px] text-slate-500">Replay membuka endpoint di API Explorer dengan default payload; sesuaikan body lalu Execute.</p>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selected && <MethodBadge method={selected.method} />}
              <span className="font-mono text-sm">{selected?.endpoint}</span>
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-xs">
              <Section title="Request URL">
                <code className="break-all">{selected.url}</code>
              </Section>
              <Section title="Request Headers (sensor)">
                <JsonViewer value={JSON.stringify(selected.requestHeaders, null, 2)} maxHeight="10rem" />
              </Section>
              {selected.requestBody && (
                <Section title="Request Body">
                  <JsonViewer value={selected.requestBody} maxHeight="12rem" />
                </Section>
              )}
              <Section title="Response">
                <div className="flex items-center gap-2">
                  <StatusPill status={selected.status} ok={selected.ok} />
                  <span>{selected.responseTime} ms</span>
                  {selected.error && <span className="text-red-500">{selected.error}</span>}
                </div>
                {selected.responseBody && <JsonViewer value={selected.responseBody} maxHeight="14rem" className="mt-2" />}
              </Section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-semibold text-slate-500">{title}</p>
      {children}
    </div>
  );
}
