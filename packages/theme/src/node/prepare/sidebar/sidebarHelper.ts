import { createSidebarStructureHelper, getSidebarStructureScopes } from "@vuepress/theme-helper";
import type { SidebarStructureData, SidebarStructureHelper } from "@vuepress/theme-helper";
import type { App } from "vuepress/core";

import type { SidebarOptions, SidebarSorter, ThemeData } from "../../../shared/index.js";

type ThemeSidebarData = ThemeData & { sidebar?: SidebarOptions };

/**
 * Get the route scopes whose sidebar is generated from the file structure
 *
 * The theme generates the sidebar from the file structure by default, while the helper only
 * generates the scopes whose sidebar is explicitly set to `structure`.
 *
 * 获取需要根据文件结构生成侧边栏的路由范围
 *
 * 主题默认根据文件结构生成侧边栏，而 helper 只会为显式设置为 `structure` 的侧边栏生成数据。
 *
 * @param themeData - Theme data / 主题数据
 * @returns The route scopes / 路由范围
 */
export const getSidebarScopes = (themeData: object): string[] => {
  const { sidebar = "structure" } = themeData as ThemeSidebarData;

  return getSidebarStructureScopes({
    themeData: { ...themeData, sidebar },
    childrenKey: "children",
    prefixKey: "prefix",
  });
};

/**
 * Create a sidebar structure helper for the theme
 *
 * 为主题创建侧边栏结构 helper
 *
 * @param themeData - Theme data / 主题数据
 * @param sorter - Sidebar sorter / 侧边栏排序器
 * @returns The sidebar structure helper / 侧边栏结构 helper
 */
export const createThemeSidebarHelper = (
  themeData: ThemeData,
  sorter?: SidebarSorter,
): SidebarStructureHelper =>
  createSidebarStructureHelper({
    themeData,
    getScopes: getSidebarScopes,
    childrenKey: "children",
    prefixKey: "prefix",
    sorter,
  });

/**
 * Get the sidebar structure data of the app
 *
 * 获取应用的侧边栏结构数据
 *
 * @param app - VuePress app / VuePress 应用
 * @param themeData - Theme data / 主题数据
 * @param sorter - Sidebar sorter / 侧边栏排序器
 * @returns The sidebar structure data / 侧边栏结构数据
 */
export const getSidebarData = (
  app: App,
  themeData: ThemeData,
  sorter?: SidebarSorter,
): SidebarStructureData => createThemeSidebarHelper(themeData, sorter).getData(app);

/**
 * Generate the sidebar structure data and write it to the temp directory
 *
 * 生成侧边栏结构数据并写入临时目录
 *
 * @param app - VuePress app / VuePress 应用
 * @param themeData - Theme data / 主题数据
 * @param sorter - Sidebar sorter / 侧边栏排序器
 */
export const prepareSidebarData = async (
  app: App,
  themeData: ThemeData,
  sorter?: SidebarSorter,
): Promise<void> => {
  await createThemeSidebarHelper(themeData, sorter).prepare(app);
};
