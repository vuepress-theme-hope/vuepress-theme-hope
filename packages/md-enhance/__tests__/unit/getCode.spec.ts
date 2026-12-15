import { describe, expect, it, vi } from "vitest";

import {
  getCode,
  getNormalCode,
  getReactCode,
  getVueCode,
} from "../../src/client/utils/code-demo/getCode.js";
import { options } from "../../src/client/utils/code-demo/utils.js";

const { babelTransform } = vi.hoisted(() => {
  const transform = vi.fn<(code: string) => { code: string }>((code) => ({
    code: `compiled(${code})`,
  }));

  Object.assign(globalThis, {
    CODE_DEMO_OPTIONS: {
      useBabel: false,
      jsLib: [],
      cssLib: [],
      codepenLayout: "left",
      codepenEditors: "101",
      babel: "/default/babel.js",
      vue: "/default/vue.js",
      react: "/default/react.js",
      reactDOM: "/default/react-dom.js",
    },
    Babel: { transform },
  });

  return { babelTransform: transform };
});

const defaultOptions = {
  ...options,
  jsLib: [...options.jsLib],
  cssLib: [...options.cssLib],
};

const vueDemoCode = {
  vue: `<template>
  <div>{{ message }}</div>
</template>
<script>
export default {
  data: () => ({ message: "hello" }),
};
</script>
`,
};

const resetDemoOptions = (): void => {
  Object.assign(options, defaultOptions, {
    jsLib: [...defaultOptions.jsLib],
    cssLib: [...defaultOptions.cssLib],
  });
  babelTransform.mockClear();
};

describe("demo script generation", () => {
  it("uses the global useBabel option for vue demos", () => {
    resetDemoOptions();
    options.useBabel = true;

    const code = getVueCode(getCode(vueDemoCode), {});

    expect(code.useBabel).toBe(true);
    expect(code.getScript()).toContain("compiled(export default");
    expect(babelTransform).toHaveBeenCalledWith(expect.stringContaining("export default"), {
      presets: ["es2015"],
    });
  });

  it("uses the global useBabel option for normal demos", () => {
    resetDemoOptions();
    options.useBabel = true;

    const code = getNormalCode(getCode({ js: "const message = 1;" }), {});

    expect(code.useBabel).toBe(true);
    expect(code.getScript()).toBe("compiled(const message = 1;)");

    options.useBabel = false;

    expect(getNormalCode(getCode({ js: "const message = 1;" }), {}).getScript()).toBe(
      "const message = 1;",
    );
  });

  it("lets per-demo config override the global useBabel option", () => {
    resetDemoOptions();
    options.useBabel = true;

    const codeWithoutBabel = getVueCode(getCode(vueDemoCode), { useBabel: false });

    expect(codeWithoutBabel.useBabel).toBe(false);
    expect(codeWithoutBabel.getScript()).toContain("return {");
    expect(codeWithoutBabel.getScript()).not.toContain("compiled(");
    expect(babelTransform).not.toHaveBeenCalled();

    options.useBabel = false;

    const codeWithBabel = getVueCode(getCode(vueDemoCode), { useBabel: true });

    expect(codeWithBabel.useBabel).toBe(true);
    expect(codeWithBabel.getScript()).toContain("compiled(export default");
    expect(babelTransform).toHaveBeenCalledTimes(1);
  });

  it("preserves merged demo settings", () => {
    resetDemoOptions();
    options.jsLib = ["/global.js"];
    options.cssLib = ["/global.css"];

    const code = getVueCode(getCode(vueDemoCode), {
      useBabel: true,
      jsLib: ["/global.js", "/demo.js"],
      cssLib: ["/demo.css"],
      babel: "/custom/babel.js",
      vue: "/custom/vue.js",
      codepen: false,
      jsfiddle: false,
      codepenLayout: "top",
      codepenEditors: "111",
    });

    expect(code).toMatchObject({
      useBabel: true,
      jsLib: ["/custom/vue.js", "/global.js", "/demo.js"],
      cssLib: ["/global.css", "/demo.css"],
      babel: "/custom/babel.js",
      vue: "/custom/vue.js",
      codepen: false,
      jsfiddle: false,
      codepenLayout: "top",
      codepenEditors: "111",
    });
  });

  it("keeps react demos transpiled regardless of useBabel", () => {
    resetDemoOptions();

    const code = getReactCode(getCode({ js: "export default () => <div />;" }), {});

    expect(code.useBabel).toBe(false);
    expect(code.jsx).toBe(true);
    expect(code.jsLib).toStrictEqual([
      "/default/react.js",
      "/default/react-dom.js",
      ...options.jsLib,
    ]);
    expect(code.getScript()).toContain("compiled(export default () => <div />;)");
    expect(babelTransform).toHaveBeenCalledWith("export default () => <div />;", {
      presets: ["es2015", "react"],
    });
  });
});
