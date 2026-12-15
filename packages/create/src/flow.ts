import { spawn } from "node:child_process";
import path from "node:path";

import { confirm } from "@inquirer/prompts";

import type { PackageManager, SupportedBundler, SupportedPreset } from "./config/index.js";
import { generateTemplate } from "./config/index.js";
import type { CreateLocale, SupportedLang } from "./i18n/index.js";
import { preparePackageJson } from "./packageJson.js";
import { prepareTsConfig } from "./tsconfig.js";
import {
  getInstallOptions,
  getRegistry,
  runPackageManagerSync,
  writeFileChanges,
} from "./utils/index.js";

export interface PostActionOptions {
  lang: SupportedLang;
  cwd?: string;
  locale: CreateLocale;
  packageManager: PackageManager;
}

const postAction = async ({
  cwd = process.cwd(),
  lang,
  locale,
  packageManager,
}: PostActionOptions): Promise<void> => {
  /*
   * Install deps
   */
  const { registry, yarnModern } =
    packageManager === "pnpm"
      ? { registry: "", yarnModern: false }
      : await getRegistry(packageManager, lang);
  const { args, env } = getInstallOptions(packageManager, registry, yarnModern);

  console.log(locale.flow.install);
  console.warn(locale.hint.install);

  runPackageManagerSync(packageManager, args, {
    cwd,
    env,
    stdio: "inherit",
  });

  console.log(locale.hint.finish);

  /*
   * Open dev server
   */

  if (
    await confirm({
      message: locale.question.devServer,
      default: true,
    })
  ) {
    console.log(locale.flow.devServer);

    await new Promise<void>((resolve, reject) => {
      const child = spawn(`${packageManager} run docs:dev`, [], {
        cwd,
        stdio: "inherit",
        shell: true,
      });

      child.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`code: ${code}`));
      });

      child.on("error", (err) => {
        reject(new Error(`commandError: ${err}`));
      });
    });
  } else {
    console.info(locale.hint.devServer(packageManager));
  }
};

export interface ProjectOptions {
  cwd?: string;
  targetDir: string;
  lang: SupportedLang;
  locale: CreateLocale;
  packageManager: PackageManager;
  bundler: SupportedBundler | null;
  preset: SupportedPreset | null;
}

export interface ProjectHooks {
  generateTemplate?: typeof generateTemplate;
  postAction?: (options: PostActionOptions) => Promise<void>;
}

const writeProjectFiles = async ({
  cwd,
  source,
  bundler,
  locale,
  packageManager,
}: {
  cwd: string;
  source: string;
  bundler: SupportedBundler | null;
  locale: CreateLocale;
  packageManager: PackageManager;
}): Promise<void> => {
  const packageChanges = await preparePackageJson({
    bundler,
    cwd,
    locale,
    packageManager,
    source,
  });
  const tsConfigChange = prepareTsConfig({ cwd, locale, source });

  writeFileChanges([...packageChanges, tsConfigChange]);
};

export const createProject = async (
  { cwd = process.cwd(), targetDir, lang, locale, packageManager, bundler, preset }: ProjectOptions,
  hooks: ProjectHooks = {},
): Promise<void> => {
  const projectDir = path.resolve(cwd, targetDir);

  await writeProjectFiles({
    bundler,
    cwd: projectDir,
    locale,
    packageManager,
    source: "src",
  });

  const generate = hooks.generateTemplate ?? generateTemplate;
  const runPostAction = hooks.postAction ?? postAction;

  await generate({
    preset,
    lang,
    locale,
    packageManager,
    cwd: projectDir,
    targetDir: "src",
  });
  await runPostAction({ lang, locale, packageManager, cwd: projectDir });
};

export const addProject = async (
  { cwd = process.cwd(), targetDir, lang, locale, packageManager, bundler, preset }: ProjectOptions,
  hooks: ProjectHooks = {},
): Promise<void> => {
  await writeProjectFiles({
    bundler,
    cwd,
    locale,
    packageManager,
    source: targetDir,
  });

  const generate = hooks.generateTemplate ?? generateTemplate;
  const runPostAction = hooks.postAction ?? postAction;

  await generate({
    packageManager,
    lang,
    locale,
    preset,
    targetDir,
    cwd,
  });
  await runPostAction({ lang, locale, packageManager, cwd });
};
