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

const getUserRegistry = (packageManager: PackageManager, isYarnModern: boolean): string => {
  const key = isYarnModern ? "npmRegistryServer" : "registry";
  const { stdout } = runPackageManagerSync(packageManager, ["config", "get", key], {
    encoding: "utf-8",
  });

  return validateRegistry(stdout.toString().trim());
};

/**
 * Build the install arguments for a package manager.
 *
 * 构建包管理器的安装参数。
 *
 * @param registry - Registry URL to pass, or an empty string / 要传入的 registry URL，或空字符串
 * @returns Install arguments / 安装参数
 */
export const getInstallArgs = (registry: string): string[] => [
  "install",
  ...(registry ? ["--registry", validateRegistry(registry)] : []),
];

export const getRegistry = async (
  packageManager: PackageManager,
  lang: SupportedLang,
): Promise<string> => {
  const isYarnModern =
    packageManager === "yarn" &&
    !runPackageManagerSync(packageManager, ["--version"], { encoding: "utf-8" })
      .stdout.toString()
      .trim()
      .startsWith("1");

  const userRegistry = getUserRegistry(packageManager, isYarnModern);

  if (lang === "zh") {
    const registry = await select({
      message: "选择你想使用的源",
      choices: ["国内镜像源", "当前源"].map((item) => ({
        name: item,
        value: item,
      })),
    });

    return registry === "国内镜像源" ? NPM_MIRROR_REGISTRY : userRegistry;
  }

  return userRegistry;
};
