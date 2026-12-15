import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { parse } from "jsonc-parser";
import type { ParseError } from "jsonc-parser";
import { describe, expect, it, vi } from "vitest";

import { en } from "../../src/i18n/en.js";
import { createTsConfig } from "../../src/tsconfig.js";

const parseJsonc = (content: string): unknown => {
  const errors: ParseError[] = [];
  const parsed: unknown = parse(content, errors, { allowTrailingComma: true });

  expect(errors).toStrictEqual([]);

  return parsed;
};

const setupTempDir = (): { cwd: string; cleanup: () => void } => {
  const cwd = mkdtempSync(path.join(tmpdir(), "create-tsconfig-"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});

  return {
    cwd,
    cleanup: (): void => {
      log.mockRestore();
      rmSync(cwd, { force: true, recursive: true });
    },
  };
};

describe(createTsConfig, () => {
  it("preserves comments while updating a tsconfig with trailing commas", () => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const original = `{
    // Keep the file comment
    "extends": "./tsconfig.base.json",
    /* Keep the block comment */
    "compilerOptions": {
      "strict": true,
      "module": "ESNext", // Keep the inline comment
      "moduleResolution": "Bundler",
    },
    "include": [
      "existing/**/*.ts", // Keep the include comment
    ],
  }
  `;

      writeFileSync(tsconfigPath, original);
      createTsConfig({ cwd, locale: en, source: "docs" });

      const result = readFileSync(tsconfigPath, "utf-8");

      expect(result).toContain("// Keep the file comment");
      expect(result).toContain("/* Keep the block comment */");
      expect(result).toContain("// Keep the inline comment");
      expect(result).toContain("// Keep the include comment");
      expect(parseJsonc(result)).toStrictEqual({
        extends: "./tsconfig.base.json",
        compilerOptions: {
          strict: true,
          module: "NodeNext",
          moduleResolution: "NodeNext",
        },
        include: ["existing/**/*.ts", "docs/.vuepress/**/*.ts", "docs/.vuepress/**/*.vue"],
      });
    } finally {
      cleanup();
    }
  });

  it("accepts trailing commas without comments", () => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const original = `{
    "compilerOptions": {
      "strict": true,
    },
    "include": [
      "existing/**/*.ts",
    ],
  }
  `;

      writeFileSync(tsconfigPath, original);
      createTsConfig({ cwd, locale: en, source: "src" });

      expect(parseJsonc(readFileSync(tsconfigPath, "utf-8"))).toStrictEqual({
        compilerOptions: {
          strict: true,
          module: "NodeNext",
          moduleResolution: "NodeNext",
        },
        include: ["existing/**/*.ts", "src/.vuepress/**/*.ts", "src/.vuepress/**/*.vue"],
      });
    } finally {
      cleanup();
    }
  });

  it("creates a new tsconfig when the file is missing", () => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");

      createTsConfig({ cwd, locale: en, source: "src" });

      expect(JSON.parse(readFileSync(tsconfigPath, "utf-8"))).toStrictEqual({
        compilerOptions: {
          module: "NodeNext",
          moduleResolution: "NodeNext",
          target: "ES2022",
        },
        include: ["src/.vuepress/**/*.ts", "src/.vuepress/**/*.vue"],
        exclude: ["node_modules"],
      });
    } finally {
      cleanup();
    }
  });

  it("throws a clear error and leaves invalid files untouched", () => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");
      const original = '{ "compilerOptions": { "strict": true }';

      writeFileSync(tsconfigPath, original);

      expect(() => createTsConfig({ cwd, locale: en, source: "src" })).toThrow(
        /Failed to parse .*tsconfig\.json.* at line 1, column \d+/u,
      );
      expect(readFileSync(tsconfigPath, "utf-8")).toBe(original);
    } finally {
      cleanup();
    }
  });

  it.each(["[]", '"hello"', "null"])("rejects a non-object root value: %s", (content) => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");

      writeFileSync(tsconfigPath, content);

      expect(() => createTsConfig({ cwd, locale: en, source: "src" })).toThrow(
        /root value must be a JSON object/u,
      );
      expect(readFileSync(tsconfigPath, "utf-8")).toBe(content);
    } finally {
      cleanup();
    }
  });

  it.each([
    ['{ "include": "existing/**/*.ts" }\n', /"include" property must be an array of strings/u],
    ['{ "include": null }\n', /"include" property must be an array of strings/u],
    ['{ "compilerOptions": [] }\n', /"compilerOptions" property must be an object/u],
    ['{ "compilerOptions": null }\n', /"compilerOptions" property must be an object/u],
  ])("rejects an invalid shape: %s", (content, error) => {
    const { cwd, cleanup } = setupTempDir();

    try {
      const tsconfigPath = path.join(cwd, "tsconfig.json");

      writeFileSync(tsconfigPath, content);

      expect(() => createTsConfig({ cwd, locale: en, source: "src" })).toThrow(error);
      expect(readFileSync(tsconfigPath, "utf-8")).toBe(content);
    } finally {
      cleanup();
    }
  });
});
