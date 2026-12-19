import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EndpointCard } from "@/components/endpoint-card";
import { Input } from "@/components/ui/input";
import { CATEGORIES, CATEGORY_NOTES } from "@/lib/endpoints";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/app";

export function DocsPage() {
  const { endpoints } = useApp();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>(searchParams.get("category") ?? "All");

  const cats = useMemo(() => {
    const present = new Set(endpoints.map((e) => e.category));
    return ["All", ...CATEGORIES.filter((c) => present.has(c)), ...[...present].filter((c) => !CATEGORIES.includes(c))];
  }, [endpoints]);

  const filtered = endpoints.filter((e) => {
    if (cat !== "All" && e.category !== cat) return false;
    if (!q.trim()) return true;
    const t = q.toLowerCase();
    return e.path.toLowerCase().includes(t) || e.name.toLowerCase().includes(t) || e.description.toLowerCase().includes(t);
  });

  const grouped = filtered.reduce<Record<string, typeof filtered>>((acc, e) => {
    (acc[e.category] ??= []).push(e);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
      <aside className="shrink-0 lg:w-56">
        <div className="lg:sticky lg:top-20">
          <div className="relative mb-3">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input className="pl-8" placeholder="Cari endpoint..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <nav className="-mx-3 flex gap-1 overflow-x-auto px-3 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
            {cats.map((c) => {
              const count = c === "All" ? endpoints.length : endpoints.filter((e) => e.category === c).length;
              return (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={cn(
                    "flex shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-xs",
                    cat === c ? "bg-blue-50 font-medium text-[#2563EB] dark:bg-blue-950 dark:text-blue-300" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                  )}
                >
                  <span>{c === "All" ? "Semua" : c}</span>
                  <span className="text-[10px] text-slate-400">{count}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-5">
        <div>
          <h1 className="text-lg font-bold sm:text-xl">API Documentation</h1>
          <p className="text-sm text-slate-500">
            {filtered.length} endpoint · registry GOWA OpenAPI <b>v10.7.0</b>. Label <b>OpenAPI</b> = ada di spec;{" "}
            <b>Legacy v9</b> = dihapus di v10; <b>Belum Diverifikasi</b> = format dapat berbeda antarversi.
          </p>
        </div>
        {Object.entries(grouped).map(([category, list]) => (
          <section key={category} id={category} className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {category} <span className="text-xs font-normal text-slate-400">({list.length})</span>
            </h2>
            {CATEGORY_NOTES[category] && (
              <p className="rounded-md border border-blue-200 bg-blue-50 p-2.5 text-[11px] leading-relaxed text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
                {CATEGORY_NOTES[category]}
              </p>
            )}
            {list.map((e) => (
              <EndpointCard key={e.id} endpoint={e} />
            ))}
          </section>
        ))}
        {filtered.length === 0 && <p className="text-sm text-slate-500">Tidak ada endpoint yang cocok.</p>}
      </div>
    </div>
  );
}
