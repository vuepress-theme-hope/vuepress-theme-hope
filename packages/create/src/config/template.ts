import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { confirm, input, select } from "@inquirer/prompts";

import type { CreateLocale, SupportedLang } from "../i18n/index.js";
import {
  checkGitInstalled,
  checkGitRepo,
  copy,
  ensureDirExistSync,
  getDefaultBase,
  normalizeBase,
  updateConfigBase,
} from "../utils/index.js";
import type { PackageManager, SupportedPreset } from "./config.js";
import { supportedPresets } from "./config.js";
import { updateGitIgnore } from "./gitignore.js";
import { getWorkflowContent } from "./workflow.js";

const __dirname = import.meta.dirname;

interface TemplateOptions {
  packageManager: PackageManager;
  lang: SupportedLang;
  locale: CreateLocale;
  cwd?: string;
  targetDir: string;
  preset?: SupportedPreset | null;
}

const promptBase = async (cwd: string, locale: CreateLocale): Promise<string> => {
  const defaultBase = getDefaultBase(cwd);
  const base =
    normalizeBase(
      await input({
        message: locale.question.base,
        default: defaultBase,
        validate: (value) => (normalizeBase(value) ? true : locale.error.base),
      }),
    ) ?? defaultBase;

  return base;
};

export const generateTemplate = async ({
  cwd = process.cwd(),
  targetDir,
  lang,
  locale,
  preset,
  packageManager,
}: TemplateOptions): Promise<void> => {
  // oxlint-disable-next-line no-param-reassign
  preset ??= await select<SupportedPreset>({
    message: locale.question.preset,
    choices: supportedPresets.map((item) => ({
      name: item,
      value: item,
    })),
  });

  const enableI18n = await confirm({
    message: locale.question.i18n,
    default: false,
  });

  console.log(locale.flow.generateTemplate);

  const templateFolder = preset;

  // Copy public assets
  copy(
    path.resolve(__dirname, "../template/public"),
    path.resolve(cwd, targetDir, "./.vuepress/public"),
  );
  copy(
    path.resolve(__dirname, "../template", templateFolder, "config/base"),
    path.resolve(cwd, targetDir, ".vuepress"),
  );

  if (enableI18n) {
    copy(
      path.resolve(__dirname, "../template", templateFolder, "en"),
      path.resolve(cwd, targetDir),
    );
    copy(
      path.resolve(__dirname, "../template", templateFolder, "zh"),
      path.resolve(cwd, targetDir, "zh"),
    );
    copy(
      path.resolve(__dirname, "../template", templateFolder, "config/multi"),
      path.resolve(cwd, targetDir, ".vuepress"),
    );
  } else if (lang === "zh") {
    copy(
      path.resolve(__dirname, "../template", templateFolder, "zh"),
      path.resolve(cwd, targetDir),
    );
    copy(
      path.resolve(__dirname, "../template", templateFolder, "config/zh"),
      path.resolve(cwd, targetDir, ".vuepress"),
    );
  } else {
    copy(
      path.resolve(__dirname, "../template", templateFolder, "en"),
      path.resolve(cwd, targetDir),
    );
    copy(
      path.resolve(__dirname, "../template", templateFolder, "config/en"),
      path.resolve(cwd, targetDir, ".vuepress"),
    );
  }

  // Git related
  let isGitRepo = checkGitRepo(cwd);

  if (isGitRepo) {
    updateGitIgnore(targetDir, cwd);
  } else if (
    checkGitInstalled() &&
    // enable git
    (await confirm({
      message: locale.question.git,
      default: true,
    }))
  ) {
    execSync("git init -b main", {
      cwd,
      stdio: "ignore",
    });
    updateGitIgnore(targetDir, cwd);
    isGitRepo = true;
  }

  if (
    isGitRepo &&
    // enable workflow
    (await confirm({
      message: locale.question.workflow,
      default: true,
    }))
  ) {
    const configPath = path.resolve(cwd, targetDir, ".vuepress/config.ts");
    const base = await promptBase(cwd, locale);
    const workflowDir = path.resolve(cwd, ".github/workflows");

    updateConfigBase(configPath, base);

    ensureDirExistSync(workflowDir);

    writeFileSync(
      path.resolve(workflowDir, "deploy-docs.yml"),
      getWorkflowContent(packageManager, cwd, targetDir, locale),
      { encoding: "utf-8" },
    );
  }
};
