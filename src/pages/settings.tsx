import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useApp } from "@/state/app";

export function SettingsPage() {
  const { settings, updateSettings, theme, toggleTheme, server, disconnect } = useApp();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">Settings</h1>

      <Card>
        <CardHeader><CardTitle>Transport</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Mode request</Label>
            <Select value={settings.transport} onChange={(e) => updateSettings({ transport: e.target.value as "direct" | "proxy" })}>
              <option value="direct">Direct — browser memanggil server GOWA langsung</option>
              <option value="proxy">Proxy — lewat backend proxy aplikasi</option>
            </Select>
          </div>
          {settings.transport === "proxy" && (
            <>
              <div className="space-y-1">
                <Label>Proxy URL</Label>
                <Input value={settings.proxyUrl} onChange={(e) => updateSettings({ proxyUrl: e.target.value })} />
              </div>
              <Alert variant="info" title="Tentang CORS">
                Browser memblokir response cross-origin tanpa header CORS. Aplikasi ini tidak bisa "mengatasi" CORS dari sisi browser. Mode Proxy memakai backend milik aplikasi ini (folder <code>server/</code>) — jalankan <code>npm start</code>. Proxy TIDAK dipasang di server GOWA.
              </Alert>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Koneksi</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Auth check path (verifikasi koneksi)</Label>
            <Input value={settings.authCheckPath} onChange={(e) => updateSettings({ authCheckPath: e.target.value })} placeholder="/app/info" />
          </div>
          <div className="space-y-1">
            <Label>Health check path</Label>
            <Input value={settings.directHealthPath} onChange={(e) => updateSettings({ directHealthPath: e.target.value })} placeholder="/health" />
            <p className="text-[11px] text-slate-400">Default GOWA: <code>/health</code>. Kosongkan jika server tidak menyediakan probe.</p>
          </div>
          <div className="space-y-1">
            <Label>Allowed hosts (proxy) — satu per baris, kosong = semua host publik</Label>
            <textarea
              className="code min-h-[70px] w-full rounded-md border border-slate-200 bg-white p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={settings.allowedHosts.join("\n")}
              onChange={(e) => updateSettings({ allowedHosts: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={settings.confirmDestructive} onChange={(e) => updateSettings({ confirmDestructive: e.target.checked })} />
            Konfirmasi sebelum request yang mengubah data
          </label>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/")}>Change Server</Button>
            <Button variant="destructive" onClick={() => { disconnect(); navigate("/"); }}>Disconnect & hapus kredensial</Button>
          </div>
          {server && <p className="text-[11px] text-slate-500">Aktif: <span className="font-mono">{server.baseUrl}</span></p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Tampilan</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm">Theme</span>
          <Button variant="outline" size="sm" onClick={toggleTheme}>{theme === "light" ? "Light → Dark" : "Dark → Light"}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Keamanan</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-xs text-slate-500">
          <p>• Password disimpan di sessionStorage (dihapus saat tab ditutup / Disconnect).</p>
          <p>• Authorization header disensor pada history dan log.</p>
          <p>• Hanya protokol http/https yang diizinkan; kredensial hanya dikirim ke server aktif.</p>
          <p>• Gunakan HTTPS bila server mendukung.</p>
        </CardContent>
      </Card>
    </div>
  );
}
