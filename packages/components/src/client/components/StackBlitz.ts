/** @see https://developer.stackblitz.com/platform/api/javascript-sdk */
import type { UiThemeOption, UiViewOption } from "@stackblitz/sdk";
import sdk from "@stackblitz/sdk";
import type { PropType, VNode } from "vue";
import { computed, defineComponent, h, onMounted } from "vue";

import { useSize } from "../composables/index.js";
import { DEFAULT_RATIO } from "../utils/index.js";

import "../styles/stack-blitz.scss";

const toPercentage = (value: string | number): number | null => {
  if (typeof value === "string" && !value.trim()) return null;

  const percentage = Number(value);

  return Number.isFinite(percentage) ? percentage : null;
};

export default defineComponent({
  name: "StackBlitz",

  props: {
    /**
     * StackBlitz id
     *
     * Full StackBlitz url is also supported StackBlitz ID
     *
     * 也支持完整的 StackBlitz 链接
     */
    id: {
      type: String,
      required: true,
    },

    /**
     * StackBlitz type
     *
     * StackBlitz 类型
     */
    type: {
      type: String as PropType<"project" | "github">,
      default: "project",
    },

    /**
     * Component width
     *
     * 组件宽度
     */
    width: {
      type: [String, Number],
      default: "100%",
    },

    /**
     * Component height
     *
     * 组件高度
     */
    height: [String, Number],

    /**
     * Component width / height ratio
     *
     * 组件长宽比
     */
    ratio: {
      type: [String, Number],
      default: DEFAULT_RATIO,
    },

    /**
     * The default file to open in the editor
     *
     * 默认打开的文件
     */
    file: [String, Array] as PropType<string | string[]>,

    /**
     * The initial URL path the preview should open
     *
     * 预览的初始 URL 路径
     */
    initialPath: String,

    /**
     * Embed editor
     *
     * 嵌入编辑器
     */
    embed: Boolean,

    /**
     * Whether load embed demo directly
     *
     * 是否直接加载嵌入演示
     */
    load: Boolean,

    /**
     * Which view to open by default
     *
     * 默认打开的视图
     */
    view: {
      type: String as PropType<UiViewOption>,
      default: "preview",
    },

    /**
     * Hide file explorer panel in embed view
     *
     * 在嵌入视图中隐藏文件资源管理器面板
     */
    hideExplorer: Boolean,

    /**
     * Hide file explorer panel in embed view
     *
     * 在嵌入视图中隐藏文件资源管理器面板
     */
    hideNavigation: Boolean,

    /**
     * Hide the debugging console in the editor preview
     *
     * 隐藏编辑器预览中的调试控制台
     */
    hideDevtools: Boolean,

    /**
     * Height of the terminal panel below the editor (as a percentage).
     *
     * 编辑器下方终端面板的高度（百分比）。
     *
     * Only available in WebContainers-based projects.
     *
     * 仅在基于 WebContainers 的项目中可用。
     */
    terminalHeight: {
      type: [String, Number],
      default: 30,
    },

    /**
     * Height of the console panel below the preview page (as a percentage between 0 and 100).
     *
     * 预览页下方控制台面板的高度（0 到 100 的百分比）。
     *
     * Ignored in WebContainers-based projects.
     *
     * 在基于 WebContainers 的项目中会被忽略。
     */
    devToolsHeight: {
      type: [String, Number],
      default: 30,
    },

    /**
     * Button text
     *
     * 按钮文字
     */
    text: {
      type: String,
      default: "Open in StackBlitz",
    },

    /**
     * Theme
     *
     * 主题
     */
    theme: {
      type: String as PropType<UiThemeOption>,
      default: "dark",
    },
  },

  setup(props) {
    const { el, width, height, resize } = useSize<HTMLIFrameElement>(props);

    const options = computed(() => {
      const terminalHeight = toPercentage(props.terminalHeight);
      const devToolsHeight = toPercentage(props.devToolsHeight);

      return {
        openFile: props.file,
        view: props.view,
        theme: props.theme,
        clickToLoad: props.load,
        hideExplorer: props.hideExplorer,
        hideNavigation: props.hideNavigation,
        hideDevTools: props.hideDevtools,
        initialPath: props.initialPath,
        ...(terminalHeight == null ? {} : { terminalHeight }),
        ...(devToolsHeight == null ? {} : { devToolsHeight }),
      };
    });

    onMounted(async () => {
      if (props.embed) {
        await sdk[props.type === "github" ? "embedGithubProject" : "embedProjectId"](
          // oxlint-disable-next-line typescript/no-non-null-assertion
          el.value!,
          props.id,
          options.value,
        );
        resize();
      }
    });

    return (): VNode =>
      props.embed
        ? h("div", {
            ref: el,
            class: "stackblitz-container",
            style: {
              width: width.value,
              height: height.value,
            },
          })
        : h(
            "div",
            { class: "stackblitz-container" },
            h(
              "button",
              {
                type: "button",
                class: "stackblitz-button",
                onClick: () => {
                  sdk[props.type === "github" ? "openGithubProject" : "openProjectId"](
                    props.id,
                    options.value,
                  );
                },
              },
              props.text,
            ),
          );
  },
});
