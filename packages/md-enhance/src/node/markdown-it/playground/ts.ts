import { deepAssign, endsWith, entries, isPlainObject, keys } from "@vuepress/helper";
import type { CompilerOptions } from "typescript/sync";

import type {
  PlaygroundData,
  PlaygroundOptions,
  TSPresetPlaygroundOptions,
} from "../../typings/index.js";
import { compressToEncodedURIComponent } from "./vendors/lzstring.js";
import { optionDeclarations } from "./vendors/optionDeclarations.js";

/**
 * Gets a query string representation (hash + queries)
 *
 * @param code - TS code
 * @param compilerOptions - TS compiler options
 * @returns URL string
 */
export const getTypescriptPlaygroundHash = (
  code: string,
  compilerOptions: CompilerOptions = {},
): string => {
  const hash = `#code/${compressToEncodedURIComponent(code)}`;

  const queryString = entries(compilerOptions)
    .map(([key, value]) => {
      const item = optionDeclarations.find((option) => option.name === key);

      if (!item || value == null) return "";

      const { type } = item;

      if (isPlainObject(type)) {
        // Enum options are passed as numbers in the query string
        const enumValue = typeof value === "number" ? value : type[value as keyof typeof type];

        return typeof enumValue === "number" ? `${key}=${enumValue}` : "";
      }

      return `${key}=${encodeURIComponent(value as string)}`;
    })
    .filter((value) => value.length)
    .join("&");

  return `${queryString ? `?${queryString}` : ""}${hash}`;
};

export const getTSPlaygroundPreset = ({
  service = "https://www.typescriptlang.org/play",
  ...compilerOptions
}: TSPresetPlaygroundOptions = {}): PlaygroundOptions => ({
  name: "playground#ts",
  propsGetter: ({ title = "", files, settings }: PlaygroundData): Record<string, string> => {
    const tsFiles = keys(files).filter((key) => endsWith(key, ".ts"));

    if (tsFiles.length !== 1) {
      throw new Error(
        `TS playground requires exactly 1 ".ts" file, but found ${tsFiles.length}${
          tsFiles.length > 0 ? ` (${tsFiles.join(", ")})` : ""
        }.`,
      );
    }

    const link = `${service}${getTypescriptPlaygroundHash(
      files[tsFiles[0]].content,
      deepAssign({}, settings as CompilerOptions, compilerOptions),
    )}`;

    return {
      title,
      link: encodeURIComponent(link),
    };
  },
});
