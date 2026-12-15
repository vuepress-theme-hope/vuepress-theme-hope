import { keys } from "@vuepress/helper/client";

import type { CodeDemoOptions } from "../../../shared/index.js";
import type { Code, CodeType } from "./typings.js";
import { getConfig, preProcessorConfig } from "./utils.js";

const AVAILABLE_LANGUAGES = ["html", "js", "css"] as const;

export const getCode = (code: Record<string, string>): CodeType => {
  const languages = keys(code);
  const result: CodeType = {
    html: [],
    js: [],
    css: [],
    isLegal: false,
  };

  AVAILABLE_LANGUAGES.forEach((type) => {
    const match = languages.filter((language) => preProcessorConfig[type].types.includes(language));

    if (match.length > 0) {
      const [language] = match;

      result[type] = [code[language].trim(), preProcessorConfig[type].map[language] ?? language];
    }
  });

  result.isLegal =
    (result.html.length === 0 || result.html[1] === "none") &&
    (result.js.length === 0 || result.js[1] === "none") &&
    (result.css.length === 0 || result.css[1] === "none");

  return result;
};

const handleHTML = (html: string): string =>
  html
    .replaceAll(String.raw`<br \/>`, "<br>")
    .replaceAll(/<(?<fullTag>(?<tagName>\S+)[^<]*?)\s+\/>/gu, "<$<fullTag>></$<tagName>>");

const getHtmlTemplate = (html: string): string => `<div id="app">\n${handleHTML(html)}\n</div>`;

const getReactTemplate = (code: string): string =>
  `${code
    .replace("export default ", "const $reactApp = ")
    .replace(
      /App\.__style__(?:\s*)=(?:\s*)`(?:[\s\S]*)?`/u,
      "",
    )};\nReactDOM.createRoot(document.getElementById("app")).render(React.createElement($reactApp))`;

const getVueJsTemplate = (js: string): string =>
  js
    .replace(
      /export\s+default\s*\{(?<component>\n*[\s\S]*)\n*\}\s*;?$/u,
      "Vue.createApp({$<component>}).mount('#app')",
    )
    .replace(
      /export\s+default\s*define(?:Async)?Component\s*\(\s*\{(?<component>\n*[\s\S]*)\n*\}\s*\)\s*;?$/u,
      "Vue.createApp({$<component>}).mount('#app')",
    )
    .trim();

export const wrapper = (scriptStr: string): string =>
  `(function(exports){var module={};module.exports=exports;${scriptStr};return module.exports.__esModule?exports.default:module.exports;})({})`;

export const getNormalCode = (code: CodeType, config: Partial<CodeDemoOptions>): Code => {
  const codeConfig = getConfig(config);
  const js = code.js[0] ?? "";

  return {
    ...codeConfig,
    html: handleHTML(code.html[0] ?? ""),
    js,
    css: code.css[0] ?? "",
    isLegal: code.isLegal,
    getScript: (): string =>
      codeConfig.useBabel
        ? (globalThis.Babel?.transform(js, { presets: ["es2015"] })?.code ?? "")
        : js,
  };
};

const VUE_TEMPLATE_REG = /<template>(?<template>[\s\S]+)<\/template>/u;
const VUE_SCRIPT_REG =
  /<script(?:\s*lang=(?<quote>['"])(?<lang>.*?)\1)?>(?<script>[\s\S]+)<\/script>/u;
const VUE_STYLE_REG =
  /<style(?:\s*lang=(?<quote>['"])(?<lang>.*?)\1)?\s*(?:scoped)?>(?<style>[\s\S]+)<\/style>/u;

export const getVueCode = (code: CodeType, config: Partial<CodeDemoOptions>): Code => {
  const codeConfig = getConfig(config);

  const vueTemplate = code.html[0] ?? "";
  const jsBlock = VUE_SCRIPT_REG.exec(vueTemplate);
  const cssBlock = VUE_STYLE_REG.exec(vueTemplate);
  const html = VUE_TEMPLATE_REG.exec(vueTemplate)?.[1].trim() ?? "";
  // oxlint-disable typescript/no-non-null-assertion
  const js = jsBlock?.groups!.script.trim() ?? "";
  const jsLang = jsBlock?.groups!.lang ?? "";
  const css = cssBlock?.groups!.style.trim() ?? "";
  const cssLang = cssBlock?.groups!.lang ?? "";
  // oxlint-enable typescript/no-non-null-assertion
  const isLegal = jsLang === "" && (cssLang === "" || cssLang === "css");

  return {
    ...codeConfig,
    html: getHtmlTemplate(html),
    js: getVueJsTemplate(js),
    css,
    isLegal,
    jsLib: [codeConfig.vue, ...codeConfig.jsLib],
    getScript: (): string => {
      const scriptStr = codeConfig.useBabel
        ? (globalThis.Babel?.transform(js, { presets: ["es2015"] })?.code ?? "")
        : js.replace(/export\s+default/u, "return");

      return `const app=window.document.createElement('div');document.firstElementChild.appendChild(app);const appOptions=${wrapper(
        scriptStr,
      )};appOptions.template=\`${html.replace(
        "`",
        '\\`"',
      )}\`;window.Vue.createApp(appOptions).mount(app);`;
    },
  };
};

export const getReactCode = (code: CodeType, config: Partial<CodeDemoOptions>): Code => {
  const codeConfig = getConfig(config);
  const js = code.js[0] ?? "";

  return {
    ...codeConfig,
    html: getHtmlTemplate(""),
    js: getReactTemplate(js),
    css:
      code.css[0] ??
      code.js[0]?.replace(/App\.__style__(?:\s*)=(?:\s*)`(?<css>[\s\S]*)?`/u, "$<css>").trim() ??
      "",
    isLegal: code.isLegal,
    jsLib: [codeConfig.react, codeConfig.reactDOM, ...codeConfig.jsLib],
    jsx: true,
    getScript: (): string => {
      const scriptStr =
        globalThis.Babel?.transform(js, {
          presets: ["es2015", "react"],
        })?.code ?? "";

      return `window.ReactDOM.createRoot(document.firstElementChild).render(window.React.createElement(${wrapper(
        scriptStr,
      )}))`;
    },
  };
};
