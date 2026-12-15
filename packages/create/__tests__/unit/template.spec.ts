import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import type { SupportedPreset } from "../../src/config/index.js";
import { generateTemplate } from "../../src/config/template.js";
import { en } from "../../src/i18n/en.js";
import type { SupportedLang } from "../../src/i18n/index.js";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn<(options: { message: string }) => Promise<boolean>>(),
}));

vi.mock(import("node:child_process"), (): Record<string, unknown> => ({
  execSync: (): never => {
    throw new Error("git is unavailable in tests");
  },
}));

vi.mock(import("@inquirer/prompts"), (): Record<string, unknown> => ({
  confirm: mocks.confirm,
  select: vi.fn<() => Promise<never>>(),
}));

vi.mock(import("../../src/utils/index.js"), async (importOriginal) => {
  const actual = await importOriginal();
  const { default: nodePath } = await import("node:path");
  const templateSourceRoot = nodePath.resolve(import.meta.dirname, "../../src/template");
  const templateRoot = nodePath.resolve(import.meta.dirname, "../../template");

  return {
    ...actual,
    copy: (src: string, target: string): void => {
      actual.copy(src.replace(templateSourceRoot, templateRoot), target);
    },
  };
});

const readGeneratedTheme = async (
  targetDir: string,
  preset: SupportedPreset,
  lang: SupportedLang,
  i18n: boolean,
): Promise<string> => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-template-"));

  try {
    mocks.confirm.mockReset();
    mocks.confirm.mockResolvedValue(i18n);

    await generateTemplate({
      cwd,
      targetDir,
      lang,
      locale: en,
      preset,
      packageManager: "pnpm",
    });

    return readFileSync(path.resolve(cwd, targetDir, ".vuepress/theme.ts"), {
      encoding: "utf-8",
    });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
};

describe(generateTemplate, () => {
  it.each<[SupportedPreset, SupportedLang, boolean]>([
    ["docs", "en", false],
    ["docs", "zh", false],
    ["docs", "en", true],
    ["blog", "en", false],
    ["blog", "zh", false],
    ["blog", "en", true],
  ])("sets docsDir for the %s template (%s, i18n: %s)", async (preset, lang, i18n) => {
    const targetDir = "my docs/site";
    const themeContent = await readGeneratedTheme(targetDir, preset, lang, i18n);

    expect(themeContent).toContain(`docsDir: ${JSON.stringify(targetDir)},`);
    expect(themeContent).not.toContain('docsDir: "src"');
  });

  it("keeps docsDir src for the create layout", async () => {
    const themeContent = await readGeneratedTheme("src", "docs", "en", false);

    expect(themeContent).toContain('docsDir: "src",');
  });

  it("sets docsDir to docs for the add docs layout", async () => {
    const themeContent = await readGeneratedTheme("docs", "docs", "en", false);

    expect(themeContent).toContain('docsDir: "docs",');
  });
});
