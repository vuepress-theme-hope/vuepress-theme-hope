// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { config } from "@vue/test-utils";
import { mountVuePress } from "@vuepress/test-utils/client";
import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h } from "vue";

import SidebarLinks from "@theme-hope/components/sidebar/SidebarLinks";
import type { SidebarItem } from "@theme-hope/typings/sidebar";

// The theme registers `VPIcon` globally in the real app
config.global.stubs = { VPIcon: true };

const mountSidebar = (items: SidebarItem[], path: string): Promise<VueWrapper> =>
  mountVuePress({
    page: { path, title: "Sidebar" },
    content: defineComponent({
      setup: () => (): VNode => h(SidebarLinks, { config: items }),
    }),
  });

const basicItems: SidebarItem[] = [
  { text: "Overview", link: "/guide/" },
  { text: "Install", link: "/guide/install/" },
];

describe("sidebar active state", () => {
  it("should only mark the link of the current page active", async () => {
    const wrapper = await mountSidebar(basicItems, "/guide/install/");

    expect(wrapper.findAll(".vp-sidebar-link.active").map((node) => node.text())).toStrictEqual([
      "Install",
    ]);

    wrapper.unmount();
  });

  it("should not mark a parent link active on a deeper page", async () => {
    const wrapper = await mountSidebar(basicItems, "/guide/install/advanced/");

    expect(wrapper.findAll(".vp-sidebar-link.active")).toHaveLength(0);

    wrapper.unmount();
  });

  it("should mark a group active when the current page is its prefix index", async () => {
    const wrapper = await mountSidebar(
      [
        {
          text: "Guide",
          prefix: "/guide/",
          children: [{ text: "Other", link: "/guide/other/" }],
        },
      ],
      "/guide/",
    );

    expect(wrapper.findAll(".vp-sidebar-header.active")).toHaveLength(1);

    wrapper.unmount();
  });
});
