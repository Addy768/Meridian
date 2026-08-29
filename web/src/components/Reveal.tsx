"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

/** Brings content into focus — blur and lift — as it enters the viewport. */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "p" | "h2";
}) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      style={{ transitionDelay: `${delay}ms` }}
      className={clsx(
        "transition-[opacity,filter,transform] duration-[1100ms] ease-out-expo",
        seen ? "opacity-100 blur-0" : "translate-y-6 opacity-0 blur-md",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
