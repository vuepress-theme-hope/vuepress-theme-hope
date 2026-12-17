import { useSessionStorage, useStorage } from "@vueuse/core";
import { compareSync } from "bcrypt-ts/browser";
import type { ComputedRef } from "vue";
import { computed } from "vue";

import type { EncryptStatus } from "@theme-hope/composables/encrypt/typings";
import { useEncryptConfig } from "@theme-hope/composables/encrypt/useEncryptConfig";

const STORAGE_KEY = "VUEPRESS_HOPE_GLOBAL_TOKEN";

export interface GlobalEncrypt {
  status: ComputedRef<EncryptStatus>;
  validate: (token: string, keep?: boolean) => void;
}

export const useGlobalEncrypt = (): GlobalEncrypt => {
  const encryptData = useEncryptConfig();

  const storageToken = useStorage(STORAGE_KEY, "");
  const sessionToken = useSessionStorage(STORAGE_KEY, "");

  const status = computed(() => {
    const { global = false, admin } = encryptData.value;
    const tokens = admin?.tokens ?? [];

    // Is globally encrypted
    const isEncrypted = global && tokens.length > 0;

    const hasValidToken = (token: string): boolean =>
      Boolean(token) && tokens.some((hash) => compareSync(token, hash));

    // A valid token in either storage unlocks the content
    const isLocked = isEncrypted
      ? !hasValidToken(storageToken.value) && !hasValidToken(sessionToken.value)
      : false;

    return {
      isEncrypted,
      isLocked,
      hint: admin?.hint ?? "",
    };
  });

  const validate = (inputToken: string, keep = false): void => {
    (keep ? storageToken : sessionToken).value = inputToken;
  };

  return {
    status,
    validate,
  };
};
