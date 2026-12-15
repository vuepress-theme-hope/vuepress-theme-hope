// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { flushPromises } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import type { Component, VNode } from "vue";
import { computed, defineComponent, h, provide } from "vue";

import ArticleItem from "@theme-hope/components/blog/ArticleItem";
import { categoryMapSymbol } from "@theme-hope/composables/blog/useCategoryMap";
import { tagMapSymbol } from "@theme-hope/composables/blog/useTagMap";

import type { ArticleInfoData } from "../../src/shared/blog.js";
import { createThemeClient } from "./helpers.js";

const articlePage = defineComponent({
  setup: () => (): null => null,
});

const mountArticleItem = async (): Promise<{
  wrapper: VueWrapper;
  router: Awaited<ReturnType<typeof createThemeClient>>["router"];
}> => {
  const content = defineComponent({
    setup() {
      provide(
        categoryMapSymbol,
        computed(() => ({ path: "/category/", map: {} })),
      );
      provide(
        tagMapSymbol,
        computed(() => ({ path: "/tag/", map: {} })),
      );

      return (): VNode =>
        h(ArticleItem, {
          info: {
            excerpt: '<p>Summary <a href="#more">Read <span>more</span></a></p>',
          } as ArticleInfoData,
          path: "/article.html",
        });
    },
  });

  const client = await createThemeClient({
    content,
    routes: { "/article.html": { component: articlePage as Component } },
  });
  const wrapper = await client.mount({ attachTo: document.body });

  return { wrapper, router: client.router };
};

describe("article item", () => {
  it("does not navigate when an interactive element inside the excerpt is clicked", async () => {
    const { wrapper, router } = await mountArticleItem();
    const push = vi.spyOn(router, "push");

    try {
      const link = wrapper.find(".vp-article-excerpt a");
      const inner = link.find("span");
      const event = new MouseEvent("click", { bubbles: true, cancelable: true });

      inner.element.dispatchEvent(event);
      await flushPromises();

      expect(event.defaultPrevented).toBe(false);
      expect(push).not.toHaveBeenCalled();
      expect(router.currentRoute.value.path).toBe("/");
    } finally {
      wrapper.unmount();
      push.mockRestore();
    }
  });

  it("navigates to the article path when the card is clicked", async () => {
    const { wrapper, router } = await mountArticleItem();
    const push = vi.spyOn(router, "push");

    try {
      await wrapper.find(".vp-article-wrapper").trigger("click");
      await flushPromises();

      expect(push).toHaveBeenCalledWith("/article.html");
      expect(router.currentRoute.value.path).toBe("/article.html");
    } finally {
      wrapper.unmount();
      push.mockRestore();
    }
  });
});
