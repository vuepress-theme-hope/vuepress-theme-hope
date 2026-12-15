import { entries, fromEntries } from "@vuepress/helper";

import type { SandpackData } from "../../typings/index.js";

export const encodeFiles = (files: SandpackData["files"]): string =>
  JSON.stringify(
    fromEntries(
      entries(files).map(([key, file]) => [
        key,
        typeof file === "string"
          ? file
          : file.active || file.hidden || file.readOnly
            ? file
            : file.code,
      ]),
    ),
  );

export const SANDPACK_ATTRS = new Set(["rtl", "theme"]);

export const SANDPACK_FILE_ATTRS = new Set(["active", "hidden", "readOnly"]);

export const getAttrs = (
  str: string,
  allowedAttrs: ReadonlySet<string>,
): Record<string, string> => {
  const attrs = /.*(?<!\\)\[(?<attrs>[^\]]*)\].*/u.exec(str)?.[1];

  if (attrs) {
    const arrAttrs = attrs.split(" ");

    return fromEntries(
      arrAttrs
        .filter((attr) => attr.trim().length > 0)
        .map((attr) => {
          const [key, value] = attr.trim().split("=", 2);

          return [key, value] as const;
        })
        .filter(([key]) => allowedAttrs.has(key)),
    );
  }

  return {};
};
