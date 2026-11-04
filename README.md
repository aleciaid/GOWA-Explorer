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

Connect · Dashboard · API Documentation · API Explorer · Interactive Message Builder · Request History · Endpoint Manager · Settings

## Endpoint registry

`src/lib/endpoints.ts` — bersumber dari `docs/openapi.yaml` repo GOWA. `verified: true` = terdaftar di OpenAPI; endpoint multipart (image/audio/file/video/sticker/chat-presence) ditandai **Belum Diverifikasi** karena Explorer mengirim JSON.

Edit endpoint bawaan di Endpoint Manager hanya menyimpan *override* di localStorage; definisi asli tetap. Custom endpoint & config bisa diekspor/impor JSON.

## CORS / Proxy

Browser tidak bisa melewati CORS. Jika request diblokir, aktifkan **Settings → Transport: Proxy**. Proxy (`server/index.ts`) berjalan terpisah dari GOWA:

| env | default | arti |
|---|---|---|
| `PORT` | 8787 | port proxy + static |
| `PROXY_ALLOWED_HOSTS` | *(kosong = host publik)* | whitelist host tujuan, dipisah koma |
| `PROXY_ALLOW_PRIVATE` | `0` | `1` = izinkan IP privat (dev saja) |

Proxy memblokir IP privat/loopback/link-local (anti-SSRF), redirect, `userinfo` URL, dan rate-limit 120 req/menit/IP. Jangan set `PROXY_ALLOW_PRIVATE=1` di internet publik.
