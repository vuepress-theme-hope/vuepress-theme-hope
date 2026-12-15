import { startsWith } from "@vuepress/helper";
import type { Page } from "vuepress/core";

import type {
  ThemeBlogHomePageFrontmatter,
  ThemeNormalPageFrontmatter,
  ThemePageData,
  ThemeProjectHomePageFrontmatter,
} from "../../../shared/index.js";

export const blogFilter = ({ frontmatter, filePathRelative }: Page<ThemePageData>): boolean => {
  const pageFrontmatter = frontmatter as
    | ThemeProjectHomePageFrontmatter
    | ThemeBlogHomePageFrontmatter
    | ThemeNormalPageFrontmatter;

  const isArticle =
    /// Declaring this is an article
    pageFrontmatter.article ??
    // Generated from markdown files and not homepage
    (!pageFrontmatter.home && Boolean(filePathRelative));

  return isArticle;
};

export const isPageEncrypted = (page: Page, encryptedPaths: string[]): boolean =>
  encryptedPaths.some((key) => startsWith(decodeURI(page.path), key));

export const defaultBlogExcerptFilter = ({ frontmatter }: Page<ThemePageData>): boolean =>
  !frontmatter.excerpt;

export const getBlogExcerptFilter = (
  encryptedPaths: string[],
  excerptFilter?: (page: Page<ThemePageData>) => boolean,
): ((page: Page<ThemePageData>) => boolean) => {
  const filter = excerptFilter ?? defaultBlogExcerptFilter;

  return (page) => !isPageEncrypted(page, encryptedPaths) && filter(page);
};
