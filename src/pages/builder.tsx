import { ImagePlus, Plus, Send, Trash2, Loader2, AlertTriangle, Wand2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { JsonViewer } from "@/components/json-viewer";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmojiPicker, EmojiTextarea, useEmojiInsert } from "@/components/ui/emoji-picker";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { executeRequest, prettyJson } from "@/lib/api-client";
import type { ApiResponse, EndpointDef } from "@/lib/types";
import { makeRecord, useApp } from "@/state/app";

type Mode = "standard" | "interactive";
type StdType = "text" | "image" | "file" | "video" | "audio" | "sticker" | "contact" | "link" | "location" | "poll";
type Kind = "quick_reply" | "cta_url" | "cta_copy" | "cta_call" | "single_select" | "send_location" | "carousel";

const STD_META: Record<StdType, { label: string; endpointId: string; path: string }> = {
  text: { label: "Text", endpointId: "send-message", path: "/send/message" },
  image: { label: "Image", endpointId: "send-image", path: "/send/image" },
  file: { label: "File / Document", endpointId: "send-file", path: "/send/file" },
  video: { label: "Video", endpointId: "send-video", path: "/send/video" },
  audio: { label: "Audio", endpointId: "send-audio", path: "/send/audio" },
  sticker: { label: "Sticker", endpointId: "send-sticker", path: "/send/sticker" },
  contact: { label: "Contact", endpointId: "send-contact", path: "/send/contact" },
  link: { label: "Link", endpointId: "send-link", path: "/send/link" },
  location: { label: "Location", endpointId: "send-location", path: "/send/location" },
  poll: { label: "Poll", endpointId: "send-poll", path: "/send/poll" },
};

const MEDIA_TYPES: StdType[] = ["image", "file", "video", "audio", "sticker"];
const URL_FIELD: Partial<Record<StdType, string>> = {
  image: "image_url",
  file: "file_url",
  video: "video_url",
  audio: "audio_url",
  sticker: "sticker_url",
};
const UPLOAD_NOTE: Partial<Record<StdType, string>> = {
  image: "Endpoint /send/image memakai multipart (`image` file atau `image_url`).",
  file: "Endpoint /send/file memakai multipart (`file` atau `file_url`).",
  video: "Endpoint /send/video memakai multipart (`video` atau `video_url`).",
  audio: "Endpoint /send/audio memakai multipart (`audio` atau `audio_url`).",
  sticker: "Endpoint /send/sticker memakai multipart (`sticker` atau `sticker_url`).",
};

const KIND_LABEL: Record<Kind, string> = {
  quick_reply: "A. Quick Reply",
  cta_url: "B. CTA URL",
  cta_copy: "C. CTA Copy",
  cta_call: "D. CTA Call",
  single_select: "D. Single Select",
  send_location: "F. Send Location",
  carousel: "E. Carousel",
};

interface Section {
  rows: { id: string; title: string; description: string }[];
}
interface CardItem {
  title: string;
  body: string;
  footer: string;
  image_base64: string;
  button: { name: "quick_reply" | "cta_url"; display_text: string; id: string; url: string };
}

const emptyCard = (): CardItem => ({
  title: "Judul",
  body: "Deskripsi card",
  footer: "",
  image_base64: "",
  button: { name: "quick_reply", display_text: "Pilih", id: "pilih", url: "" },
});

const compact = (obj: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== "" && v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)),
  );

const readBase64 = (file: File, cb: (b64: string, mime: string) => void) => {
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result);
    cb(dataUrl.split(",")[1] ?? "", file.type);
  };
  reader.readAsDataURL(file);
};

