import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config(js.configs.recommended, ...ts.configs.recommended, {
  files: ["e2e/screens.mjs"],
  languageOptions: {
    globals: { console: "readonly", window: "readonly", document: "readonly" },
  },
});
