import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes cells with commas, quotes and newlines", () => {
    const csv = toCsv([{ name: 'Austin, TX', note: 'say "hi"', n: 3 }], [
      ["name", "City"],
      ["note", "Note"],
      ["n", "N"],
    ]);
    expect(csv).toBe('City,Note,N\n"Austin, TX","say ""hi""",3');
  });

  it("writes empty cells for missing values", () => {
    expect(toCsv([{ a: null }], [["a", "A"], ["b", "B"]])).toBe("A,B\n,");
  });
});
