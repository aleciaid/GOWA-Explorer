import { Search } from "lucide-react";
import { useState } from "react";
import { EndpointCard } from "@/components/endpoint-card";
import { Input } from "@/components/ui/input";
import { useApp } from "@/state/app";

export function ExplorerPage() {
  const { endpoints } = useApp();
  const [q, setQ] = useState("");
  const filtered = endpoints.filter((e) => {
    if (!q.trim()) return true;
    const t = q.toLowerCase();
    return e.path.toLowerCase().includes(t) || e.name.toLowerCase().includes(t) || e.category.toLowerCase().includes(t);
  });

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold sm:text-xl">API Explorer</h1>
          <p className="text-sm text-slate-500">Klik endpoint, isi parameter, lalu Execute. Semua request memakai server aktif.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="pl-8" placeholder="Filter endpoint..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        {filtered.map((e) => (
          <EndpointCard key={e.id} endpoint={e} />
        ))}
        {filtered.length === 0 && <p className="text-sm text-slate-500">Tidak ada endpoint cocok.</p>}
      </div>
    </div>
  );
}
