// oxlint-disable typescript/no-deprecated
import type { MediaPluginOptions } from "@vuepress/plugin-media";
import { describe, expect, it } from "vitest";

import { convertThemeOptions } from "../../src/node/compact/convertThemeOptions.js";

/**
 * Options of `vuepress-plugin-components`
 *
 * The removed options are still typed here, as they should be converted.
 */
interface LegacyComponentOptions {
  components?: string[];
  componentOptions?: Record<string, unknown>;
  locales?: Record<string, unknown>;
}

interface LegacyPluginOptions {
  components?: LegacyComponentOptions;
  media?: MediaPluginOptions | false;
  share?: Record<string, unknown> | boolean;
}

const convert = (pluginOptions: LegacyPluginOptions): LegacyPluginOptions =>
  (convertThemeOptions({ plugins: pluginOptions }).plugins ?? {}) as LegacyPluginOptions;

describe("should convert media components to media plugin options", () => {
  it.each<[string, MediaPluginOptions]>([
    ["ArtPlayer", { artplayer: true }],
    ["AudioPlayer", { videojsAudio: true }],
    ["BiliBili", { embeds: ["bilibili"] }],
    ["PDF", { pdf: true }],
    ["VideoPlayer", { videojs: true }],
    // The two players of VidStack are replaced by Video.js
    ["VidStack", { videojs: true, videojsAudio: true }],
    ["YouTube", { embeds: ["youtube"] }],
  ])("should convert %s", (component, expected) => {
    const { components, media } = convert({ components: { components: [component] } });

    expect(media).toStrictEqual(expected);
    // The converted component is removed from the component plugin options
    expect(components).toStrictEqual({});
  });

  it("should keep the components that are not converted", () => {
    const { components, media } = convert({
      components: { components: ["ArtPlayer", "Badge", "VidStack", "VPCard"] },
    });

    expect(components).toStrictEqual({ components: ["Badge", "VPCard"] });
    expect(media).toStrictEqual({ artplayer: true, videojs: true, videojsAudio: true });
  });

  it("should accept the legacy array form of components", () => {
    const { components, media } = convert({
      components: ["ArtPlayer", "Badge"] as unknown as LegacyComponentOptions,
    });

    expect(components).toStrictEqual({ components: ["Badge"] });
    expect(media).toStrictEqual({ artplayer: true });
  });

  it("should merge with the existing media options", () => {
    const { media } = convert({
      components: { components: ["VidStack"] },
      media: { embeds: ["vimeo"], videojs: "hlsjs" },
    });

    expect(media).toStrictEqual({ embeds: ["vimeo"], videojs: "hlsjs", videojsAudio: true });
  });

  it("should not add the same embed twice", () => {
    const { media } = convert({
      components: { components: ["BiliBili", "YouTube"] },
      media: { embeds: ["bilibili"] },
    });

    expect(media).toStrictEqual({ embeds: ["bilibili", "youtube"] });
  });

  it("should convert artPlayer config to the artplayer option", () => {
    const { components, media } = convert({
      components: {
        components: ["ArtPlayer"],
        componentOptions: { artPlayer: { muted: true } },
      },
    });

    expect(media).toStrictEqual({ artplayer: { muted: true } });
    // The removed option is dropped
    expect(components?.componentOptions).not.toHaveProperty("artPlayer");
  });

  it("should keep the user artplayer option", () => {
    const { media } = convert({
      components: {
        components: ["ArtPlayer"],
        componentOptions: { artPlayer: { muted: true } },
      },
      media: { artplayer: { autoplay: true } },
    });

    expect(media).toStrictEqual({ artplayer: { autoplay: true } });
  });

  it("should drop the removed options of media components", () => {
    const { components, media } = convert({
      components: {
        components: ["PDF", "VidStack"],
        componentOptions: { pdf: { pdfjs: false } },
        locales: { pdf: { hint: "hint" }, vidstack: { Play: "Play" } },
      },
    });

    expect(media).toStrictEqual({ pdf: true, videojs: true, videojsAudio: true });
    expect(components?.componentOptions).not.toHaveProperty("pdf");
    expect(components?.locales).toStrictEqual({});
  });

  it("should not convert components when the media plugin is disabled", () => {
    const { components, media } = convert({
      components: { components: ["VidStack"] },
      media: false,
    });

    expect(media).toBe(false);
    expect(components).toStrictEqual({ components: ["VidStack"] });
  });

  it("should not touch other components", () => {
    const { components, media } = convert({ components: { components: ["Badge"] } });

    expect(components).toStrictEqual({ components: ["Badge"] });
    expect(media).toBeUndefined();
  });

  it("should not convert unknown component names", () => {
    const { components, media } = convert({
      components: { components: ["Badge", "constructor", "toString"] },
    });

    expect(components).toStrictEqual({ components: ["Badge", "constructor", "toString"] });
    expect(media).toBeUndefined();
  });

  it("should handle invalid components options", () => {
    expect(convert({ components: false as unknown as LegacyComponentOptions })).toStrictEqual({
      components: false,
    });
    expect(convert({ components: {} })).toStrictEqual({ components: {} });
    expect(convert({})).toStrictEqual({});
  });

  it("should be idempotent", () => {
    const themeOptions: Record<string, unknown> = {
      plugins: { components: { components: ["ArtPlayer", "Badge", "BiliBili"] } },
    };

    convertThemeOptions(themeOptions);

    const firstResult = structuredClone(themeOptions);

    convertThemeOptions(themeOptions);

    expect(themeOptions).toStrictEqual(firstResult);
  });
});

