// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { mount } from "@vue/test-utils";
import { encodeData } from "@vuepress/helper/client";
import { describe, expect, it, vi } from "vitest";

import KotlinPlayground from "../../src/client/components/KotlinPlayground.js";
import { defineKotlinPlaygroundConfig } from "../../src/client/helpers/index.js";
import type { KotlinPlaygroundOptions } from "../../src/client/typings/index.js";

const { playground } = vi.hoisted(() => ({
  playground: vi.fn<(selector: string | HTMLElement, options?: KotlinPlaygroundOptions) => void>(),
}));

vi.mock(import("kotlin-playground"), () => ({ default: playground }));

const files = encodeData(JSON.stringify(["fun main() {}"]));

const mountPlayground = (settings?: Record<string, string>): VueWrapper =>
  mount(KotlinPlayground, {
    props: {
      files,
      ...(settings ? { settings: encodeURIComponent(JSON.stringify(settings)) } : {}),
    },
  });

describe("kotlin playground component", () => {
  it("should pass global config to playground", async () => {
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
    };

    playground.mockClear();
    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground();

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[element, options]] = playground.mock.calls;

    expect(element).toBe(wrapper.find(".kotlin-playground").element);
    expect(options).toStrictEqual(globalConfig);

    wrapper.unmount();
  });

  it("should let page settings override global config", async () => {
    const onRun = (): void => {};
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
      onRun,
    };

    playground.mockClear();
    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground({
      server: "https://page.example.com",
      version: "1.9.0",
      theme: "idea",
    });

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[element, options]] = playground.mock.calls;

    expect(element).toBe(wrapper.find(".kotlin-playground").element);
    expect(options).toStrictEqual({
      server: "https://page.example.com",
      version: "1.9.0",
      onRun,
    });
    expect((element as HTMLElement).getAttribute("theme")).toBe("idea");

    wrapper.unmount();
  });

  it("should not override global config with empty page settings", async () => {
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
    };

    playground.mockClear();
    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground({ server: "", version: "" });

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[, options]] = playground.mock.calls;

    expect(options).toStrictEqual(globalConfig);

    wrapper.unmount();
  });
});
