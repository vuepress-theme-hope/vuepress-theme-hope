import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import type { PackageManager } from "../config/index.js";
import type { CreateLocale } from "../i18n/index.js";
import { quoteShellArg, quoteYamlScalar, toPosixPath } from "../utils/index.js";

const getPackageManagerVersion = (packageManager: PackageManager, cwd: string): string | null => {
  try {
    const packageJson = JSON.parse(
      readFileSync(path.resolve(cwd, "package.json"), { encoding: "utf-8" }),
    ) as { packageManager?: unknown };
    const field = packageJson.packageManager;
    const prefix = `${packageManager}@`;

    if (typeof field !== "string" || !field.startsWith(prefix)) return null;

    const match = /^(?<version>\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/u.exec(
      field.slice(prefix.length),
    );

    return match?.groups?.version ?? null;
  } catch {
    return null;
  }
};

const getInstallCommand = (packageManager: PackageManager, isYarnModern: boolean): string => {
  if (packageManager === "pnpm") return "pnpm install --frozen-lockfile";
  if (packageManager === "yarn")
    return `yarn install ${isYarnModern ? "--immutable" : "--frozen-lockfile"}`;

  return "npm ci";
};

const getYarnSetupCommand = (version: string | null): string => {
  if (!version) return "npm install -g yarn@1";

  const major = Number(version.split(".")[0]);

  if (major === 2) {
    // @yarnpkg/cli-dist is only published for Yarn 2.4.1 and 2.4.2. Other Yarn 2 pins fall back
    // to yarn@2.4.3, which respects an existing `.yarnrc.yml` `yarnPath`.
    return version === "2.4.1" || version === "2.4.2"
      ? `npm install -g @yarnpkg/cli-dist@${version}`
      : "npm install -g yarn@2.4.3";
  }
  if (major >= 3) return `npm install -g @yarnpkg/cli-dist@${version}`;

  return `npm install -g yarn@${version}`;
};

const getPnpmSetupStep = (version: string | null, workflow: CreateLocale["workflow"]): string => {
  if (version && Number(version.split(".")[0]) < 11) {
    return `\
      - name: ${workflow.setupPnpm}
        uses: pnpm/action-setup@v6
        with:
          version: ${version}
          run_install: false
`;
  }

  return `\
      - name: ${workflow.setupPnpm}
        uses: pnpm/setup@v3
        with:
          version: ${version ?? "^12.0.0"}
          install: false
`;
};

export const getWorkflowContent = (
  packageManager: PackageManager,
  cwd: string,
  dir: string,
  { workflow }: CreateLocale,
): string => {
  const currentBranch =
    execSync("git branch --show-current", {
      cwd,
      encoding: "utf-8",
    }).trim() || "main";
  const resolvedPnpmVersion =
    packageManager === "pnpm" ? getPackageManagerVersion("pnpm", cwd) : null;
  const resolvedYarnVersion =
    packageManager === "yarn" ? getPackageManagerVersion("yarn", cwd) : null;
  const isYarnModern = resolvedYarnVersion ? Number(resolvedYarnVersion.split(".")[0]) >= 2 : false;
  const yarnSetup = getYarnSetupCommand(resolvedYarnVersion);
  const packageManagerSetup =
    packageManager === "pnpm"
      ? getPnpmSetupStep(resolvedPnpmVersion, workflow)
      : packageManager === "yarn"
        ? `\
      - name: ${workflow.setupYarn}
        run: ${yarnSetup}
`
        : "";
  const nojekyllPath = quoteShellArg(toPosixPath(path.join(dir, ".vuepress/dist/.nojekyll")));
  const deployFolder = quoteYamlScalar(toPosixPath(path.join(dir, ".vuepress/dist")));

  return `
name: ${workflow.name}

on:
  push:
    branches:
      - ${JSON.stringify(currentBranch)}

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
          > ${nojekyllPath}

      - name: ${workflow.deploy}
        uses: JamesIves/github-pages-deploy-action@v4
        with:
          # ${workflow.deploy}
          branch: gh-pages
          folder: ${deployFolder}
`;
};