describe("should convert the share component to the share plugin options", () => {
  it("should convert the share component", () => {
    const { components, share } = convert({ components: { components: ["Share"] } });

    // The converted component is removed from the component plugin options
    expect(components).toStrictEqual({});
    expect(share).toStrictEqual({});
  });

  it("should keep the components that are not converted", () => {
    const { components, share } = convert({
      components: { components: ["Badge", "Share", "VPCard"] },
    });

    expect(components).toStrictEqual({ components: ["Badge", "VPCard"] });
    expect(share).toStrictEqual({});
  });

  it("should convert the legacy share options", () => {
    const { components, share } = convert({
      components: {
        components: ["Share"],
        componentOptions: {
          share: {
            services: ["twitter", { name: "mastodon", link: "[url]", shape: "<svg />" }],
            twitterUserName: "vuejs",
          },
        },
      },
    });

    expect(share).toStrictEqual({
      services: ["x", { name: "mastodon", link: "[url]", shape: "<svg />" }],
      xUserName: "vuejs",
    });
    expect(components?.componentOptions).toStrictEqual({});
  });

  it("should keep the user share options", () => {
    const { share } = convert({
      components: {
        components: ["Share"],
        componentOptions: { share: { services: ["twitter"], twitterUserName: "vuejs" } },
      },
      share: { services: ["x", "weibo"], xUserName: "vuepress" },
    });

    expect(share).toStrictEqual({ services: ["x", "weibo"], xUserName: "vuepress" });
  });

  it("should convert the share component when the share plugin is enabled with a boolean", () => {
    const { components, share } = convert({
      components: {
        components: ["Share"],
        componentOptions: { share: { services: ["twitter"], twitterUserName: "vuejs" } },
      },
      share: true,
    });

    expect(share).toStrictEqual({ services: ["x"], xUserName: "vuejs" });
    expect(components?.componentOptions).toStrictEqual({});
  });

  it("should not convert the share component when the share plugin is disabled", () => {
    const { components, share } = convert({
      components: { components: ["Share", "Badge"] },
      share: false,
    });

    expect(share).toBe(false);
    expect(components).toStrictEqual({ components: ["Share", "Badge"] });
  });

  it("should accept the legacy array form of components", () => {
    const { components, share } = convert({
      components: ["Share", "Badge"] as unknown as LegacyComponentOptions,
    });

    expect(components).toStrictEqual({ components: ["Badge"] });
    expect(share).toStrictEqual({});
  });

  it("should not touch other components", () => {
    const { components, share } = convert({ components: { components: ["Badge"] } });

    expect(components).toStrictEqual({ components: ["Badge"] });
    expect(share).toBeUndefined();
  });

  it("should be idempotent", () => {
    const themeOptions: Record<string, unknown> = {
      plugins: {
        components: {
          components: ["Share", "Badge"],
          componentOptions: { share: { services: ["twitter"] } },
        },
      },
    };

    convertThemeOptions(themeOptions);

    const firstResult = structuredClone(themeOptions);

    convertThemeOptions(themeOptions);

    expect(themeOptions).toStrictEqual(firstResult);
  });
});

const convertLocale = (localeOptions: Record<string, unknown>): Record<string, unknown> => {
  const themeOptions = convertThemeOptions({ locales: { "/": localeOptions } }) as Record<
    string,
    unknown
  >;

  return (themeOptions.locales as Record<string, Record<string, unknown>>)["/"];
};

