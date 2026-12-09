import { getDate } from "@vuepress/helper/client";
import {
  getReadingTimeLocale,
  useReadingTimeLocaleConfig,
} from "@vuepress/plugin-reading-time/client";
import type { ComputedRef, Ref } from "vue";
import { computed, toRef } from "vue";

import type { PageInfoProps } from "@theme-hope/components/info/PageInfo";
import { useBlogOptions } from "@theme-hope/composables/blog/useBlogOptions";
import { useCategoryMap } from "@theme-hope/composables/blog/useCategoryMap";
import { useTagMap } from "@theme-hope/composables/blog/useTagMap";
import { useThemeLocale } from "@theme-hope/composables/useTheme";
import type { PageCategory, PageTag } from "@theme-hope/utils/info/typings";

import type { ArticleInfoData, AuthorInfo, PageInfoType } from "../../../shared/index.js";
import { getAuthor, getCategory, getTag } from "../../../shared/index.js";

export type AuthorRef = ComputedRef<AuthorInfo[]>;

export const useArticleAuthor = (info: Ref<ArticleInfoData>): AuthorRef => {
  const themeLocale = useThemeLocale();

  return computed(() => {
    const { author } = info.value;

    if (author) return getAuthor(author);
    if (author === false) return [];

    return getAuthor(themeLocale.value.author, false);
  });
};

export type CategoryRef = ComputedRef<PageCategory[]>;

export const useArticleCategory = (info: Ref<ArticleInfoData>): CategoryRef => {
  const categoryMap = useCategoryMap();

  return computed(() =>
    getCategory(info.value.category).map((name) => {
      const matched = categoryMap.value.map[name];

      // The map key can differ from the page's raw category name when two names
      // slugify to the same path, in which case the page name only appears in the
      // merged entry's route.
      return { name, path: matched ? matched.path : "" };
    }),
  );
};

export type TagRef = ComputedRef<PageTag[]>;

export const useArticleTag = (info: Ref<ArticleInfoData>): TagRef => {
  const tagMap = useTagMap();

  return computed(() =>
    getTag(info.value.tag).map((name) => {
      const matched = tagMap.value.map[name];

      // The map key can differ from the page's raw tag name when two names
      // slugify to the same path, in which case the page name only appears in the
      // merged entry's route.
      return { name, path: matched ? matched.path : "" };
    }),
  );
};

export type DateRef = ComputedRef<Date | null>;

export const useArticleDate = (info: Ref<ArticleInfoData>): DateRef =>
  computed(() => getDate(info.value.date));

export const useArticleInfo = (props: {
  info: ArticleInfoData;
  path: string;
}): {
  info: ComputedRef<PageInfoProps>;
  items: ComputedRef<PageInfoType[] | false | null>;
} => {
  const articleInfo = toRef(props, "info");
  const blogOptions = useBlogOptions();
  const author = useArticleAuthor(articleInfo);
  const category = useArticleCategory(articleInfo);
  const tag = useArticleTag(articleInfo);
  const date = useArticleDate(articleInfo);
  const readingTimeLocaleConfig = useReadingTimeLocaleConfig();

  const info = computed(() => ({
    author: author.value,
    category: category.value,
    date: date.value,
    tag: tag.value,
    isOriginal: articleInfo.value.isOriginal ?? false,
    readingTime: articleInfo.value.readingTime ?? null,
    readingTimeLocale:
      articleInfo.value.readingTime && readingTimeLocaleConfig.value
        ? getReadingTimeLocale(articleInfo.value.readingTime, readingTimeLocaleConfig.value)
        : null,
    pageview: props.path,
  }));

  const items = computed(() => blogOptions.value.articleInfo ?? null);

  return { info, items };
};
