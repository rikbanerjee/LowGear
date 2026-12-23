import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isValidSlug, RESERVED_SLUGS, tenantFromHost } from "./tenant";

describe("tenantFromHost", () => {
  it.each([
    ["saffron-lane.localhost:3000", "localhost", "saffron-lane"],
    ["Saffron-Lane.Example.com", "example.com", "saffron-lane"],
    ["maple.example.com.", "example.com", "maple"],
    ["example.com", "example.com", null],
    ["www.example.com", "example.com", null],
    ["a.b.example.com", "example.com", null],
    ["evilexample.com", "example.com", null],
    ["my-preview.vercel.app", "example.com", null],
    [null, "example.com", null],
  ])("%s on %s -> %s", (host, root, expected) => {
    expect(tenantFromHost(host, root)).toBe(expected);
  });
});

describe("isValidSlug", () => {
  it("rejects reserved and malformed slugs", () => {
    for (const s of ["admin", "-a", "a-", "A", "a_b", "", "a".repeat(64)]) {
      expect(isValidSlug(s)).toBe(false);
    }
    expect(isValidSlug("deans-pizza-2")).toBe(true);
  });
  it("matches the database's reserved list", () => {
    const sql = readFileSync(
      new URL("../../../../supabase/migrations/20261222000000_restaurants.sql", import.meta.url),
      "utf8",
    );
    const list = /slug not in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    const inDb = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(new Set(inDb)).toEqual(RESERVED_SLUGS);
  });
});
