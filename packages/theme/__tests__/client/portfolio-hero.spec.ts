// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h, nextTick, reactive } from "vue";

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

const mountWithFakeTimers = async (
  frontmatter: Record<string, unknown>,
): Promise<{ wrapper: VueWrapper; cleanup: () => void }> => {
  vi.useFakeTimers();

  try {
    const wrapper = await mountPortfolioHero(frontmatter);

    await nextTick();

    return {
      wrapper,
      cleanup: (): void => {
        try {
          wrapper.unmount();
        } finally {
          vi.useRealTimers();
        }
      },
    };
  } catch (err) {
    vi.useRealTimers();
    throw err;
  }
};

describe("portfolio hero", () => {
  it("renders an empty title without typing for an empty titles array", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: [] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");

      await vi.advanceTimersByTimeAsync(5000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");
    } finally {
      cleanup();
    }
  });

  it("renders an empty title without typing when titles is omitted", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({});

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");

      await vi.advanceTimersByTimeAsync(5000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");
    } finally {
      cleanup();
    }
  });

  it("renders an empty title without typing when all titles are empty", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: ["", ""] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");

      await vi.advanceTimersByTimeAsync(5000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");
      expect(wrapper.html()).not.toContain("undefined");
    } finally {
      cleanup();
    }
  });

  it("types a non-empty title character by character", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: ["Hi"] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("H");

      await vi.advanceTimersByTimeAsync(150);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Hi");
    } finally {
      cleanup();
    }
  });

  it("skips empty titles and keeps cycling", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: ["Dev", "", "Ops"] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("D");

      await vi.advanceTimersByTimeAsync(150 * 3);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");

      await vi.advanceTimersByTimeAsync(1000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Op");

      await vi.advanceTimersByTimeAsync(150);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Ops");

      await vi.advanceTimersByTimeAsync(1000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("D");
    } finally {
      cleanup();
    }
  });

  it("starts with the first non-empty title when titles start empty", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: ["", "Dev"] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("D");

      await vi.advanceTimersByTimeAsync(150 * 3);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");

      await vi.advanceTimersByTimeAsync(1000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");
      expect(wrapper.html()).not.toContain("undefined");
    } finally {
      cleanup();
    }
  });

  it("does not blank out after cycling past an empty title", async () => {
    const { wrapper, cleanup } = await mountWithFakeTimers({ titles: ["Dev", ""] });

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("D");

      await vi.advanceTimersByTimeAsync(150 * 3);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");

      await vi.advanceTimersByTimeAsync(5000);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");
      expect(wrapper.html()).not.toContain("undefined");
    } finally {
      cleanup();
    }
  });

  it("starts typing when titles changes from empty to non-empty", async () => {
    const frontmatter = reactive<Record<string, unknown>>({ titles: [] });
    const { wrapper, cleanup } = await mountWithFakeTimers(frontmatter);

    try {
      expect(wrapper.find(".vp-portfolio-title").text()).toBe("");

      frontmatter.titles = ["Dev"];
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("D");

      await vi.advanceTimersByTimeAsync(150 * 3);
      await nextTick();

      expect(wrapper.find(".vp-portfolio-title").text()).toBe("Dev");
    } finally {
      cleanup();
    }
  });
});
