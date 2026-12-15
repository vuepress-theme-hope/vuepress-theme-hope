import { spawnSync } from "node:child_process";
import type { SpawnSyncOptions, SpawnSyncReturns } from "node:child_process";

import type { PackageManager } from "../config/index.js";

// Quote an argument for `cmd.exe`. Special characters are literal inside double quotes, while
// double quotes, line breaks and percent signs (which `cmd.exe` expands even inside quotes) cannot
// be represented safely and are rejected.
const quoteWindowsArg = (arg: string): string => {
  if (/["%\r\n]/u.test(arg))
    throw new Error(`Argument cannot be passed safely to cmd.exe: ${JSON.stringify(arg)}`);

  return `"${arg}"`;
};

/**
 * Run a package manager command synchronously without interpolating untrusted values into a shell
 * command.
 *
 * On Windows, npm/yarn/pnpm are `.cmd` shims which cannot be spawned directly without a shell, so
 * the command is run through `cmd.exe` with every argument quoted. On other platforms the package
 * manager is spawned directly with an argument array.
 *
 * Throws when the command cannot be started or exits with a non-zero status.
 *
 * 同步运行包管理器命令，不将不可信值拼接进 shell 命令。
 *
 * 在 Windows 上，npm/yarn/pnpm 是无法直接启动的 `.cmd` shim，因此通过 `cmd.exe` 运行命令并为每个参数加引号。
 * 在其他平台上直接使用参数数组启动包管理器。
 *
 * 命令无法启动或返回非零状态时会抛出错误。
 *
 * @param packageManager - Package manager to run / 要运行的包管理器
 * @param args - Arguments passed to the package manager / 传给包管理器的参数
 * @param options - Spawn options / spawn 选项
 * @returns The successful spawn result / 成功时的 spawn 结果
 */
export const runPackageManagerSync = (
  packageManager: PackageManager,
  args: string[],
  options: SpawnSyncOptions = {},
): SpawnSyncReturns<string | Buffer> => {
  const result =
    process.platform === "win32"
      ? spawnSync(
          // oxlint-disable-next-line node/no-process-env
          process.env.ComSpec ?? "cmd.exe",
          [
            "/d",
            "/v:off",
            "/s",
            "/c",
            [packageManager, ...args.map((arg) => quoteWindowsArg(arg))].join(" "),
          ],
          {
            ...options,
            shell: false,
            windowsVerbatimArguments: true,
          },
        )
      : spawnSync(packageManager, args, { ...options, shell: false });

  if (result.error) throw result.error;

  if (result.status !== 0) {
    const command = [packageManager, args[0]].filter(Boolean).join(" ");

    throw new Error(
      `Failed to execute \`${command}\`: exit code ${result.status ?? "unknown"}${
        result.signal ? ` (signal: ${result.signal})` : ""
      }`,
    );
  }

  return result;
};
