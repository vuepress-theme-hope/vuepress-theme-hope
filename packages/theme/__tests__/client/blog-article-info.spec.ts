// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import type { PropType, VNode } from "vue";
import { computed, defineComponent, h, provide } from "vue";

import { useArticleCategory, useArticleTag } from "@theme-hope/composables/blog/useArticleInfo";
import { categoryMapSymbol } from "@theme-hope/composables/blog/useCategoryMap";
import { tagMapSymbol } from "@theme-hope/composables/blog/useTagMap";

import type { ArticleInfoData } from "../../src/shared/blog.js";
import { mountTheme } from "./helpers.js";

const ArticleInfoLinks = defineComponent({
  props: {
    info: {
      type: Object as PropType<ArticleInfoData>,
      required: true,
    },
  },
  setup(props) {
    const info = computed(() => props.info);
    const category = useArticleCategory(info);
    const tag = useArticleTag(info);

    return (): VNode => h("div", JSON.stringify({ category: category.value, tag: tag.value }));
  },
});

const mountArticleInfo = (info: ArticleInfoData): Promise<VueWrapper> =>
  mountTheme({
    content: defineComponent({
      setup: () => {
        provide(
          categoryMapSymbol,
          computed(() => ({
            path: "/category/",
            map: { Config: { path: "/category/config/", items: [] } },
          })),
        );
        provide(
          tagMapSymbol,
          computed(() => ({
            path: "/tag/",
            map: { I18N: { path: "/tag/i18n/", items: [] } },
          })),
        );

        return (): VNode => h(ArticleInfoLinks, { info });
      },
    }),
  });

describe("useArticleCategory, useArticleTag", () => {
  it("resolves matched category and tag paths", async () => {
    const wrapper = await mountArticleInfo({
      category: ["Config"],
      tag: ["I18N"],
    } as ArticleInfoData);

    expect(JSON.parse(wrapper.text())).toStrictEqual({
      category: [{ name: "Config", path: "/category/config/" }],
      tag: [{ name: "I18N", path: "/tag/i18n/" }],
    });
  });

  it("keeps names without a matching map entry but leaves them unlinked", async () => {
    const wrapper = await mountArticleInfo({
      category: ["I18n"],
      tag: ["I18n"],
    } as ArticleInfoData);

    expect(JSON.parse(wrapper.text())).toStrictEqual({
      category: [{ name: "I18n", path: "" }],
      tag: [{ name: "I18n", path: "" }],
    });
  });
});
