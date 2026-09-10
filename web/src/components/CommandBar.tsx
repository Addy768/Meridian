"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { data } from "@/lib/data";
import { setContext, useAppContext } from "@/lib/store";
import { Markdown } from "./Markdown";
import { Corners } from "./Panel";

interface Message {
  role: "user" | "guide";
  content: string;
}

const GLOBAL_PROMPTS = [
  "Moving to Lisbon with my partner, renting downtown",
  "Compare Berlin and Toronto",
  "Where can a family of four afford to buy?",
];

const cityPrompts = (city: string) => [
  `2 adults and a kid in ${city}, buying in the suburbs`,
  "How do I keep costs down here?",
  "Compare with Toronto",
  "What's the weather like?",
];

function session() {
  try {
    const id = sessionStorage.getItem("meridian-session") ?? crypto.randomUUID();
    sessionStorage.setItem("meridian-session", id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function CommandBar() {
  const router = useRouter();
  const path = usePathname();
  const { city } = useAppContext();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const sid = useRef("");

  useEffect(() => {
    sid.current = session();
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        inputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const onCityPage = path.startsWith("/city/") && city;

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || busy) return;
    setOpen(true);
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const res = await data.chat(sid.current, msg, onCityPage ? city.name : undefined);
      setMessages((m) => [...m, { role: "guide", content: res.reply }]);
      if (res.household) setContext({ household: res.household });
      if (res.slug && res.slug !== city?.slug) router.push(`/city/${res.slug}`);
    } catch (e) {
      setMessages((m) => [...m, { role: "guide", content: (e as Error).message || "Signal lost. Try again." }]);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setMessages([]);
    setContext({ household: null });
    await data.resetChat(sid.current).catch(() => {});
  };

  const prompts = onCityPage ? cityPrompts(city.name.split(",")[0]) : GLOBAL_PROMPTS;

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-void/40" onClick={() => setOpen(false)} aria-hidden />}
      <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:bottom-6">
        <div className="w-full max-w-2xl">
          <div
            className={clsx(
              "glass relative mb-2 overflow-hidden rounded-sm !bg-abyss/95 transition-all duration-500 ease-out-expo",
              open ? "max-h-[min(30rem,60vh)] opacity-100" : "pointer-events-none max-h-0 translate-y-2 opacity-0",
            )}
          >
            <Corners />
            <div className="flex items-center justify-between border-b border-edge px-4 py-2.5">
              <span className="hud">
                Guide {onCityPage && <span className="text-dim">· {city.name}</span>}
              </span>
              <div className="flex gap-4">
                {messages.length > 0 && (
                  <button onClick={reset} className="hud hover:!text-ice">
                    New chat
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="hud hover:!text-ice">
                  Close · Esc
                </button>
              </div>
            </div>
            <div ref={log} className="max-h-[min(25rem,50vh)] space-y-4 overflow-y-auto p-4 text-[15px] leading-relaxed">
              {messages.length === 0 && (
                <div>
                  <p className="text-haze">
                    Describe your move — who&apos;s coming, rent or buy, car or transit — and I&apos;ll chart the budget.
                  </p>
                  <div className="mt-4 flex flex-col gap-1.5">
                    {prompts.map((p) => (
                      <button
                        key={p}
                        onClick={() => send(p)}
                        className="group flex items-center gap-2 text-left text-sm text-haze transition hover:text-ice"
                      >
                        <span className="font-mono text-pulse transition group-hover:translate-x-0.5">›</span>
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <p key={i} className="font-mono text-sm text-glow">
                    <span className="mr-2 text-dim">›</span>
                    {m.content}
                  </p>
                ) : (
                  <div key={i} className="border-l border-pulse/50 pl-4 text-haze">
                    <Markdown text={m.content} />
                  </div>
                ),
              )}
              {busy && <p className="caret font-mono text-sm text-dim">charting</p>}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="glass relative flex h-12 items-center gap-3 rounded-sm px-4 shadow-[0_0_40px_-12px_rgba(61,107,255,0.55)]"
          >
            <Corners />
            <span className="font-mono text-pulse">›</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => setOpen(true)}
              placeholder={onCityPage ? `Ask about ${city.name.split(",")[0]}…` : "Ask Meridian about a city, a budget, a move…"}
              className="h-full flex-1 bg-transparent text-[15px] text-ice outline-none placeholder:text-dim"
              aria-label="Ask the Meridian guide"
            />
            <kbd className="hud hidden rounded-sm border border-edge px-1.5 py-0.5 !text-[10px] sm:block">Ctrl K</kbd>
            <button type="submit" disabled={!input.trim() || busy} className="hud !text-glow disabled:opacity-30">
              Send
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
