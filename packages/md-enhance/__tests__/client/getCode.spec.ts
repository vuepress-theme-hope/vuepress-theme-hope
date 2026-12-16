import { runInNewContext } from "node:vm";

import { describe, expect, it, vi } from "vitest";

import { getVueCode } from "../../src/client/utils/code-demo/getCode.js";

vi.hoisted(() => {
  (globalThis as Record<string, unknown>).CODE_DEMO_OPTIONS = {
    useBabel: false,
    jsLib: [],
    cssLib: [],
    codepenLayout: "left",
    codepenEditors: "101",
    babel: "",
    vue: "",
    react: "",
    reactDOM: "",
  };
});

const getVueScript = (template: string): string =>
  getVueCode(
    {
      html: [
        `<template>\n${template}\n</template>\n<script>\nexport default { data: () => ({ message: "hi" }) };\n</script>`,
        "none",
      ],
      js: [],
      css: [],
      isLegal: true,
    },
    {},
  ).getScript();

const getTemplateFromScript = (script: string): string | undefined => {
  let template: string | undefined;
  const app = {};
  const sandbox = {
    window: {
      document: { createElement: (): object => app },
      Vue: {
        createApp: (options: { template?: string }): { mount: () => void } => {
          ({ template } = options);

          return { mount: (): void => undefined };
        },
      },
    },
    document: { firstElementChild: { appendChild: (): void => undefined } },
  };

  runInNewContext(script, sandbox);

  return template;
};

describe("vue code demo", () => {
  it("should render normal template content", () => {
    const template = '<div class="box-vue">{{ message }}</div>';

    expect(getTemplateFromScript(getVueScript(template))).toBe(template);
  });

  it("should escape multiple backticks", () => {
    const template = "<div>`first` and `second` and `third`</div>";

    expect(getTemplateFromScript(getVueScript(template))).toBe(template);
  });

  it("should not evaluate template literal expressions", () => {
    const template = `<div>\${globalThis.__vueDemoTemplateExecuted = true}</div>`;
    const globalState = globalThis as Record<string, unknown>;

    globalState.__vueDemoTemplateExecuted = undefined;

    expect(getTemplateFromScript(getVueScript(template))).toBe(template);
    expect(globalState.__vueDemoTemplateExecuted).toBeUndefined();
  });

  it("should escape backslashes, quotes and newlines", () => {
    const template = `<div title="it's a &quot;quoted&quot; \\ path">line1
line2</div>`;

    expect(getTemplateFromScript(getVueScript(template))).toBe(template);
  });
});
