// @vitest-environment happy-dom

import type { VueWrapper } from "@vue/test-utils";
import { mount } from "@vue/test-utils";
import { encodeData } from "@vuepress/helper/client";
import { afterEach, describe, expect, it, vi } from "vitest";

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
  // oxlint-disable-next-line vitest/no-hooks -- Reset the module-level config singleton after each test.
  afterEach(() => {
    defineKotlinPlaygroundConfig({});
    playground.mockClear();
  });

  it("should pass global config to playground", async () => {
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
    };

    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground();

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[element, options]] = playground.mock.calls;

    expect(element).toBe(wrapper.find(".kotlin-playground").element);
    expect(options).toStrictEqual(globalConfig);

    wrapper.unmount();
  });

  it("should apply page settings as DOM attributes without changing global config", async () => {
    const onRun = (): void => {};
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
      onRun,
    };

    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground({
      "data-version": "1.9.0",
      theme: "idea",
    });

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[element, options]] = playground.mock.calls;

    expect(element).toBe(wrapper.find(".kotlin-playground").element);
    expect((element as HTMLElement).dataset.version).toBe("1.9.0");
    expect((element as HTMLElement).getAttribute("theme")).toBe("idea");
    expect(options).toStrictEqual(globalConfig);
    expect(options).not.toHaveProperty("data-version");

    wrapper.unmount();
  });

  it("should not change global config with empty page settings", async () => {
    const globalConfig: KotlinPlaygroundOptions = {
      server: "https://global.example.com",
      version: "1.8.22",
    };

    defineKotlinPlaygroundConfig(globalConfig);

    const wrapper = mountPlayground({});

    await vi.waitFor(() => expect(playground).toHaveBeenCalledTimes(1));

    const [[element, options]] = playground.mock.calls;

    expect((element as HTMLElement).getAttribute("theme")).toBe("default");
    expect(options).toStrictEqual(globalConfig);

    wrapper.unmount();
  });
});
