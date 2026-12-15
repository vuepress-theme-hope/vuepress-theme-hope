// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h, nextTick } from "vue";

import type { PathEncrypt } from "@theme-hope/composables/encrypt/usePathEncrypt";
import { usePathEncrypt } from "@theme-hope/composables/encrypt/usePathEncrypt";

import { mountTheme } from "./helpers.js";

const STORAGE_KEY = "VUEPRESS_HOPE_PATH_TOKEN";

const PASSWORD_1234 = "$2b$10$NHj2W6yNc900LW.gEi1zXumyEV7F9K/dy/Ktu1a4iiCRh4fSyLWq2";
const PASSWORD_5678 = "$2b$10$3kxxEtq55Dy99f4OdGWt6uQ8mTukQE/Aygw5oCObnMGsT.oA0l2Ua";

const readTokens = (storage: Storage): Record<string, string> =>
  JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}") as Record<string, string>;

const withPathEncrypt = async (
  config: Record<string, { tokens: string[]; hint?: string }>,
  run: (pathEncrypt: PathEncrypt) => void | Promise<void>,
): Promise<void> => {
  localStorage.clear();
  sessionStorage.clear();

  let pathEncrypt: PathEncrypt | undefined;

  const wrapper = await mountTheme({
    page: { path: "/guide/advanced/", title: "Test Page" },
    themeData: { encrypt: { config } },
    content: defineComponent({
      setup: () => {
        pathEncrypt = usePathEncrypt();

        return (): VNode => h("div");
      },
    }),
  });

  try {
    if (!pathEncrypt) throw new Error("usePathEncrypt was not initialized");

    await run(pathEncrypt);
  } finally {
    wrapper.unmount();
    localStorage.clear();
    sessionStorage.clear();
  }
};

describe("use path encrypt", () => {
  it("only saves the token of the longest matched key sharing the same password", async () => {
    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234] },
        "/guide/advanced/": { tokens: [PASSWORD_1234] },
      },
      async (pathEncrypt) => {
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(true);

        pathEncrypt.validate("1234");
        await nextTick();

        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(false);
        expect(readTokens(sessionStorage)).toStrictEqual({ "/guide/advanced/": "1234" });
        expect(readTokens(localStorage)).toStrictEqual({});
      },
    );
  });

  it("ignores the parent password when the longest matched key has a different password", async () => {
    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234] },
        "/guide/advanced/": { tokens: [PASSWORD_5678] },
      },
      async (pathEncrypt) => {
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(true);

        pathEncrypt.validate("1234");
        await nextTick();

        expect(readTokens(sessionStorage)).toStrictEqual({});
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(true);
        expect(pathEncrypt.getStatus("/guide/").isLocked).toBe(true);

        pathEncrypt.validate("5678");
        await nextTick();

        expect(readTokens(sessionStorage)).toStrictEqual({ "/guide/advanced/": "5678" });
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(false);
        expect(pathEncrypt.getStatus("/guide/").isLocked).toBe(true);
      },
    );
  });

  it("does not save tokens for an incorrect password", async () => {
    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234] },
        "/guide/advanced/": { tokens: [PASSWORD_5678] },
      },
      async (pathEncrypt) => {
        pathEncrypt.validate("0000");
        await nextTick();

        expect(readTokens(sessionStorage)).toStrictEqual({});
        expect(readTokens(localStorage)).toStrictEqual({});
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(true);
      },
    );
  });

  it("saves the tokens in local storage when keeping the password", async () => {
    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234] },
        "/guide/advanced/": { tokens: [PASSWORD_1234] },
      },
      async (pathEncrypt) => {
        pathEncrypt.validate("1234", true);
        await nextTick();

        expect(readTokens(localStorage)).toStrictEqual({ "/guide/advanced/": "1234" });
        expect(readTokens(sessionStorage)).toStrictEqual({});
        expect(pathEncrypt.getStatus("/guide/advanced/").isLocked).toBe(false);
      },
    );
  });

  it("uses the hint of the longest matched key", async () => {
    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234], hint: "Parent hint" },
        "/guide/advanced/": { tokens: [PASSWORD_5678] },
      },
      (pathEncrypt) => {
        expect(pathEncrypt.getStatus("/guide/advanced/").hint).toBe("");
      },
    );

    await withPathEncrypt(
      {
        "/guide/": { tokens: [PASSWORD_1234], hint: "Parent hint" },
        "/guide/advanced/": { tokens: [PASSWORD_5678], hint: "Child hint" },
      },
      (pathEncrypt) => {
        expect(pathEncrypt.getStatus("/guide/advanced/").hint).toBe("Child hint");
      },
    );
  });
});