describe("should convert deprecated toc depth options", () => {
  it.each<[number, number[] | false]>([
    [0, false],
    [1, [2, 2]],
    [2, [2, 3]],
    [3, [2, 4]],
  ])("should convert headerDepth %i", (depth, levels) => {
    expect(convertLocale({ headerDepth: depth }).toc).toStrictEqual({ levels });
  });

  it.each<[number, number[] | false]>([
    [0, false],
    [1, [2, 2]],
    [2, [2, 3]],
    [3, [2, 4]],
  ])("should convert headingDepth %i", (depth, levels) => {
    expect(convertLocale({ headingDepth: depth }).toc).toStrictEqual({ levels });
  });
});

describe("should convert deprecated mdEnhance options", () => {
  it("should convert obsidianImgSize when it is the only option", () => {
    const themeOptions = convertThemeOptions({
      plugins: { mdEnhance: { obsidianImgSize: true } },
    });

    expect(themeOptions.markdown).toStrictEqual({ obsidianImgSize: true });
    expect(themeOptions.plugins).toStrictEqual({});
  });
});

describe("should convert deprecated linksCheck option", () => {
  it("should convert linksCheck true", () => {
    const themeOptions = convertThemeOptions({ plugins: { linksCheck: true } });

    expect(themeOptions.markdown).toStrictEqual({ linksCheck: true });
    expect(themeOptions.plugins).not.toHaveProperty("linksCheck");
  });

  it("should preserve linksCheck false", () => {
    const themeOptions = convertThemeOptions({ plugins: { linksCheck: false } });

    expect(themeOptions.markdown).toStrictEqual({ linksCheck: false });
    expect(themeOptions.plugins).not.toHaveProperty("linksCheck");
  });

  it("should not add linksCheck when absent", () => {
    const themeOptions = convertThemeOptions({ plugins: {} });

    expect(themeOptions.markdown).not.toHaveProperty("linksCheck");
    expect(themeOptions.plugins).not.toHaveProperty("linksCheck");
  });
});

describe("should convert deprecated highlighter options", () => {
  it("should convert shiki true", () => {
    const themeOptions = convertThemeOptions({ plugins: { shiki: true } });

    expect(themeOptions.markdown).toStrictEqual({ highlighter: { type: "shiki" } });
    expect(themeOptions.plugins).not.toHaveProperty("shiki");
  });

  it("should convert shiki options", () => {
    const themeOptions = convertThemeOptions({
      plugins: { shiki: { theme: "github-light" } },
    });

    expect(themeOptions.markdown).toStrictEqual({
      highlighter: { type: "shiki", theme: "github-light" },
    });
    expect(themeOptions.plugins).not.toHaveProperty("shiki");
  });

  it("should preserve shiki false", () => {
    const themeOptions = convertThemeOptions({ plugins: { shiki: false } });

    expect(themeOptions.markdown).toStrictEqual({ highlighter: false });
    expect(themeOptions.plugins).not.toHaveProperty("shiki");
  });

  it("should not add highlighter when shiki is absent", () => {
    const themeOptions = convertThemeOptions({ plugins: {} });

    expect(themeOptions.markdown).not.toHaveProperty("highlighter");
    expect(themeOptions.plugins).not.toHaveProperty("shiki");
  });

  it("should give precedence to prismjs over shiki", () => {
    const themeOptions = convertThemeOptions({
      plugins: { prismjs: { theme: "default" }, shiki: { theme: "github-light" } },
    });

    expect(themeOptions.markdown).toStrictEqual({
      highlighter: { type: "prismjs", theme: "default" },
    });
    expect(themeOptions.plugins).toStrictEqual({});
  });

  it("should give precedence to prismjs when shiki is false", () => {
    const themeOptions = convertThemeOptions({
      plugins: { prismjs: true, shiki: false },
    });

    expect(themeOptions.markdown).toStrictEqual({ highlighter: { type: "prismjs" } });
    expect(themeOptions.plugins).toStrictEqual({});
  });

  it("should preserve shiki false when prismjs is false", () => {
    const themeOptions = convertThemeOptions({
      plugins: { prismjs: false, shiki: false },
    });

    expect(themeOptions.markdown).toStrictEqual({ highlighter: false });
    expect(themeOptions.plugins).not.toHaveProperty("shiki");
  });
});
