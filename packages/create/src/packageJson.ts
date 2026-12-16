import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { input, select } from "@inquirer/prompts";

import type { PackageManager, SupportedBundler } from "./config/index.js";
import { packageJSON, supportedBundlers } from "./config/index.js";
import type { CreateLocale } from "./i18n/typings.js";
import {
  PACKAGE_NAME_REG,
  VERSION_REG,
  deepAssign,
  normalizePosixPath,
  quoteShellArg,
} from "./utils/index.js";

const getScript = (
  packageManager: PackageManager,
  bundler: "webpack" | "vite",
  dir: string,
): Record<string, string> => {
  const target = quoteShellArg(normalizePosixPath(dir));

  return {
    "docs:build": `vuepress-${bundler} build ${target}`,
    "docs:clean-dev": `vuepress-${bundler} dev ${target} --clean-cache`,
    "docs:dev": `vuepress-${bundler} dev ${target}`,
    "docs:update-package": `${packageManager === "npm" ? "npx" : `${packageManager} dlx`} vp-update`,
  };
};

const getPackageManagerField = (packageManager: PackageManager, cwd: string): string | null => {
  if (packageManager === "npm") return null;

  try {
    const version = execSync(`${packageManager} --version`, {
      cwd,
      encoding: "utf-8",
    }).trim();

    return /^\d+\.\d+\.\d+(?:[-+].+)?$/u.test(version) ? `${packageManager}@${version}` : null;
  } catch {
    return null;
  }
};

interface CreatePackageJsonOptions {
  source: string;
  cwd?: string;
  packageManager: PackageManager;
  locale: CreateLocale;
  bundler: SupportedBundler | null;
}

export const createPackageJson = async ({
  packageManager,
  locale,
  source,
  bundler,
  cwd = process.cwd(),
}: CreatePackageJsonOptions): Promise<void> => {
  // oxlint-disable-next-line no-param-reassign
  bundler ??= await select<SupportedBundler>({
    message: locale.question.bundler,
    choices: supportedBundlers.map((item) => ({
      name: item,
      value: item,
    })),
  });

  /** Generate package.json */
  const packageJsonPath = path.resolve(cwd, "package.json");
  const scripts = getScript(packageManager, bundler, source);
  const devDependencies = {
    [`@vuepress/bundler-${bundler}`]: packageJSON.devDependencies.vuepress,
    "sass-embedded": packageJSON.devDependencies["sass-embedded"],
    ...(bundler === "webpack" ? { "sass-loader": packageJSON.devDependencies["sass-loader"] } : {}),
    vue: packageJSON.devDependencies.vue,
    vuepress: packageJSON.devDependencies.vuepress,
    "vuepress-theme-hope": packageJSON.devDependencies["vuepress-theme-hope"],
  };

  const newContent = {
    scripts,
    devDependencies,
  };

  let packageContent: Record<string, unknown>;

  if (existsSync(packageJsonPath)) {
    console.log(locale.flow.updatePackage);

    packageContent = JSON.parse(readFileSync(packageJsonPath, { encoding: "utf-8" })) as Record<
      string,
      unknown
    >;

    if (!packageContent.packageManager) {
      const packageManagerField = getPackageManagerField(packageManager, cwd);

      if (packageManagerField) packageContent.packageManager = packageManagerField;
    }

    deepAssign(packageContent, newContent);
  } else {
    console.log(locale.flow.createPackage);

    const name = await input({
      message: locale.question.name,
      default: "vuepress-theme-hope-template",
      validate: (userInput: string): true | string =>
        PACKAGE_NAME_REG.test(userInput) || locale.error.name,
    });

    const description = await input({
      message: locale.question.description,
      default: "A project of vuepress-theme-hope",
    });

    const version = await input({
      message: locale.question.version,
      default: "2.0.0",
      validate: (userInput: string): true | string =>
        VERSION_REG.test(userInput) || locale.error.version,
    });

    const license = await input({
      message: locale.question.license,
      default: "MIT",
    });

    const packageManagerField = getPackageManagerField(packageManager, cwd);

    packageContent = {
      name,
      description,
      version,
      license,
      type: "module",
      ...(packageManagerField ? { packageManager: packageManagerField } : {}),
      ...newContent,
    };
  }

  writeFileSync(packageJsonPath, `${JSON.stringify(packageContent, null, 2)}\n`, {
    encoding: "utf-8",
  });

  /** Create pnpm-workspace.yaml to allow build scripts when using pnpm */
  if (packageManager === "pnpm") {
    const pnpmWorkspacePath = path.resolve(cwd, "pnpm-workspace.yaml");

    if (!existsSync(pnpmWorkspacePath)) {
      console.log(locale.flow.createPnpmWorkspace);

      writeFileSync(pnpmWorkspacePath, "allowBuilds:\n  esbuild: true\n", {
        encoding: "utf-8",
      });
    }
  }
};
