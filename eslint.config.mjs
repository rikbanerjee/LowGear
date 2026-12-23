import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  { settings: { next: { rootDir: "apps/web" }, react: { version: "19" } } },
  globalIgnores([
    "**/.next/**",
    "**/next-env.d.ts",
    "**/database.types.ts",
    "**/playwright-report/**",
  ]),
]);
