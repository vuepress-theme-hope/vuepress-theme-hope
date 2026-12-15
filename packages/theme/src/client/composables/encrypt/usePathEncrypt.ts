import { isPlainObject, keys, startsWith } from "@vuepress/helper/client";
import { useSessionStorage, useStorage } from "@vueuse/core";
import type { ComputedRef } from "vue";
import { computed } from "vue";
import { usePage } from "vuepress/client";

import type { EncryptStatus } from "@theme-hope/composables/encrypt/typings";
import { useEncryptConfig } from "@theme-hope/composables/encrypt/useEncryptConfig";
import { isTokenMatched } from "@theme-hope/utils/encrypt/isTokenMatched";

const STORAGE_KEY = "VUEPRESS_HOPE_PATH_TOKEN";

export interface PathEncrypt {
  status: ComputedRef<EncryptStatus>;
  getStatus: (path: string) => EncryptStatus;
  validate: (token: string, keep?: boolean) => void;
}

export const usePathEncrypt = (): PathEncrypt => {
  const page = usePage();
  const encryptData = useEncryptConfig();

  const localTokenConfig = useStorage<Record<string, string>>(STORAGE_KEY, {});
  const sessionTokenConfig = useSessionStorage<Record<string, string>>(STORAGE_KEY, {});

  const getPathMatchedKeys = (path: string): string[] =>
    isPlainObject(encryptData.value.config)
      ? keys(encryptData.value.config)
          .filter((key) => startsWith(decodeURI(path), key))
          .sort((a, b) => b.length - a.length)
      : [];

  const getStatus = (path: string): EncryptStatus => {
    const { config = {} } = encryptData.value;

    const [matchedKey] = getPathMatchedKeys(path);

    if (matchedKey) {
      return {
        isEncrypted: true,
        isLocked:
          (localTokenConfig.value[matchedKey]
            ? config[matchedKey].tokens.every(
                (token) => !isTokenMatched(token, localTokenConfig.value[matchedKey]),
              )
            : true) &&
          (sessionTokenConfig.value[matchedKey]
            ? config[matchedKey].tokens.every(
                (token) => !isTokenMatched(token, sessionTokenConfig.value[matchedKey]),
              )
            : true),
        hint: config[matchedKey].hint ?? "",
      };
    }

    return {
      isEncrypted: false,
      isLocked: false,
      hint: "",
    };
  };

  const status = computed(() => getStatus(page.value.path));

  const validate = (inputToken: string, keep = false): void => {
    const { config = {} } = encryptData.value;
    const [matchedKey] = getPathMatchedKeys(page.value.path);

    // Only the longest matched path key is used
    if (matchedKey && config[matchedKey].tokens.some((token) => isTokenMatched(token, inputToken)))
      (keep ? localTokenConfig : sessionTokenConfig).value[matchedKey] = inputToken;
  };

  return {
    status,
    getStatus,
    validate,
  };
};
