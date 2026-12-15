import { env as nodeEnv } from "node:process";

import { select } from "@inquirer/prompts";

import type { PackageManager } from "../config/index.js";
import type { SupportedLang } from "../i18n/index.js";
import { runPackageManagerSync } from "./runPackageManagerSync.js";

const NPM_MIRROR_REGISTRY = "https://registry.npmmirror.com/";

const INVALID_REGISTRY_CHARS = /[\s"'`<>^|\\]/u;

/**
 * Check whether a registry is an http(s) URL with a hostname.
 *
 * 检查 registry 是否为带主机名的 http(s) URL。
 *
 * @param registry - Registry URL to check / 要检查的 registry URL
 * @returns Whether the registry is valid / registry 是否有效
 */
export const isValidRegistry = (registry: string): boolean => {
  if (!registry || INVALID_REGISTRY_CHARS.test(registry)) return false;

  try {
    const url = new URL(registry);

    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.length > 0;
  } catch {
    return false;
  }
};

const validateRegistry = (registry: string): string => {
  if (!isValidRegistry(registry)) {
    throw new Error(
      `Invalid registry URL: ${JSON.stringify(registry)}. Expected an http(s) URL with a hostname.`,
    );
  }

  return registry;
};

/**
 * Read the installed Yarn version, falling back to an empty string when it cannot be determined.
 *
 * 读取已安装的 Yarn 版本，无法确定时回退为空字符串。
 *
 * @returns Yarn version string, or an empty string / Yarn 版本字符串，或空字符串
 */
export const getYarnVersion = (): string => {
  try {
    const { stdout } = runPackageManagerSync("yarn", ["--version"], { encoding: "utf-8" });

    return stdout.toString().trim();
  } catch {
    return "";
  }
};

/**
 * Check whether Yarn Modern (major version 2 or higher) is used.
 *
 * 检查是否使用 Yarn Modern（主版本号为 2 或更高）。
 *
 * Unparseable or failed version output safely falls back to Yarn Classic.
 *
 * 无法解析或获取失败的版本输出会安全回退为 Yarn Classic。
 *
 * @param packageManager - Package manager to check / 要检查的包管理器
 * @param getVersion - Version reader, injectable for tests / 版本读取函数，可在测试中注入
 * @returns Whether Yarn Modern is used / 是否使用 Yarn Modern
 */
export const isYarnModern = (
  packageManager: PackageManager,
  getVersion: () => string = getYarnVersion,
): boolean => {
  if (packageManager !== "yarn") return false;

  try {
    const match = /^v?(?<major>\d+)(?:\.|$)/u.exec(getVersion().trim());

    return Number(match?.groups?.major ?? 0) >= 2;
  } catch {
    return false;
  }
};

const getUserRegistry = (packageManager: PackageManager, yarnModern: boolean): string => {
  const key = yarnModern ? "npmRegistryServer" : "registry";
  const { stdout } = runPackageManagerSync(packageManager, ["config", "get", key], {
    encoding: "utf-8",
  });

  return validateRegistry(stdout.toString().trim());
};

/**
 * Build the install arguments and environment for a package manager.
 *
 * 构建包管理器的安装参数与环境变量。
 *
 * Yarn 1 and npm receive the registry through `--registry`, Yarn Modern receives it through the
 * `YARN_NPM_REGISTRY_SERVER` environment variable, and pnpm never receives a registry.
 *
 * Yarn 1 和 npm 通过 `--registry` 传入 registry，Yarn Modern 通过 `YARN_NPM_REGISTRY_SERVER` 环境变量传入，pnpm
 * 不传入 registry。
 *
 * @param packageManager - Package manager to install with / 用于安装的包管理器
 * @param registry - Registry URL to use, or an empty string / 要使用的 registry URL，或空字符串
 * @param yarnModern - Whether Yarn Modern is used / 是否使用 Yarn Modern
 * @param baseEnv - Environment variables to inherit / 要继承的环境变量
 * @returns Install arguments and environment / 安装参数与环境变量
 */
export const getInstallOptions = (
  packageManager: PackageManager,
  registry: string,
  yarnModern = false,
  baseEnv: NodeJS.ProcessEnv = nodeEnv,
): { args: string[]; env: NodeJS.ProcessEnv } => {
  const validatedRegistry = registry ? validateRegistry(registry) : "";
  const env: NodeJS.ProcessEnv = { ...baseEnv };

  if (packageManager === "yarn" && yarnModern) {
    if (validatedRegistry) env.YARN_NPM_REGISTRY_SERVER = validatedRegistry;

    return { args: ["install"], env };
  }

  if (packageManager === "pnpm" || !validatedRegistry) return { args: ["install"], env };

  return { args: ["install", "--registry", validatedRegistry], env };
};

/**
 * Resolve the registry and Yarn mode for a package manager.
 *
 * 解析包管理器的 registry 与 Yarn 模式。
 *
 * @param packageManager - Package manager to resolve for / 要解析的包管理器
 * @param lang - Selected language / 选择的语言
 * @param getVersion - Version reader, injectable for tests / 版本读取函数，可在测试中注入
 * @returns Resolved registry and whether Yarn Modern is used / 解析后的 registry 及是否使用 Yarn Modern
 */
export const getRegistry = async (
  packageManager: PackageManager,
  lang: SupportedLang,
  getVersion: () => string = getYarnVersion,
): Promise<{ registry: string; yarnModern: boolean }> => {
  const yarnModern = isYarnModern(packageManager, getVersion);

  const userRegistry = getUserRegistry(packageManager, yarnModern);

  if (lang === "zh") {
    const registry = await select({
      message: "选择你想使用的源",
      choices: ["国内镜像源", "当前源"].map((item) => ({
        name: item,
        value: item,
      })),
    });

    return {
      registry: registry === "国内镜像源" ? NPM_MIRROR_REGISTRY : userRegistry,
      yarnModern,
    };
  }

  return { registry: userRegistry, yarnModern };
};
