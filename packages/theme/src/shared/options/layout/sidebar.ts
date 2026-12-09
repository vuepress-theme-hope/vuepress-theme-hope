import type { SidebarOptions } from "../../sidebar.js";

export interface SidebarLocaleOptions {
  /**
   * Sidebar config
   *
   * Set to `false` to disable sidebar in current locale
   *
   * 侧边栏配置
   *
   * 设置为 `false` 以在当前语言中禁用侧边栏
   *
   * @see https://theme-hope.vuejs.press/guide/layout/sidebar.html
   * @see https://theme-hope.vuejs.press/zh/guide/layout/sidebar.html
   */
  sidebar?: SidebarOptions;
}

export type {
  SidebarDirInfo,
  SidebarFileInfo,
  SidebarInfo,
  SidebarSorter,
  SidebarSorterFunction,
  SidebarSorterKeyword,
} from "@vuepress/theme-helper/shared";
