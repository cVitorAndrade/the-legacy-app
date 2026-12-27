import { config } from "@repo/eslint-config/react-internal";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    rules: {
      // Atributo DOM customizado exigido pelos seletores CSS da biblioteca cmdk
      "react/no-unknown-property": ["warn", { ignore: ["cmdk-input-wrapper"] }],
    },
  },
];
