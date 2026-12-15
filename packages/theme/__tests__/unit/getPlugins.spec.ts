import { describe, expect, it, vi } from "vitest";
import type { App, Bundler, Plugin } from "vuepress/core";
import { createBuildApp } from "vuepress/core";
import { path } from "vuepress/utils";

import { getThemeData } from "../../src/node/config/getThemeData.js";
import { getThemeStatus } from "../../src/node/config/getThemeStatus.js";
import { getPlugins } from "../../src/node/plugins/getPlugins.js";
import { emptyTheme } from "./__fixtures__/theme/empty.js";

// These workspace plugins are resolved through their missing build output in unit tests.
vi.mock(import("../../src/node/plugins/components.js"), () => ({
  getComponentsPlugin: (): Plugin => ({ name: "vuepress-plugin-components" }),
}));

vi.mock(import("../../src/node/plugins/mdEnhance.js"), () => ({
  getMdEnhancePlugin: (): Plugin | null => null,
}));

const getPluginNames = (app: App, plugin: Plugin | Plugin[]): string[] => {
  if (Array.isArray(plugin)) return plugin.flatMap((item) => getPluginNames(app, item));

  return [typeof plugin === "function" ? plugin(app).name : plugin.name];
};

const getPluginsNamesByMarkdownOptions = (markdown: { include?: boolean }): string[] => {
  const app = createBuildApp({
    locales: {
      "/": {
        lang: "en-US",
      },
    },
    bundler: {} as Bundler,
    source: path.resolve(__dirname, "./__fixtures__/src"),
    theme: emptyTheme,
  });
  const themeData = getThemeData(app, {}, getThemeStatus(app, {}));

  return getPlugins(app, themeData, { markdown }).flatMap((plugin) => getPluginNames(app, plugin));
};

describe("markdown include plugin default", () => {
  it("should disable the markdown include plugin by default", () => {
    expect(getPluginsNamesByMarkdownOptions({})).not.toContain("@vuepress/plugin-markdown-include");
  });

  it("should enable the markdown include plugin when include is true", () => {
    expect(getPluginsNamesByMarkdownOptions({ include: true })).toContain(
      "@vuepress/plugin-markdown-include",
    );
  });
});
