import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import prettier from "eslint-config-prettier";
import jest from "eslint-plugin-jest";
import * as espree from "espree";
import { createRequire } from "node:module";

const reactVersion = createRequire(import.meta.url)("./package.json")
  .dependencies.react;

const eslintConfig = defineConfig([
  ...nextVitals,
  // The Next parser's scope manager is incompatible with ESLint 10 for JavaScript files.
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      parser: espree,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: reactVersion } },
  },
  {
    ...jest.configs["flat/recommended"],
    files: ["test/**/*.{js,jsx,mjs}"],
    rules: {
      ...jest.configs["flat/recommended"].rules,
      "jest/expect-expect": [
        "warn",
        { assertFunctionNames: ["expect", "rejectsSearch"] },
      ],
    },
  },
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
