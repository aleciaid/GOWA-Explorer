import { ImagePlus, Plus, Send, Trash2, Loader2, AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import { JsonViewer } from "@/components/json-viewer";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { executeRequest, isJsonContent } from "@/lib/api-client";
import type { ApiResponse, EndpointDef } from "@/lib/types";
import { makeRecord, useApp } from "@/state/app";

type Kind = "quick_reply" | "cta_url" | "cta_copy" | "cta_call" | "single_select" | "send_location" | "carousel";

const KIND_LABEL: Record<Kind, string> = {
  quick_reply: "A. Quick Reply",
  cta_url: "B. CTA URL",
  cta_copy: "C. CTA Copy",
  cta_call: "D. CTA Call",
  single_select: "D. Single Select",
  send_location: "F. Send Location",
  carousel: "E. Carousel",
};

interface Section { rows: { id: string; title: string; description: string }[] }
interface CardItem { title: string; body: string; footer: string; image_base64: string; button: { name: "quick_reply" | "cta_url"; display_text: string; id: string; url: string } }

const emptyCard = (): CardItem => ({ title: "Judul", body: "Deskripsi card", footer: "", image_base64: "", button: { name: "quick_reply", display_text: "Pilih", id: "pilih", url: "" } });

export function BuilderPage() {
  const { server, settings, endpoints, addRecord } = useApp();
  const [kind, setKind] = useState<Kind>("quick_reply");
  const [phone, setPhone] = useState("6281234567890@s.whatsapp.net");
  const [body, setBody] = useState("Silakan pilih salah satu opsi");
  const [footer, setFooter] = useState("");

  const [qr, setQr] = useState([{ display_text: "Konfirmasi", id: "konfirmasi" }, { display_text: "Batalkan", id: "batalkan" }]);
  const [ctaUrl, setCtaUrl] = useState({ display_text: "Buka Website", url: "https://example.com" });
  const [ctaCopy, setCtaCopy] = useState({ display_text: "Salin Kode", copy_code: "KODE123" });
  const [ctaCall, setCtaCall] = useState({ display_text: "Hubungi Kami", phone_number: "+6281234567890" });
  const [sections, setSections] = useState<Section[]>([{ rows: [{ id: "1", title: "Layanan 1", description: "Deskripsi layanan 1" }, { id: "2", title: "Layanan 2", description: "Deskripsi layanan 2" }] }]);
  const [selectTitle, setSelectTitle] = useState("Pilih Layanan");
  const [cards, setCards] = useState<CardItem[]>([emptyCard(), emptyCard()]);

  const [jsonOverride, setJsonOverride] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const payload = useMemo(() => {
    const base: Record<string, unknown> = { phone, body };
    if (footer) base.footer = footer;
    if (kind === "quick_reply") base.buttons = qr.filter((b) => b.display_text || b.id).map((b) => ({ name: "quick_reply", params: { display_text: b.display_text, id: b.id } }));
    else if (kind === "cta_url") base.buttons = [{ name: "cta_url", params: { display_text: ctaUrl.display_text, url: ctaUrl.url } }];
    else if (kind === "cta_copy") base.buttons = [{ name: "cta_copy", params: { display_text: ctaCopy.display_text, copy_code: ctaCopy.copy_code } }];
    else if (kind === "cta_call") base.buttons = [{ name: "cta_call", params: { display_text: ctaCall.display_text, phone_number: ctaCall.phone_number } }];
    else if (kind === "send_location") base.buttons = [{ name: "send_location", params: {} }];
    else if (kind === "single_select")
      base.buttons = [
        {
          name: "single_select",
          params: {
            title: selectTitle,
            sections: sections.map((s) => ({ rows: s.rows.filter((r) => r.id || r.title) })),
          },
        },
      ];
    else if (kind === "carousel")
      base.cards = cards.map((c) => ({
        ...(c.title ? { title: c.title } : {}),
        body: c.body,
        ...(c.footer ? { footer: c.footer } : {}),
        ...(c.image_base64 ? { image_base64: c.image_base64 } : {}),
        buttons: [
          c.button.name === "cta_url"
            ? { name: "cta_url", params: { display_text: c.button.display_text, url: c.button.url } }
            : { name: "quick_reply", params: { display_text: c.button.display_text, id: c.button.id } },
        ],
      }));
    return base;
  }, [kind, phone, body, footer, qr, ctaUrl, ctaCopy, ctaCall, selectTitle, sections, cards]);

  const jsonText = jsonOverride ?? JSON.stringify(payload, null, 2);

  const uploadImage = (idx: number, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const b64 = dataUrl.split(",")[1] ?? "";
      setCards((cs) => cs.map((c, i) => (i === idx ? { ...c, image_base64: b64 } : c)));
    };
    reader.readAsDataURL(file);
  };

  const endpoint: EndpointDef = endpoints.find((e) => e.id === "send-interactive") ?? {
    id: "send-interactive",
    name: "Send Interactive Message",
    category: "Interactive Message",
    method: "POST",
    path: "/send/interactive",
    description: "",
    verified: false,
    auth: "server-config",
    destructive: true,
  };

  const execute = async () => {
    if (!server) return;
    setConfirm(false);
    setLoading(true);
    setError(null);
    setResult(null);
    let parsed: string;
    try {
      parsed = JSON.stringify(JSON.parse(jsonText));
    } catch {
      setError("JSON tidak valid. Periksa JSON Preview.");
      setLoading(false);
      return;
    }
    try {
      const res = await executeRequest({ server, settings, endpoint, body: parsed });
      setResult(res);
      addRecord(makeRecord(server, settings, endpoint, { pathValues: {}, queryValues: {}, body: parsed, transport: settings.transport }, { status: res.status, ok: res.status < 400, responseTime: res.responseTime, responseHeaders: res.headers, responseBody: res.body.slice(0, 20000) }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      addRecord(makeRecord(server, settings, endpoint, { pathValues: {}, queryValues: {}, body: parsed, transport: settings.transport }, { status: null, ok: false, responseTime: 0, error: msg }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid min-w-0 max-w-6xl gap-5 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <div>
          <h1 className="text-lg font-bold sm:text-xl">Interactive Message Builder</h1>
          <p className="text-sm text-slate-500">Bangun payload untuk POST <code>/send/interactive</code> berdasarkan OpenAPI GOWA.</p>
        </div>

        <Alert variant="warn" title="Protokol tidak resmi">
          Sukses API tidak menjamin tombol dapat dirender WhatsApp penerima. Kirim salah satu: <b>buttons</b> ATAU <b>cards</b>.
        </Alert>

        <Card>
          <CardContent className="space-y-3 pt-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Tipe</Label>
                <Select value={kind} onChange={(e) => { setKind(e.target.value as Kind); setJsonOverride(null); }}>
                  {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                    <option key={k} value={k}>{KIND_LABEL[k]}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Phone / JID</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Body</Label>
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Footer (opsional)</Label>
              <Input value={footer} onChange={(e) => setFooter(e.target.value)} />
            </div>

            {kind === "quick_reply" && (
              <div className="space-y-2">
                <Label>Quick Reply Buttons</Label>
                {qr.map((b, i) => (
                  <div key={i} className="flex gap-2">
                    <Input placeholder="display_text" value={b.display_text} onChange={(e) => setQr((a) => a.map((x, j) => (j === i ? { ...x, display_text: e.target.value } : x)))} />
                    <Input placeholder="id" value={b.id} onChange={(e) => setQr((a) => a.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)))} />
                    <Button variant="ghost" size="icon" onClick={() => setQr((a) => a.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setQr((a) => [...a, { display_text: "", id: "" }])}><Plus className="h-3.5 w-3.5" /> Add Button</Button>
              </div>
            )}

            {kind === "cta_url" && (
              <div className="space-y-2">
                <Label>CTA URL</Label>
                <Input placeholder="display_text" value={ctaUrl.display_text} onChange={(e) => setCtaUrl({ ...ctaUrl, display_text: e.target.value })} />
                <Input placeholder="https://..." value={ctaUrl.url} onChange={(e) => setCtaUrl({ ...ctaUrl, url: e.target.value })} />
              </div>
            )}
            {kind === "cta_copy" && (
              <div className="space-y-2">
                <Label>CTA Copy</Label>
                <Input placeholder="display_text" value={ctaCopy.display_text} onChange={(e) => setCtaCopy({ ...ctaCopy, display_text: e.target.value })} />
                <Input placeholder="copy_code" value={ctaCopy.copy_code} onChange={(e) => setCtaCopy({ ...ctaCopy, copy_code: e.target.value })} />
              </div>
            )}
            {kind === "cta_call" && (
              <div className="space-y-2">
                <Label>CTA Call</Label>
                <Input placeholder="display_text" value={ctaCall.display_text} onChange={(e) => setCtaCall({ ...ctaCall, display_text: e.target.value })} />
                <Input placeholder="+62812..." value={ctaCall.phone_number} onChange={(e) => setCtaCall({ ...ctaCall, phone_number: e.target.value })} />
              </div>
            )}

            {kind === "single_select" && (
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={selectTitle} onChange={(e) => setSelectTitle(e.target.value)} />
                {sections.map((s, si) => (
                  <div key={si} className="space-y-2 rounded-md border border-slate-200 p-2 dark:border-slate-800">
                    {s.rows.map((r, ri) => (
                      <div key={ri} className="grid grid-cols-[60px_1fr_1fr_auto] gap-1.5">
                        <Input placeholder="id" value={r.id} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, id: e.target.value } : y)) } : x)))} />
                        <Input placeholder="title" value={r.title} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, title: e.target.value } : y)) } : x)))} />
                        <Input placeholder="description" value={r.description} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, description: e.target.value } : y)) } : x)))} />
                        <Button variant="ghost" size="icon" onClick={() => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.filter((_, j) => j !== ri) } : x)))}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={() => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: [...x.rows, { id: "", title: "", description: "" }] } : x)))}>
                      <Plus className="h-3.5 w-3.5" /> Add Row
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {kind === "carousel" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Cards ({cards.length}) — min 2, max 10</Label>
                  <Button size="sm" variant="outline" disabled={cards.length >= 10} onClick={() => setCards((c) => [...c, emptyCard()])}>
                    <Plus className="h-3.5 w-3.5" /> Add Card
                  </Button>
                </div>
                {cards.map((c, i) => (
                  <div key={i} className="space-y-2 rounded-md border border-slate-200 p-2.5 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <Badge>Card {i + 1}</Badge>
                      <Button variant="ghost" size="icon" onClick={() => setCards((a) => a.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    <Input placeholder="Title" value={c.title} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                    <Textarea placeholder="Body" className="min-h-[60px]" value={c.body} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
                    <div className="flex gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700">
                        <ImagePlus className="h-3.5 w-3.5" /> Upload image
                        <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && uploadImage(i, e.target.files[0])} />
                      </label>
                      {c.image_base64 && (
                        <>
                          <img src={`data:image/jpeg;base64,${c.image_base64}`} alt="" className="h-10 w-10 rounded object-cover" />
                          <Button variant="ghost" size="sm" onClick={() => setCards((a) => a.map((x, j) => (j === i ? { ...x, image_base64: "" } : x)))}>Hapus</Button>
                        </>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Select value={c.button.name} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, button: { ...x.button, name: e.target.value as "quick_reply" | "cta_url" } } : x)))}>
                        <option value="quick_reply">quick_reply</option>
                        <option value="cta_url">cta_url</option>
                      </Select>
                      <Input placeholder="display_text" value={c.button.display_text} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, button: { ...x.button, display_text: e.target.value } } : x)))} />
                      {c.button.name === "cta_url" ? (
                        <Input className="col-span-2" placeholder="url" value={c.button.url} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, button: { ...x.button, url: e.target.value } } : x)))} />
                      ) : (
                        <Input className="col-span-2" placeholder="id" value={c.button.id} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, button: { ...x.button, id: e.target.value } } : x)))} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>JSON Preview</CardTitle>
            <div className="flex gap-2">
              {jsonOverride && (
                <Button size="sm" variant="ghost" onClick={() => setJsonOverride(null)}>Sync from form</Button>
              )}
              <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(jsonText)}>Copy JSON</Button>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              className="code min-h-[280px] text-xs"
              value={jsonText}
              onChange={(e) => setJsonOverride(e.target.value)}
              spellCheck={false}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button className="w-full sm:w-auto" onClick={() => (settings.confirmDestructive ? setConfirm(true) : execute())} disabled={loading || !server}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to GOWA
              </Button>
              {!server && <span className="text-xs text-red-500">Belum terhubung.</span>}
            </div>
            {confirm && (
              <Alert variant="warn" className="mt-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Kirim pesan ke {phone}?</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setConfirm(false)}>Batal</Button>
                    <Button size="sm" variant="destructive" onClick={execute}>Ya, Kirim</Button>
                  </span>
                </div>
              </Alert>
            )}
            {error && <Alert variant="error" className="mt-3">{error}</Alert>}
            {result && (
              <div className="mt-3 space-y-1">
                <p className="text-xs">
                  Status <b>{result.status}</b> · {result.responseTime} ms
                </p>
                <JsonViewer value={isJsonContent(result.headers, result.body) ? result.body : result.body} maxHeight="16rem" />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
