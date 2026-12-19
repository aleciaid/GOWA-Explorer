# GOWA API Explorer

Dokumentasi + pengujian API untuk server GOWA (Go WhatsApp Web Multi Device). Aplikasi ini murni API client — **tidak** mengubah GOWA.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173 (frontend saja, transport Direct)
# atau produksi + proxy backend:
npm run build
npm start          # http://localhost:8787 (serve dist/ + /api/proxy)
```

## Alur

1. **Connect** — `URL + username + password` → `GET {baseUrl}/app/info` (auth check, dapat diubah; 2xx = kredensial valid, 401 = password salah, 404 = path tidak ada tapi tetap terhubung). Health check opsional di *details* (`/health`).
2. Browser `fetch` **tidak bisa membaca** body dari response 401/500 tanpa header CORS — itu sumber log `status of 401` di console bila mode Direct dipakai ke server tanpa CORS. Pakai mode Proxy untuk hasil yang andal.
3. Semua request lewat `src/lib/api-client.ts` (`executeRequest`), base URL + `Authorization: Basic` diisi otomatis dari server aktif. Tidak ada domain hardcoded.
3. Kredensial disimpan di `sessionStorage` (hilang saat tab ditutup / Disconnect). Password tidak pernah ke `localStorage` atau console; header Authorization disensor di history.

## Halaman

Connect · Dashboard · API Documentation · API Explorer · Message Builder · Request History · Endpoint Manager · Settings

### Message Builder

`/builder` punya dua mode:

- **Pesan Standar** — text, image, file, video, audio, sticker, contact, link, location, poll. Form visual → JSON standar + endpoint otomatis (`/send/message`, `/send/image`, `/send/poll`, dst).
- **Interactive** — quick_reply, cta_url, cta_copy, cta_call, single_select, send_location, carousel (2–10 card, upload gambar per card).

Textarea JSON dan field teks (message/body/card body) punya tombol **Emoji** untuk menyisipkan emoji di posisi kursor. Toolbar JSON juga punya **Format**, **Copy JSON**, dan **Sync form** saat JSON diedit manual. Endpoint media tetap multipart di server; JSON dipakai sebagai acuan.

## Endpoint registry

`src/lib/endpoints.ts` — bersumber dari `docs/openapi.yaml` repo GOWA **info.version 10.7.0**, 144 operasi (semua tercakup). `verified: true` = terdaftar di OpenAPI; endpoint multipart (image/audio/file/video/sticker/blast/avatar) ditandai **Belum Diverifikasi** karena Explorer mengirim JSON, bukan form-data.

Perubahan v10 yang sudah diterapkan:

| Area | Perubahan |
|---|---|
| REST | `/app/login|logout|reconnect|status|devices|passkey` dihapus → `/devices/{id}/*`; login QR = **GET** `/devices/{id}/login`, `login/code`/`logout`/`reconnect` = **POST** |
| Baru | passkey trio, device proxy (GET/PUT/check), `DELETE /devices/{id}`, `/metrics`, `/user/block|unblock|my/blocklist`, `/user/my/contacts/detailed`, `/message/{id}/pin|unpin`, `/chat/{jid}/read`, `/call/*` (9), `/send/blasts/*` (8) |
| Pagination | envelope tetap `results`, isinya `{ data, pagination: { limit, offset, total } }` — **bukan** `data`/`pagination` di top-level |
| Method | `/chat/{chat_jid}/history` → POST |
| Webhook | `device_id` = ID device, JID akun di `device_jid`, `session_id` dihapus, `timestamp` top-level; event `device.paired/connected/disconnected`, `call.accept/reject/terminate` |

### v10.7 — Labels & notifications

| Hal | Detail |
|---|---|
| Sebelum upgrade | Backup database. GOWA membuat tabel label saat startup; **v10.6.1 tidak bisa membuka skema baru** (PostgreSQL: simpan backup pra-upgrade untuk rollback) |
| Capability | Cek `results.labels` dan `results.chat_mute` di `GET /app/info`; UI Chats butuh gowa-ui v1.21.0+ |
| Alur label | `GET /labels` → `POST /chat/{chat_jid}/label` `{"label_id":"2","labeled":true}` → `GET /chats?label_id=2` |
| include_labels | `label_id` memfilter tanpa menyertakan ID; tambahkan `include_labels=true` di `/chats` atau `/chat/{chat_jid}/messages` untuk melihat array `labels`. MCP menyertakannya otomatis |
| Label CRUD | `POST /labels` (name, color 0–19), `PATCH /labels/{id}` (name/color), `DELETE /labels/{id}`; daftar bawaan (UNREAD dll) immutable → 400 |
| Mute | `POST /chat/{chat_jid}/mute` `{muted, duration_seconds}`: 28800 / 604800 / 0 (=selamanya), tanpa field = selamanya. Channel: `/newsletter/mute|unmute`, `live-updates` GET/POST/DELETE |
| Delete chat | `POST /chat/{chat_jid}/delete` — riwayat lokal hilang, media terunduh/call log/jadwal tetap |
| MCP | `whatsapp:read` (list), `whatsapp:manage` (create/edit/apply), `whatsapp:delete` (hapus label). n8n: GOWA package 4.5.0+ / node v2 |

Endpoint `/app/*` lama tetap tersedia di kategori **Legacy (v9)** dengan label agar server v9 masih bisa diuji. Badge **Legacy v9** + peringatan tampil di kartu endpoint.

Cek konsistensi registry dan bandingkan dengan spec terbaru:

```bash
npm run check:endpoints
npx tsx scripts/diff-spec.ts path/ke/openapi.yaml
```

Edit endpoint bawaan di Endpoint Manager hanya menyimpan *override* di localStorage; definisi asli tetap. Custom endpoint & config bisa diekspor/impor JSON.

## CORS / Proxy

Browser tidak bisa melewati CORS. Jika request diblokir, aktifkan **Settings → Transport: Proxy**. Proxy (`server/index.ts`) berjalan terpisah dari GOWA:

| env | default | arti |
|---|---|---|
| `PORT` | 8787 | port proxy + static |
| `PROXY_ALLOWED_HOSTS` | *(kosong = host publik)* | whitelist host tujuan, dipisah koma |
| `PROXY_ALLOW_PRIVATE` | `0` | `1` = izinkan IP privat (dev saja) |

Proxy memblokir IP privat/loopback/link-local (anti-SSRF), redirect, `userinfo` URL, dan rate-limit 120 req/menit/IP. Jangan set `PROXY_ALLOW_PRIVATE=1` di internet publik.
