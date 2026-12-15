// oxlint-disable no-console
// oxlint-disable import/no-dynamic-require
import { createRequire } from "node:module";

import { keys } from "@vuepress/helper";
import { colors, fs, path } from "vuepress/utils";

interface PackageJSON extends Record<string, unknown> {
  version: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const BUNDLERS = ["rspack", "vite", "webpack"] as const;
const BUNDLER_PREFIX = "@vuepress/bundler-";
const VUEPRESS_BUNDLERS = new Set(BUNDLERS.map((bundler) => `${BUNDLER_PREFIX}${bundler}`));
const VUEPRESS_CORE_PACKAGES = new Set(
  ["core", "client", "cli", "markdown", "shared", "utils"].map((item) => `@vuepress/${item}`),
);
const DEPRECATED_PACKAGES = new Set(["vuepress-vite", "vuepress-webpack"]);
const VUEPRESS_CLI_COMMANDS = new Set(["dev", "build"]);
const VUEPRESS_CLI_OPTIONS_WITH_VALUE = new Set([
  "-c",
  "--config",
  "-d",
  "--dest",
  "-p",
  "--port",
  "-t",
  "--temp",
  "--cache",
  "--host",
]);

const getSourceFolderPath = (argv: string[] = process.argv): string => {
  const [command, ...args] = argv.slice(2);

  // Programmatic usage does not go through the VuePress CLI
  if (!command || !VUEPRESS_CLI_COMMANDS.has(command)) return process.cwd();

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    // `--` ends option parsing in cac, and the following args are not positional
    if (arg === "--") break;

    if (arg?.startsWith("-")) {
      if (VUEPRESS_CLI_OPTIONS_WITH_VALUE.has(arg)) index += 1;
      continue;
    }

    return arg ? path.resolve(process.cwd(), arg) : process.cwd();
  }

  // `sourceDir` is optional and defaults to `.`
  return process.cwd();
};

export const checkVuePressVersion = (): boolean => {
  const sourceFolderPath = getSourceFolderPath();
  const bundlerNames: string[] = [];
  const corePackageNames: string[] = [];

  const require = createRequire(`${sourceFolderPath}/`);

  let dir = sourceFolderPath;
  let foundVuePress = false;

  const checkPackage = (pkgName: string): void => {
    if (pkgName === "vuepress") foundVuePress = true;
    else if (DEPRECATED_PACKAGES.has(pkgName))
      console.error(colors.red(`❌ ${pkgName} is deprecated and you must remove it from deps!`));
    else if (VUEPRESS_CORE_PACKAGES.has(pkgName)) corePackageNames.push(pkgName);
    else if (VUEPRESS_BUNDLERS.has(pkgName)) bundlerNames.push(pkgName);
  };

  do {
    if (fs.existsSync(path.resolve(dir, "package.json"))) {
      const content = JSON.parse(
        fs.readFileSync(path.resolve(dir, "package.json"), "utf-8"),
      ) as PackageJSON;

      keys({ ...content.dependencies, ...content.devDependencies }).forEach((name) => {
        checkPackage(name);
      });
    }

    if (foundVuePress || dir === path.dirname(dir)) break;
  } while ((dir = path.dirname(dir)));

  if (!foundVuePress) {
    console.error(
      `❌ ${colors.cyan("VuePress")} ${colors.red("package is not found in current project!")} You must manually install it!`,
    );

    return false;
  }

  if (bundlerNames.length === 0) {
    console.error(
      `${colors.red("❌ No VuePress bundler is detected in the current project!")} You should install one of ${[
        ...VUEPRESS_BUNDLERS,
      ]
        .map((str) => colors.cyan(str))
        .join(", ")}`,
    );

    return false;
  }

  let isVersionMatch = true;

  const { version: vuePressVersion } = require("vuepress/package.json") as PackageJSON;

  bundlerNames.forEach((pkgName) => {
    const { version } = require(`${pkgName}/package.json`) as PackageJSON;

    if (version !== vuePressVersion) {
      console.error(
        `❌ Package version mismatch: ${colors.cyan(pkgName)} is using ${colors.magenta(
          version,
        )} while ${colors.cyan("vuepress")} is using ${colors.magenta(vuePressVersion)}`,
      );

      isVersionMatch = false;
    }
  });

  corePackageNames.forEach((pkgName) => {
    const { version } = require(`${pkgName}/package.json`) as PackageJSON;

    if (version === vuePressVersion) {
      console.warn(
        `${colors.cyan(pkgName)} is no longer needed, you should remove it from deps and change all ${colors.cyan(pkgName)} imports to ${colors.cyan(pkgName.slice(1))}`,
      );
    } else {
      console.error(
        `Package version mismatch: ${colors.cyan(pkgName)} is using ${colors.magenta(
          version,
        )} while ${colors.cyan("vuepress")} is using ${colors.magenta(vuePressVersion)}`,
      );

      isVersionMatch = false;
    }
  });

  return isVersionMatch;
};
