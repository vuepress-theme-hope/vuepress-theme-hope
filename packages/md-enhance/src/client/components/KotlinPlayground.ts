import { decodeData, useDarkMode } from "@vuepress/helper/client";
import { watchImmediate } from "@vueuse/core";
import type { VNode } from "vue";
import { computed, defineComponent, h, onMounted, shallowRef } from "vue";

import { useKotlinPlaygroundConfig } from "../helpers/index.js";
import type { KotlinPlaygroundOptions } from "../typings/index.js";

import "../styles/kotlin-playground.scss";

const pagePlaygroundOptions = ["server", "version"] as const;

const getPlaygroundOptions = (
  config: KotlinPlaygroundOptions,
  settings: Record<string, string>,
): KotlinPlaygroundOptions => {
  const options: KotlinPlaygroundOptions = { ...config };

  // Page settings are mainly DOM attributes read by `kotlin-playground`.
  // Only merge the string options that can also be configured on the page.
  for (const key of pagePlaygroundOptions) {
    const value = settings[key];

    if (typeof value === "string" && value) options[key] = value;
  }

  return options;
};

export default defineComponent({
  name: "KotlinPlayground",

  props: {
    /**
     * Playground file data
     *
     * 演示文件数据
     */
    files: {
      type: String,
      required: true,
    },

    /**
     * Playground title
     *
     * 演示标题
     */
    title: String,

    /**
     * Playground settings
     *
     * 演示设置
     */
    settings: String,
  },

  setup(props) {
    const isDarkMode = useDarkMode();
    const kotlinPlaygroundConfig = useKotlinPlaygroundConfig();

    const kotlinPlayground = shallowRef<HTMLDivElement>();

    const files = computed(() => JSON.parse(decodeData(props.files)) as string[]);

    const settings = computed(() => ({
      theme: isDarkMode.value ? "darcula" : "default",
      ...(JSON.parse(decodeURIComponent(props.settings ?? "{}")) as Record<string, string>),
    }));

    const playgroundOptions = computed(() =>
      getPlaygroundOptions(kotlinPlaygroundConfig, settings.value),
    );

    const renderPlayground = async (): Promise<void> => {
      if (__VUEPRESS_SSR__) return;

      const { default: playground } = await import(
        /* webpackChunkName: "kotlin-playground" */ "kotlin-playground"
      );

      // oxlint-disable-next-line typescript/no-non-null-assertion
      playground(kotlinPlayground.value!, playgroundOptions.value);
    };

    onMounted(() => {
      watchImmediate(isDarkMode, () => renderPlayground(), {
        flush: "post",
      });
    });

    return (): VNode =>
      h("div", { class: "kotlin-playground-wrapper" }, [
        props.title ? h("div", { class: "header" }, decodeURIComponent(props.title)) : null,
        h(
          "div",
          {
            class: "kotlin-playground-container",
            key: isDarkMode.value ? "dark" : "light",
          },

          h(
            "div",
            {
              class: "kotlin-playground",
              ref: kotlinPlayground,
              ...settings.value,
            },
            [
              h("pre", files.value[0]),
              // Hidden dependency
              files.value.length > 1
                ? files.value.map((content, index) =>
                    index === 0
                      ? null
                      : h("textarea", { class: "hidden-dependency", readonly: "" }, content),
                  )
                : null,
            ],
          ),
        ),
      ]);
  },
});
