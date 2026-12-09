import { getFullLocaleConfig, isPlainObject, keys, startsWith } from "@vuepress/helper";
import type { DocSearchPluginOptions } from "@vuepress/plugin-docsearch";
import type { FlexSearchPluginOptions } from "@vuepress/plugin-flexsearch";
import type { MeiliSearchPluginOptions } from "@vuepress/plugin-meilisearch";
import type { CustomFieldOptions, OramaPluginOptions } from "@vuepress/plugin-orama";
import type { SearchPluginOptions } from "@vuepress/plugin-search";
import type { SlimSearchPluginOptions } from "@vuepress/plugin-slimsearch";
import type { App, Page, Plugin } from "vuepress/core";
import { colors } from "vuepress/utils";

import type { ThemeBasePageFrontmatter, ThemeData } from "../../shared/index.js";
import { themeLocaleInfo } from "../locales/index.js";
import type { ThemePluginsOptions } from "../typings/index.js";
import { logger } from "../utils.js";
import { logMissingPkg } from "./utils.js";

let docsearchPlugin: ((options: DocSearchPluginOptions) => Plugin) | null = null;
let flexsearchPlugin: ((options: FlexSearchPluginOptions) => Plugin) | null = null;
let meilisearchPlugin: ((options: MeiliSearchPluginOptions) => Plugin) | null = null;
let oramaPlugin: ((options: OramaPluginOptions) => Plugin) | null = null;
let searchPlugin: ((options: SearchPluginOptions) => Plugin) | null = null;
let slimsearchPlugin: ((options: SlimSearchPluginOptions) => Plugin) | null = null;

try {
  ({ docsearchPlugin } = await import("@vuepress/plugin-docsearch"));
} catch {
  // Do nothing
}

try {
  ({ flexsearchPlugin } = await import("@vuepress/plugin-flexsearch"));
} catch {
  // Do nothing
}

try {
  ({ meilisearchPlugin } = await import("@vuepress/plugin-meilisearch"));
} catch {
  // Do nothing
}

try {
  ({ oramaPlugin } = await import("@vuepress/plugin-orama"));
} catch {
  // Do nothing
}

try {
  ({ searchPlugin } = await import("@vuepress/plugin-search"));
} catch {
  // Do nothing
}

try {
  ({ slimsearchPlugin } = await import("@vuepress/plugin-slimsearch"));
} catch {
  // Do nothing
}

/**
 * Resolve options for `@vuepress/plugin-docsearch`, `@vuepress/plugin-flexsearch`,
 * `@vuepress/plugin-meilisearch`, `@vuepress/plugin-orama`, `@vuepress/plugin-search` and
 * `@vuepress/plugin-slimsearch`
 *
 * @param app - VuePress app instance
 * @param themeData - Theme data
 * @param plugins - Theme plugins options
 * @returns Search plugin instance or null
 */
// oxlint-disable-next-line max-statements
export const getSearchPlugin = (
  app: App,
  themeData: ThemeData,
  plugins: ThemePluginsOptions,
): Plugin | null => {
  const encryptedPaths = keys(themeData.encrypt.config ?? {});
  const isPageEncrypted = ({ path }: Page): boolean =>
    encryptedPaths.some((key) => startsWith(decodeURI(path), key));

  // Add supports for category and tags
  const customFields: CustomFieldOptions[] = [
    {
      getter: (page: Page<Record<string, unknown>, ThemeBasePageFrontmatter>) =>
        page.frontmatter.category,
      formatter: getFullLocaleConfig({
        app,
        default: themeLocaleInfo.map(([langs, { blogLocales }]) => [
          langs,
          `${blogLocales.category}: $content`,
        ]),
      }),
    },
    {
      getter: (page: Page<Record<string, unknown>, ThemeBasePageFrontmatter>) =>
        page.frontmatter.tag,
      formatter: getFullLocaleConfig({
        app,
        default: themeLocaleInfo.map(([langs, { blogLocales }]) => [
          langs,
          `${blogLocales.tag}: $content`,
        ]),
      }),
    },
  ];

  if (isPlainObject(plugins.docsearch)) {
    if (!docsearchPlugin) {
      logMissingPkg("@vuepress/plugin-docsearch");

      return null;
    }

    return docsearchPlugin(plugins.docsearch);
  }

  if (isPlainObject(plugins.meilisearch)) {
    if (!meilisearchPlugin) {
      logMissingPkg("@vuepress/plugin-meilisearch");

      return null;
    }

    return meilisearchPlugin(plugins.meilisearch);
  }

  // SlimSearch takes the priority over Orama, as it ships a much smaller index
  // and worker bundle.
  if (plugins.slimsearch) {
    if (!slimsearchPlugin) {
      logMissingPkg("@vuepress/plugin-slimsearch");

      return null;
    }

    return slimsearchPlugin({
      indexContent: true,
      customFields,
      filter: (page) => !isPageEncrypted(page),
      ...(isPlainObject(plugins.slimsearch) ? plugins.slimsearch : {}),
    });
  }

  if (plugins.orama) {
    if (!oramaPlugin) {
      logMissingPkg("@vuepress/plugin-orama");

      return null;
    }

    return oramaPlugin({
      indexContent: true,
      customFields,
      filter: (page) => !isPageEncrypted(page),
      ...(isPlainObject(plugins.orama) ? plugins.orama : {}),
    });
  }

  if (plugins.flexsearch) {
    if (!flexsearchPlugin) {
      logMissingPkg("@vuepress/plugin-flexsearch");

      return null;
    }

    return flexsearchPlugin({
      indexContent: true,
      customFields,
      filter: (page) => !isPageEncrypted(page),
      ...(isPlainObject(plugins.flexsearch) ? plugins.flexsearch : {}),
    });
  }

  // oxlint-disable-next-line typescript/no-deprecated
  if (plugins.search) {
    logger.warn(
      `${colors.cyan("search")} option is deprecated. Please use ${colors.cyan("slimsearch")} to move to powerful slimsearch instead.`,
    );

    if (!searchPlugin) {
      logMissingPkg("@vuepress/plugin-search");

      return null;
    }

    return searchPlugin({
      isSearchable: (page) => !isPageEncrypted(page),
      // oxlint-disable-next-line typescript/no-deprecated
      ...(isPlainObject(plugins.search) ? plugins.search : {}),
    });
  }

  return null;
};
