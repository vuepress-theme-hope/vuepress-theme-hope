import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import type { PackageManager } from "../config/index.js";
import type { CreateLocale } from "../i18n/index.js";

const getYarnVersion = (cwd: string): string | null => {
  try {
    const packageJson = JSON.parse(
      readFileSync(path.resolve(cwd, "package.json"), { encoding: "utf-8" }),
    ) as { packageManager?: unknown };
    const match =
      typeof packageJson.packageManager === "string"
        ? /^yarn@(?<version>\d+\.\d+\.\d+)/u.exec(packageJson.packageManager)
        : null;

    return match?.groups?.version ?? null;
  } catch {
    return null;
  }
};

const getInstallCommand = (packageManager: PackageManager, isYarnModern: boolean): string => {
  if (packageManager === "pnpm") return "pnpm ci";
  if (packageManager === "yarn")
    return `yarn install ${isYarnModern ? "--immutable" : "--frozen-lockfile"}`;

  return "npm ci";
};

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
  const resolvedYarnVersion = packageManager === "yarn" ? getYarnVersion(cwd) : null;
  const isYarnModern = resolvedYarnVersion ? Number(resolvedYarnVersion.split(".")[0]) >= 2 : false;
  const yarnSetup = isYarnModern
    ? `npm install -g @yarnpkg/cli-dist@${resolvedYarnVersion}`
    : `npm install -g yarn@${resolvedYarnVersion ?? "1"}`;
  const packageManagerSetup =
    packageManager === "pnpm"
      ? `\
      - name: ${workflow.setupPnpm}
        uses: pnpm/setup@v3
        with:
          version: ^12.0.0
          install: false
`
      : packageManager === "yarn"
        ? `\
      - name: ${workflow.setupYarn}
        run: ${yarnSetup}
`
        : "";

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

${packageManagerSetup}

      - name: ${workflow.setupNode}
        uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: ${packageManager}

      - name: ${workflow.install}
        run: |
          ${getInstallCommand(packageManager, isYarnModern)}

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
