// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h, nextTick } from "vue";

import PortfolioHero from "@theme-hope/components/home/PortfolioHero";

import { mountTheme } from "./helpers.js";

const mountPortfolioHero = (frontmatter: Record<string, unknown>): Promise<VueWrapper> =>
  mountTheme({
    page: { path: "/", title: "Home", frontmatter },
    themeData: { author: { name: "Alice" } },
    content: defineComponent({
      setup: () => (): VNode => h(PortfolioHero),
    }),
  });

describe("portfolio hero", () => {
  it("renders an empty title without typing for an empty titles array", async () => {
    vi.useFakeTimers();

    const wrapper = await mountPortfolioHero({ titles: [] });

    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
    expect(wrapper.html()).not.toContain("undefined");

    await vi.advanceTimersByTimeAsync(5000);
    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
    expect(wrapper.html()).not.toContain("undefined");

    wrapper.unmount();
    vi.useRealTimers();
  });

  it("renders an empty title without typing when titles is omitted", async () => {
    vi.useFakeTimers();

    const wrapper = await mountPortfolioHero({});

    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
    expect(wrapper.html()).not.toContain("undefined");

    await vi.advanceTimersByTimeAsync(5000);
    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
    expect(wrapper.html()).not.toContain("undefined");

    wrapper.unmount();
    vi.useRealTimers();
  });

  it("types a non-empty title character by character", async () => {
    vi.useFakeTimers();

    const wrapper = await mountPortfolioHero({ titles: ["Hi"] });

    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("H");

    await vi.advanceTimersByTimeAsync(150);
    await nextTick();

    expect(wrapper.find(".vp-portfolio-title").text()).toBe("Hi");

    wrapper.unmount();
    vi.useRealTimers();
  });
});
