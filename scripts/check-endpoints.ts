import { BUILTIN_ENDPOINTS, CATEGORIES, CATEGORY_NOTES } from "../src/lib/endpoints.ts";

const ids = new Set<string>();
const dups: string[] = [];
for (const e of BUILTIN_ENDPOINTS) {
  if (ids.has(e.id)) dups.push(e.id);
  ids.add(e.id);
}
const unknown = BUILTIN_ENDPOINTS.filter((e) => !CATEGORIES.includes(e.category)).map((e) => e.category);
const strayNotes = Object.keys(CATEGORY_NOTES).filter((c) => !CATEGORIES.includes(c));
const find = (m: string, p: string) => BUILTIN_ENDPOINTS.find((e) => e.method === m && e.path === p);
const param = (id: string, name: string) => find("GET", "/chats") && BUILTIN_ENDPOINTS.find((e) => e.id === id)?.params?.some((p) => p.name === name);

const checks: [string, boolean][] = [
  ["id unik", dups.length === 0],
  ["semua kategori dikenali", unknown.length === 0],
  ["catatan kategori valid", strayNotes.length === 0],
  ["/app/login hanya legacy", !BUILTIN_ENDPOINTS.some((e) => e.path === "/app/login" && !e.deprecated)],
  ["GET /devices/{device_id}/login", find("GET", "/devices/{device_id}/login")?.verified === true],
  ["POST /devices/{device_id}/login/code", !!find("POST", "/devices/{device_id}/login/code")],
  ["DELETE /devices/{device_id}", !!find("DELETE", "/devices/{device_id}")],
  ["PUT /devices/{device_id}/proxy", !!find("PUT", "/devices/{device_id}/proxy")],
  ["GET /labels", find("GET", "/labels")?.verified === true],
  ["POST /labels", !!find("POST", "/labels")],
  ["PATCH /labels/{label_id}", !!find("PATCH", "/labels/{label_id}")],
  ["DELETE /labels/{label_id}", !!find("DELETE", "/labels/{label_id}")],
  ["POST /chat/{chat_jid}/label", !!find("POST", "/chat/{chat_jid}/label")],
  ["POST /chat/{chat_jid}/mute", !!find("POST", "/chat/{chat_jid}/mute")],
  ["POST /chat/{chat_jid}/delete", !!find("POST", "/chat/{chat_jid}/delete")],
  ["POST /chat/{chat_jid}/read", !!find("POST", "/chat/{chat_jid}/read")],
  ["POST /newsletter/mute", !!find("POST", "/newsletter/mute")],
  ["chars: label_id + include_labels", !!param("chats-list", "label_id") && !!param("chats-list", "include_labels")],
  ["messages: include_labels", !!param("chat-messages", "include_labels")],
  ["POST /message/{message_id}/poll-vote", !!find("POST", "/message/{message_id}/poll-vote")],
  ["POST /send/blasts/preview", !!find("POST", "/send/blasts/preview")],
  ["GET /call/logs", !!find("GET", "/call/logs")],
  ["GET /metrics", !!find("GET", "/metrics")],
  ["POST /send/interactive", !!find("POST", "/send/interactive")],
];

let failed = 0;
for (const [name, ok] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
}
console.log(`\n${BUILTIN_ENDPOINTS.length} endpoint, ${CATEGORIES.length} kategori, ${BUILTIN_ENDPOINTS.filter((e) => e.deprecated).length} legacy`);
if (dups.length) console.log("dup ids:", dups.join(", "));
if (unknown.length) console.log("kategori tak dikenal:", [...new Set(unknown)].join(", "));
if (strayNotes.length) console.log("catatan tanpa kategori:", strayNotes.join(", "));
if (failed) process.exitCode = 1;
