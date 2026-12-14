import { Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const EMOJIS = [
  "😀","😃","😄","😁","😆","😅","😂","🤣","🙂","🙃","😉","😊","😇","🥰","😍","🤩",
  "😘","😗","😚","😙","😋","😛","😜","🤪","😝","🤗","🤔","🤨","😐","😑","😶","🙄",
  "😏","😣","😥","😮","🤐","😯","😪","😫","🥱","😴","😌","😛","😔","🤤","😒","😓",
  "👍","👎","👌","✌️","🤞","🤝","👏","🙏","💪","🫡","👋","🤙","✍️","🖐️","☝️","🫰",
  "❤️","🧡","💛","💚","💙","💜","🖤","🤍","💔","💯","🔥","⭐","✨","🎉","🎊","🎁",
  "✅","❌","⚠️","❗","❓","💡","📌","📎","📅","⏰","📈","📉","💰","🛒","📦","🚀",
  "📱","💻","🖥️","📷","🎧","🎵","🎬","📄","📝","🔗","🔒","🔑","🛠️","⚙️","🔔","📍",
];

/** Tombol emoji + panel pilihan. `onPick` dipanggil per emoji yang diklik. */
export function EmojiPicker({ onPick, className }: { onPick: (emoji: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Sisipkan emoji"
        title="Sisipkan emoji"
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Smile className="h-3.5 w-3.5" /> Emoji
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="grid max-h-56 grid-cols-8 gap-0.5 overflow-y-auto">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => {
                  onPick(e);
                  setOpen(false);
                }}
                className="flex h-7 w-7 items-center justify-center rounded text-base hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Sisipkan emoji di posisi kursor textarea (fallback: akhir teks). */
export function useEmojiInsert(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (next: string) => void,
) {
  return (emoji: string) => {
    const el = ref.current;
    const focused = !!el && document.activeElement === el;
    const start = focused ? (el.selectionStart ?? value.length) : value.length;
    const end = focused ? (el.selectionEnd ?? start) : value.length;
    onChange(value.slice(0, start) + emoji + value.slice(end));
    if (el) {
      requestAnimationFrame(() => {
        const pos = start + emoji.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      });
    }
  };
}

export function EmojiTextarea({
  value,
  onChange,
  className,
  placeholder,
  pickerClassName,
}: {
  value: string;
  onChange: (next: string) => void;
  className?: string;
  placeholder?: string;
  pickerClassName?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = useEmojiInsert(ref, value, onChange);
  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 pr-3 text-sm shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-950",
          className,
        )}
      />
      <div className={cn("mt-1 flex justify-end", pickerClassName)}>
        <EmojiPicker onPick={insert} />
      </div>
    </div>
  );
}
