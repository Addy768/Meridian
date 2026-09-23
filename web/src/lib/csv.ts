/** Build a CSV (RFC 4180 quoting) and hand it to the browser as a download. */
export function toCsv(rows: Record<string, string | number | null>[], columns: [key: string, header: string][]): string {
  const cell = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(([, h]) => cell(h)).join(","), ...rows.map((r) => columns.map(([k]) => cell(r[k] ?? null)).join(","))].join(
    "\n",
  );
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
