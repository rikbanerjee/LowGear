import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DEMO_RESTAURANTS, findDemoRestaurant } from "./demo";

it("finds demo tenants by slug only", () => {
  expect(findDemoRestaurant("maple-cafe")?.name).toBe("Maple Cafe");
  expect(findDemoRestaurant("nope")).toBeNull();
});

it("stays in step with seed.sql", () => {
  const seed = readFileSync(new URL("../../../supabase/seed.sql", import.meta.url), "utf8");
  for (const r of DEMO_RESTAURANTS) {
    for (const v of [r.slug, r.name, r.description, r.phone, r.address, r.primaryColor]) {
      expect(seed).toContain(`'${v}'`);
    }
  }
});
