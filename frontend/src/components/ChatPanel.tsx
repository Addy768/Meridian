"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send, X } from "lucide-react";
import clsx from "clsx";
import { api, ChatResponse } from "@/lib/api";
import { Markdown } from "./Markdown";
import { Logo } from "./Logo";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What would it cost for 2 adults and a kid renting downtown?",
  "Is this city getting more expensive?",
  "How does it compare to Toronto?",
];

function sessionId() {
  try {
    const existing = sessionStorage.getItem("avo-session");
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem("avo-session", id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function ChatPanel({ city, onResponse }: { city?: string; onResponse?: (r: ChatResponse) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const sid = useRef<string>("");

  useEffect(() => {
    sid.current = sessionId();
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const res = await api.chat(sid.current, msg, city);
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      onResponse?.(res);
      if (res.slug && !city) router.push(`/city/${res.slug}`);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Sorry — I couldn't reach the server. Try again in a moment." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full bg-avo-800 px-5 py-3 font-medium text-avo-50 shadow-lg transition hover:bg-avo-600"
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}
        {!open && "Ask Avocado"}
      </button>

      <div
        className={clsx(
          "fixed right-4 bottom-20 z-40 flex h-[min(36rem,calc(100vh-7rem))] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-2xl transition-all duration-200",
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
        )}
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Logo size={22} />
          <div>
            <p className="text-sm font-semibold">Avocado guide</p>
            <p className="text-xs text-muted">{city ? `Talking about ${city}` : "Ask about any city"}</p>
          </div>
        </div>

        <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
          {messages.length === 0 && (
            <div className="space-y-2">
              <p className="text-muted">
                Tell me about your move — who&apos;s coming, whether you&apos;ll rent or buy, if you need a car — and
                I&apos;ll size up the budget.
              </p>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="block w-full rounded-xl border border-line px-3 py-2 text-left text-ink hover:border-avo-200 hover:bg-avo-50"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={clsx("flex", m.role === "user" && "justify-end")}>
              <div
                className={clsx(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed",
                  m.role === "user" ? "bg-avo-800 text-avo-50" : "bg-cream text-ink",
                )}
              >
                {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex gap-1 px-2">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-center gap-2 border-t border-line p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about the move…"
            className="flex-1 rounded-full border border-line bg-cream px-4 py-2 text-sm outline-none focus:border-avo-400"
          />
          <button
            disabled={!input.trim() || busy}
            className="flex size-9 items-center justify-center rounded-full bg-avo-600 text-white disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>
    </>
  );
}
