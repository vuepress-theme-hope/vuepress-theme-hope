import type { BlogPluginOptions } from "@vuepress/plugin-blog";
import { describe, expect, it, vi } from "vitest";
import type { Page } from "vuepress/core";

import { getBlogPlugin } from "../../src/node/plugins/blog/blog.js";
import type { BlogOptions } from "../../src/node/typings/index.js";
import type { ThemeData, ThemePageData } from "../../src/shared/index.js";

const { blogPlugin } = vi.hoisted(() => ({
  blogPlugin: vi.fn<(options: unknown) => unknown>((options) => options),
}));

vi.mock(import("@vuepress/plugin-blog"), (): Promise<Record<string, unknown>> =>
  Promise.resolve({ blogPlugin }),
);

const themeData = {
  encrypt: { config: { "/secret/": { tokens: [] } } },
  locales: {},
} as unknown as ThemeData;

const getPluginOptions = (options?: BlogOptions | boolean): BlogPluginOptions =>
  getBlogPlugin(themeData, options) as unknown as BlogPluginOptions;

const createPage = (partial: Partial<Page<ThemePageData>> = {}): Page<ThemePageData> =>
  ({ path: "/page.html", frontmatter: {}, ...partial }) as Page<ThemePageData>;

describe("blog excerpt filter", () => {
  it("should exclude encrypted pages and pages with explicit excerpt by default", () => {
    const { excerptFilter } = getPluginOptions(true);

    expect(excerptFilter!(createPage())).toBe(true);
    expect(excerptFilter!(createPage({ path: "/secret/page.html" }))).toBe(false);
    expect(excerptFilter!(createPage({ frontmatter: { excerpt: "<p>Explicit</p>" } }))).toBe(false);
  });

  it("should call user excerpt filter and use its result", () => {
    const userFilter = vi.fn<(page: Page) => boolean>((page) => page.path === "/included.html");
    const { excerptFilter } = getPluginOptions({ excerptFilter: userFilter });

    const included = createPage({ path: "/included.html" });
    const excluded = createPage({ path: "/excluded.html" });

    expect(excerptFilter!(included)).toBe(true);
    expect(excerptFilter!(excluded)).toBe(false);
    expect(userFilter).toHaveBeenCalledWith(included);
    expect(userFilter).toHaveBeenCalledWith(excluded);
  });

  it("should exclude encrypted pages even when user filter returns true", () => {
    const userFilter = vi.fn<() => boolean>(() => true);
    const { excerptFilter } = getPluginOptions({ excerptFilter: userFilter });

    expect(excerptFilter!(createPage({ path: "/secret/page.html" }))).toBe(false);
  });

  it("should allow user filter to include pages with explicit excerpt", () => {
    const userFilter = vi.fn<() => boolean>(() => true);
    const { excerptFilter } = getPluginOptions({ excerptFilter: userFilter });

    expect(excerptFilter!(createPage({ frontmatter: { excerpt: "<p>Explicit</p>" } }))).toBe(true);
  });
});
