import type { Slot } from "@vuepress/helper/client";
import { isSupported, usePageview } from "@vuepress/plugin-comment/pageview";
import type { PropType, SlotsType, VNode } from "vue";
import { computed, defineComponent, h, nextTick, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vuepress/client";

import ArticleItem from "@theme-hope/components/blog/ArticleItem";
import Pagination from "@theme-hope/components/blog/Pagination";
import DropTransition from "@theme-hope/components/transitions/DropTransition";
import { useBlogLocale } from "@theme-hope/composables/blog/useBlogLocale";
import { useBlogOptions } from "@theme-hope/composables/blog/useBlogOptions";
import type {
  ArticleCoverSlotData,
  ArticleExcerptSlotData,
  ArticleInfoSlotData,
  ArticleTitleSlotData,
} from "@theme-hope/typings/slots";
import { normalizePageNumber } from "@theme-hope/utils/blog/normalizePageNumber";

import type { ArticleInfoData } from "../../../shared/index.js";

import "../../styles/blog/article-list.scss";

const DEFAULT_ARTICLES_PER_PAGE = 10;

export default defineComponent({
  name: "ArticleList",

  props: {
    /**
     * Articles
     *
     * 文章项目
     */
    items: {
      type: Array as PropType<{ path: string; info: ArticleInfoData }[]>,

      required: true,
    },
  },

  slots: Object as SlotsType<{
    articleCover?: Slot<ArticleCoverSlotData>;
    articleTitle?: Slot<ArticleTitleSlotData>;
    articleInfo?: Slot<ArticleInfoSlotData>;
    articleExcerpt?: Slot<ArticleExcerptSlotData>;
  }>,

  setup(props, { slots }) {
    const route = useRoute();
    const router = useRouter();
    const blogLocale = useBlogLocale();
    const blogOptions = useBlogOptions();
    const updatePageview = usePageview();

    const articlePerPage = computed(
      () => blogOptions.value.articlePerPage ?? DEFAULT_ARTICLES_PER_PAGE,
    );

    const pageCount = computed(() =>
      Math.max(1, Math.ceil(props.items.length / articlePerPage.value)),
    );

    const currentPage = computed(() => normalizePageNumber(route.query.page, pageCount.value));

    const currentArticles = computed(() =>
      props.items.slice(
        (currentPage.value - 1) * articlePerPage.value,
        currentPage.value * articlePerPage.value,
      ),
    );

    const updatePage = async (page: number): Promise<void> => {
      const nextPage = normalizePageNumber(page, pageCount.value);
      const query = { ...route.query };

      const needUpdate = !(
        query.page === nextPage.toString() || // Page equal as query
        // Page is 1 and query is empty
        (nextPage === 1 && !query.page)
      );

      if (needUpdate) {
        if (nextPage === 1) delete query.page;
        else query.page = nextPage.toString();

        await router.push({ path: route.path, query });
      }
    };

    const updatePageviewInPage = async (): Promise<void> => {
      if (isSupported) {
        await nextTick();
        updatePageview({ selector: ".vp-pageview" });
      }
    };

    watch(currentPage, () => {
      // List top border distance
      const distance =
        // oxlint-disable-next-line typescript/no-non-null-assertion
        document.querySelector("#article-list")!.getBoundingClientRect().top + window.scrollY;

      setTimeout(() => {
        window.scrollTo(0, distance);
      }, 100);

      void updatePageviewInPage();
    });

    onMounted(() => {
      void updatePageviewInPage();
    });

    return (): VNode =>
      h(
        "div",
        { id: "article-list", class: "vp-article-list", role: "feed" },
        currentArticles.value.length > 0
          ? [
              ...currentArticles.value.map(({ info, path }, index) =>
                h(DropTransition, { appear: true, delay: index * 0.04 }, () =>
                  h(ArticleItem, { key: path, info, path }, slots),
                ),
              ),
              h(Pagination, {
                current: currentPage.value,
                perPage: articlePerPage.value,
                total: props.items.length,
                onUpdateCurrentPage: updatePage,
              }),
            ]
          : h(
              "h2",
              { class: "vp-empty-hint" },
              blogLocale.value.empty.replace("$text", blogLocale.value.article.toLocaleLowerCase()),
            ),
      );
  },
});
