/**
 * Mock mode must give the same answers as the API. The fixture is written by the
 * backend (`npm run mock:export`), so any drift in either implementation fails here.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import parity from "./__fixtures__/parity.json";
import * as sim from "./mock";
import type { CityProfile, HouseholdInputs } from "./types";

const profiles: CityProfile[] = JSON.parse(readFileSync(new URL("../../public/mock/profiles.json", import.meta.url), "utf8"));
const bySlug = Object.fromEntries(profiles.map((p) => [p.slug, p]));
const BASE: HouseholdInputs = { adults: 1, kids: 0, cars: 0, housing: "rent", area: "centre" };

type Case = (typeof parity)[number] & Record<string, unknown>;
const cases = (kind: string) => (parity as Case[]).filter((c) => c.kind === kind);

describe("household parity", () => {
  it.each(cases("household").map((c) => [`${c.city} ${JSON.stringify(c.inputs)}`, c]))("%s", (_, c) => {
    const got = sim.household(bySlug[c.city as string], { ...BASE, ...(c.inputs as object) });
    const want = c.expected as Record<string, unknown>;
    expect(got.lines).toEqual(want.lines);
    expect(got.total).toBe(want.total);
    expect(got.range).toEqual(want.range);
    expect(got.local_income).toBe(want.local_income);
    expect(got.income_share).toBe(want.income_share);
    expect(got.bedrooms).toBe(want.bedrooms);
    expect(got.purchase ?? null).toEqual(want.purchase ?? null);
  });
});

describe("similar parity", () => {
  it.each(cases("similar").map((c) => [`${c.city} cheaper=${c.cheaper}`, c]))("%s", (_, c) => {
    const got = sim.similar(bySlug[c.city as string], profiles, 5, c.cheaper as boolean).map((r) => r.slug);
    expect(got).toEqual(c.expected);
  });
});

describe("discover parity", () => {
  it.each(cases("discover").map((c) => [`${JSON.stringify(c.inputs)} budget=${c.budget} income=${c.income}`, c]))("%s", (_, c) => {
    const got = sim.budgetFit(profiles, { ...BASE, ...(c.inputs as object) }, c.budget as number | undefined, c.income as number | undefined, 10);
    expect(got.map((r) => r.slug)).toEqual(c.expected);
  });
});

describe("salary equivalence parity", () => {
  it.each(cases("equivalent").map((c) => [JSON.stringify(c.inputs), c]))("%s", (_, c) => {
    const got = sim.salaryEquivalent(bySlug[c.from as string], bySlug[c.to as string], { ...BASE, ...(c.inputs as object) }, c.salary as number);
    expect(got).toEqual(c.expected);
  });
});

describe("currency conversion", () => {
  it("converts money but not interest rates", () => {
    const p = bySlug["toronto-canada"];
    const cad = sim.convertProfile(p, "CAD");
    expect(cad.monthly).toBe(Math.round(p.monthly * sim.SIM_RATES.CAD));
    expect(cad.prices.interest_rate).toBe(p.prices.interest_rate);
    expect(cad.currency).toBe("CAD");
  });

  it("is the identity for USD", () => {
    const h = sim.household(bySlug["berlin-germany"], BASE);
    expect(sim.convertHousehold(h, "USD").total).toBe(h.total);
  });
});

describe("guide parsing", () => {
  it("reads a household from plain English", () => {
    expect(sim.parseHousehold("We are moving with my wife and two kids, buying in the suburbs with one car")).toEqual({
      adults: 2,
      kids: 2,
      cars: 1,
      housing: "buy",
      area: "outside",
    });
  });
});

describe("countries", () => {
  it("groups every city exactly once", () => {
    const summaries = profiles.map(sim.summarize);
    const rows = sim.countries(summaries);
    expect(rows.reduce((n, r) => n + r.cities, 0)).toBe(160);
    const canada = rows.find((r) => r.country === "Canada")!;
    expect(canada.cheapest).not.toBe(canada.priciest);
  });
});
