import { Plus, Trash2, Pencil, RotateCcw, Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, MethodBadge, VerifiedBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";


import type { EndpointDef, HttpMethod } from "@/lib/types";
import { downloadText } from "@/lib/utils";
import { useApp } from "@/state/app";

const emptyEndpoint = (): EndpointDef => ({
  id: `custom-${Date.now()}`,
  name: "",
  category: "Custom",
  method: "GET",
  path: "/",
  description: "",
  verified: false,
  auth: "server-config",
  custom: true,
});

export function EndpointManagerPage() {
  const { endpoints, upsertCustom, deleteCustom, resetOverride, exportConfig, importConfig } = useApp();
  const [editing, setEditing] = useState<EndpointDef | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = () => {
    if (!editing) return;
    if (!editing.path.trim() || !editing.name.trim()) return;
    upsertCustom(editing);
    setEditing(null);
  };

  const exportJson = () => downloadText("gowa-endpoint-config.json", JSON.stringify(exportConfig(), null, 2));

  const importJson = (file: File) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(String(r.result));
        importConfig({ custom: data.custom ?? [], overrides: data.overrides ?? {}, hidden: data.hidden ?? [] });
      } catch {
        alert("File bukan JSON valid.");
      }
    };
    r.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Custom Endpoint Manager</h1>
          <p className="text-sm text-slate-500">Edit endpoint bawaan hanya menyimpan override lokal; definisi asli tidak berubah permanen.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportJson}><Download className="h-3.5 w-3.5" /> Export JSON</Button>
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" /> Import JSON</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
          <Button size="sm" onClick={() => setEditing(emptyEndpoint())}><Plus className="h-3.5 w-3.5" /> Add Endpoint</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Endpoints ({endpoints.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {endpoints.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
                <MethodBadge method={e.method} />
                <span className="font-mono text-xs">{e.path}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{e.name}</span>
                <Badge>{e.category}</Badge>
                {e.custom && <Badge className="bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">Custom</Badge>}
                <VerifiedBadge verified={e.verified} />
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" title="Edit" onClick={() => setEditing({ ...e })}><Pencil className="h-3.5 w-3.5" /></Button>
                  {!e.custom && (
                    <Button variant="ghost" size="icon" title="Reset override" onClick={() => resetOverride(e.id)}><RotateCcw className="h-3.5 w-3.5" /></Button>
                  )}
                  {e.custom ? (
                    <Button variant="ghost" size="icon" title="Delete" onClick={() => confirm(`Hapus ${e.name}?`) && deleteCustom(e.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  ) : (
                    <Button variant="ghost" size="icon" title="Reset ke definisi bawaan" onClick={() => resetOverride(e.id)}><RotateCcw className="h-3.5 w-3.5" /></Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.custom ? "Edit Custom Endpoint" : "Edit Endpoint"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1">
                  <Label>Name</Label>
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Method</Label>
                  <Select value={editing.method} onChange={(e) => setEditing({ ...editing, method: e.target.value as HttpMethod })}>
                    {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Input value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Path (pakai {"{param}"})</Label>
                  <Input value={editing.path} onChange={(e) => setEditing({ ...editing, path: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea className="min-h-[60px]" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Body Example (JSON)</Label>
                <Textarea
                  className="code min-h-[100px] text-xs"
                  defaultValue={editing.bodyExample ? JSON.stringify(editing.bodyExample, null, 2) : ""}
                  onChange={(e) => {
                    try {
                      setEditing({ ...editing, bodyExample: e.target.value.trim() ? JSON.parse(e.target.value) : undefined });
                    } catch {
                      setEditing({ ...editing, bodyRawExample: e.target.value });
                    }
                  }}
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={editing.verified} onChange={(e) => setEditing({ ...editing, verified: e.target.checked })} />
                Verified (sudah diuji terhadap server GOWA)
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Batal</Button>
            <Button onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

