// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h } from "vue";

import NavScreenMenu from "@theme-hope/components/navbar/NavScreenMenu";

import type { AutoLinkOptions, NavGroup } from "../../src/shared/index.js";
import { mountTheme } from "./helpers.js";

const config: NavGroup<AutoLinkOptions | NavGroup<AutoLinkOptions>> = {
  text: "Resources",
  children: [
    { text: "Guide", link: "/guide/" },
    {
      text: "Ecosystem",
      children: [{ text: "Components", link: "/components/" }],
    },
  ],
};

const mountMenu = (): Promise<VueWrapper> =>
  mountTheme({
    content: defineComponent({
      setup: () => (): VNode => h(NavScreenMenu, { config }),
    }),
  });

describe("nav screen menu", () => {
  it("renders a collapsed toggle button with accessible menu references", async () => {
    const wrapper = await mountMenu();
    const button = wrapper.find("button.vp-nav-screen-menu-title");
    const menu = wrapper.find("ul.vp-nav-screen-menu");

    expect(button.exists()).toBe(true);
    expect(button.attributes("aria-label")).toBe("Resources");
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(button.attributes("aria-controls")).toBe(menu.attributes("id"));
    expect(menu.classes()).toContain("hide");
    expect(menu.attributes("inert")).toBe("");
    expect(menu.attributes("aria-hidden")).toBe("true");

    wrapper.unmount();
  });

  it("exposes the child links only while the menu is expanded", async () => {
    const wrapper = await mountMenu();
    const button = wrapper.find("button.vp-nav-screen-menu-title");
    const menu = wrapper.find("ul.vp-nav-screen-menu");

    expect(wrapper.find("a[href='/guide/']").exists()).toBe(true);
    expect(wrapper.find("a[href='/components/']").exists()).toBe(true);

    await button.trigger("click");

    expect(button.attributes("aria-expanded")).toBe("true");
    expect(menu.classes()).not.toContain("hide");
    expect(menu.attributes("inert")).toBeUndefined();
    expect(menu.attributes("aria-hidden")).toBeUndefined();

    wrapper.unmount();
  });

  it("marks the menu as inert when collapsed again", async () => {
    const wrapper = await mountMenu();
    const button = wrapper.find("button.vp-nav-screen-menu-title");
    const menu = wrapper.find("ul.vp-nav-screen-menu");

    await button.trigger("click");
    await button.trigger("click");

    expect(button.attributes("aria-expanded")).toBe("false");
    expect(menu.classes()).toContain("hide");
    expect(menu.attributes("inert")).toBe("");
    expect(menu.attributes("aria-hidden")).toBe("true");

    wrapper.unmount();
  });

  it("re-enables the child links after reopening", async () => {
    const wrapper = await mountMenu();
    const button = wrapper.find("button.vp-nav-screen-menu-title");
    const menu = wrapper.find("ul.vp-nav-screen-menu");

    await button.trigger("click");
    await button.trigger("click");
    await button.trigger("click");

    expect(button.attributes("aria-expanded")).toBe("true");
    expect(menu.attributes("inert")).toBeUndefined();
    expect(menu.attributes("aria-hidden")).toBeUndefined();

    wrapper.unmount();
  });

  it("keeps the child links from being focused while collapsed", async () => {
    const wrapper = await mountMenu();
    const button = wrapper.find("button.vp-nav-screen-menu-title");
    const link = wrapper.find("a[href='/guide/']").element as HTMLElement;

    link.focus();

    expect(document.activeElement).not.toBe(link);

    await button.trigger("click");
    link.focus();

    expect(document.activeElement).toBe(link);

    wrapper.unmount();
  });
});
