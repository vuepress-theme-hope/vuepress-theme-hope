import { execSync } from "node:child_process";
import path from "node:path";

import type { PackageManager } from "../config/index.js";
import type { CreateLocale } from "../i18n/index.js";

export const getWorkflowContent = (
  packageManager: PackageManager,
  cwd: string,
  dir: string,
  { workflow }: CreateLocale,
): string => {
  const currentBranch = execSync("git branch --show-current", {
    cwd,
    encoding: "utf-8",
  }).trim();
  const installCommands =
    packageManager === "pnpm"
      ? ["pnpm ci"]
      : [
          "corepack enable",
          packageManager === "yarn" ? "yarn install --frozen-lockfile" : `${packageManager} ci`,
        ];

  return `
name: ${workflow.name}

on:
  push:
    branches:
      - ${currentBranch}

permissions:
  contents: write

jobs:
  deploy-gh-pages:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v6
        with:
          fetch-depth: 0
          # ${workflow.submodule}
          # submodules: true

${
  packageManager === "pnpm"
    ? `\
      - name: ${workflow.setupPnpm}
        uses: pnpm/setup@v3
        with:
          version: ^12.0.0
          install: false
`
    : ""
}

      - name: ${workflow.setupNode}
        uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: ${packageManager}

      - name: ${workflow.install}
        run: |
${installCommands.map((command) => `          ${command}`).join("\n")}

      - name: ${workflow.build}
        env:
          NODE_OPTIONS: --max_old_space_size=4096
        run: |-
          ${packageManager} run docs:build
          > ${path.join(dir, ".vuepress/dist/.nojekyll").replaceAll(String.raw`\\`, "/")}

      - name: ${workflow.deploy}
        uses: JamesIves/github-pages-deploy-action@v4
        with:
          # ${workflow.deploy}
          branch: gh-pages
          folder: ${path.join(dir, ".vuepress/dist").replaceAll(String.raw`\\`, "/")}
`;
};
