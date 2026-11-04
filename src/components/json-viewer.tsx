import { Copy, Check } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type Token = { text: string; cls: string };

function tokenize(json: string): Token[] {
  const tokens: Token[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|\b(true|false)\b|\bnull\b|([{}[\],])|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(json))) {
    if (m[1] !== undefined) {
      tokens.push({ text: m[1], cls: m[2] ? "json-key" : "json-string" });
      if (m[2]) tokens.push({ text: m[2], cls: "" });
    } else if (m[3] !== undefined) tokens.push({ text: m[3], cls: "json-number" });
    else if (m[4] !== undefined) tokens.push({ text: m[4], cls: "json-boolean" });
    else if (m[5] !== undefined) tokens.push({ text: m[5], cls: "json-null" });
    else tokens.push({ text: m[0], cls: m[6] ? "text-slate-400" : "" });
  }
  return tokens;
}

export function JsonViewer({ value, className, maxHeight = "28rem" }: { value: string; className?: string; maxHeight?: string }) {
  const [copied, setCopied] = useState(false);
  let pretty = value;
  try {
    pretty = JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    /* raw text */
  }
  const tokens = useMemo(() => tokenize(pretty), [pretty]);
  const isJson = (() => {
    try {
      JSON.parse(value);
      return true;
    } catch {
      return false;
    }
  })();

  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={cn("relative rounded-md border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950", className)}>
      <button onClick={copy} className="absolute right-2 top-2 z-10 rounded bg-white/80 p-1.5 text-slate-500 hover:text-slate-900 dark:bg-slate-900/80 dark:hover:text-white" title="Copy">
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
      <pre className="overflow-auto p-3 pr-10 font-mono text-xs leading-relaxed" style={{ maxHeight }}>
        {isJson ? (
          <code>
            {tokens.map((t, i) => (
              <span key={i} className={t.cls}>
                {t.text}
              </span>
            ))}
          </code>
        ) : (
          <code className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">{value || "(empty)"}</code>
        )}
      </pre>
    </div>
  );
}
