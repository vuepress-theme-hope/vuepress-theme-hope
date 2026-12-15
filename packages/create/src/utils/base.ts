import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const SAFE_SEGMENT_REG = /^[a-zA-Z0-9._~-]+$/u;
const UNSAFE_CHAR_REG = /[\s?#\\:]/u;
const CONTROL_CHAR_REG = /\p{Cc}/u;

/**
 * Normalize a site base path
 *
 * 格式化站点的 base 路径
 *
 * Accepts absolute or relative path segments and always returns a path starting and ending with
 * `/`. Returns `null` when the input is not a safe URL path.
 *
 * 接受绝对或相对路径片段，始终返回以 `/` 开头和结尾的路径。 当输入不是安全的 URL 路径时返回 `null`。
 *
 * @param input - Base path input / base 路径输入
 * @returns Normalized base path or `null` / 格式化后的 base 路径或 `null`
 */
export const normalizeBase = (input: string): string | null => {
  if (typeof input !== "string" || input.length === 0) return null;
  if (UNSAFE_CHAR_REG.test(input) || CONTROL_CHAR_REG.test(input)) return null;
  if (input.includes("//")) return null;

  const innerPath = input.replace(/^\/+/u, "").replace(/\/+$/u, "");

  if (!innerPath) return input.startsWith("/") ? "/" : null;

  const segments = innerPath.split("/");

  if (
    segments.some(
      (segment) =>
        !segment || segment === "." || segment === ".." || !SAFE_SEGMENT_REG.test(segment),
    )
  )
    return null;

  return `/${segments.join("/")}/`;
};

/**
 * Get repository name from a git remote URL
 *
 * 从 git 远程仓库地址获取仓库名
 *
 * @param remoteUrl - Git remote URL / git 远程仓库地址
 * @returns Repository name or `null` / 仓库名或 `null`
 */
export const getRepoNameFromRemoteUrl = (remoteUrl: string): string | null => {
  const trimmed = remoteUrl.trim();

  if (!trimmed) return null;

  let pathname = trimmed;
  const scpLikeMatch = /^(?:[^@/]+@)?[^:/]+:(?<path>.+)$/u.exec(trimmed);

  if (!/^[a-z][\d+.a-z-]*:\/\//iu.test(trimmed) && scpLikeMatch) {
    pathname = scpLikeMatch.groups?.path ?? trimmed;
  } else {
    try {
      ({ pathname } = new URL(trimmed));
    } catch {
      pathname = trimmed;
    }
  }

  const cleanedPath = pathname.replace(/[?#].*$/u, "").replace(/\/+$/u, "");
  const name = cleanedPath
    .split("/")
    .pop()
    ?.replace(/\.git$/u, "");

  if (!name || name === "." || name === "..") return null;

  return name;
};

/**
 * Derive the default site base path from a repository name
 *
 * 根据仓库名推导默认站点 base 路径
 *
 * User/organization pages (`<name>.github.io`) are served at `/`, otherwise the site is served
 * under the repository name path.
 *
 * 用户/组织主页 (`<name>.github.io`) 部署在 `/`，其他仓库部署在仓库名路径下。
 *
 * @param repoName - Repository name / 仓库名
 * @returns Default base path / 默认 base 路径
 */
export const getDefaultBaseFromRepoName = (repoName: string): string => {
  const name = repoName.trim().replace(/\/+$/u, "").split("/").pop() ?? "";

  if (/\.github\.io$/iu.test(name)) return "/";

  return normalizeBase(`/${name}/`) ?? "/";
};

/**
 * Get the default site base path for a directory
 *
 * 获取目录对应的默认站点 base 路径
 *
 * Uses the `origin` remote URL repository name when available, otherwise the directory basename.
 *
 * 优先使用 `origin` 远程仓库地址中的仓库名，否则使用目录名。
 *
 * @param cwd - Working directory / 工作目录
 * @returns Default base path / 默认 base 路径
 */
export const getDefaultBase = (cwd: string = process.cwd()): string => {
  let repoName: string | null = null;

  try {
    repoName = getRepoNameFromRemoteUrl(
      execSync("git config --get remote.origin.url", {
        cwd,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  } catch {
    // Not a git repository or no origin remote
  }

  return getDefaultBaseFromRepoName(repoName ?? path.basename(cwd));
};

/**
 * Replace the `base` option in a generated VuePress config file
 *
 * 替换生成的 VuePress 配置文件中的 `base` 选项
 *
 * @param configPath - Config file path / 配置文件路径
 * @param base - New base path / 新的 base 路径
 */
export const updateConfigBase = (configPath: string, base: string): void => {
  const normalizedBase = normalizeBase(base);

  if (!normalizedBase) throw new Error(`Invalid base path: "${base}"`);

  const content = readFileSync(configPath, "utf-8");
  const baseLineReg = /^(?<indent>[ \t]*)base:[ \t]*"\/"(?<comma>[,;]?)[ \t]*(?<cr>\r?)$/mu;

  if (!baseLineReg.test(content))
    throw new Error(`Can not find a \`base: "/"\` line in "${configPath}"`);

  const updatedContent = content.replace(
    baseLineReg,
    `$<indent>base: ${JSON.stringify(normalizedBase)}$<comma>$<cr>`,
  );

  writeFileSync(configPath, updatedContent, "utf-8");
};
