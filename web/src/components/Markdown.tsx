import { Fragment, ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|_[^_\s][^_]*_)/g).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-medium text-ice">{part.slice(2, -2)}</strong>;
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Safe renderer for the small markdown subset the guide uses. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2.5">
      {text
        .trim()
        .split(/\n{2,}/)
        .map((block, i) => {
          const lines = block.split("\n");
          if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
            return (
              <ul key={i} className="space-y-1">
                {lines.map((l, j) => (
                  <li key={j} className="flex gap-2">
                    <span className="text-pulse">—</span>
                    <span>{inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ""))}</span>
                  </li>
                ))}
              </ul>
            );
          }
          return <p key={i}>{inline(lines.join(" "))}</p>;
        })}
    </div>
  );
}
