// Only the two React hooks rules (docs/plans/code/refactor-plan.md, A3). Prettier and `tsc` do the rest.
// Babel reads the TypeScript: @typescript-eslint/parser doesn't support the TypeScript 7 used here.
import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";

const parse = (files, plugins) => ({
  files,
  languageOptions: {
    parser: babelParser,
    parserOptions: {
      requireConfigFile: false,
      babelOptions: {
        babelrc: false,
        configFile: false,
        parserOpts: { plugins },
      },
    },
  },
});

export default [
  parse(["apps/web/src/**/*.ts"], ["typescript"]),
  parse(["apps/web/src/**/*.tsx"], ["typescript", "jsx"]),
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
];
