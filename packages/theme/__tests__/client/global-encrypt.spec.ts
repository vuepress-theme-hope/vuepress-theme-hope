// @vitest-environment happy-dom

import { hashSync } from "bcrypt-ts";
import { describe, expect, it } from "vitest";
import type { VNode } from "vue";
import { defineComponent, h, nextTick } from "vue";

import type { GlobalEncrypt } from "@theme-hope/composables/encrypt/useGlobalEncrypt";
import { useGlobalEncrypt } from "@theme-hope/composables/encrypt/useGlobalEncrypt";

import type { EncryptConfig } from "../../src/shared/index.js";
import { mountTheme } from "./helpers.js";

const STORAGE_KEY = "VUEPRESS_HOPE_GLOBAL_TOKEN";

const validPassword = "correct-password";
const stalePassword = "stale-password";
const validToken = hashSync(validPassword, 4);

const mountGlobalEncrypt = async (
  encrypt: EncryptConfig,
): Promise<{ globalEncrypt: GlobalEncrypt; unmount: () => void }> => {
  let globalEncrypt: GlobalEncrypt | undefined;

  const wrapper = await mountTheme({
    content: defineComponent({
      setup: () => {
        globalEncrypt = useGlobalEncrypt();

        return (): VNode => h("div");
      },
    }),
    themeData: { encrypt },
  });

  if (!globalEncrypt) throw new Error("Failed to initialize global encrypt");

  return {
    globalEncrypt,
    unmount: () => wrapper.unmount(),
  };
};

describe("global encrypt", () => {
  it("unlocks when a valid session token is stored next to a stale local token", async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(STORAGE_KEY, stalePassword);

    const { globalEncrypt, unmount } = await mountGlobalEncrypt({
      admin: { hint: "Ask the author", tokens: [validToken] },
      global: true,
    });

    expect(globalEncrypt.status.value).toStrictEqual({
      hint: "Ask the author",
      isEncrypted: true,
      isLocked: true,
    });

    globalEncrypt.validate(validPassword);
    await nextTick();

    expect(localStorage.getItem(STORAGE_KEY)).toBe(stalePassword);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe(validPassword);
    expect(globalEncrypt.status.value.isLocked).toBe(false);

    unmount();
  });

  it("keeps the content unlocked when the local token is valid and the session token is not", async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(STORAGE_KEY, validPassword);

    const { globalEncrypt, unmount } = await mountGlobalEncrypt({
      admin: { tokens: [validToken] },
      global: true,
    });

    expect(globalEncrypt.status.value.isLocked).toBe(false);

    globalEncrypt.validate(stalePassword);

    expect(globalEncrypt.status.value.isLocked).toBe(false);

    unmount();
  });

  it("locks the content when neither token is valid", async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(STORAGE_KEY, stalePassword);
    sessionStorage.setItem(STORAGE_KEY, stalePassword);

    const { globalEncrypt, unmount } = await mountGlobalEncrypt({
      admin: { tokens: [validToken] },
      global: true,
    });

    expect(globalEncrypt.status.value.isEncrypted).toBe(true);
    expect(globalEncrypt.status.value.isLocked).toBe(true);

    globalEncrypt.validate(stalePassword);

    expect(globalEncrypt.status.value.isLocked).toBe(true);

    unmount();
  });

  it("stores remembered tokens in local storage", async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(STORAGE_KEY, stalePassword);

    const { globalEncrypt, unmount } = await mountGlobalEncrypt({
      admin: { tokens: [validToken] },
      global: true,
    });

    expect(globalEncrypt.status.value.isLocked).toBe(true);

    globalEncrypt.validate(validPassword, true);
    await nextTick();

    expect(localStorage.getItem(STORAGE_KEY)).toBe(validPassword);
    expect(globalEncrypt.status.value.isLocked).toBe(false);

    unmount();
  });

  it("is disabled when global encryption is not configured", async () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(STORAGE_KEY, stalePassword);

    const { globalEncrypt, unmount } = await mountGlobalEncrypt({
      admin: { tokens: [validToken] },
    });

    expect(globalEncrypt.status.value).toStrictEqual({
      hint: "",
      isEncrypted: false,
      isLocked: false,
    });

    unmount();
  });
});
