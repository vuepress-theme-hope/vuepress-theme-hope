import { watchImmediate } from "@vueuse/core";
import type { PropType, VNode } from "vue";
import { defineComponent, h, ref } from "vue";
import { useRoute, useRoutePath } from "vuepress/client";

import SidebarChild from "@theme-hope/components/sidebar/SidebarChild";
// oxlint-disable-next-line import/no-cycle
import SidebarGroup from "@theme-hope/components/sidebar/SidebarGroup";
import type { SidebarItem } from "@theme-hope/typings/sidebar";
import { isActiveSidebarItem } from "@theme-hope/utils/sidebar/isActiveSidebarItem";

import "../../styles/sidebar/sidebar-links.scss";

export default defineComponent({
  name: "SidebarLinks",

  props: {
    /**
     * Sidebar links config
     *
     * 侧边栏链接配置
     */
    config: {
      type: Array as PropType<SidebarItem[]>,
      required: true,
    },
  },

  setup(props) {
    const route = useRoute();
    const routePath = useRoutePath();
    const openGroupIndex = ref(-1);

    const toggleGroup = (index: number, open: boolean): void => {
      if (open) openGroupIndex.value = index;
      else if (index === openGroupIndex.value) openGroupIndex.value = -1;
    };

    watchImmediate(
      routePath,
      (): void => {
        const index = props.config.findIndex((item) =>
          isActiveSidebarItem(route.path, route.hash, item),
        );

        openGroupIndex.value = index;
      },
      { flush: "post" },
    );

    return (): VNode | null =>
      h(
        "ul",
        { class: "vp-sidebar-links" },
        props.config.map((config, index) =>
          h(
            "li",
            "children" in config
              ? h(SidebarGroup, {
                  config,
                  open: index === openGroupIndex.value,
                  onToggle: (open: boolean) => {
                    toggleGroup(index, open);
                  },
                })
              : h(SidebarChild, { config }),
          ),
        ),
      );
  },
});
