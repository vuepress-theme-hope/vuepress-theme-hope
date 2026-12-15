import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { copy, copyDir, copyFile } from "../../src/utils/file.js";

const createTempDir = (): string => mkdtempSync(path.join(tmpdir(), "create-theme-hope-"));

describe("file utils", () => {
  it("writes complete files before copyDir returns", () => {
    const root = createTempDir();

    try {
      const srcDir = path.join(root, "src");
      const nestedDir = path.join(srcDir, "nested", "deep");
      const targetDir = path.join(root, "target");
      const content = "content".repeat(100_000);

      mkdirSync(nestedDir, { recursive: true });
      writeFileSync(path.join(srcDir, "top.txt"), `${content}-top`, "utf8");
      writeFileSync(path.join(nestedDir, "nested.txt"), `${content}-nested`, "utf8");

      copyDir(srcDir, targetDir);

      expect(readFileSync(path.join(targetDir, "top.txt"), "utf8")).toBe(`${content}-top`);
      expect(readFileSync(path.join(targetDir, "nested", "deep", "nested.txt"), "utf8")).toBe(
        `${content}-nested`,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("writes complete files before copy returns and creates parent directories", () => {
    const root = createTempDir();

    try {
      const srcFile = path.join(root, "source.txt");
      const targetFile = path.join(root, "target", "nested", "source.txt");
      const content = "content".repeat(100_000);

      writeFileSync(srcFile, content, "utf8");

      copy(srcFile, targetFile);

      expect(readFileSync(targetFile, "utf8")).toBe(content);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("propagates errors from copyFile", () => {
    const root = createTempDir();

    try {
      const srcFile = path.join(root, "source.txt");
      const targetFile = path.join(root, "target.txt");

      expect(() => copyFile(srcFile, targetFile)).toThrow(/ENOENT/u);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
