import type { ViteBundlerOptions } from "@vuepress/bundler-vite";
import { viteBundler } from "@vuepress/bundler-vite";
import { describe, expect, it } from "vitest";
import { createBuildApp } from "vuepress/core";
import { path } from "vuepress/utils";

import { extendsBundlerOptions } from "../../src/node/extendsBundlerOptions.js";
import { emptyTheme } from "./__fixtures__/theme/empty.js";

describe(extendsBundlerOptions, () => {
  it("should bundle helper packages in vite ssr build", () => {
    const app = createBuildApp({
      bundler: viteBundler(),
      source: path.resolve(__dirname, "./__fixtures__/src"),
      theme: emptyTheme,
    });
    const bundlerOptions: ViteBundlerOptions = {};

    extendsBundlerOptions(bundlerOptions, app);

    expect(bundlerOptions.viteOptions?.ssr?.noExternal).toStrictEqual(
      expect.arrayContaining(["@vuepress/helper", "@vuepress/theme-helper", "vuepress-shared"]),
    );
  });
});
