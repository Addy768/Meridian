"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import clsx from "clsx";
import { News } from "@/lib/api";

const TABS: Record<string, string> = { safety: "Safety", economy: "Housing & economy", transport: "Transit", events: "Events" };

export function sentimentTone(s: number | null) {
  if (s === null) return { label: "No data", color: "var(--color-muted)" };
  if (s > 0.15) return { label: "Positive", color: "var(--color-low)" };
  if (s < -0.15) return { label: "Negative", color: "var(--color-high)" };
  return { label: "Neutral", color: "var(--color-mid)" };
}

const ago = (iso: string | null) => {
  if (!iso) return "";
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days}d ago`;
};

export function NewsFeed({ news }: { news: News | null }) {
  const [tab, setTab] = useState("safety");
  if (!news || news.article_count === 0) {
    return <p className="text-sm text-muted">No recent headlines found for this city.</p>;
  }
  const current = news.categories[tab];

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {Object.entries(TABS).map(([key, label]) => {
          const tone = sentimentTone(news.categories[key]?.sentiment ?? null);
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={clsx(
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition",
                tab === key ? "border-avo-800 bg-avo-800 text-avo-50" : "border-line text-muted hover:text-ink",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: tone.color }} />
              {label}
            </button>
          );
        })}
      </div>
      {current?.articles.length ? (
        <ul className="divide-y divide-line">
          {current.articles.map((a, i) => {
            const tone = sentimentTone(a.sentiment);
            return (
              <li key={i} className="py-3">
                <a href={a.url ?? "#"} target="_blank" rel="noreferrer" className="group flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: tone.color }} title={tone.label} />
                  <span className="min-w-0 flex-1">
                    <span className="text-sm leading-snug group-hover:text-avo-600">{a.title}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {a.source} {a.published && `· ${ago(a.published)}`}
                    </span>
                  </span>
                  <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted opacity-0 group-hover:opacity-100" />
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nothing in this category recently.</p>
      )}
    </div>
  );
}
