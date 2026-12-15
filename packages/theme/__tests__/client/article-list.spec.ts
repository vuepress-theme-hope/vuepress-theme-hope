// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { config, flushPromises } from "@vue/test-utils";
import type { TestClient } from "@vuepress/test-utils/client";
import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { computed, defineComponent, h, provide } from "vue";

import ArticleList from "@theme-hope/components/blog/ArticleList";
import { categoryMapSymbol } from "@theme-hope/composables/blog/useCategoryMap";
import { tagMapSymbol } from "@theme-hope/composables/blog/useTagMap";

import type { ArticleInfoData } from "../../src/shared/blog.js";
import { createThemeClient } from "./helpers.js";

const articles = Array.from({ length: 5 }, (_, index) => ({
  path: `/article-${index + 1}.html`,
  info: {
    title: `Article ${index + 1}`,
    shortTitle: `Article ${index + 1}`,
    type: "article",
    excerpt: `Excerpt ${index + 1}`,
  } satisfies ArticleInfoData,
}));

const DropTransitionStub = defineComponent({
  name: "DropTransition",
  setup:
    (_, { slots }) =>
    (): VNode =>
      h("div", slots.default?.()),
});

config.global.stubs = {
  ...config.global.stubs,
  DropTransition: DropTransitionStub,
};

const mountArticleList = async (): Promise<{
  client: TestClient;
  wrapper: VueWrapper;
}> => {
  const content = defineComponent({
    setup: () => {
      provide(
        categoryMapSymbol,
        computed(() => ({ path: "/category/", map: {} })),
      );
      provide(
        tagMapSymbol,
        computed(() => ({ path: "/tag/", map: {} })),
      );

      return (): VNode => h(ArticleList, { items: articles });
    },
  });
  const client = await createThemeClient({
    page: { path: "/", title: "Blog" },
    content,
    themeData: { blog: { articlePerPage: 2 } },
  });

  return {
    client,
    wrapper: await client.mount({ attachTo: document.body }),
  };
};

const getTitles = (wrapper: VueWrapper): string[] =>
  wrapper.findAll(".vp-article-title [property='headline']").map((title) => title.text().trim());

const getCurrentPage = (wrapper: VueWrapper): string =>
  wrapper.find(".vp-pagination-number .active").text();

const syncRouteQuery = async (client: TestClient, page?: string): Promise<void> => {
  await client.router.push({
    path: "/",
    query: page === undefined ? {} : { page },
  });
  await flushPromises();
};

describe("article list", () => {
  it("renders the first page without a page query", async () => {
    const { wrapper } = await mountArticleList();

    expect(getCurrentPage(wrapper)).toBe("1");
    expect(getTitles(wrapper)).toStrictEqual(["Article 1", "Article 2"]);

    wrapper.unmount();
  });

  it("updates the page and content when the route query changes", async () => {
    const { client, wrapper } = await mountArticleList();

    await syncRouteQuery(client, "2");

    expect(getCurrentPage(wrapper)).toBe("2");
    expect(getTitles(wrapper)).toStrictEqual(["Article 3", "Article 4"]);

    await syncRouteQuery(client);

    expect(getCurrentPage(wrapper)).toBe("1");
    expect(getTitles(wrapper)).toStrictEqual(["Article 1", "Article 2"]);

    wrapper.unmount();
  });

  it("updates the route query when the user selects a page", async () => {
    const { client, wrapper } = await mountArticleList();

    await wrapper.find(".vp-pagination-number .next").trigger("click");
    await flushPromises();

    expect(client.router.currentRoute.value.query.page).toBe("2");
    expect(getCurrentPage(wrapper)).toBe("2");
    expect(getTitles(wrapper)).toStrictEqual(["Article 3", "Article 4"]);

    await wrapper.find(".vp-pagination-number .prev").trigger("click");
    await flushPromises();

    expect(client.router.currentRoute.value.query).not.toHaveProperty("page");
    expect(getCurrentPage(wrapper)).toBe("1");
    expect(getTitles(wrapper)).toStrictEqual(["Article 1", "Article 2"]);

    wrapper.unmount();
  });

  it("follows browser back and forward navigation", async () => {
    const { client, wrapper } = await mountArticleList();

    await syncRouteQuery(client, "2");
    await syncRouteQuery(client, "3");

    expect(getCurrentPage(wrapper)).toBe("3");
    expect(getTitles(wrapper)).toStrictEqual(["Article 5"]);

    client.router.back();
    await flushPromises();

    expect(getCurrentPage(wrapper)).toBe("2");
    expect(getTitles(wrapper)).toStrictEqual(["Article 3", "Article 4"]);

    client.router.forward();
    await flushPromises();

    expect(getCurrentPage(wrapper)).toBe("3");
    expect(getTitles(wrapper)).toStrictEqual(["Article 5"]);

    wrapper.unmount();
  });

  it.each([
    ["abc", "1", ["Article 1", "Article 2"]],
    ["0", "1", ["Article 1", "Article 2"]],
    ["99", "3", ["Article 5"]],
  ])("clamps an invalid page query %j safely", async (page, currentPage, titles) => {
    const { client, wrapper } = await mountArticleList();

    await syncRouteQuery(client, page);

    expect(getCurrentPage(wrapper)).toBe(currentPage);
    expect(getTitles(wrapper)).toStrictEqual(titles);

    wrapper.unmount();
  });
});
