/**
 * Bandingkan registry dengan docs/openapi.yaml GOWA.
 * Pakai: npx tsx scripts/diff-spec.ts <path-ke-openapi.yaml>
 */
import fs from "node:fs";
import { BUILTIN_ENDPOINTS } from "../src/lib/endpoints.ts";

const specPath = process.argv[2];
if (!specPath || !fs.existsSync(specPath)) {
  console.error("Pemakaian: npx tsx scripts/diff-spec.ts <path-ke-openapi.yaml>");
  process.exit(2);
}

const text = fs.readFileSync(specPath, "utf8");
const version = text.match(/version:\s*"?([\d.]+)"?/)?.[1] ?? "?";
const spec = new Set<string>();
let cur: string | null = null;
for (const line of text.split(/\r?\n/)) {
  const p = line.match(/^ {2}(\/\S*):\s*$/);
  if (p) {
    cur = p[1];
    continue;
  }
  const v = line.match(/^ {4}(get|post|put|patch|delete):\s*$/);
  if (v && cur) spec.add(`${v[1].toUpperCase()} ${cur}`);
}

const ours = new Set<string>();
const notInSpec: string[] = [];
for (const e of BUILTIN_ENDPOINTS) {
  const key = `${e.method} ${e.path}`;
  ours.add(key);
  if (!spec.has(key)) notInSpec.push(`${key}${e.deprecated ? " (legacy)" : ""}`);
}
const missing = [...spec].filter((s) => !ours.has(s));

console.log(`spec v${version}: ${spec.size} operasi | registry: ${BUILTIN_ENDPOINTS.length}`);
console.log("\nregistry tidak ada di spec:");
console.log(notInSpec.join("\n") || "(none)");
console.log("\nspec belum ada di registry:");
console.log(missing.join("\n") || "(none)");
process.exitCode = missing.length || notInSpec.some((x) => !x.includes("(legacy)")) ? 1 : 0;
