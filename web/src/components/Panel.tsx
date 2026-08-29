import clsx from "clsx";

export function Panel({
  index,
  label,
  aside,
  children,
  className,
}: {
  index?: string;
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx("glass relative rounded-sm p-5 sm:p-6", className)}>
      <Corners />
      <header className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="hud">
          {index && <span className="mr-2 text-dim">{index}</span>}
          {label}
        </h2>
        {aside && <div className="hud">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

/** Instrument-style corner brackets. */
export function Corners({ color = "var(--color-glow)" }: { color?: string }) {
  const c = "pointer-events-none absolute size-2.5 border-current opacity-60";
  return (
    <span style={{ color }} aria-hidden>
      <span className={clsx(c, "top-[-1px] left-[-1px] border-t border-l")} />
      <span className={clsx(c, "top-[-1px] right-[-1px] border-t border-r")} />
      <span className={clsx(c, "bottom-[-1px] left-[-1px] border-b border-l")} />
      <span className={clsx(c, "right-[-1px] bottom-[-1px] border-r border-b")} />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-sm bg-edge/50", className)} />;
}