export function BuilderPage() {
  const { server, settings, endpoints, addRecord } = useApp();
  const [mode, setMode] = useState<Mode>("standard");

  const [phone, setPhone] = useState("6281234567890@s.whatsapp.net");
  const [stdType, setStdType] = useState<StdType>("text");
  const [std, setStd] = useState({
    message: "Halo dari GOWA API Explorer",
    replyId: "",
    isForwarded: false,
    duration: 0,
    mentions: "",
    caption: "",
    mediaUrl: "",
    contactName: "John Doe",
    contactPhone: "6281234567890",
    link: "https://example.com",
    latitude: "-6.2",
    longitude: "106.816666",
    question: "Pilih menu?",
    options: "Nasi goreng\nMie goreng\nSate",
    maxAnswer: 1,
  });
  const patchStd = (p: Partial<typeof std>) => setStd((s) => ({ ...s, ...p }));

  const [kind, setKind] = useState<Kind>("quick_reply");
  const [body, setBody] = useState("Silakan pilih salah satu opsi");
  const [footer, setFooter] = useState("");
  const [qr, setQr] = useState([
    { display_text: "Konfirmasi", id: "konfirmasi" },
    { display_text: "Batalkan", id: "batalkan" },
  ]);
  const [ctaUrl, setCtaUrl] = useState({ display_text: "Buka Website", url: "https://example.com" });
  const [ctaCopy, setCtaCopy] = useState({ display_text: "Salin Kode", copy_code: "KODE123" });
  const [ctaCall, setCtaCall] = useState({ display_text: "Hubungi Kami", phone_number: "+6281234567890" });
  const [sections, setSections] = useState<Section[]>([
    {
      rows: [
        { id: "1", title: "Layanan 1", description: "Deskripsi layanan 1" },
        { id: "2", title: "Layanan 2", description: "Deskripsi layanan 2" },
      ],
    },
  ]);
  const [selectTitle, setSelectTitle] = useState("Pilih Layanan");
  const [cards, setCards] = useState<CardItem[]>([emptyCard(), emptyCard()]);

  const [jsonOverride, setJsonOverride] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const jsonRef = useRef<HTMLTextAreaElement>(null);

  const standardPayload = useMemo(() => {
    const base: Record<string, unknown> = { phone };
    const media = MEDIA_TYPES.includes(stdType);
    const urlField = URL_FIELD[stdType];
    if (urlField) base[urlField] = std.mediaUrl;
    if (media) {
      base.caption = std.caption;
    }
    if (stdType === "text") {
      base.message = std.message;
      base.reply_message_id = std.replyId;
      base.is_forwarded = std.isForwarded;
      base.duration = Number(std.duration) || 0;
      base.mentions = std.mentions.split(",").map((m) => m.trim()).filter(Boolean);
    }
    if (stdType === "contact") {
      base.contact_name = std.contactName;
      base.contact_phone = std.contactPhone;
    }
    if (stdType === "link") {
      base.link = std.link;
      base.caption = std.caption;
    }
    if (stdType === "location") {
      base.latitude = Number(std.latitude);
      base.longitude = Number(std.longitude);
    }
    if (stdType === "poll") {
      base.question = std.question;
      base.options = std.options.split("\n").map((o) => o.trim()).filter(Boolean);
      base.max_answer = Number(std.maxAnswer) || 1;
    }
    return compact(base);
  }, [phone, stdType, std]);

  const interactivePayload = useMemo(() => {
    const base: Record<string, unknown> = { phone, body };
    if (footer) base.footer = footer;
    if (kind === "quick_reply")
      base.buttons = qr.filter((b) => b.display_text || b.id).map((b) => ({ name: "quick_reply", params: { display_text: b.display_text, id: b.id } }));
    else if (kind === "cta_url") base.buttons = [{ name: "cta_url", params: { display_text: ctaUrl.display_text, url: ctaUrl.url } }];
    else if (kind === "cta_copy") base.buttons = [{ name: "cta_copy", params: { display_text: ctaCopy.display_text, copy_code: ctaCopy.copy_code } }];
    else if (kind === "cta_call") base.buttons = [{ name: "cta_call", params: { display_text: ctaCall.display_text, phone_number: ctaCall.phone_number } }];
    else if (kind === "send_location") base.buttons = [{ name: "send_location", params: {} }];
    else if (kind === "single_select")
      base.buttons = [
        {
          name: "single_select",
          params: { title: selectTitle, sections: sections.map((s) => ({ rows: s.rows.filter((r) => r.id || r.title) })) },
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
  }, [phone, body, footer, kind, qr, ctaUrl, ctaCopy, ctaCall, selectTitle, sections, cards]);

  const payload = mode === "standard" ? standardPayload : interactivePayload;
  const jsonText = jsonOverride ?? JSON.stringify(payload, null, 2);
  const insertAtCursor = useEmojiInsert(jsonRef, jsonText, setJsonOverride);

  /**
   * Emoji di JSON: kalau textarea fokus & kursor bukan di awal, sisip di kursor.
   * Selain itu tempel ke field teks pertama (message/body/caption/question) agar JSON tetap valid.
   */
  const insertJsonEmoji = (emoji: string) => {
    const el = jsonRef.current;
    const focused = !!el && document.activeElement === el;
    const atCaret = focused && (el.selectionStart !== el.selectionEnd || (el.selectionStart ?? 0) > 0);
    if (!atCaret) {
      try {
        const obj = JSON.parse(jsonText) as Record<string, unknown>;
        const key = ["message", "body", "caption", "question"].find((k) => typeof obj?.[k] === "string");
        if (key) {
          obj[key] = `${obj[key] as string}${emoji}`;
          setJsonOverride(JSON.stringify(obj, null, 2));
          return;
        }
      } catch {
        /* fallback ke kursor */
      }
    }
    insertAtCursor(emoji);
  };

  const endpoint: EndpointDef = useMemo(() => {
    const id = mode === "standard" ? STD_META[stdType].endpointId : "send-interactive";
    const path = mode === "standard" ? STD_META[stdType].path : "/send/interactive";
    return (
      endpoints.find((e) => e.id === id) ?? {
        id,
        name: path,
        category: "Send Message",
        method: "POST",
        path,
        description: "",
        verified: false,
        auth: "server-config",
        destructive: true,
      }
    );
  }, [mode, stdType, endpoints]);

  const resetJson = () => setJsonOverride(null);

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
      addRecord(
        makeRecord(server, settings, endpoint, { pathValues: {}, queryValues: {}, body: parsed, transport: settings.transport }, {
          status: res.status,
          ok: res.status < 400,
          responseTime: res.responseTime,
          responseHeaders: res.headers,
          responseBody: res.body.slice(0, 20000),
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      addRecord(
        makeRecord(server, settings, endpoint, { pathValues: {}, queryValues: {}, body: parsed, transport: settings.transport }, {
          status: null,
          ok: false,
          responseTime: 0,
          error: msg,
        }),
      );
    } finally {
      setLoading(false);
    }
  };

  const uploadCardImage = (idx: number, file: File) =>
    readBase64(file, (b64) => setCards((cs) => cs.map((c, i) => (i === idx ? { ...c, image_base64: b64 } : c))));

  return (
    <div className="mx-auto grid min-w-0 max-w-6xl gap-5 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <div>
          <h1 className="text-lg font-bold sm:text-xl">Message Builder</h1>
          <p className="text-sm text-slate-500">
            Susun payload secara visual, lihat JSON standar, lalu kirim ke <code>{endpoint.path}</code>.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800">
          {(["standard", "interactive"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                resetJson();
              }}
              className={`rounded-md px-3 py-1.5 font-medium ${mode === m ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100" : "text-slate-500"}`}
            >
              {m === "standard" ? "Pesan Standar" : "Interactive"}
            </button>
          ))}
        </div>

        {mode === "standard" ? (
          <Alert variant="info" title="Format standar">
            Pesan teks/contact/link/location/poll dikirim sebagai JSON. Endpoint media memakai multipart/form-data — JSON di bawah tetap bisa
            dipakai sebagai acuan, tetapi upload file harus lewat curl/Postman.
          </Alert>
        ) : (
          <Alert variant="warn" title="Protokol tidak resmi">
            Sukses API tidak menjamin tombol dapat dirender WhatsApp penerima. Kirim salah satu: <b>buttons</b> ATAU <b>cards</b>.
          </Alert>
        )}

        <Card>
          <CardContent className="space-y-3 pt-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{mode === "standard" ? "Jenis pesan" : "Tipe"}</Label>
                <Select
                  value={mode === "standard" ? stdType : kind}
                  onChange={(e) => {
                    if (mode === "standard") {
                      setStdType(e.target.value as StdType);
                      resetJson();
                    } else {
                      setKind(e.target.value as Kind);
                      resetJson();
                    }
                  }}
                >
                  {mode === "standard"
                    ? (Object.keys(STD_META) as StdType[]).map((t) => (
                        <option key={t} value={t}>
                          {STD_META[t].label}
                        </option>
                      ))
                    : (Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                        <option key={k} value={k}>
                          {KIND_LABEL[k]}
                        </option>
                      ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Phone / JID</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>

            {mode === "standard" && (
              <>
                {stdType === "text" && (
                  <>
                    <div className="space-y-1">
                      <Label>Message</Label>
                      <EmojiTextarea value={std.message} onChange={(message) => patchStd({ message })} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Reply message ID (opsional)</Label>
                        <Input value={std.replyId} onChange={(e) => patchStd({ replyId: e.target.value })} placeholder="3EB089B9..." />
                      </div>
                      <div className="space-y-1">
                        <Label>Duration (detik)</Label>
                        <Input type="number" value={std.duration} onChange={(e) => patchStd({ duration: Number(e.target.value) })} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>Mentions (pisah koma)</Label>
                      <Input value={std.mentions} onChange={(e) => patchStd({ mentions: e.target.value })} placeholder="628123456789, @everyone" />
                    </div>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={std.isForwarded} onChange={(e) => patchStd({ isForwarded: e.target.checked })} />
                      Tandai sebagai forwarded
                    </label>
                  </>
                )}

                {MEDIA_TYPES.includes(stdType) && (
                  <>
                    <div className="space-y-1">
                      <Label>{URL_FIELD[stdType]}</Label>
                      <Input value={std.mediaUrl} onChange={(e) => patchStd({ mediaUrl: e.target.value })} placeholder="https://example.com/file" />
                      <p className="text-[11px] text-slate-400">{UPLOAD_NOTE[stdType]}</p>
                    </div>
                    <div className="space-y-1">
                      <Label>Caption</Label>
                      <Input value={std.caption} onChange={(e) => patchStd({ caption: e.target.value })} />
                    </div>
                  </>
                )}

                {stdType === "contact" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Contact name</Label>
                      <Input value={std.contactName} onChange={(e) => patchStd({ contactName: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Contact phone</Label>
                      <Input value={std.contactPhone} onChange={(e) => patchStd({ contactPhone: e.target.value })} />
                    </div>
                  </div>
                )}

                {stdType === "link" && (
                  <>
                    <div className="space-y-1">
                      <Label>Link</Label>
                      <Input value={std.link} onChange={(e) => patchStd({ link: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Caption</Label>
                      <Input value={std.caption} onChange={(e) => patchStd({ caption: e.target.value })} />
                    </div>
                  </>
                )}

                {stdType === "location" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Latitude</Label>
                      <Input value={std.latitude} onChange={(e) => patchStd({ latitude: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Longitude</Label>
                      <Input value={std.longitude} onChange={(e) => patchStd({ longitude: e.target.value })} />
                    </div>
                  </div>
                )}

                {stdType === "poll" && (
                  <>
                    <div className="space-y-1">
                      <Label>Question</Label>
                      <Input value={std.question} onChange={(e) => patchStd({ question: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Options (satu per baris)</Label>
                      <Textarea className="min-h-[80px]" value={std.options} onChange={(e) => patchStd({ options: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Max answer</Label>
                      <Input type="number" min={1} value={std.maxAnswer} onChange={(e) => patchStd({ maxAnswer: Number(e.target.value) })} />
                    </div>
                  </>
                )}
              </>
            )}

            {mode === "interactive" && (
              <>
                <div className="space-y-1">
                  <Label>Body</Label>
                  <EmojiTextarea value={body} onChange={setBody} />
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
                        <Button variant="ghost" size="icon" onClick={() => setQr((a) => a.filter((_, j) => j !== i))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={() => setQr((a) => [...a, { display_text: "", id: "" }])}>
                      <Plus className="h-3.5 w-3.5" /> Add Button
                    </Button>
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
                          <div key={ri} className="grid grid-cols-[52px_1fr_1fr_auto] gap-1.5">
                            <Input placeholder="id" value={r.id} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, id: e.target.value } : y)) } : x)))} />
                            <Input placeholder="title" value={r.title} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, title: e.target.value } : y)) } : x)))} />
                            <Input placeholder="description" value={r.description} onChange={(e) => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, description: e.target.value } : y)) } : x)))} />
                            <Button variant="ghost" size="icon" onClick={() => setSections((a) => a.map((x, i) => (i === si ? { ...x, rows: x.rows.filter((_, j) => j !== ri) } : x)))}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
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
                          <Button variant="ghost" size="icon" onClick={() => setCards((a) => a.filter((_, j) => j !== i))}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <Input placeholder="Title" value={c.title} onChange={(e) => setCards((a) => a.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                        <EmojiTextarea
                          placeholder="Body"
                          className="min-h-[60px]"
                          value={c.body}
                          onChange={(v) => setCards((a) => a.map((x, j) => (j === i ? { ...x, body: v } : x)))}
                        />
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700">
                            <ImagePlus className="h-3.5 w-3.5" /> Upload image
                            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && uploadCardImage(i, e.target.files[0])} />
                          </label>
                          {c.image_base64 && (
                            <>
                              <img src={`data:image/jpeg;base64,${c.image_base64}`} alt="" className="h-10 w-10 rounded object-cover" />
                              <Button variant="ghost" size="sm" onClick={() => setCards((a) => a.map((x, j) => (j === i ? { ...x, image_base64: "" } : x)))}>
                                Hapus
                              </Button>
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
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>JSON Preview</CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              {jsonOverride && (
                <Button size="sm" variant="ghost" onClick={() => setJsonOverride(null)}>
                  <Wand2 className="h-3.5 w-3.5" /> Sync form
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(jsonText)}>
                Copy JSON
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <EmojiPicker onPick={(emoji) => insertJsonEmoji(emoji)} />
              <Button size="sm" variant="outline" onClick={() => setJsonOverride(prettyJson(jsonText))} title="Rapikan JSON">
                Format
              </Button>
            </div>
            <Textarea
              ref={jsonRef}
              className="code min-h-[280px] text-xs"
              value={jsonText}
              onChange={(e) => setJsonOverride(e.target.value)}
              spellCheck={false}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Tombol Emoji menyisipkan emoji di posisi kursor. Emoji juga bisa ditambahkan lewat field pesan/caption agar JSON ikut terisi.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button className="w-full sm:w-auto" onClick={() => (settings.confirmDestructive ? setConfirm(true) : execute())} disabled={loading || !server}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send to {endpoint.path}
              </Button>
              {!server && <span className="text-xs text-red-500">Belum terhubung.</span>}
            </div>
            {confirm && (
              <Alert variant="warn" className="mt-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" /> Kirim ke {phone}?
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setConfirm(false)}>
                      Batal
                    </Button>
                    <Button size="sm" variant="destructive" onClick={execute}>
                      Ya, Kirim
                    </Button>
                  </span>
                </div>
              </Alert>
            )}
            {error && (
              <Alert variant="error" className="mt-3">
                {error}
              </Alert>
            )}
            {result && (
              <div className="mt-3 space-y-1">
                <p className="text-xs">
                  Status <b>{result.status}</b> · {result.responseTime} ms
                </p>
                <JsonViewer value={result.body} maxHeight="16rem" />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
