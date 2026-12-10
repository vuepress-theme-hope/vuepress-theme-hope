import { hasActiveLink, isLinkActive } from "@vuepress/theme-helper/shared";

import type { SidebarItem } from "@theme-hope/typings/sidebar";

/**
 * Whether the sidebar item contains an active link
 *
 * 侧边栏条目中是否包含激活链接
 *
 * The prefix of a group is checked as well, so that a group stays active when the current route is
 * the index page of the directory it represents and the index page is not listed as one of its
 * children.
 *
 * 分组的前缀也会参与判断，因此当当前路由是该分组所代表目录的索引页、且索引页没有作为子项列出时，分组仍会激活。
 *
 * @param path - Current route path / 当前路由路径
 * @param hash - Current route hash / 当前路由 hash
 * @param item - Sidebar item / 侧边栏条目
 * @returns Whether the item is active / 条目是否激活
 */
export const isActiveSidebarItem = (path: string, hash: string, item: SidebarItem): boolean =>
  hasActiveLink(path, hash, item) ||
  ("children" in item && isLinkActive(path, hash, item.prefix, { exact: true }));
