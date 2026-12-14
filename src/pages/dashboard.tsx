import { Server, Shield, Boxes, History, CheckCircle2, XCircle, BookOpen, TerminalSquare } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { MethodBadge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORIES } from "@/lib/endpoints";
import { formatTime } from "@/lib/utils";
import { useApp } from "@/state/app";

export function DashboardPage() {
  const { server, endpoints, history, settings, disconnect } = useApp();
  const navigate = useNavigate();
  const success = history.filter((h) => h.ok).length;
  const failed = history.filter((h) => !h.ok).length;
  const cats = new Set(endpoints.map((e) => e.category));

  const stats = [
    { label: "Total Endpoint", value: endpoints.length, icon: Boxes },
    { label: "Kategori", value: cats.size, hint: `dari ${CATEGORIES.length}`, icon: BookOpen },
    { label: "Request Success", value: success, icon: CheckCircle2, tone: "text-[#16A34A]" },
    { label: "Request Failed", value: failed, icon: XCircle, tone: "text-[#DC2626]" },
  ];

  return (
    <div className="min-w-0 space-y-5">
      <div>
        <h1 className="text-lg font-bold sm:text-xl">Dashboard</h1>
        <p className="text-sm text-slate-500">Ringkasan server GOWA yang sedang terhubung.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4" /> Server
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Server URL" value={<span className="font-mono text-xs">{server?.baseUrl}</span>} />
            <Row
              label="Connection Status"
              value={
                <span className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${server?.status === "connected" ? "bg-[#16A34A]" : server ? "bg-amber-500" : "bg-red-500"}`} />
                  {server?.status === "connected" ? "Connected" : server ? "Unverified" : "Disconnected"}
                </span>
              }
            />
            <Row label="Authentication" value={server?.authType === "basic" ? "HTTP Basic" : "None"} />
            <Row label="Server Version" value={server?.version ?? "-"} />
            <Row label="Device ID" value={server?.deviceId || "-"} />
            <Row label="Transport" value={settings.transport === "direct" ? "Direct (browser)" : "Proxy"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> Aksi Cepat
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button onClick={() => navigate("/explorer")}>
              <TerminalSquare className="h-4 w-4" /> API Explorer
            </Button>
            <Button variant="outline" onClick={() => navigate("/docs")}>
              <BookOpen className="h-4 w-4" /> API Documentation
            </Button>
            <Button variant="outline" onClick={() => navigate("/")}>
              <Server className="h-4 w-4" /> Change Server
            </Button>
            <Button variant="destructive" onClick={() => { disconnect(); navigate("/"); }}>
              Disconnect
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-3 pt-5">
              <div className="rounded-md bg-slate-100 p-2 dark:bg-slate-800">
                <s.icon className={`h-4 w-4 ${s.tone ?? "text-slate-600 dark:text-slate-300"}`} />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none">{s.value}</p>
                <p className="mt-1 text-xs text-slate-500">{s.label} {s.hint && <span className="text-slate-400">{s.hint}</span>}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> API Request History
          </CardTitle>
          <Link to="/history" className="text-xs text-[#2563EB] hover:underline">
            Lihat semua
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">Belum ada request. Coba kirim request dari API Explorer.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.slice(0, 8).map((h) => (
                <div key={h.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <MethodBadge method={h.method} />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{h.endpoint}</span>
                  <span className="hidden text-[11px] text-slate-400 sm:inline">{formatTime(h.timestamp)}</span>
                  <span className="text-[11px] text-slate-500">{h.responseTime}ms</span>
                  <StatusPill status={h.status} ok={h.ok} />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-dashed border-slate-100 pb-2 last:border-0 dark:border-slate-800">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}
