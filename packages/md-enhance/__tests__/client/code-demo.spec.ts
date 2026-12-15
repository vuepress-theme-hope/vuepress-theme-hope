// @vitest-environment happy-dom

import { describe, expect, it, onTestFinished, vi } from "vitest";

import { SCRIPT_LOAD_TIMEOUT, loadScript } from "../../src/client/utils/code-demo/utils.js";

describe("code demo script loading", () => {
  const setup = (): {
    state: Record<string, Promise<void>>;
    scripts: HTMLScriptElement[];
  } => {
    vi.useFakeTimers();
    const scripts: HTMLScriptElement[] = [];
    const appendSpy = vi
      .spyOn(document.body, "append")
      .mockImplementation((...nodes: (Node | string)[]) => {
        for (const node of nodes) if (node instanceof HTMLScriptElement) scripts.push(node);
      });

    onTestFinished(() => {
      appendSpy.mockRestore();
      vi.useRealTimers();
    });

    return { state: {}, scripts };
  };

  const getScript = (scripts: HTMLScriptElement[], url: string, index = 0): HTMLScriptElement => {
    const script = scripts.filter((item) => item.src === url)[index];

    if (!script) throw new Error(`Script element not found: ${url}`);

    return script;
  };

  it("rejects and clears the cache when the script fails to load", async () => {
    const { scripts, state } = setup();
    const url = "https://example.com/error.js";
    const promise = loadScript(state, url);

    expect(state[url]).toBe(promise);

    getScript(scripts, url).dispatchEvent(new Event("error"));

    await expect(promise).rejects.toThrow(`Failed to load script: ${url}`);
    expect(state[url]).toBeUndefined();
  });

  it("retries after a failed load", async () => {
    const { scripts, state } = setup();
    const url = "https://example.com/retry.js";
    const first = loadScript(state, url);

    getScript(scripts, url).dispatchEvent(new Event("error"));

    await expect(first).rejects.toThrow(`Failed to load script: ${url}`);

    const second = loadScript(state, url);

    expect(second).not.toBe(first);
    expect(scripts).toHaveLength(2);

    getScript(scripts, url, 1).dispatchEvent(new Event("load"));

    await expect(second).resolves.toBeUndefined();
    expect(state[url]).toBe(second);
  });

  it("rejects and clears the cache when the script times out", async () => {
    const { state } = setup();
    const url = "https://example.com/timeout.js";
    const promise = loadScript(state, url);

    await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT - 1);

    expect(state[url]).toBe(promise);

    await vi.advanceTimersByTimeAsync(1);

    await expect(promise).rejects.toThrow(`Timed out loading script: ${url}`);
    expect(state[url]).toBeUndefined();
  });

  it("resolves successful loads and deduplicates concurrent requests", async () => {
    const { scripts, state } = setup();
    const url = "https://example.com/success.js";
    const first = loadScript(state, url);
    const second = loadScript(state, url);

    expect(second).toBe(first);
    expect(scripts).toHaveLength(1);

    getScript(scripts, url).dispatchEvent(new Event("load"));

    await expect(first).resolves.toBeUndefined();
    expect(state[url]).toBe(first);
    expect(loadScript(state, url)).toBe(first);
    expect(scripts).toHaveLength(1);
  });
});
