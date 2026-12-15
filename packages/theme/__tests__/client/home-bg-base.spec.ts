// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import type { Component, VNode } from "vue";
import { defineComponent, h } from "vue";

import FeatureSection from "@theme-hope/components/home/FeatureSection";
import HighlightSection from "@theme-hope/components/home/HighlightSection";

import { mountTheme } from "./helpers.js";

vi.mock(import("vuepress/client"), async (): Promise<Record<string, unknown>> => {
  const actual = await vi.importActual<Record<string, unknown>>("vuepress/client");

  return {
    ...actual,
    // Simulate a non-root site base, matching the runtime `withBase` behavior.
    withBase: (url: string): string => {
      if (/^(?:https?:)?\/\//iu.test(url)) return url;

      return `/subpath/${url.replace(/^\//u, "")}`;
    },
  };
});

const mountSection = (component: Component, props: Record<string, unknown>): Promise<VueWrapper> =>
  mountTheme({
    content: defineComponent({
      setup: () => (): VNode => h(component, props),
    }),
  });

describe("home section background images", () => {
  it("applies the base to feature background images", async () => {
    const wrapper = await mountSection(FeatureSection, {
      bgImage: "/bg.png",
      bgImageDark: "/bg-dark.png",
      bgImageStyle: { "background-size": "cover" },
      features: [],
    });

    const backgrounds = wrapper.findAll(".vp-feature-bg");

    expect(backgrounds).toHaveLength(2);
    expect(backgrounds[0].attributes("style")).toContain('url("/subpath/bg.png")');
    expect(backgrounds[0].attributes("style")).toContain("background-size: cover");
    expect(backgrounds[1].classes()).toContain("dark");
    expect(backgrounds[1].attributes("style")).toContain('url("/subpath/bg-dark.png")');

    wrapper.unmount();
  });

  it("applies the base to highlight background images", async () => {
    const wrapper = await mountSection(HighlightSection, {
      bgImage: "/bg.png",
      bgImageDark: "/bg-dark.png",
      highlights: [],
    });

    const backgrounds = wrapper.findAll(".vp-highlight-bg");

    expect(backgrounds).toHaveLength(2);
    expect(backgrounds[0].attributes("style")).toContain('url("/subpath/bg.png")');
    expect(backgrounds[1].classes()).toContain("dark");
    expect(backgrounds[1].attributes("style")).toContain('url("/subpath/bg-dark.png")');

    wrapper.unmount();
  });

  it("leaves external background image URLs untouched", async () => {
    const wrapper = await mountSection(FeatureSection, {
      bgImage: "https://example.com/bg.png",
      bgImageDark: "//cdn.example.com/bg-dark.png",
      features: [],
    });

    const backgrounds = wrapper.findAll(".vp-feature-bg");

    expect(backgrounds[0].attributes("style")).toContain('url("https://example.com/bg.png")');
    expect(backgrounds[1].attributes("style")).toContain('url("//cdn.example.com/bg-dark.png")');

    wrapper.unmount();
  });
});
