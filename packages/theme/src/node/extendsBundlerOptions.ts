import type { ViteBundlerOptions } from "@vuepress/bundler-vite";
import {
  addViteConfig,
  addViteOptimizeDepsExclude,
  addViteOptimizeDepsInclude,
  addViteSsrNoExternal,
  chainRspack,
  chainWebpack,
  getBundlerName,
} from "@vuepress/helper";
import type { App } from "vuepress/core";

const VITE_DEFAULT_CONDITIONS = ["module", "browser", "development|production"];
const BUNDLER_DEFAULT_CONDITION_NAMES = ["browser", "import", "default"];

export const extendsBundlerOptions = (bundlerOptions: unknown, app: App, custom = false): void => {
  addViteConfig(bundlerOptions, app, {
    build: {
      chunkSizeWarningLimit: 1024,
    },
  });

  if (custom) {
    const bundlerName = getBundlerName(app);

    if (bundlerName === "vite") {
      const defaultConditions =
        (((bundlerOptions as ViteBundlerOptions).viteOptions ??= {}).resolve ??= {}).conditions ??
        VITE_DEFAULT_CONDITIONS;
      const defaultSSRConditions =
        ((((bundlerOptions as ViteBundlerOptions).viteOptions ??= {}).ssr ??= {}).resolve ??= {})
          .conditions ?? VITE_DEFAULT_CONDITIONS;

      // oxlint-disable-next-line typescript/no-non-null-assertion
      (bundlerOptions as ViteBundlerOptions).viteOptions!.resolve!.conditions = [
        "hope-custom",
        ...defaultConditions,
      ];

      // oxlint-disable-next-line typescript/no-non-null-assertion
      (bundlerOptions as ViteBundlerOptions).viteOptions!.ssr!.resolve!.conditions = [
        "hope-custom",
        ...defaultSSRConditions,
      ];
    }

    chainWebpack(bundlerOptions, app, (config) => {
      if (config.resolve.conditionNames.values().length > 0)
        config.resolve.conditionNames.prepend("hope-custom");
      else config.resolve.conditionNames.merge(["hope-custom", ...BUNDLER_DEFAULT_CONDITION_NAMES]);
    });

    chainRspack(bundlerOptions, app, (config) => {
      if (config.resolve.conditionNames.values().length > 0)
        config.resolve.conditionNames.prepend("hope-custom");
      else config.resolve.conditionNames.merge(["hope-custom", ...BUNDLER_DEFAULT_CONDITION_NAMES]);
    });
  }

  addViteOptimizeDepsInclude(bundlerOptions, app, "@vueuse/core", true);
  addViteOptimizeDepsExclude(bundlerOptions, app, "@theme-hope");
  addViteSsrNoExternal(bundlerOptions, app, [
    "@vuepress/helper",
    "@vuepress/theme-helper",
    "vuepress-shared",
  ]);
};
