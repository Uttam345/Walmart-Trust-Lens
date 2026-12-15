import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "freebuff-sites-build/**",
    "freebuff.open-next.config.ts",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);
