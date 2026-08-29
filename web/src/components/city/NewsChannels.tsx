"use client";

import { useState } from "react";
import clsx from "clsx";
import { CHANNEL_LABEL, ago, sentimentTone } from "@/lib/format";
import type { Channel, News } from "@/lib/types";

export function NewsChannels({ news }: { news: News | null }) {
  const [channel, setChannel] = useState<Channel>("safety");
  if (!news || news.article_count === 0) return <p className="text-haze">No local headlines in the last two weeks.</p>;
  const current = news.categories[channel];

  return (
    <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
      <div role="tablist" aria-label="News channels" className="flex gap-1 overflow-x-auto md:flex-col">
        {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => {
          const tone = sentimentTone(news.categories[c]?.sentiment ?? null);
          return (
            <button
              key={c}
              role="tab"
              aria-selected={channel === c}
              onClick={() => setChannel(c)}
              className={clsx(
                "flex shrink-0 items-center justify-between gap-4 border-l-2 px-3 py-2.5 text-left transition",
                channel === c ? "border-pulse bg-pulse/10 text-ice" : "border-transparent text-haze hover:text-ice",
              )}
            >
              <span className="text-sm">{CHANNEL_LABEL[c]}</span>
              <span className="hud !text-[10px]" style={{ color: tone.color }}>
                {tone.label}
              </span>
            </button>
          );
        })}
      </div>

      <ul className="divide-y divide-edge" role="tabpanel">
        {current?.articles.map((a, i) => {
          const tone = sentimentTone(a.sentiment);
          const Tag = a.url ? "a" : "div";
          return (
            <li key={i}>
              <Tag
                {...(a.url ? { href: a.url, target: "_blank", rel: "noreferrer" } : {})}
                className="group grid grid-cols-[1fr_auto] items-start gap-4 py-3.5"
              >
                <span>
                  <span className="leading-snug text-ice/90 transition group-hover:text-glow">{a.title}</span>
                  <span className="hud mt-1 block !text-[10px] !text-dim">
                    {a.source} · {ago(a.published)}
                  </span>
                </span>
                <span className="font-mono text-xs tabular-nums" style={{ color: tone.color }} title={`Sentiment ${a.sentiment}`}>
                  {a.sentiment > 0 ? "+" : ""}
                  {a.sentiment.toFixed(2)}
                </span>
              </Tag>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
